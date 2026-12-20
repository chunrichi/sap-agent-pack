# 报告界面设计系统：Editorial Enterprise / Editorial Cockpit

适用范围：`solution-docs`（文档中心门户 + 六卷 + 5 张 SVG）与 `system-logic`（全系统逻辑反演报告 + 4 张 SVG）。两份报告均为离线、自包含、无脚本的静态 HTML；不引入 Web 框架、外链字体、外部图片或在线资源，同时输出内容节奏一致的 Markdown。

## 1. 设计目标

报告服务于评审、交接与排障阅读，而不是营销展示或操作控制台：

1. **先让读者知道结论**：首屏给出结论、关键数字与范围；细节可以向下读、按需展开。
2. **用信息密度替代大片留白**：收紧页边距、侧栏与卡片间距；把相关指标放在同一条带/同一面板里，但不把首屏塞满长段落。
3. **图表服务于判断**：覆盖环图、入口漏斗、分层柱图、跨包拓扑、数据重力、章节密度图都对应可核对的数据；颜色只表示状态或语义，不制造装饰性视觉噪声。
4. **渐进披露**：来源/口径、完整表格、矩阵、全量入口与 info 级限制放入 `<details>`；不删除证据，只调整首次阅读时的可见量。
5. **安静、克制、可信**：暖纸色底 + 墨色正文 + 单一石油蓝绿强调色；无渐变、无发光、无阴影堆叠。
6. **移动端与打印同等重要**：真实 390px 视口不横向溢出；宽表/宽图在容器内滑动并给出提示；打印为白底、展开证据、静态化动效。

## 2. 设计令牌

| 类别 | 令牌 | 值 / 说明 |
|---|---|---|
| 墨色 | `--ink` / `--ink-2` / `--muted` / `--faint` | `#172126` / `#354540` / `#66736d` / `#8d9791` |
| 纸面 | `--bg` / `--card` / `--card-2` | `#f3f1eb` / `#fffefb` / `#f8f6f0` |
| 分隔线 | `--line` / `--line-2` / `--line-strong` | `#dcd8ce` / `#ece8de` / `#c7c1b4` |
| 强调 | `--brand` / `--brand-2` | `#0f5b5f` / `#0c484b` |
| 语义 | green / amber / red | `#27684a` / `#8f621b` / `#9e4033`（配套低饱和浅底） |
| 字体 | `--serif` / `--sans` / `--mono` | 标题衬线（Iowan/Palatino/Songti 回退）；正文系统无衬线；标识符、数字与哈希等宽 |
| 形状 | 圆角 / 阴影 | 控件与卡片 3–6px；无投影，用 1px 发丝线与左侧 3px 语义色条 |

全部字体为系统回退栈；无网络字体与外部图片。

## 3. 信息架构

### 3.1 `system-logic` 全系统逻辑反演

- **双栏封面**：左侧是范围说明、快照/生成信息与精简标签；右侧「证据覆盖速览」面板是四枚覆盖环图（自定义节点有边覆盖、入口可达自定义、直接证据边、读写语义已知），底部汇总 warning / blocker / 未解析入口并链接到缺口章节。
- **结论区**：覆盖结论条（verdict 标签、结论文字、warning/blocker 数量）；6 个关键数字条（节点、关系、入口、入口可达自定义、对象/包循环、数据缺口）；3 张数据驱动「关键发现」卡片（最强跨包关系/最大循环、入口链路与最长链、数据重力 Top 与共享核心），每张带证据跳转。
- **8 个章节**：01 证据覆盖与口径 → 02 对象与包 → 03 跨包依赖与分层 → 04 入口链路与代表链 → 05 数据重力与共享核心 → 06 循环与架构信号 → 07 来源、限制与缺口 → 08 复跑与证据边界。
- **可视化与折叠**：覆盖进度条、入口漏斗（全部→已解析→有出链，旁列入口可达自定义对象比例）、包规模排行条、4 张确定性 SVG（跨包拓扑/入口代表链/计算分层/数据重力）；完整包表、依赖矩阵、全部入口、info 级缺口与来源表放在折叠中。
- **Markdown 同步**：`30 秒看懂`（关键数字 + 覆盖仪表）→ `关键发现` → `阅读路线` → 8 节；含 ASCII 进度条、Mermaid 拓扑/最长代表链、SVG 图片引用与 `<details>` 完整清单。
- **移动端**：目录收进 `<details class="lg-toc-m">`，首屏先展示结论与覆盖环图，不在目录上消耗整屏；宽表/宽图容器内横滑并提示。

### 3.2 `solution-docs` 解决方案文档中心与六卷

- **双栏封面**：左侧文档标题、摘要、关键标签与「开始阅读 / Markdown 版」入口；右侧「本卷速览」面板含完整度环图（检查项数）、4 个统计（章节/内容块/表格/图表）与各章节内容密度柱图（悬停显示章节名与表/图数量）。
- **折叠元数据**：快照来源、版本与指纹放入 `<details class="hero-meta-fold">`；边界声明作为可展开的 `boundary-fold` 置于 KPI 前，合成样例保留显式 `banner--synthetic` 声明。
- **KPI 指标带与章节**：一条紧凑 KPI 带；每个章节头带「N 块 · N 表 · N 图」meta；卡片、表格、图示、时间线与正文按同一间距节奏排列。
- **Markdown 同步**：`先看结论`（摘要 + 指标表）→ `本卷速览`（章节结构表 + Mermaid 阅读流）→ `目录` → 各卷正文；保留标题、交叉链接、快照指纹与合成/边界声明。
- **移动端**：目录为折叠 `<details class="toc-mobile">`；封面与驾驶舱纵向堆叠，KPI 两列；原有宽表在容器内横滑并提示。

## 4. 交互、动效与降级

- **无脚本**：全部交互仅为原生 `<details>`；HTML 不包含 `<script>`，不请求外部资源。
- **轻量 CSS 动效**：覆盖环 `stroke-dashoffset` 绘制、条形 `scaleX` 生长、关键发现/卡片淡入、可点击卡片的 1–2px 悬浮反馈；SVG 内柱形和节点入场使用同一套缓动。
- **减少动效**：`@media (prefers-reduced-motion: reduce)` 禁用动画与过渡；环图与条形直接显示终态。
- **打印**：`@media print` 强制白底、隐藏导航与操作按钮、展开全部 `<details>`、隐藏展示过渡并把环图/柱图固定在完成态；表格/图块避免分页拆分（哪块保留哪些分页策略见 CSS 规则）。
- **滚动锚点**：章节设置 `scroll-margin-top`，粘性顶栏不遮挡跳转标题。

## 5. 实现结构

- `.agents/sap/toolkit/lib/report-theme.mjs`：导出 `REPORT_PALETTE`、`REPORT_SERIF`、`REPORT_SANS`、`REPORT_THEME_CSS`；把 `REPORT_COCKPIT_CSS` 追加到主题 CSS，作为 `DOC_CSS` 的覆盖层（`doc-css.mjs` 导出 `DOC_CSS = DOC_CSS_BASE + REPORT_THEME_CSS`）。
- `.agents/sap/toolkit/lib/report-cockpit-css.mjs`：导出 `REPORT_COCKPIT_CSS`；包含文档双栏 `.hero` 驾驶舱、`.cockpit-ring-*`、`.cockpit-bars`、`.hero-meta-fold`、`.boundary-fold`、`.sec-meta`、紧凑排版、响应式与打印规则。
- `.agents/sap/toolkit/lib/doc-kit.mjs`：`renderDocumentHtml` 输出封面驾驶舱、折叠口径、章节 meta 与 KPI；`renderDocumentMarkdown` 输出 `先看结论`、`本卷速览`、Mermaid 阅读流与原有章节/交叉链接。文档图表的色板与布局见 `doc-diagrams.mjs`。
- `.agents/sap/toolkit/lib/system-logic-render.mjs`：输出双栏封面、覆盖环图、结论、KPI、3 条关键发现、8 节 HTML 与对应的 Markdown 文档（KPI 表、覆盖仪表、Mermaid、折叠清单）。
- `.agents/sap/toolkit/lib/system-logic-css.mjs`：`LOGIC_CSS` 定义 `system-logic` 独立主题：驾驶舱、覆盖条、环图、漏斗、排行、折叠、动效与移动/打印规则。
- `.agents/sap/toolkit/lib/system-logic-svg.mjs`：4 张逻辑 SVG（跨包拓扑、入口代表链、计算分层、数据重力）的确定性绘制与轻量入场动画；图内说明与可打印静态终态。
- `.agents/sap/toolkit/lib/doc-diagrams.mjs`：`solution-docs` 的 5 张 SVG 使用同一纸面/石油蓝绿/赭石/灰紫/苔绿分类色板。

## 6. 验证

- 自动化：`tests/report-theme.test.mjs` 3 项（令牌与无渐变/无外链、主题加载顺序、SVG 色板迁移）；`tests/reading-experience.test.mjs` 2 项（logic 与文档驾驶舱/环图/漏斗/折叠/Markdown 图形契约）；`npm test` 全套 **179 项通过**（30 技能契约、XSS 转义、移动端横滑提示、响应式与打印规则均覆盖）。
- 布局验收：在 Chrome headless 下以 1440px 桌面与 390px 移动视口检查 `solution-docs` 门户/六卷与 `system-logic` 报告——无控制台错误、无失败请求、`scrollWidth === innerWidth`；打印为白底 PDF 并保留折叠明细。验收产物属于本地 `tmp/`，不随仓库发布。
- 可访问性与降级：测试检查 `prefers-reduced-motion: reduce` 与 `@media print` 规则存在；环图具有 `role="img"` 与 `aria-label`；图表/表格容器有横滑提示且提示位于滚动容器外。

## 7. 范围与后续边界

- 本设计系统直接覆盖 `solution-docs`（门户/六卷/5 SVG）与 `system-logic`（报告/4 SVG）；其他单功能报告（项目看板、周报、审查、运维、配置、UAT、表单等）继续使用各自的既有模板，不在本系统范围内；后续统一迁移时须逐类保留原有语义与测试。
- 输出为纯静态 HTML/CSS/SVG/Markdown：无页面内编辑、在线筛选、协同、服务端、多语言（仅 `zh-CN`）；不改变任何快照、证据边界或 SAP 只读边界。
