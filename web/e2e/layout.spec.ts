/**
 * 布局防回归（E2E）：两条在 jsdom 里测不出来的缺陷。
 *
 * jsdom 不算布局、不跑 CSS 级联，所以下面这两类错误在 `web/tests` 里永远是绿的：
 * 1. **焦点环被祖先裁掉** —— `:focus-visible` 的 `outline` 画在元素盒外，`.el-card`
 *    自带 `overflow: hidden`，外扩的部分被裁掉，计算样式里 outline 还在，屏幕上却没有。
 *    只能靠真实浏览器的计算样式来判。
 * 2. **旋转箭头把容器撑出横向滚动条** —— `rotate(45deg)` 后外接矩形是 √2 倍，
 *    箭头贴着右边缘就会让 `.el-card__body`（Element Plus 2.14 自带 `overflow: auto`）
 *    出现 2px 滚动条。只能靠真实浏览器的 `scrollWidth / clientWidth` 来判。
 *
 * 两条都不是「看起来丑」的问题：前者是键盘用户失去焦点位置，后者是卡片底部凭空多一条
 * 滚动条，点它还会横向抖动。所以用 E2E 钉住，改样式时有人踩雷能立刻红。
 */

import { expect, test, type Page } from '@playwright/test'

import { MODEL_URL, dismissOnboarding, ensureAdmin, signIn } from './support'

/**
 * 用**真实 Tab 键**把焦点送到 `selector`，返回按了几次。
 *
 * 为什么不用 `locator.focus()`：脚本聚焦（`el.focus()`）不保证进入 `:focus-visible`，
 * Chromium 会看「上一次交互模态」，同一段代码在不同机器/不同起始状态下时灵时不灵 ——
 * 这种用例红绿随机，等于没有。真实 Tab 一定置位键盘模态，也正是用户实际走的那条路。
 *
 * 不先把焦点归零也能用：Tab 在页内循环，焦点从哪开始只是差几次按键。
 */
async function tabTo(page: Page, selector: string, limit = 120): Promise<number> {
  for (let presses = 1; presses <= limit; presses += 1) {
    await page.keyboard.press('Tab')
    const landed = await page.evaluate(
      (target) => document.activeElement?.matches(target) ?? false,
      selector,
    )
    if (landed) return presses
  }
  throw new Error(`连按 ${limit} 次 Tab 仍未落到 ${selector}，选中器或页面结构可能变了`)
}

/** 展开页面上所有还闭着的折叠块（`<details>` 的 `open` 为空即收起）。 */
async function expandAll(page: Page, selector: string): Promise<void> {
  const summaries = page.locator(selector)
  const count = await summaries.count()
  for (let index = 0; index < count; index += 1) {
    const summary = summaries.nth(index)
    const details = summary.locator('xpath=..')
    if (await details.evaluate((el) => (el as HTMLDetailsElement).open)) continue
    await summary.click()
  }
}

/**
 * 量出「容器自己产生横向滚动」的元素。
 *
 * 只看 `scrollWidth > clientWidth`：这正是浏览器画横向滚动条的判据，
 * 也是 `overflow: auto` 与内容宽度共同作用的结果，不依赖具体是谁撑宽的。
 * 子元素合计比容器宽但容器 `overflow: visible` 时不会命中 —— 那种情况不产生滚动条，
 * 不属于本条缺陷。
 */
async function horizontalOverflows(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const suspects = 'details.settings-fold, details.fold-box, .el-card__body'
    const bad: string[] = []
    document.querySelectorAll(suspects).forEach((node) => {
      const box = node as HTMLElement
      const delta = box.scrollWidth - box.clientWidth
      if (delta > 0) {
        const tag = box.tagName.toLowerCase()
        bad.push(`${tag}.${box.className} 横向溢出 ${delta}px`)
      }
    })
    return bad
  })
}

/** 连续两次采样一致才认为布局稳定（图表是展开后才挂载的，别把中间态当结论）。 */
async function settledOverflows(page: Page): Promise<string[]> {
  let sample = await horizontalOverflows(page)
  for (let round = 0; round < 10; round += 1) {
    await page.waitForTimeout(100)
    const next = await horizontalOverflows(page)
    if (next.join('\n') === sample.join('\n')) return next
    sample = next
  }
  return sample
}

test('设置页折叠标题用 Tab 聚焦后，焦点环以内嵌阴影呈现', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await signIn(page, MODEL_URL)
  // 引导弹窗是模态遮罩：不关掉的话 Tab 会被圈在 dialog 里，走不到页面内容
  await dismissOnboarding(page)
  await page.goto(`${MODEL_URL}/settings`)

  const summary = page.locator('.settings-fold-title')
  await expect(summary).toBeVisible()

  await tabTo(page, '.settings-fold-title')

  const ring = await summary.evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      active: document.activeElement === el,
      focusVisible: el.matches(':focus-visible'),
      boxShadow: style.boxShadow,
      outlineStyle: style.outlineStyle,
    }
  })

  // 先确认「焦点确实在这个标题上，且判定为键盘焦点」—— 否则下面两条只是空转
  expect(ring.active, '焦点应落在「数据与隐私」标题上').toBe(true)
  expect(ring.focusVisible, '键盘聚焦应命中 :focus-visible').toBe(true)

  /**
   * 焦点环必须是**内嵌阴影**：inset 画在元素盒内，任何祖先的 `overflow: hidden`
   * 都裁不到它。退回 `outline` 就会被 `.el-card` 裁掉（这正是修复前的缺陷），
   * 计算样式里 outline 照样存在，所以先钉 `outlineStyle === 'none'` ——
   * 这条失败时的报错直接点名「用 outline 画环」，比只报 box-shadow 更接近病因。
   */
  expect(ring.outlineStyle, '不能用 outline 画焦点环（会被卡片裁掉）').toBe('none')
  expect(ring.boxShadow, '焦点环应是 inset 阴影').toContain('inset')
})

test('设置页与历史页的折叠容器没有内部横向滚动', async ({ page, request }) => {
  await ensureAdmin(request, MODEL_URL)
  await signIn(page, MODEL_URL)
  await dismissOnboarding(page)

  // 两页都量完再断言：一个页面先坏掉时，另一页的结论照样进报告（不至于报一条藏一条）
  const problems: string[] = []

  for (const path of ['/settings', '/history']) {
    await page.goto(`${MODEL_URL}${path}`)

    // 展开所有折叠：收起时 `details` 里的内容不参与布局，只有全开才量得到真实宽度。
    // 历史页即使一条记录都没有，页面底部的「统计与趋势」卡片也常驻一个 fold，
    // 所以这里不依赖先前用例是否留下过核对记录。
    const selector = '.settings-fold-title, .fold-box-summary'
    await expect(page.locator(selector).first()).toBeVisible()
    await expandAll(page, selector)

    // 字体晚到会改变宽度；等字体就绪再量，避免把加载中的瞬时宽度当成缺陷
    await page.evaluate(() => document.fonts.ready.then(() => true))

    const overflows = await settledOverflows(page)
    if (overflows.length > 0) problems.push(`${path} → ${overflows.join('；')}`)
  }

  expect(
    problems,
    '折叠容器出现内部横向滚动：多半是箭头 rotate(45deg) 后的外接矩形把容器撑宽了',
  ).toEqual([])
})
