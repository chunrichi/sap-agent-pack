---
name: adobe-preview
description: 基于显式 Adobe 表单打印布局 JSON 快照生成中文离线预览报告：逐页内联 SVG（文字/字段/表格/线条/矩形、页边距、越界与溢出告警）、字段替换与缺字段占位、KPI、元素清单与警告表，并同时输出 Markdown 与 JSON 及证据。用于“预览 Adobe 表单打印布局 / Adobe 表单离线预览 / 检查表单越界与表格溢出 / 生成表单预览 HTML / 看表单打印版式”等请求。当前 v0.7.0 只读消费 --snapshot 本地 JSON 快照，不连接 SAP、不解析 Adobe 表单模板、不调用 Adobe Document Services/ADS 或 SAP 表单渲染或打印、不产出 PDF；仅为离线预览，不代表真实打印件或像素级一致。
---

# Adobe 表单离线打印布局预览（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读消费显式 `--snapshot` 的本地 JSON 布局快照，生成离线 SVG/HTML 预览与 Markdown/JSON 报告；不连接 SAP、不调用 SAP/Adobe 表单渲染或打印、不产出 PDF，也不修改任何 SAP 对象或输入快照。

## 何时使用

- 已有一份Adobe 表单离线打印布局 JSON 快照，想离线查看逐页打印版式（纸张、页边距、元素位置、表格与字段替换结果）。
- 需要在出正式表单前自查：元素是否超出可打印区域/页面边界、表格列宽/行高是否溢出、样例数据是否缺字段、是否存在空页。
- 需要自包含、可离线查看、带证据与合成声明的中文 HTML（内联 SVG）以及 Markdown/JSON 预览报告。
- 不用于：读取或解析 Adobe 表单模板（XDP/XML）、脚本、交互与字体嵌入，调用 Adobe Document Services/ADS 或 SAP 表单渲染/打印、导出 PDF、与 Adobe/SAP 渲染结果做像素级比对、生成或修改 SAP 表单对象。

## 场景口径与边界（Adobe 表单离线打印）

- **场景**：Adobe 表单交互/字体/布局基线的离线预览；只按快照中的 mm 坐标绘制元素，不解析 Adobe 表单模板（XDP/XML）、脚本、交互或字体嵌入信息。
- **局限**：不复原 Adobe 表单的交互、脚本、字体度量与嵌入、条码、动态布局或 Adobe Document Services/ADS 渲染；结果不是 SAP 真实打印件、PDF 或像素级一致渲染。
- **共用引擎**：与另一预览技能共用同一套离线布局引擎、快照 schema、警告码与报告结构，只是技能名、报告标题/标签、产物文件名与范围声明不同；同一份快照可分别生成两份预览，不互相覆盖。

## 前置与输入

1. 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的 `language` 与 `artifactsDir`）；项目不在当前目录时传 `--root <dir>`。本技能不依赖 SAP 实时能力或 `project-dashboard` 模型。
2. 必须显式传入 `--snapshot <layout.json>`。相对路径按项目根解析，也可传绝对路径；输入快照只读、不被改写。快照可以来自人工整理的布局基线或离线导出，但不是从 SAP 实时读取的证明。
3. `meta.synthetic` 必须显式为 `true` 或 `false`；为 `true` 时报告顶部显示“合成样例数据，仅用于离线预览功能验证，不代表真实 SAP 表单或客户数据”横幅。不要写入凭据、个人敏感信息或不相关业务数据。
4. 所有结论只来自输入快照与确定性规则；缺失的 `sampleData` 不补造，按占位符显示并告警。

## 输入快照结构（schemaVersion 1）

顶层：`schemaVersion: 1`、`meta`、`form`、`page?`、`pages?[]`、`items[]`、`sampleData?{}`；未知顶层字段忽略。结构错误、类型错误与非法枚举在写产物前直接拒绝（见“错误码”）。

- **`meta`（必填对象）**
  - `id`：2–64 位字母、数字、点、下划线或连字符，以字母或数字开头（首尾空白会被去除）；即布局 ID，也用作默认产物目录/文件名。非法或含路径穿越 → `INVALID_SNAPSHOT_META`。
  - `synthetic`：必须显式 `true` 或 `false`。
  - `capturedAt`、`source`：必填非空字符串。`system?`：非空字符串或对象（如 `{sid, client}`），仅展示。
- **`form`（必填对象）**：`name`（1–120 字符非空）、`title`（1–200 字符非空）、`description?`（提供时 1–1000 字符非空）。
- **`page?`（基础页配置，可省略）**：仅允许 `size`、`widthMm`、`heightMm`、`orientation`、`marginsMm`、`background`，未知字段 → `INVALID_PAGE`。
  - `size` 取 `A4`（210 × 297 mm）、`A5`（148 × 210 mm）或 `LETTER`（215.9 × 279.4 mm），默认 `A4`；`orientation` 取 `portrait` 或 `landscape`（默认 `portrait`，横向交换宽高）。
  - 或改用 `widthMm` + `heightMm`（必须同时提供，各为 20–2000 mm 的数字），与 `size` 互斥；此时若提供 `orientation`，须与宽高推得的方向一致。
  - `marginsMm?`：`{top?, right?, bottom?, left?}`，各为 0–1000 mm 数字，默认 `15 / 12 / 15 / 12`；必须留下正的可打印区域，否则 `INVALID_PAGE`。
  - `background?`：`white` 或 `#RGB`/`#RRGGBB`，默认 `#ffffff`。
- **`pages?[]`（可选，声明多页配置）**：非空数组、最多 50 项；每项为页配置，按字段覆盖并继承 `page`（`marginsMm` 逐边合并；项内给 `widthMm`/`heightMm` 时丢弃继承的 `size`，给 `size` 时丢弃继承的显式宽高）。提供 `pages` 时页数 = 其长度；`pages: []` → `EMPTY_PAGES`。
- **`items[]`（必填，非空数组，最多 500 个）**：每个元素对象，按输入顺序处理与编号。
  - 通用：`kind` ∈ `text | field | table | line | rect`（缺失或其它值 → `INVALID_ITEM_KIND`）；`id?` 为同规则安全 ID，全快照唯一（重复 → `DUPLICATE_ITEM_ID`；省略时生成 `item-<输入序号>`，冲突自动加后缀）；`page?` 为 ≥1 的整数（1-based；声明 `pages[]` 时不得超过其长度，否则 `INVALID_ITEM_PAGE`）；`x, y, w, h` 必须是有限数字（mm），否则 `INVALID_ITEM`。`x, y` 取值 ∈ [-2000, 10000]；`w, h` ∈ [0, 5000] 且不得为负。非 `line` 元素要求 `w > 0 且 `h > 0`；`line` 要求 `w ≥ 0、`h ≥ 0 且不同时为 0。
  - `style?` 仅允许：`fontSizePt`（4–72，默认 `10`，表格默认 `9`）、`bold`/`italic`（布尔，默认 `false`）、`align`（`left|center|right`，默认 `left`，用于文字/字段；表格列各自对齐）、`color`（`#RGB`/`#RRGGBB`，默认 `#13233f`）、`fill`（颜色或 `none`，默认 `none`）、`stroke`（颜色或 `none`，默认 `#13233f`，表格默认 `#94a3b8`）、`strokeWidthMm`（0–10，默认 `0.3`）、`headerFill`（默认 `#eef3fb`）、`headerColor`（默认 `#13233f`）、`dash`（`solid|dashed|dotted`，默认 `solid`，用于 `line`）。未知样式字段 → `INVALID_ITEM`。
  - **`text`**：必填 `text` 字符串，去空白后非空、最长 2000 字符；按换行符拆成多行文本，不替换 `{...}` 占位符（原样显示并转义）。
  - **`field`**：必填 `field`，需匹配 `[A-Za-z_][A-Za-z0-9_.-]{0,79}`。`sampleData[field]` 存在且不为 `null` 时显示其字符串值（空字符串、`0`、`false` 均算已提供）；缺失或 `null` 时显示占位符 `{field}` 并告警 `MISSING_SAMPLE_DATA`，不编造数据。
  - **`table`**：必填 `columns`（1–12 列）：每列 `{label: 1–200 字符非空, key?: 1–80 字符, widthMm?: 2–2000, align?: left|center|right}`，未知字段 → `INVALID_ITEM`；必填 `rows`（0–200 行）：每行必须是与列数等长的数组，单元格只能是字符串（≤500 字符，支持 `{field}` 占位符替换）、有限数字、布尔值或 `null`（显示为空）。数据行为空 → `TABLE_NO_ROWS` 警告。
  - **`line`**：线段端点 `(x, y) → (x + w, y + h)`（mm），可用 `w/h` 表达水平、垂直或斜线；使用 `style.stroke`、`strokeWidthMm`、`dash`。
  - **`rect`**：矩形 `(x, y, w, h)`（mm），使用 `style.fill`、`stroke`、`strokeWidthMm`。
  - 不支持 `image` 等其他 `kind`（一律 `INVALID_ITEM_KIND`）。
- **`sampleData?{}`（可选对象）**：字段名 → 标量值；最多 1000 项。字段名须匹配上面的字段名规则，值只能是字符串（≤2000 字符）、有限数字、布尔值或 `null`（等同未提供）。类型错误 → `INVALID_SAMPLE_DATA`。

### 坐标系、自动归页与表格布局口径

- **坐标系**：每页左上角为原点，x 向右、y 向下，单位 mm；所有 `x/y/w/h` 与页边距都是 mm。页面预设/显式宽高决定纸张尺寸；SVG 的 `viewBox` 以 mm 为单位，取页面与元素外接范围的并集再外扩 4 mm（出血），正常页约为 `-4 -4 (宽+8) (高+8)`（A4 纵向为 `-4 -4 218 305`）。
- **归页**：给出 `items[].page` 时按该 1-based 页码归页，`y` 为页内坐标。声明 `pages[]` 且未给 `page` 的元素归第 1 页（`y` 为页内坐标）。未声明 `pages[]` 且未给 `page` 时按 `y` 自动归页：`y ≥ 0` 时 `page = floor(y / 基础页高) + 1`，渲染用页内 `y = y − (page − 1) × 基础页高`；JSON 的 `ySource` 保留输入 `y`，`y` 为页内坐标；`y < 0` 归第 1 页。自动归页后总页数 = 已用最大页码（至少 1 页），上限 50 页。
- **表格列宽**：① 无列给 `widthMm` → 等分元素宽 `w`；② 全部列给 `widthMm` → 按声明宽度绘制，合计超过 `w`（容差 0.01）记 `TABLE_COLUMN_OVERFLOW`（保留声明宽度，外接范围按实际绘制宽度扩大）；③ 部分列给 `widthMm` → 声明列按声明值，剩余宽度（`w − 声明合计`）均分给未声明列；若剩余 ≤ 0.01 mm → 记 `TABLE_COLUMN_OVERFLOW`，并回退为所有列等分 `w` 绘制。
- **表格行高**：`rowHeight = max(3.5, fontSizePt × 0.352778 × 1.9)` mm，含 1 行表头；总高 = `rowHeight × (数据行数 + 1)`。超过元素 `h`（容差 0.01）记 `TABLE_ROW_OVERFLOW`，仍绘制全部行，元素外接范围按实际绘制高度扩大。
- **越界判定**：使用元素的有效外接范围（表格取 `max(声明宽, 绘制宽)` × `max(声明高, 绘制高)`，其它元素为 `x, y, w, h`）。超出页边距内可打印区域记 `ITEM_OUTSIDE_PRINTABLE_AREA`；超出页面边界记 `ITEM_OUTSIDE_PAGE`；两者可同时命中。越界元素照常绘制，SVG 的 `viewBox` 会扩展包含它们，并加虚线标注（可打印区域/表格溢出为橙色，页面边界为红色）。

```json
{
  "schemaVersion": 1,
  "meta": {"id": "SF-PREVIEW-001", "synthetic": true, "capturedAt": "2027-01-20T09:00:00+08:00", "source": "合成样例：布局基线", "system": {"sid": "QAS", "client": "100"}},
  "form": {"name": "Z_MM_PO_FORM", "title": "采购订单打印布局（合成样例）", "description": "合成样例，仅用于演示离线预览"},
  "page": {"size": "A4", "orientation": "portrait", "marginsMm": {"top": 15, "right": 12, "bottom": 15, "left": 12}},
  "sampleData": {"po_number": "4500012345", "vendor_name": "合成供应商"},
  "items": [
    {"id": "title", "kind": "text", "x": 15, "y": 20, "w": 120, "h": 12, "text": "采购订单", "style": {"fontSizePt": 16, "bold": true}},
    {"id": "po-no", "kind": "field", "x": 140, "y": 20, "w": 58, "h": 8, "field": "po_number", "style": {"fontSizePt": 10, "align": "right"}},
    {"id": "vendor", "kind": "field", "x": 15, "y": 36, "w": 80, "h": 8, "field": "vendor_name"},
    {"id": "missing", "kind": "field", "x": 15, "y": 46, "w": 80, "h": 8, "field": "missing_field"},
    {"id": "items", "kind": "table", "x": 15, "y": 60, "w": 183, "h": 60, "columns": [{"label": "行项目", "widthMm": 20}, {"label": "物料", "widthMm": 50}, {"label": "数量", "widthMm": 25, "align": "right"}], "rows": [[10, "合成物料 A", 5], [20, "合成物料 B", 12]]},
    {"id": "sep", "kind": "line", "x": 15, "y": 130, "w": 183, "h": 0, "style": {"strokeWidthMm": 0.5}},
    {"id": "box", "kind": "rect", "x": 15, "y": 140, "w": 60, "h": 18, "style": {"fill": "#f8fafc", "strokeWidthMm": 0.3}}
  ]
}
```

## 执行

```bash
node .agents/skills/adobe-preview/scripts/adobe-preview.mjs --snapshot <layout.json>
# 可选：--id <报告ID> 覆盖 meta.id（须匹配同规则安全 ID）；--root <dir> 指定已初始化项目根
```

- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`warnings`（唯一警告码数组）、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。退出码：0 成功；1 参数/输入/快照校验等已知错误；2 未预期内部错误。
- 失败时 stderr 输出 JSON `{ok:false,error:{code,message}}`。参数、ID、快照校验全部在写产物与创建 run 之前完成：失败不会创建报告目录、不会新增运行证据、不会改写快照或项目配置。
- `--id` 仅影响报告 id 与产物目录/文件名；`report.snapshot.id` 仍为 `meta.id`。报告 id 也用于 `forms/preview/<id>/` 路径，全部经安全 ID 校验，防止路径穿越。

## 确定性规则与警告

通过结构校验但存在布局/数据问题时，**不拒绝**，而是照常生成预览并记录警告；警告使 `tone=amber`、`verdict` 带警告数。无警告时 `tone=green`。结构/类型错误直接拒绝（无报告、无 red 结论）。

| 警告码 | 触发条件 | 处理 |
| --- | --- | --- |
| `MISSING_SAMPLE_DATA` | `field` 元素或表格单元格占位符引用的字段未在 `sampleData` 提供（或为 `null`） | 显示 `{field}` 占位符；计入缺失字段次数；不编造 |
| `TABLE_NO_ROWS` | 表格 `rows` 为空 | 仍绘制表头 |
| `TABLE_COLUMN_OVERFLOW` | 表格列宽合计超过元素宽度（或混合显式列宽无剩余空间） | 见“表格列宽”回退规则；保留预览 |
| `TABLE_ROW_OVERFLOW` | 含表头的表格实际高度超过元素 `h` | 仍绘制全部行；有效外接范围按实际高度扩大 |
| `ITEM_OUTSIDE_PRINTABLE_AREA` | 有效外接范围超出页边距内可打印区域 | 保留绘制；橙色虚线框标注 |
| `ITEM_OUTSIDE_PAGE` | 有效外接范围超出页面边界 | 保留绘制；红色虚线框标注；`viewBox` 扩展包含 |
| `EMPTY_PAGE` | 声明/推导出的某页没有任何元素 | 保留空页并显示“本页无元素” |

- 警告按元素输入顺序生成（同一元素内：缺字段 → 表格结构 → 可打印区域 → 页面边界），最后按页序追加空页警告；JSON 中编号 `W-001`…，并带 `page`、`itemId`（空页为 `null`）、`message` 及规则字段。
- `resultSummary` 字段：`snapshotSynthetic`、`pages{total,portrait,landscape}`、`items{total,byKind{text,field,table,line,rect}}`、`tables{count,rows,columns,cells}`、`missingFields{occurrences,distinct,names}`、`warnings{total,codes,breakdown}`。`missingFields[]` 为按首次出现排序的 `{field, placeholder, count, locations[]}` 列表。
- 警告只表示输入快照中的版式/数据问题，需人工确认或修正快照后重跑；不得把“预览已生成”表述为“版式已通过”或“SAP 已渲染”。

## 产物与证据

- 报告（默认 `artifactsDir` 为 `sap-artifacts`）：`sap-artifacts/forms/preview/<id>/<id>-adobe-preview-zh-CN.html` 及同目录 `.md`、`.json`；`<id>` 为 `--id` 或 `meta.id`；语言为 `zh-CN`。
- **HTML**：自包含、移动端可用、无外部脚本/样式/字体；含报告头部、KPI、合成声明（仅 `synthetic: true`）、离线只读声明、页面与坐标概览表、逐页内联 `<svg>`（纸白背景、纸张阴影/边框样式、裁切线、页眉/页脚页码与“离线预览 · 非 SAP 真实输出”标注、可打印区域参考线、越界/溢出虚线标注、中文字体 fallback）、元素清单表、警告表、缺失字段表、范围声明与快照 SHA-256 指纹。内联 SVG 不依赖打印设备或 PDF。
- **JSON**：`kind`、`skill`、`schemaVersion`、`language`、`generatedAt`、`id`、`title`、`subtitle`、`verdict`、`tone`、`summary`、`snapshot{id,synthetic,capturedAt,source,system,sha256}`、`form`、`kpis`、`sections`（`overview`、`pages`、`items`、`warnings`、`missingFields`）、`notices`、`pages`、`items`（规范化元素，含 `style`、`tableLayout`、`warningCodes`、`missingFields` 等）、`warnings`、`missingFields`、`resultSummary`。
- **Markdown**：同结构的中文摘要、KPI 表、页面元数据、元素清单、警告表、缺失字段表与范围声明；内联 SVG 预览只出现在 HTML 中。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed，快照 id/SHA-256/字节数/是否合成）、`form-layout-validated`（inferred，页数/元素/各类型/警告/缺字段计数）、`form-preview-rendered`（observed，报告 id、tone、verdict）；`inputs` 含 `snapshotId`、`reportId`、`snapshotSha256`、`snapshotSynthetic`，`outputs` 列出 3 个产物路径。输入快照不被改写。

## 错误码与失败处理

stderr JSON `{ok:false,error:{code,message}}`，退出码 1（内部错误 2）。常见错误码：

- 环境/参数：`NOT_INITIALIZED`（先运行 `sap-setup init`）、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`（未知参数/多余位置参数/缺少参数值）、`INVALID_ID`（`--id` 非法）、`SNAPSHOT_REQUIRED`（缺少 `--snapshot`）、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`（顶层不是对象）、`INVALID_ARTIFACTS_DIR`、`INVALID_PROJECT_CONFIG`。
- 快照结构：`UNSUPPORTED_SNAPSHOT_VERSION`（仅 `schemaVersion: 1`）、`INVALID_SNAPSHOT_META`（缺 `meta`、`meta.synthetic` 非显式布尔、`meta.id` 非法/路径穿越、`capturedAt`/`source` 非字符串或为空、`system` 类型错误）、`INVALID_FORM`、`INVALID_PAGE`（页配置字段/尺寸/方向/背景/页边距非法）、`EMPTY_PAGES`（`pages` 为空）、`NO_ITEMS`（`items` 缺失/非数组/空数组）、`SNAPSHOT_TOO_LARGE`（元素超过上限）。
- 元素与数据：`INVALID_ITEM`（`x/y/w/h` 非有限数字、负尺寸、非线段尺寸为 0、`text`/`field`/`table` 结构或值非法、`style`/`columns` 未知字段、重复/非法 `id` 等）、`INVALID_ITEM_KIND`（未知或不支持的 `kind`）、`INVALID_ITEM_PAGE`（`page` 非正整数、越界或自动归页超过 50 页）、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`。
- 按 stderr `message` 修正参数或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（明确未实现）

- 不连接 SAP、不读取 SAP 系统或实时数据，不调用 SAP 表单渲染/打印，不调用 Adobe Document Services/ADS，不产出 PDF、图片或条码；不是 SAP 真实打印件，也不代表与 SAP/Adobe 渲染结果像素级一致。
- 不解析或生成 Smart Forms 源对象/窗口/逻辑处理/样式继承，不解析或生成 Adobe 表单模板（XDP/XML）、脚本、交互与字体嵌入；不做动态分页、折行、图片/条码、字段计算或业务校验。
- 不修改输入快照、项目配置或任何 SAP 对象；不替代真实表单测试、打印验证、ATC 或业务签核。
- 仅交付简体中文（`zh-CN`）；`image` 等其他元素类型、非 zh-CN 语言与离线导出之外的写入能力均未实现。

## 交付回复

中文简洁汇报：先给 `reportId`、`tone`/`verdict` 与关键计数（页数、元素总数与各类型、缺数据字段、警告数），再列主要警告码/涉及元素（越界、表格溢出、缺字段、空页）、缺字段占位符与人工确认项；附 HTML/Markdown/JSON 路径与 `runId`，说明快照是否合成；明确仅为离线 SVG/HTML 预览，不连接 SAP、不是 SAP 真实打印件、未产出 PDF。