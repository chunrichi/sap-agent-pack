---
name: smartform-to-adobe
description: 基于代表待转换 SmartForm 布局的显式布局快照离线生成 SmartForm → Adobe 表单映射计划：校验布局，逐类型给出 Adobe 目标基线（text→Text、field→字段绑定、table→子表单/表格候选、line/rect→矢量图形）及等价/需人工确认状态、逐元素映射、人工步骤与启发式工作量，列出 SmartForm 源码/动态逻辑/复杂窗口/条件打印/ADS 等未验证缺口，输出自包含中文 HTML、Markdown、JSON 报告与证据。用于“生成 SmartForm 转 Adobe 映射计划 / SmartForm 转 Adobe 表单 / 评估 SmartForm 到 Adobe 的差异与缺口 / 规划表单转换人工步骤与工作量”等请求。当前 v0.7.0 仅输出离线布局映射计划，不执行转换、不调用 ADS（Adobe Document Services）、不生成 Adobe 表单模板或 PDF、不连接 SAP；不宣称 1:1 等价或可自动执行；传入 --apply 等写入意图会以 WRITE_CAPABILITY_UNAVAILABLE 拒绝。
---

# SmartForm → Adobe 表单映射计划（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式 `--snapshot` 的**布局快照**（代表待转换的 SmartForm 布局），离线生成逐类型/逐元素的 Adobe 映射计划；**不执行转换、不调用 ADS、不生成 Adobe 表单模板（XDP/XML）或 PDF、不连接 SAP**。

## 何时使用

- 已有一份 SmartForm 布局 JSON 快照（schemaVersion 1，与 `smartform-preview` 共用），需要评估把它迁移/映射到 Adobe 表单时的对象类型对应关系、人工确认点、工作量与缺口。
- 需要向业务/技术团队说明“这只是布局映射计划，不是 1:1 等价、也不可自动执行”，并要求人工核对动态逻辑、复杂窗口、条件打印等快照未包含的内容。
- 不用于：实际执行 SmartForm → Adobe 转换、调用 ADS 或任何表单渲染/打印、生成 XDP/XML、Adobe 表单模板或 PDF、读取 SmartForm 源码/窗口/逻辑处理、写入 SAP。

## 强制边界（写入门禁）

- **默认仅离线计划**：只读 `--snapshot` 本地 JSON，写本地报告与运行证据；不连接 SAP、不调用 ADS、不转换、不渲染、不打印、不写入任何系统。
- **写入意图一律拒绝**：传入 `--apply` 或其他写入/执行意图参数（`--execute`、`--exec`、`--activate`、`--deploy`、`--create`、`--write`、`--commit`、`--publish`、`--release`、`--confirm`、`--yes`、`--force`、`--allow-write`、`--convert`、`--migrate`、`--render`、`--print`、`--upload`、`--generate`、`--build`、`--send`、`--ads`、`--pdf`、`--export`、`--save`、`--install`、`--run`、`--sync`、`--push`，以及 `--mode` 为 apply/execute/write/activate/deploy/create/commit/publish/release/convert/migrate/render/print/upload/generate/build/send/ads/pdf/export/save/install/run/sync/push，含 `=value` 写法）时，在参数解析前以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，**不写任何产物、不建 run**。
- **不宣称 1:1 或自动可执行**：快照**不包含** SmartForm 源码、窗口、逻辑处理、打印控制或样式继承；映射仅按元素 `kind` 的布局基线，等价性、字体/折行/分页、数据绑定与输出均需人工在真实 Adobe 工具中验证。ADS 与 PDF 输出未实现。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的 `language` 与 `artifactsDir`）；项目不在当前目录时传 `--root <dir>`。不依赖 SAP 实时能力。
2. 必须显式传 `--snapshot <layout.json>`（相对项目根或绝对路径）。快照只读、不被改写，内容代表待转换的 SmartForm 布局基线（不是从 SAP 实时读取的证明）。
3. `meta.synthetic` 必须显式 `true`/`false`；为 `true` 时报告显示合成样例横幅。不要写入凭据、个人敏感信息或不相关业务数据。可选的 `build` 等额外顶层元数据在本技能中**忽略**（仅 smartform-build 校验）。

## 输入快照结构（schemaVersion 1）

与 `smartform-preview` 完全共用；本技能复用其只读分析，不修改共享模块。概要：

- 顶层 `schemaVersion: 1`、`meta{id,synthetic,capturedAt,source,system?}`、`form{name,title,description?}`、`page?`、`pages?[]`、`items[]`（1–500 个）、`sampleData?{}`；坐标/尺寸单位 mm。
- `items[].kind` 仅支持 `text | field | table | line | rect`。结构、类型、枚举非法在写产物前拒绝，错误码沿用 form-preview（`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`EMPTY_PAGES`、`NO_ITEMS`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`SNAPSHOT_TOO_LARGE` 等）。
- 布局警告沿用分析结果：`MISSING_SAMPLE_DATA`、`TABLE_NO_ROWS`、`TABLE_COLUMN_OVERFLOW`、`TABLE_ROW_OVERFLOW`、`ITEM_OUTSIDE_PRINTABLE_AREA`、`ITEM_OUTSIDE_PAGE`、`EMPTY_PAGE`。警告不阻断生成，但进入报告、`resultSummary.warnings` 与 stdout `warnings`。

## 确定性映射规则（按元素 kind）

| kind | Adobe 目标基线（targetCode） | 映射状态 | 需人工 | 启发式人工分钟 | 人工步骤要点 |
| --- | --- | --- | --- | --- | --- |
| `text` | Text 对象（`Text`） | `equivalent` 等价基线 | 否 | 2 | 字体/字号/对齐/折行需在真实工具核对（见全局缺口） |
| `field` | Field 字段对象 / 数据绑定（`Field`） | `manualReview` 需人工确认 | 是 | 5 | 确认字段名、数据源与绑定类型；处理 sampleData 缺失字段 |
| `table` | Subform / Table 结构候选（`SubformTable`） | `manualReview` 需人工确认 | 是 | 20 | 设计子表单/表格结构；确认列宽/行高/表头、动态行增长与跨页 |
| `line` | 矢量线条（`VectorLine`） | `equivalent` 等价基线 | 否 | 1 | 端点/线宽/虚线样式需在真实工具核对 |
| `rect` | 矢量矩形（`VectorRectangle`） | `equivalent` 等价基线 | 否 | 1 | 位置/填充/描边需在真实工具核对 |

- `rules[]`（5 条，含未出现类型）给每类的 `target/targetCode/status/manualRequired/effortMinutes/note/manualSteps`；`mappings[]` 按快照输入顺序给出每个元素的 `itemId,page,kind,target,targetCode,status,manualRequired,effortMinutes,basis,manualSteps,summary,x,y,w,h,warningCodes,missingFields`。
- `byStatus` 统计 `equivalent / manualReview / unsupported`（本轮元素级没有 `unsupported`，不支持/未验证项在 `gaps` 中）。`mappingTypes` = 快照中出现的元素类型数（可为 1–5）。
- `effort`：按元素类型计 `effortMinutes` 总和（`unit:"minutes"`，`heuristic:true`），**仅为排序参考的启发式估算，不是工期承诺**。
- `manual`：`elements` = 需人工确认的元素数（field/table 元素）；`gaps` = 状态 `unverified` 的缺口数；`total = elements + gaps`。`manualPlan[]` 列出人工步骤（映射规则 `MP-…` 与未验证缺口各一条，状态 `pending`）。
- `gaps[]` 固定 7 项：`SMARTFORM_SOURCE_NOT_INCLUDED`（源码/窗口/逻辑处理未包含）、`DYNAMIC_LOGIC_UNVERIFIED`（动态逻辑）、`COMPLEX_WINDOWS_UNVERIFIED`（复杂窗口）、`CONDITIONAL_PRINT_UNVERIFIED`（条件打印/页控制）、`PAGINATION_FLOW_UNVERIFIED`（动态分页/折行）、`STYLES_FONTS_UNVERIFIED`（样式/字体/条码/图像）状态 `unverified`；`ADS_OUTPUT_UNAVAILABLE`（ADS/PDF 输出不可用）状态 `unavailable`。每项有 `title/description/advice`，**不得**把未验证项当作已确认或不支持已排除。

## 执行

```bash
node .agents/skills/smartform-to-adobe/scripts/smartform-to-adobe.mjs --snapshot <layout.json> [--id <id>] [--root <dir>]
```

- `--id` 可选（同预览安全 ID 规则），仅影响报告 id 与产物目录/文件名，不改变 `snapshot.id`/`meta.id`；`--root` 指定已初始化项目根。
- 成功退出码 0，stdout 输出 JSON：`ok, skill, reportId, snapshotId, title, verdict, tone, snapshotSynthetic, notExecuted:true, converted:false, adsCalled:false, manualRequired, resultSummary, warnings, htmlPath, markdownPath, jsonPath, runId`。
- 失败退出码 1（已知参数/输入/校验/写入意图错误）或 2（未预期内部错误），stderr 输出 `{"ok":false,"error":{"code","message"}}`，不输出堆栈。参数、ID、快照校验全部在写产物与创建 run 之前完成；失败不新增报告目录或运行证据，也不改写快照/配置。

## 产物与证据

- 报告（默认 `sap-artifacts`）：`sap-artifacts/forms/convert/<id>/<id>-smartform-to-adobe-zh-CN.html` 及同目录 `.md`、`.json`（`<id>` 为 `--id` 或 `meta.id`）。
- **HTML**：复用通用只读报告壳，自包含、移动端可用；含头部（reportId、结论、合成/只读声明、快照指纹）、KPI（页面/元素/映射类型/需人工/警告/缺口/预估工作量）、转换范围与输入口径、页面统计、逐类型映射规则、元素映射清单、转换缺口与未验证项、人工步骤与工作量、布局/数据警告、缺失字段、未执行声明。
- **JSON**：`kind:"smartform-to-adobe"`、`skill`、`schemaVersion`、`language`、`generatedAt`、`id`、`title`、`verdict`、`tone`（固定 `amber`）、`summary`、`snapshot`（含 sha256/合成标记）、`form`、`kpis`、`sections`、`notices`、`pages`、`items`、`missingFields`、`warnings`、`layoutWarnings`、`rules`、`mappings`、`gaps`、`manualPlan`、`effort`、`plan`（`oneToOne:false,executable:false,automated:false`）、`notExecuted:true`、`execution`（全部 `false`）、`writeGate`、`resultSummary`。`resultSummary` 含 `pages/items/tables/missingFields/mappingTypes/mappingTypesPresent/mappings/effort/manual/gaps/warnings/conversion/notExecuted`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed）、`form-layout-validated`（inferred）、`write-gate-checked`（observed）、`smartform-to-adobe-mapped`（inferred）、`form-build-rendered`（observed）；`inputs` 含 `snapshotId,reportId,snapshotSha256,snapshotSynthetic`；`outputs`=3。输入快照不被改写。

## 警告、结论与错误码

- `tone` 成功时固定 `amber`：仅表示“离线映射计划已生成、未转换、需人工确认”，不是等价结论或转换完成。`verdict` 含映射数、需人工数、缺口数与警告数；`warnings` 为去重后的布局警告码数组；`resultSummary.warnings.breakdown` 同布局分析口径（`buildMeta:0`）。
- 错误码：`WRITE_CAPABILITY_UNAVAILABLE`（任何写入意图，不写产物/不建 run）、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`、`SNAPSHOT_REQUIRED`、`INVALID_ID`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`EMPTY_PAGES`、`NO_ITEMS`、`SNAPSHOT_TOO_LARGE`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`、`INTERNAL_ERROR`（退出码 2）。本技能不校验 `build`，`build` 非法不影响本技能（会被忽略）。
- 按 stderr 的 `message` 修正参数或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（未实现）

- 不连接 SAP、不读取/解析 SmartForm 源对象或逻辑处理，不调用 ADS、不执行转换、不生成 Adobe 表单模板（XDP/XML）、脚本、交互、字体嵌入、可部署表单或 PDF/图片/条码。
- 不解析或建模动态逻辑、复杂窗口、条件打印、动态分页/折行、样式继承；这些仅作为缺口列示，未验证。
- 不修改输入快照、项目配置或任何 SAP/Adobe 对象；不替代真实 Adobe 工具中的设计、绑定与渲染验证，也不构成转换工作量承诺或业务签核。仅交付简体中文（`zh-CN`）。

## 交付回复

中文简洁汇报：`reportId`、`tone`/`verdict`、页数/元素/映射类型数、等价与需人工确认计数、缺口数（未验证/不可用）、警告码与缺失字段、预估人工分钟（注明启发式）、HTML/Markdown/JSON 路径与 `runId`、是否合成快照；明确“仅离线映射计划，未执行转换、未调用 ADS、未连接 SAP、未生成 Adobe 表单或 PDF，不宣称 1:1 等价或可自动执行”。若被 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，说明未写任何产物/未建 run。
