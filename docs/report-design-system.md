# 报告界面设计系统：Editorial Enterprise

适用：`solution-docs`（门户 + 六卷文档 + 5 张图示）与 `system-logic`（全系统逻辑反演报告 + 4 张图示）。这是离线、自包含、无脚本的静态报告主题，不引入 Web 框架、外链字体、图片或在线资源。

## 为什么改版

旧界面用深蓝/紫色渐变英雄区、径向光晕、较大的圆角与阴影、满屏胶囊徽标、KPI 卡片墙来强调“成品感”。读起来更像营销/演示模板，而不是持久可读的架构证据报告：主标题抢过内容、色彩噪声压过数据、长表和高信息密度页面在移动端难以阅读。

## 设计方向比较

| 方向 | 优点 | 局限 |
|---|---|---|
| 深色仪表盘风（旧版） | 第一眼有冲击力、数字突出 | 渐变/光晕/大圆角装饰感强，阅读疲劳；打印与长文不友好 |
| 企业应用工作台风 | 密度高、控件明确，适合操作型页面 | 报告是阅读/评审工件，不需要一套伪应用导航与操作按钮 |
| 编辑式企业报告风（采用） | 白纸/暖灰纸面、清晰字阶、发丝分隔、克制语义色；适合长文、密集表格与打印 | 视觉冲击较弱，需依靠信息层级而非装饰 |

采用第三条路线，命名为 **Editorial Enterprise**：像一份严肃的架构评审/年度报告，而不是一个营销落地页或控制台。

## 设计原则

1. **内容是主角**：封面就是报告第一页，白纸/暖纸面、墨色标题与单一切实强调色；取消渐变、光晕、巨型圆角与投影。
2. **层级靠字阶与分隔线**：主标题用衬线（中文宋体/英文 Palatino 回退），正文用系统中文字体；章节标题/小节标题/正文/元信息四层。2–3 个 1px 规则线胜过卡片阴影堆叠。
3. **色彩只表含义**：石油蓝绿 `#0f5b5f` 作为唯一交互/选中强调；赭石 `#8f621b`、赤陶 `#9e4033`、苔绿 `#27684a` 等只用于 warning/red/green 语义和图示分类，徽标为小面积矩形而非满屏胶囊。
4. **紧凑表格、等宽证据**：表头浅纸底 + 加粗底边，行间发丝线，数字右对齐等宽；对象名/ID/哈希用等宽字体与细边框小底块，便于扫读与复制。
5. **安静的状态呈现**：结论/覆盖/缺口用左侧 3px 语义色条 + 平铺说明，不用大面积彩色块；覆盖进度为 6px 平线轨道，不使用渐变或发光。
6. **移动端真实可读**：390px 视口不出现横向溢出；宽表/宽图保留最小可读宽度并在容器内横向滚动，给出“左右滑动查看完整表格/图表 →”提示；窄屏顶部栏不固定、不占屏。
7. **可访问、可打印**：保留 skip link 与 `:focus-visible` 焦点外框、尊重 `prefers-reduced-motion`；打印时白底黑字、隐藏导航与提示、图表去最小宽度、章节避免分页拆分，封面不再打印成深色海报。

## 设计令牌

| 类别 | 令牌 | 值 / 说明 |
|---|---|---|
| 墨色 | `--ink` / `--ink-2` / `--muted` / `--faint` | `#172126` / `#354540` / `#66736d` / `#8d9791` |
| 纸面 | `--bg` / `--card` / `--card-2` | `#f3f1eb` / `#fffefb` / `#f8f6f0` |
| 分隔线 | `--line` / `--line-2` / `--line-strong` | `#dcd8ce` / `#ece8de` / `#c7c1b4` |
| 强调 | `--brand` / `--brand-soft` | `#0f5b5f` / `#e9f0ed` |
| 语义 | green / amber / red | `#27684a` / `#8f621b` / `#9e4033`（配套低饱和浅底） |
| 圆角/阴影 | `--radius` / `--shadow` | `8px`(按钮/卡片 3–6px) / `none` |
| 字体 | 标题 `--serif`；正文 `--sans`；证据 `--mono` | 仅系统回退栈；无网络字体 |

## 实现结构

- `.agents/sap/toolkit/lib/report-theme.mjs`：导出 `REPORT_PALETTE`、`REPORT_SERIF`、`REPORT_SANS`、`REPORT_THEME_CSS`；主题样式作为**覆盖层追加在基础 `DOC_CSS` 之后**（`doc-css.mjs` 导出合并结果），统一约束 `solution-docs` 的门户、六卷与图表容器，兼容既有 DOM 契约与打印/移动规则。
- `.agents/sap/toolkit/lib/system-logic-css.mjs`：独立的 `LOGIC_CSS`，与 `report-theme` 共用纸面/墨色/强调色与字体策略；重写顶部栏、封面、结论条、KPI 指标带、章节、表格、矩阵、链、图块、缺口、代码块与页脚；含移动端表格/图表提示与打印规则。
- `.agents/sap/toolkit/lib/doc-diagrams.mjs`：5 张 `solution-docs` SVG 的色板迁移到同一纸面/石油蓝绿/赭石/灰紫/苔绿体系；不再使用高饱和蓝紫。
- `.agents/sap/toolkit/lib/system-logic-svg.mjs`：4 张逻辑图用纸面背景、发丝线、克制的分类色与衬线标题；与 HTML 主题一致。
- `.agents/sap/toolkit/lib/system-logic-render.mjs`：顶部栏与目录去装饰化文案；宽表（≥5 列）与包矩阵输出 `.lg-scroll-hint`；SVG 图标题/说明保留在图表内。
- 未改变：Markdown/JSON 数据模型、图算法、XSS 转义、8 文件输出契约、旧 `DOC_CSS` 基础规则（保留以覆盖现存组件及测试依赖）。

## 布局与响应式要点

- 桌面：1360px 画布；左目录 240–248px（sticky，带顶部栏锚点偏移）；封面白纸 + 3px 顶线；内容区 1 列平铺。
- 指标：`solution-docs` KPI 为连成一条的指标带（按 6 列等宽分隔，移动端 2 列）；`system-logic` KPI 为 6 列白纸指标带，移动端 2 列。
- 移动（≤820px）：顶部栏静态并只保留状态；`system-logic` 目录平铺为两列链接；表格保持列宽并在容器内横向滚动；图表保持可平移宽度；页面 `scrollWidth === innerWidth`。
- 锚点：粘性顶栏下 `.doc-section`/`.block-heading`/`.lg-section` 有 scroll-margin，跳转标题不被遮挡。
- 打印：主题覆盖层把旧深色英雄区打印规则改为白底报告页眉；隐藏导航/提示；表格/图块去最小宽度；`print-color-adjust` 保留语义色条。

## 验证

- `tests/report-theme.test.mjs`：主题令牌/无渐变/无外链、DOC_CSS 追加顺序、打印与移动规则、system-logic 渲染生效、SVG 调色板新旧色检查。
- `tests/system-logic.test.mjs` 9 项、`tests/solution-docs.test.mjs` 13 项与全套契约回归通过。
- 实机报告用新主题重生成到 `tmp/stage10-live/` 与 `tmp/stage9-test-profile/`（仅 tmp）；桌面 1440px 与真实移动 390px Chrome QA 无控制台/请求错误，页面无横向溢出。

## 边界与后续

- 本次设计主题优先覆盖文档中心与全系统逻辑报告两个主要 HTML 产出；其余 M1–M4 单功能分析报告仍使用既有 `report-render` 模板，未在本次范围内整体迁移。若需要全包统一，可按 `report-theme` 的令牌/原则为 `report-render` 与专用渲染器逐类迁移并保留原语义。
- 仍为纯静态 HTML/CSS/SVG：无交互式筛选、在线编辑、服务端或多语言；不改变任何快照、证据、SAP 只读边界或结论口径。

## 阅读驾驶舱升级（Stage13）

在 Editorial Enterprise 的克制基调上，针对「像 sc4sap 一样有信息密度、图表和流程感，但更适合阅读」进一步升级；不触犯离线无脚本、无外链、无渐变与 XSS 约束。

### 设计权衡

- **结论先行，先给读者一个停靠点**：`system-logic` 首屏改为双栏封面：左侧是一句话范围 + 关键元数据；右侧是四枚覆盖环图（自定义节点有边覆盖、入口可达自定义、直接证据边、读写语义已知）。紧随其后的“证据覆盖结论”与 6 个关键数字、3 条数据驱动的关键发现，让读者先知道「结论是什么、卡在哪里」。
- **给眼睛路径，不让它面对白纸**：`solution-docs` 门户与六卷首屏新增“本卷速览”面板——完整度环图、章节/内容块/表格/图表数量与各章节内容密度柱图；每个章节头标注「N 块 · N 表 · N 图」；`system-logic` 的入口漏斗、包规模排行、数据排行和分层柱图替代纯段落。
- **把细节交给渐进披露**：口径/来源、完整包统计表、包依赖矩阵、全部入口清单、info 级限制、证据来源等放进 `<details>`；可见区域保持短，完整数据仍可展开、搜索、打印。
- **适度生动但保持专业**：只用 CSS `@keyframes`/transition：环图绘制、条形生长、卡片与章节淡入、悬停边框；SVG 图表内部有柱形/节点入场。全部提供 `prefers-reduced-motion:reduce` 降级与 `@media print` 静态终态。
- **Markdown 与 HTML 同一套信息节奏**：HTML 中的首屏环图/漏斗/关键发现对应 Markdown 的 KPI 表、ASCII 进度条、关键发现列表、阅读路线表、Mermaid 拓扑/代表链/阅读流与 `<details>` 完整清单；不复刻无法表达的 CSS 动效。

### 实现结构（Stage13）

- `report-cockpit-css.mjs` 导出 `REPORT_COCKPIT_CSS`，追加到 `REPORT_THEME_CSS`：`.hero` 双栏驾驶舱、`.cockpit-ring-*`、`.cockpit-bars`、`.hero-meta-fold`、`.boundary-fold`、`.sec-meta`、更紧凑的排版与响应/打印规则。
- `doc-kit.mjs` 的 `renderDocumentHtml` 新增驾驶舱、折叠口径与章节 meta；`renderDocumentMarkdown` 重排为「先看结论 → 关键指标 → 本卷速览（含 Mermaid 阅读流）→ 目录 → 各卷正文」，保留原有标题、交叉链接与指纹契约。
- `system-logic-render.mjs` HTML 改为「双栏封面+覆盖环图 → 覆盖结论 → 6 个关键数字 → 3 条关键发现 → 8 节（按需折叠）」；Markdown 改为「30 秒看懂 → 覆盖仪表 → 关键发现 → 阅读路线 → 8 节（Mermaid/ASCII/折叠明细）」。
- `system-logic-css.mjs` 追加 Stage13 紧凑布局、驾驶舱、环图、漏斗、排行条、折叠、动效与移动打印规则；`system-logic-svg.mjs` 为柱形/节点加入轻量入场动画与静态打印降级。
- 移动端：`system-logic` 将目录收进 `<details class="lg-toc-m">`，先展示结论与首屏；`solution-docs` 保留既有目录折叠，并将驾驶舱在窄屏纵向堆叠。
- `tests/reading-experience.test.mjs` 固定新增契约；同时修正 `doc-kit` 文档 KPI 表头并保留全部既有 176 项测试。

### 范围与诚实边界

- 本次“阅读驾驶舱”直接覆盖 `solution-docs`（门户/六卷/5 SVG）与 `system-logic`（报告/4 SVG）及 `tmp/feature-showcase/` 示例中心。其余单功能报告继续沿用各自既有 HTML 模板，示例中心明确标注“既有单功能模板”，未在本次统一迁移。
- 图表与结论均由快照确定性计算；环图颜色只表示覆盖高低或语义，不代表质量评分；CSS 动效不改变信息、不依赖脚本，不加载字体/图片/在线资源。
