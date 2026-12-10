# 007 · 前端视觉重构（法律编辑风）

> 状态：已定稿；本文件是后续 8 个批次（批次 2—9）的唯一视觉真源。
> 设计稿：`design/mockups/`（D1 / R1 / R2 / I1 / I2 / L1 / S1）。图中文字为乱码占位，只取气质与层级；落地以本文色值、字号、间距为准。

## 1. 设计来源与风格名

- 来源：`design/mockups/index.html` 与 6 张定稿图；图标来源 `design/mockups/app.ico`、`icon-16~1024.png`（批次 9 才替换）。
- 风格名：**法律编辑风（纸面排版）**。
- 一句话：像一本排印考究的法律文书——暖米纸面、近黑正文、衬线标题，层级靠字号、字重、细线与留白，不靠色块和卡片。
- 关键词：克制、纸感、编辑排版、纵向节奏、单色强调（深红只做标记）。

## 2. 设计语言（8 条，已确认）

| # | 项 | 规格 |
|---|---|---|
| 1 | 底色 | `#f7f3ec` 暖米纸张感；面板底 `#faf7f2` |
| 2 | 分隔线 | `#e5ddd2` / `#ddd3c6`，1px 暖灰；**所有区块靠线切分** |
| 3 | 文字 | 主文字 `#1c1a17` 近黑；次要文字 `#8a8178` 暖灰 |
| 4 | 强调色 | `#8b1a1a` 深红，**仅用于**结论圆点、进度线、章节数字 |
| 5 | 徽标 | 浅绿 `#eaf1e7` + 深绿 `#3e6044`；浅红 `#f6e3df` + 深红 `#8b1a1a` |
| 6 | 主按钮 | `#1a1a1a` 白字，圆角 4px，无阴影 |
| 7 | 圆角/阴影 | 卡片 0、控件 4px、徽标 2px；阴影全部 `none` |
| 8 | 字体/布局 | 标题与正文用衬线栈（正文 16px 起）；12—14px 小字、导航、表格用无衬线；左侧 236px 窄导航 + 内容区 `max-width: 1100px` 居中 |

补充约定：
- 正文行高偏松（16/30），标题行高紧（24/36、32/44、40/52）。
- 面板之间只隔 1px 线或 32px 留白，禁止"白卡浮在灰底上"的旧范式。
- 动效只做 120—160ms 的颜色/边框过渡，不做位移与缩放。

## 3. Token 表（`web/src/styles/tokens.css` 的 `:root`）

保留现有变量名 `--mla-sidebar-width`、`--mla-border`、`--mla-text-muted`、`--mla-block-gap`，不做无意义改名。

```css
/* 颜色 */
--mla-bg-page: #f7f3ec;
--mla-bg-surface: #faf7f2;
--mla-bg-subtle: #f3eee6;
--mla-bg-selected: #efe8de;
--mla-text-primary: #1c1a17;
--mla-text-muted: #8a8178;
--mla-text-placeholder: #a39a90;
--mla-text-disabled: #b8afa5;
--mla-border: #e5ddd2;
--mla-border-strong: #ddd3c6;
--mla-border-subtle: #ece5db;
--mla-border-hover: #c8bbaa;
--mla-accent: #8b1a1a;
--mla-accent-hover: #6f1414;
--mla-accent-soft: #f6e3df;
--mla-success: #3e6044;
--mla-success-soft: #eaf1e7;
--mla-warning: #7a5a2e;
--mla-warning-soft: #f3ecdf;
--mla-info: #6f675f;
--mla-info-soft: #f0ece6;
--mla-button-bg: #1a1a1a;
--mla-button-bg-hover: #332f2b;
--mla-button-bg-active: #000000;
--mla-button-text: #ffffff;
--mla-focus: #1c1a17;
--mla-overlay: rgba(28, 26, 23, 0.32);

/* 字体 */
--mla-font-serif: "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif;
--mla-font-sans: "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Segoe UI", Arial, sans-serif;
--mla-font-mono: Consolas, "Courier New", monospace;

/* 布局 */
--mla-sidebar-width: 236px;
--mla-content-max: 1100px;
--mla-form-max: 560px;
--mla-block-gap: 32px;

/* 字号/行高 */
--mla-font-size-caption: 12px;  --mla-line-height-caption: 20px;
--mla-font-size-nav: 13px;      /* 表头与元信息用；侧栏菜单项用 --mla-font-size-small(14px) */
--mla-line-height-nav: 22px;
--mla-font-size-small: 14px;    --mla-line-height-small: 24px;
--mla-font-size-body: 16px;     --mla-line-height-body: 30px;
--mla-font-size-section: 20px;  --mla-line-height-section: 30px;
--mla-font-size-page: 24px;     --mla-line-height-page: 36px;
--mla-font-size-verdict: 32px;  --mla-line-height-verdict: 44px;
--mla-font-size-hero: 40px;     --mla-line-height-hero: 52px;
--mla-font-size-fold-number: 32px; --mla-line-height-fold-number: 40px;
--mla-weight-regular: 400; --mla-weight-medium: 500; --mla-weight-semibold: 600;

/* 间距 */
--mla-space-1: 4px; --mla-space-2: 8px; --mla-space-3: 12px; --mla-space-4: 16px;
--mla-space-5: 24px; --mla-space-6: 32px; --mla-space-7: 48px; --mla-space-8: 64px;

/* 圆角/边框/控件 */
--mla-radius-none: 0; --mla-radius-control: 4px; --mla-radius-badge: 2px;
--mla-border-width: 1px; --mla-shadow: none;
--mla-control-height: 40px; --mla-control-height-small: 32px; --mla-control-height-large: 48px;
--mla-progress-height: 2px; --mla-verdict-dot-size: 16px;
--mla-empty-illustration-width: 152px; --mla-empty-illustration-height: 128px;
```

## 4. Element Plus 覆写矩阵

原则：**改 CSS 变量优先；不用大范围 `!important`；全局覆写不用 `:deep()`**。teleport 到 `body` 的组件（dialog / select 下拉 / tooltip / dropdown）必须全局覆写。

实现细则（批次 1 实测）：Element Plus 按需组件 CSS 是懒加载 chunk，可能晚于全局样式注入，同特异性下会反超。因此组件级覆写统一加 `body` 前缀提高特异性（如 `body .el-card`），仍然不使用 `!important`；`el-card` 的 `--el-card-padding` 之外还要把 `.el-card__body` 的 padding 归零，否则内容会比页头缩进 20px。

### 4.1 全局变量（写进 `:root`）

| 变量组 | 覆写值 |
|---|---|
| 主色 | `--el-color-primary: #1c1a17`；light-3 `#4c4741`、light-5 `#746d65`、light-7 `#b8afa5`、light-8 `#d6cec4`、light-9 `#f0ece6`、dark-2 `#000000` |
| 危险/错误 | danger `#8b1a1a`；light-3 `#aa4b4b`、light-5 `#c48380`、light-7 `#dfb8b4`、light-8 `#ecd3cf`、light-9 `#f6e3df`、dark-2 `#6f1414`；`--el-color-error` 与 light/dark 同 danger |
| 成功 | `#3e6044`；light-3 `#6b8870`、light-5 `#96ac99`、light-7 `#c2d0c1`、light-8 `#dce5d8`、light-9 `#eaf1e7`、dark-2 `#2f4834` |
| 警告 | `#7a5a2e`；light-3 `#9c7c50`、light-5 `#bfa47f`、light-7 `#dac9ab`、light-8 `#e9ddc8`、light-9 `#f3ecdf`、dark-2 `#5e4422` |
| 信息 | `#8a8178`；light-3 `#a39a90`、light-5 `#b8afa5`、light-7 `#d6cec4`、light-8 `#e5ddd2`、light-9 `#f0ece6`、dark-2 `#6f675f` |
| RGB | primary `28, 26, 23`、success `62, 96, 68`、warning `122, 90, 46`、danger/error `139, 26, 26`、info `138, 129, 120` |
| 背景 | `--el-bg-color: #faf7f2`、page `#f7f3ec`、overlay `#faf7f2` |
| 文字 | primary/regular `#1c1a17`、secondary `#8a8178`、placeholder `#a39a90`、disabled `#b8afa5` |
| 边框 | `#ddd3c6`；light `#e5ddd2`、lighter `#ece5db`、extra-light `#f1ebe3`、dark `#c8bbaa`、darker `#b8afa5`、hover `#1c1a17`；`--el-border: 1px solid #ddd3c6` |
| 填充 | `#f0ece6`；light `#f3eee6`、lighter `#f7f3ec`、extra-light `#faf7f2`、dark `#e5ddd2`、darker `#ddd3c6`、blank `#faf7f2` |
| 禁用 | bg `#f0ece6`、text `#b8afa5`、border `#e5ddd2` |
| 阴影 | 四档全部 `none` |
| 圆角 | base 4px、small 2px、round 4px |
| 字体/字号 | `--el-font-family: var(--mla-font-sans)`；20/18/16/14/13/12px |
| 控件高度 | large 48、默认 40、small 32 |

### 4.2 组件级规则

| 组件 | 规则 |
|---|---|
| 按钮 | 主按钮近黑底白字、hover `#332f2b`、active 纯黑；默认按钮透明底 + 暖灰 1px 边；text 按钮透明、hover 浅米；全部无阴影、4px 圆角 |
| 卡片 | `el-card` 去卡片化：透明底、无边框、0 圆角、无阴影、padding 0 |
| 输入 | 暖米底、1px `#ddd3c6` 内描边、focus 近黑内描边、圆角 2px |
| 徽标 | `el-tag` 圆角 2px、高 24px、左右 8px |
| 对话框 | 暖米底、1px `#ddd3c6` 边、4px 圆角、无阴影；header/footer 1px 细线；body 衬线 16/30 |
| 表格 | 透明底、暖灰线、表头透明；行 hover 浅米；去掉固定列投影与内层 `::before` 底线 |
| 下拉/气泡 | 暖米底 + 1px 边 + 无阴影（全局，覆盖 teleport） |
| 提示 alert | 透明底、左侧 2px 语义色线、无图标底色；标题近黑、说明暖灰 |
| 菜单 | 透明底、无右边框；分组标题 12/20 暖灰；项 13/22 无衬线；active 近黑字 + 2px 近黑左边线 |
| 焦点 | `:focus-visible` 2px 近黑 outline，offset 2px，不允许移除 |

## 5. 九批计划

| 批次 | 范围 | 一句话摘要 |
|---|---|---|
| 1 | token + EP 覆写 + 应用外壳 | 建 token 与全局覆写，重做侧栏/页头/提示/弹窗，重排内容区节奏 |
| 2 | 结果页 ★ | 结论、发现卡、折叠依据、法条、缺项、过程层、追问、问答全部按 D1/R1/R2 重排 |
| 3 | 核对输入页 | CheckView 空态、核对中、结果嵌入按 I1/I2 重构 |
| 4 | 登录 + 首次向导 | L1 / S1，步骤条改为自绘 1—2—3 |
| 5 | 历史列表 + 详情 | 列表、详情与 TrendChart canvas 换色 |
| 6 | 企业档案 + 合同管理 | 两页去卡片化，表格与表单统一纸面规格 |
| 7 | 设置页 | 设置分区、Key 表单与危险区按编辑风重排 |
| 8 | 管理端 5 页 | 只审计，可能零改动；确认全局覆写未破坏 |
| 9 | 图标 | favicon、网页 logo、exe icon（改 `mla.spec`） |

## 6. 验收门禁

### G 门禁（每批都跑，贴最后一次输出）

```powershell
cd D:\workspace\work\github\guardrailed-legal-agent
$env:PYTHONIOENCODING="utf-8"; [Console]::OutputEncoding=[Text.Encoding]::UTF8
$env:NO_COLOR="1"
python scripts/check_ui_text.py
npm --prefix web run typecheck
npm --prefix web run test -- --run
npm --prefix web run build
npm --prefix web run test:e2e
```

通过判据：
- `check_ui_text.py` 退出码 0
- typecheck / build 退出码 0
- Vitest **97 passed**
- Playwright **9 passed**（2026-12-10 起：业务 7 条 + 布局防回归 2 条）
- `git diff --stat -- web/package.json web/package-lock.json` 为空（不新增依赖）
- 没有删除任何 `data-testid`

### V 门禁（视觉，每批）

1. 在 1366×900、1440×900、1920×1080 三档视口打开涉及页面。
2. 三档均无横向滚动：`document.documentElement.scrollWidth <= window.innerWidth`。
3. 1440 下侧栏计算宽度 236px、内容区最大宽 1100px 居中。
4. `body` 计算背景 `rgb(247, 243, 236)`、主文字 `rgb(28, 26, 23)`。
5. 主按钮计算样式 `#1a1a1a`、白字、4px 圆角、无阴影。
6. `.el-card.page-card` 不再有白底 / 默认四边框 / 阴影。
7. Tab 键有可见 2px focus outline。
8. 前后截图存 `_tmp_visual/<批次>/`（`.gitignore` 已排除 `_tmp*`）。

### 本地验收注意事项

`src/mla/api/static/` 是 gitignore 的打包副本，`resolve_static_dir()` 的查找顺序里它优先于 `web/dist`。
因此本地跑 E2E / 截图前必须二选一：

- 先把 `web/dist` 同步到 `src/mla/api/static/`，或
- 设 `MLA_STATIC_DIR=<仓库>/web/dist` 让服务直接用新构建

否则会对着旧产物验收，得出"改了没效果"或"测试意外通过"的错误结论。

## 7. 关键决策

1. **保留现有 DOM 顺序与折叠行为，只套样式。** 13 个页面与测试都依赖现有结构与 `data-testid`；先换皮，不换骨。
2. **不新增顶部用户菜单。** 用户名与退出仍在侧栏底部；D1 右上角的小方块不做。
3. **保留注册 / 忘记密码。** L1 只表现登录，但现有"注册"页签与命令式找回是产品约定，不删。
4. **大号数字折叠只用于两处：**"依据事实 / 类案参照"与历史趋势；其余折叠保持现状，避免满屏大数字。
5. **本阶段不引入字体文件。** 只用系统衬线栈（Noto Serif CJK / 思源宋体 / 宋体），保证离线可用与打包体积；字体子集化留待以后。
6. 本阶段不做移动端与深色模式；视口最小支持到 1366×768。
7. 管理端 5 页在批次 1 只审计、不改结构；全局覆写导致的破坏必须在本批修掉。

## 8. 风险清单

| 风险 | 表现 | 缓解 |
|---|---|---|
| EP 按需样式注入顺序 | 组件 CSS 在 `main.ts` 之后注入，可能盖掉 `:root` 变量 | token 与覆写都放在 `main.ts` 显式 import，且加组件级选择器兜底；构建后抽检 |
| teleport 组件漏覆写 | dialog / select 下拉 / tooltip 仍是白底阴影 | 全部用全局选择器（不加 scoped / `:deep()`），逐页打开验证 |
| `.page-card` 形态不一 | `el-card`、`el-alert`、`el-collapse` 共用该类名 | 只对 `.el-card.page-card` 去卡片化，其余保持 |
| 去卡片后内容贴边 | 表单/表格失去内边距，观感拥挤 | 用区块标题 + 1px 线 + 32px 竖向节奏补偿；批次 2/3 再细化 |
| 中文衬线缺失 | 无 Noto/思源时退回宋体，字重单薄 | 字体栈包含 `SimSun`/`STSong`；标题避免用 300 字重 |
| 深红被滥用 | 强调色扩散到按钮/链接，失去"标记"语义 | 深红只允许结论点、进度线、章节数字、危险徽标 |
| 对比度 | 暖灰小字在米底上偏低 | 小字用 `#8a8178`，不使用 `#a39a90`；placeholder 才用更浅色 |
| 管理端回归 | 表格/折叠/日志被全局覆写影响 | 批次 1 逐页截图审计 5 页；批次 8 再复核 |
| 截图基线漂移 | 服务重启后数据不同 | 基线用固定临时 home，截图脚本与视口写死 |
| 文案门禁 | 新 CSS 注释含中文标点被扫 | CSS 注释保持英文/短句，必要时行首 `*`；改完即跑 `check_ui_text.py` |

## 完成记录（2026-12-10）

9 批全部落地，提交从 `80a14fc`（批次 1）到 `f034f13`（批次 8+9）。

| 批次 | 内容 | 提交 |
| --- | --- | --- |
| 1 | 设计 token、Element Plus 覆写、外壳、logo | 80a14fc |
| 2 | 结果页（结论/条款/法条三层、语义三色） | 2d56af0 |
| 3 | 核对输入页（双栏比例、空态插画、进度线） | 56db12f |
| 4 | 登录页与首次向导（居中版心、自绘步骤条） | 4ea84e6 |
| 5 | 历史列表、趋势图（canvas 换 token 色） | 6d145ca |
| 6+7 | 企业、合同、设置 | 88ed77c |
| 8+9 | 管理端审计、exe 图标、规则表列宽 | f034f13 |

### 与设计稿的刻意偏离

- 结果页在 `/check` 页是右栏（约 710px），不是设计稿的全宽单栏；输入与结果同屏是功能取舍。
- 设计稿的编号「1. 3. 4.」是占位乱码，实现按真实 DOM 顺序生成 1./2.。
- 引导步骤条、空态插画、图标均为重新绘制，未从设计稿抠图。
- 待确认徽标用浅琥珀而非设计稿的浅绿，为与「确定冲突」的红构成清晰二级语义。

### 已知取舍

- 不打包中文字体，使用系统宋体栈；小字（12–14px）用无衬线规避发虚。
- 表单标签用 `--mla-text-muted`（#8a8178），对比度约 3.4:1，低于 WCAG AA；这是设计稿的选择。
- 管理端保持朴素，未加插画、大数字或章节标题。
- `.el-card` 自带 `overflow: hidden`，会裁掉子元素的 `outline-offset`；焦点环需用组内 overlay 实现。
- 趋势图 chunk 约 510 kB（ECharts 本体），超过 Vite 500 kB 提示阈值，未做依赖拆分。

### 未做

- 深色模式、移动端适配（规格明确不做）。
- 历史/合同空态仍是 Element Plus 默认插画（只换色）。
- 规则表字段列 220px 只覆盖到 24 字符；更长的 field_id 需加 `show-overflow-tooltip`。

### 验收与修复记录（2026-12-10）

用户反馈三条（侧栏分组标题与菜单项难分辨、设置页找不到 Key 输入、隐私说明需收起）→ pm 两轮验收 → 修复 → 补测试。

| 轮次 | 发现 | 性质 | 处置 |
| --- | --- | --- | --- |
| 用户反馈 1 | 侧栏分组标题与菜单项视觉差异过小，误认为可点 | 可用性 | 分组标题 12px 暖灰 + 字距 + `pointer-events: none` + 组间细线；菜单项 14px 近黑 |
| 用户反馈 2 | 设置页已配置 Key 时输入框被 `v-if` 整块隐藏，只剩「更改 Key」按钮 | 交互缺陷 | 输入框与三个动作按钮常驻，placeholder 提示「已配置，如需更换」 |
| 用户反馈 3 | 隐私说明常开占屏 | 布局 | 改 `<details>` 折叠，默认收起 |
| pm 第一轮 | 折叠标题 Tab 可聚焦但焦点环不可见（`.el-card` 的 `overflow: hidden` 裁掉外扩 outline） | 阻断 | `outline` 改 `box-shadow: inset`；几何审计又发现同类 5 处（历史趋势折叠、结果页证据折叠、表格内按钮、核对页主按钮）一并修复 |
| pm 第二轮 | 折叠卡片内部 2px 横向滚动条 | 阻断 | 根因是箭头 `rotate(45deg)` 后外接矩形宽 1.41 倍，被 `space-between` 顶在右缘时探出约 1.5px；`margin-inline-end: 2px` 让外接矩形回到容器内。对照实验确认（`content:none` 与 `transform:none` 均使溢出归零） |
| 写 E2E 时 | 过程开关在异步初值加载完成前可点，翻转的是组件默认值 | 产品缺陷 | `el-switch` 加原生 `loading`（EP 内部走 `switchDisabled`，点击与键盘都 return） |

### 新增的防回归测试

`web/e2e/layout.spec.ts`（原 7 条 E2E 增至 9 条）：

1. 折叠标题 Tab 聚焦后，焦点环必须是 `inset` 阴影且 `outline-style: none`
2. 设置页与历史页的折叠容器 `clientWidth === scrollWidth`

两条都做了反向验证（改坏修复时对应用例精确报错，还原后全绿）。

### 已知未修

| 问题 | 影响 | 为什么没修 |
| --- | --- | --- |
| `GET /settings/ui` 失败时开关仍可点，显示默认 `false` 可能与服务端相反 | 网络失败场景下误写反值 | 只在加载失败时出现；修它要加失败态禁用 + 重试，属独立增量 |
| 向量检索卡存在「迟到 GET 覆盖」：模型状态加载中保存向量 Key，迟到的响应会把新状态盖回旧快照 | 保存后界面显示「未配置」，刷新恢复 | 需在加载那一两秒内操作，概率低；修法要引入写入序号或等待，风险大于收益 |
| 侧栏整块用 Tab 走不到（`el-menu-item` 均为 `tabindex="-1"`） | 键盘用户无法切页 | 属 ARIA 与键盘导航改动，不在视觉重构范围 |
| 文本按钮的焦点环仍是 Element Plus 灰环，与「2px 近黑」不一致 | 视觉不统一 | 全站统一会改动观感，建议单独立项 |
