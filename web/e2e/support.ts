/**
 * E2E 公共前置（各 spec 共用，避免同一份「登录配方」散落多份）。
 *
 * 放在这里的东西必须满足一条：**改了会同时影响所有用例**。
 * 所以只收登录/初始化这类跨用例的骨架，场景断言仍留在各自的 spec 里。
 *
 * 关键约束（改动时逐条读）：
 * - `playwright.config.ts` 拉起两个后端：`8021` 有占位 Key + 打桩模型；`8022` 无 Key。
 * - 内存会话：整页 `goto` 会清掉内存会话，跨页操作能用 SPA 内跳转就别整页刷新。
 * - `DISCLAIMER_ACK` 必须与 `web/src/components/DisclaimerNotice.vue` 的
 *   `ACK_KEY` / `ACK_VERSION` 逐字一致；版本号一改，这里不同步 → 每条用例首次导航
 *   都会弹免责 dialog，遮住所有点击。
 */

import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const MODEL_URL = 'http://127.0.0.1:8021'
export const NO_MODEL_URL = 'http://127.0.0.1:8022'
export const PASSWORD = 'e2e-pass-123'

/** 免责提示的「已读」标记，取值见 `DisclaimerNotice.vue` 的 `ACK_KEY` / `ACK_VERSION`。 */
export const DISCLAIMER_ACK = { key: 'mla.disclaimer.acknowledged', version: '1.1.0' } as const

/** 首次初始化管理员；重复运行时 409 视为已初始化（每次运行都换临时运行目录）。 */
export async function ensureAdmin(request: APIRequestContext, base: string): Promise<void> {
  const response = await request.post(`${base}/api/setup/admin`, {
    data: {
      username: 'admin',
      password: PASSWORD,
      confirm_password: PASSWORD,
      enterprise_name: 'E2E 企业',
    },
  })
  expect([201, 409]).toContain(response.status())
}

/**
 * 在页面首次导航前把「已读免责」写进 localStorage。
 *
 * 时机很关键：`addInitScript` 只对**之后**的导航生效，所以必须在 `page.goto` 之前调用；
 * 每个新上下文里它就是首次加载时的初始状态，与真人点过「我知道了」的效果相同
 * （不阻断任何操作，也不改组件行为）。
 */
export async function acknowledgeDisclaimer(page: Page): Promise<void> {
  await page.addInitScript(
    (marker: { key: string; version: string }) => {
      window.localStorage.setItem(marker.key, marker.version)
    },
    { ...DISCLAIMER_ACK },
  )
}

/** 已经停在登录页：填账号口令 → 登录 → 等到核对页路由。
 *
 * 注意：Element Plus 的 `el-input` 把透传属性绑定到原生 `<input>` 上，
 * 所以 `getByTestId('login-username')` 命中的就是输入框本身，不能再 `.locator('input')`。
 */
export async function submitLogin(page: Page): Promise<void> {
  await page.getByTestId('login-username').fill('admin')
  await page.getByTestId('login-password').fill(PASSWORD)
  await page.getByTestId('login-submit').click()
  await page.waitForURL((url) => url.pathname === '/check')
}

/** 走真实登录页：预置「已读免责」→ 打开 `/login` → 登录 → 等到核对页路由。 */
export async function signIn(page: Page, base: string): Promise<void> {
  await acknowledgeDisclaimer(page)
  await page.goto(`${base}/login`)
  await submitLogin(page)
}

/** 首次登录会弹「开始之前」引导（未确认前每次登录都弹）：先确认掉再操作页面。
 *
 * 不确认的话它是模态遮罩，键盘 Tab 会被圈在 dialog 里，永远走不到页面内容。
 */
export async function dismissOnboarding(page: Page): Promise<void> {
  const confirm = page.getByRole('button', { name: '我知道了' })
  try {
    await confirm.waitFor({ state: 'visible', timeout: 3_000 })
  } catch {
    return
  }
  await confirm.click()
  await confirm.waitFor({ state: 'hidden' })
}
