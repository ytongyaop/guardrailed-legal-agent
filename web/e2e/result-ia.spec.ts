/**
 * 端到端用例（规格 006 批次 5：登录→核对→三层结果、过程开关、无模型门禁）。
 *
 * 三个用例都跑在**真实后端进程 + 真实 Edge 浏览器**上（见 `playwright.config.ts`）：
 * - `8021` 注入占位 Key 并打桩模型 → 核对链路完整跑通；
 * - `8022` 没有 Key → 用来验证 409 `NO_MODEL` 与页面门禁。
 *
 * 页面切换一般用侧栏点击（SPA 内跳转）：整页刷新会清掉内存会话，
 * 而「去设置打开过程开关再回来看同一次结果」正是要验证的行为。
 * 内存会话之外的恢复路径另有专项用例：`/check?task_id=…` 刷新后按 URL 重新拉详情。
 *
 * 免责提示：`DisclaimerNotice` 挂在根组件上，首次访问会弹 dialog 并遮住整个页面。
 * Playwright 每个用例都是全新上下文（localStorage 为空），所以除下面那条专门验证
 * 「首次提示」的用例外，其余用例都在首次导航前预写「已读」标记（见 `acknowledgeDisclaimer`）。
 */

import { expect, test, type Page } from '@playwright/test'

import {
  MODEL_URL,
  NO_MODEL_URL,
  dismissOnboarding,
  ensureAdmin,
  signIn,
  submitLogin,
} from './support'

const CONTRACT = [
  '第一条 本合同期限为一年，自 2026 年 1 月 1 日起至 2026 年 12 月 31 日止。',
  '第二条 试用期为六个月，试用期工资为转正工资的百分之七十。',
  '第三条 乙方同意放弃社会保险，由甲方每月另行支付补贴。',
  '第四条 乙方自愿放弃加班费。',
].join('\n')

/** 登录 + 确认输入区已渲染（有模型的那一路）。 */
async function login(page: Page, base: string): Promise<void> {
  await signIn(page, base)
  await dismissOnboarding(page)
  await expect(page.getByTestId('check-form')).toBeVisible()
}

/**
 * 把「显示查询路径与判定来源」开关**确保**成 `wanted`（幂等），做不到就抛。
 *
 * 为什么不能"点一下"了事：开关是 `v-model` + `@change`，初始值来自异步
 * `GET /settings/ui`。在初始值回来之前点，翻转的是组件默认值 `false` ——
 * 「本来想关」可能按成「开」。这条竞态在整套用例连跑时偶发（单跑不复现），
 * 后果是下一个用例读到的全局设置与预期相反。
 *
 * 所以真值取自**服务端**（同一份契约，UI 自己也是读它），DOM 只负责触发点击：
 * 每次循环先看服务端是否已经是 `wanted`，不是就点一下，再轮询服务端直到到位。
 * 把"点击次数"从断言里彻底拿掉，竞态就没有落脚点。
 */
async function setQueryPath(page: Page, wanted: boolean): Promise<void> {
  const readServer = async (): Promise<boolean> => {
    const response = await page.request.get(`${MODEL_URL}/api/settings/ui`)
    expect(response.status()).toBe(200)
    const body = (await response.json()) as { show_query_path: boolean }
    return body.show_query_path
  }

  const toggle = page.locator('.el-form-item').filter({ hasText: '显示查询路径与判定来源' }).locator('.el-switch')
  await expect(toggle).toBeVisible()
  // 开关在 GET /settings/ui 回来前带 `loading`（Element Plus 此时禁用交互），
  // 点下去会被静默吞掉、也不会出「已保存」提示 → 每次点之前先等它可交互。
  const switchInput = toggle.locator('input[role="switch"]')

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if ((await readServer()) === wanted) return
    await expect(switchInput).toHaveAttribute('aria-disabled', 'false')
    await toggle.click()
    await expect(page.getByText('界面设置已保存。')).toBeVisible()
    try {
      await expect.poll(readServer, { timeout: 3_000 }).toBe(wanted)
      return
    } catch {
      // 初始值还没到位，这一下翻转的是默认值：下一轮按服务端真值再纠一次
    }
  }
  throw new Error(`没能把「显示查询路径与判定来源」设成 ${String(wanted)}`)
}

/** 发起一次核对；若服务端提出追问，先「跳过，直接看结论」（跳过会把首轮结果补存）。 */
async function runCheck(page: Page): Promise<void> {
  await page.getByTestId('contract-text').fill(CONTRACT)
  await page.getByTestId('start-check').click()

  const askPanel = page.getByTestId('ask-panel')
  const headline = page.getByTestId('verdict-headline')
  await expect(askPanel.or(headline).first()).toBeVisible({ timeout: 60_000 })
  if (await askPanel.isVisible()) {
    await page.getByRole('button', { name: '跳过，直接看结论' }).click()
  }
  await expect(headline).toBeVisible({ timeout: 60_000 })
}

test('首次访问会弹免责提示并遮住操作，关闭后不阻断登录', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)

  // 不预置「已读」：这就是真人第一次打开，新上下文的 localStorage 本来就是空的
  await page.goto(`${MODEL_URL}/login`)

  const dialog = page.getByRole('dialog', { name: '使用前请知悉' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('不构成律师与客户的关系')

  // 「遮住操作」实测：对登录按钮做试点击（只跑可操作性检查、不真点），被 dialog 挡下
  let interceptError: unknown = null
  try {
    await page.getByTestId('login-submit').click({ trial: true, timeout: 2_000 })
  } catch (failure) {
    interceptError = failure
  }
  expect(interceptError).toBeInstanceOf(Error)
  expect((interceptError as Error).message).toContain('intercepts pointer events')

  // 关闭（任何关闭方式都算已读）→ 弹窗消失 → 同一页面照常操作
  await page.getByRole('button', { name: '我知道了' }).click()
  await expect(dialog).toBeHidden()

  await submitLogin(page)
  await dismissOnboarding(page)
  await expect(page.getByTestId('check-form')).toBeVisible()

  // 再进来一次：标记已由组件写进 localStorage，不该再弹
  await page.goto(`${MODEL_URL}/login`)
  await expect(page.getByTestId('login-username')).toBeVisible()
  await expect(dialog).toBeHidden()
})

test('登录 → 核对 → 三层结果：条号常驻、原文折叠、第三层不渲染', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await login(page, MODEL_URL)
  await runCheck(page)

  // 第一层：结论句、结论明细、条目与法名条号常驻
  await expect(page.getByTestId('task-meta')).toContainText('已存入企业档案')
  await expect(page.getByTestId('verdict-headline')).not.toBeEmpty()
  await expect(page.getByTestId('finding-card').first()).toBeVisible()
  await expect(page.getByTestId('statute-label').first()).toContainText('《')

  // 第二层：法条原文默认折叠（关闭的 <details> 内文字对用户不可见）
  const statuteFold = page.getByTestId('statute-fold').first()
  await expect(statuteFold).toBeVisible()
  await expect(statuteFold.locator('.fold-text')).toBeHidden()
  await statuteFold.locator('summary').click()
  await expect(statuteFold.locator('.fold-text')).toBeVisible()

  // 处理建议不折叠；免责声明只出现一次且在最后
  await expect(page.getByTestId('suggestions')).toBeVisible()
  await expect(page.getByTestId('disclaimer')).toHaveCount(1)

  // 第三层默认不存在：不是「渲染后隐藏」
  await expect(page.getByTestId('process-layer')).toHaveCount(0)
  await expect(page.getByText('查询路径与判定来源')).toHaveCount(0)
})

test('过程开关：打开后只增加第三层，第一层不变', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await login(page, MODEL_URL)
  await runCheck(page)

  const headlineBefore = await page.getByTestId('verdict-headline').innerText()
  const detailsBefore = await page.getByTestId('verdict-details').innerText()
  const cardsBefore = await page.getByTestId('finding-card').count()
  await expect(page.getByTestId('process-layer')).toHaveCount(0)

  // 侧栏进设置页 → 打开「显示查询路径与判定来源」
  await page.getByRole('menuitem', { name: '设置' }).click()
  await setQueryPath(page, true)

  // 回到核对页：SPA 内跳转，结果不重跑，第三层按新开关出现
  await page.getByRole('menuitem', { name: '合同核对' }).click()
  await expect(page.getByTestId('process-layer')).toBeVisible()
  await expect(page.getByTestId('process-layer')).toContainText('查询路径与判定来源')
  await expect(page.getByTestId('process-layer')).toContainText('引用条文')
  await expect(page.getByTestId('process-layer')).toContainText('耗时')
  await expect(page.getByTestId('finding-source').first()).toBeVisible()

  // 第一层逐项不变
  await expect(page.getByTestId('verdict-headline')).toHaveText(headlineBefore)
  await expect(page.getByTestId('verdict-details')).toHaveText(detailsBefore)
  await expect(page.getByTestId('finding-card')).toHaveCount(cardsBefore)

  // 复位开关，避免影响下一个用例（它是全局设置，服务端保存）
  await page.getByRole('menuitem', { name: '设置' }).click()
  await setQueryPath(page, false)
})

test('历史列表与只读详情：行可见、结果同一套三层、没有问答面板', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await login(page, MODEL_URL)
  await runCheck(page)

  await page.getByRole('menuitem', { name: '历史记录' }).click()
  await expect(page.getByTestId('history-caption')).toContainText('最近 200 次核对')
  const table = page.getByTestId('history-table')
  await expect(table).toContainText('粘贴合同')

  await table.getByRole('button', { name: '查看' }).first().click()
  await page.waitForURL(/\/history\/T-/)
  await expect(page.getByTestId('verdict-headline')).toBeVisible()
  await expect(page.getByTestId('statute-label').first()).toBeVisible()
  await expect(page.getByTestId('disclaimer')).toHaveCount(1)
  // 只读：历史详情没有追问、可选补充与问答
  await expect(page.getByTestId('qa-panel')).toHaveCount(0)
  await expect(page.getByTestId('ask-panel')).toHaveCount(0)
  await expect(page.getByTestId('optional-facts')).toHaveCount(0)
})

test('未配置模型：页面无输入区，直接调接口得到 409 NO_MODEL', async ({ page, request }) => {
  await ensureAdmin(request, NO_MODEL_URL)
  await signIn(page, NO_MODEL_URL)

  // 门禁提示必须可见，且没有输入区 / 追问 / 结果占位
  await expect(page.getByTestId('no-model-gate')).toBeVisible()
  await expect(page.getByText('未配置模型，合同核对不可用')).toBeVisible()
  await expect(page.getByText('去设置页配置 API Key')).toBeVisible()
  await expect(page.getByTestId('check-form')).toHaveCount(0)
  await expect(page.getByTestId('ask-panel')).toHaveCount(0)
  await expect(page.getByTestId('result-placeholder')).toHaveCount(0)

  // API 侧同一道门禁：不入队、不生成残缺任务
  const me = await page.request.get(`${NO_MODEL_URL}/api/auth/me`)
  expect(me.status()).toBe(200)
  const csrf = (await me.json()) as { csrf_token: string }
  const response = await page.request.post(`${NO_MODEL_URL}/api/checks`, {
    data: { text: CONTRACT, archive: true },
    headers: { 'X-CSRF-Token': csrf.csrf_token },
  })
  expect(response.status()).toBe(409)
  const body = (await response.json()) as { error: { code: string; action: { type: string } | null } }
  expect(body.error.code).toBe('NO_MODEL')
  expect(body.error.action?.type).toBe('open_settings')
})

test('整页刷新：按 URL 里的任务号恢复同一次结果，条目数与过程层都与刷新前一致', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await login(page, MODEL_URL)
  await runCheck(page)

  // 核对完成后 URL 记着本次任务号（`router.replace`，不新增历史记录）
  await expect(page).toHaveURL(/[?&]task_id=T-/)

  const headlineBefore = await page.getByTestId('verdict-headline').innerText()
  const cardsBefore = await page.getByTestId('finding-card').count()
  const processBefore = await page.getByTestId('process-layer').count()
  expect(cardsBefore).toBeGreaterThan(0)

  // 刷新不能重新发起核对（否则等于再花一次模型额度）
  const checkPosts: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('/api/checks')) checkPosts.push(req.url())
  })

  await page.reload()

  await expect(page.getByTestId('verdict-headline')).toHaveText(headlineBefore)
  await expect(page.getByTestId('finding-card')).toHaveCount(cardsBefore)
  await expect(page.getByTestId('process-layer')).toHaveCount(processBefore)
  expect(checkPosts).toHaveLength(0)

  // 第二层仍默认折叠；追问已处理过，刷新后不再挡住结果；问答入口还在
  await expect(page.getByTestId('statute-fold').first().locator('.fold-text')).toBeHidden()
  await expect(page.getByTestId('ask-panel')).toHaveCount(0)
  await expect(page.getByTestId('qa-panel')).toBeVisible()

  // 过程开关由服务端决定：打开后刷新，第三层照样出现，条目数不变
  await page.getByRole('menuitem', { name: '设置' }).click()
  await setQueryPath(page, true)
  await page.getByRole('menuitem', { name: '合同核对' }).click()
  await expect(page.getByTestId('process-layer')).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('process-layer')).toBeVisible()
  await expect(page.getByTestId('verdict-headline')).toHaveText(headlineBefore)
  await expect(page.getByTestId('finding-card')).toHaveCount(cardsBefore)

  // 复位开关，避免影响下一个用例（它是全局设置，服务端保存）
  await page.getByRole('menuitem', { name: '设置' }).click()
  await setQueryPath(page, false)
})

test('URL 里的任务号读不到：清掉 query 并提示「该结果不可访问或已删除」', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await login(page, MODEL_URL)

  await page.goto(`${MODEL_URL}/check?task_id=T-NOT-EXIST`)

  await expect(page.getByTestId('restore-notice')).toContainText('该结果不可访问或已删除')
  await expect(page).toHaveURL(/\/check$/)
  await expect(page.getByTestId('result-placeholder')).toBeVisible()
  await expect(page.getByTestId('check-form')).toBeVisible()
})
