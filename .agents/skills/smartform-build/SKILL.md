---
name: smartform-build
description: 基于显式打印布局快照离线生成 SmartForm 构建规格/元数据包：校验布局与可选 build 元数据（表单名/包/传输），确定性映射 text→窗口文本、field→字段文本、table→表、line/rect→线/框，统计页面、元素、字段引用与表格行列，输出构建前置条件、生成物、验收/回读清单、风险警告与自包含中文 HTML、Markdown、JSON 报告。用于“生成 SmartForm 构建规格 / SmartForm 离线构建 / 规划 SmartForm 表单 / SmartForm 构造映射与构建计划 / 离线检查 SmartForm 布局构建前置条件”等请求。当前 v0.7.0 仅离线输出规格与门禁，不生成可导入 SAP 的 SmartForm 源码/XML，不连接 SAP、不创建/激活/打印 SmartForm、不产出真实表单或 PDF；传入 --apply 等写入意图会以 WRITE_CAPABILITY_UNAVAILABLE 拒绝。
---

# SmartForm 离线构建规格包（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式 `--snapshot` 的本地布局快照，离线生成 SmartForm 构建规格与构造映射；**不连接 SAP、不生成可导入 SAP 的 SmartForm 源码/XML、不创建/激活/打印任何 SmartForm、不产出真实表单或 PDF**。

## 何时使用

- 已有一份 SmartForm 离线打印布局 JSON 快照（schemaVersion 1，与 `smartform-preview` 共用），需要把它整理成可评审的 **SmartForm 构建规格/元数据包**：构造映射表、字段引用、表格行列统计、构建前置条件与验收/回读清单。
- 需要确认“当前环境没有表单写入能力”，并把输出作为**离线构建规格与写入门禁**，而不是已创建的表单。
- 不用于：在 SAP 中创建/修改/激活/读回 SmartForm、生成可导入的 SmartForm 源码或 XML、调用 SAP 表单渲染/打印、导出 PDF、读取实时系统或对象目录。

## 强制边界（写入门禁）

- **默认仅离线**：命令只读 `--snapshot` 的本地 JSON 布局快照，写本地报告与运行证据；不连接 SAP、不调用任何表单接口、不创建/修改/激活/读回 SmartForm、不释放/导入传输、不调用 ADS、不产出 PDF。
- **写入意图一律拒绝**：传入 `--apply` 或其他写入意图参数（`--execute`、`--exec`、`--activate`、`--deploy`、`--create`、`--write`、`--commit`、`--publish`、`--release`、`--confirm`、`--yes`、`--force`、`--allow-write`、`--convert`、`--migrate`、`--render`、`--print`、`--upload`、`--generate`、`--build`、`--send`、`--ads`、`--pdf`、`--export`、`--save`、`--install`、`--run`、`--sync`、`--push`，以及 `--mode` 为 apply/execute/write/activate/deploy/create/commit/publish/release/convert/migrate/render/print/upload/generate/build/send/ads/pdf/export/save/install/run/sync/push，含 `=value` 写法）时，脚本在参数解析前即以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，**不写任何产物、不建 run**。
- **M3 写入闭环未实现**：当前没有 SAP SmartForm 写入/激活连接器；真实创建/激活/打印需要未来宿主连接器，并在每次写入前展示精确目标、规格/差异、取得逐次用户确认、写入后读回真实结果并留存证据。本基线只交付安全的离线规格、映射与门禁，**不得声称 SmartForm 已创建、已激活、已打印或可导入**。

## 前置与输入

1. 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的 `language` 与 `artifactsDir`）；项目不在当前目录时传 `--root <dir>`。不需要 SAP 能力绑定或 `project-dashboard` 模型。
2. 必须显式传 `--snapshot <layout.json>`（相对项目根或绝对路径）；快照只读、不被改写。快照可以来自人工整理的布局基线或离线导出，但不是从 SAP 实时读取的证明。
3. `meta.synthetic` 必须显式 `true`/`false`；为 `true` 时报告显示合成样例横幅。不要写入凭据、个人敏感信息或不相关业务数据。

## 输入快照结构（schemaVersion 1）

布局快照 schema 与 `smartform-preview` 共用，完整字段、边界与校验见该技能；本技能**直接复用其只读分析**（`analyzeFormPreview`），不修改共享模块。概要：

- 顶层：`schemaVersion: 1`、`meta{id,synthetic,capturedAt,source,system?}`、`form{name,title,description?}`、`page?`、`pages?[]`、`items[]`（1–500 个）、`sampleData?{}`；坐标/尺寸单位 mm；允许一个可选的 `build` 对象（见下）。未知顶层字段忽略。
- `items[].kind` 仅支持 `text | field | table | line | rect`；结构、类型、枚举非法在写产物前拒绝，错误码沿用 form-preview（`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`NO_ITEMS`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`SNAPSHOT_TOO_LARGE` 等）。
- 布局警告沿用分析结果：`MISSING_SAMPLE_DATA`、`TABLE_NO_ROWS`、`TABLE_COLUMN_OVERFLOW`、`TABLE_ROW_OVERFLOW`、`ITEM_OUTSIDE_PRINTABLE_AREA`、`ITEM_OUTSIDE_PAGE`、`EMPTY_PAGE`。警告不阻断生成，但会进入报告与 stdout `warnings`。

### 可选 `build` 元数据（仅 smartform-build 校验）

`build` 可省略；提供时必须是对象且仅允许以下字段（未知字段 → `INVALID_BUILD`）：

| 字段 | 必填 | 安全格式（转大写后校验） | 说明 |
| --- | --- | --- | --- |
| `formName` | 是 | `^[ZY][A-Z0-9_]{1,29}$` | 建议 Z/Y 开头的自定义 SmartForm 名称（2–30 位） |
| `package` | 是 | `$TMP` 或 `^[ZY][A-Z0-9_]{1,29}$` | 本地包或自定义包 |
| `transport` | 视包而定 | `^[A-Z0-9]{3}K\d{6}$`（如 `DEVK900123`） | `$TMP` **不得**提供；非 `$TMP` 包**必须**提供 |
| `owner` | 否 | 单行，≤100 字符 | 负责人（仅展示） |
| `note` | 否 | 单行，≤500 字符 | 备注（仅展示） |

- 只做格式校验，**不查询对象目录、不验证表单名/包/传输是否存在或归属、不读取权限**。
- 省略 `build` 仍成功生成离线规格，但产生警告 `BUILD_META_NOT_PROVIDED`，`plan.target` 的表单名/包/传输为 `null`；写入前必须补充。
- 若 `build.formName` 与 `form.name` 不一致仅在报告中提示（`matchesLayoutName: false`），不阻断。

## 确定性映射规则（items → SmartForm 构造基线）

| item `kind` | `construct` 代码 | 中文构造 | 映射说明 |
| --- | --- | --- | --- |
| `text` | `windowText` | 窗口文本 | 记录行数/字符数与文本预览 |
| `field` | `fieldText` | 字段文本 | 记录字段名与 sampleData 是否提供 |
| `table` | `table` | 表（含列/行） | 记录列数、数据行、单元格、列宽合计、所需宽高与溢出标志 |
| `line` | `line` | 线 | 记录端点、虚线样式与线宽 |
| `rect` | `box` | 框 | 记录尺寸、填充与描边 |

- 按快照输入顺序生成 `bundle.mapping[]`（`itemId,page,kind,construct,x,y,w,h,...`）；`bundle.mappingSummary.byConstruct` 汇总 5 类构造计数。
- 字段引用：扫描 `field` 元素与表格字符串单元格中的 `{field}` 占位符，得到 `occurrences`（总次数）、`distinct`（去重数）、`names` 与逐字段位置清单；`sampleData` 缺失字段标为 `provided:false`，不编造数据。
- 表格统计：`summary.tables` 与 `bundle.tables[]` 给出行/列/单元格、声明与所需宽高（mm）及 `columnOverflow`/`rowOverflow`。
- 固定清单：7 项构建前置条件（`PRE-001…`）、6 项验收与回读核对项（`ACC-001…`）、5 项风险（`RISK-001…`）、4 项生成物/入口（`DEL-001…`，其中离线预览入口为约定路径、状态 `notGenerated`，需另行用同一快照/ID 运行 `smartform-preview`）。

## 执行

```bash
node .agents/skills/smartform-build/scripts/smartform-build.mjs --snapshot <layout.json> [--id <id>] [--root <dir>]
```

- `--id` 可选（同预览安全 ID 规则），只影响报告 id 与产物目录/文件名，不改变 `snapshot.id`/`meta.id`；`--root` 指定已初始化项目根。
- 成功退出码 0，stdout 输出 JSON：`ok, skill, reportId, snapshotId, title, verdict, tone, snapshotSynthetic, notExecuted:true, bundleKind, target, resultSummary, warnings, htmlPath, markdownPath, jsonPath, runId`。
- 失败退出码 1（已知参数/输入/校验/写入意图错误）或 2（未预期内部错误），stderr 输出 `{"ok":false,"error":{"code","message"}}`，不输出堆栈。参数、ID、快照、build 校验全部在写产物与创建 run 之前完成；失败不会新增报告目录或运行证据，也不改写快照/配置。

## 产物与证据

- 报告（默认 `sap-artifacts`）：`sap-artifacts/forms/build/<id>/<id>-smartform-build-zh-CN.html` 及同目录 `.md`、`.json`（`<id>` 为 `--id` 或 `meta.id`）。
- **HTML**：复用通用只读报告壳，自包含、移动端可用；含头部（reportId、结论、合成/只读声明、快照指纹）、KPI、构建目标与范围、SmartForm 构造映射表、字段引用、表格统计、前置条件、生成物与离线预览入口、验收与回读清单、风险与未验证项、布局/数据警告、缺失字段、未执行声明。
- **JSON**：`kind:"smartform-build"`、`skill`、`schemaVersion`、`language`、`generatedAt`、`id`、`title`、`verdict`、`tone`（固定 `amber`）、`summary`、`snapshot`（含 sha256/合成标记）、`form`、`kpis`、`sections`、`notices`、`pages`、`items`、`missingFields`、`warnings`、`layoutWarnings`、`notExecuted:true`、`execution`（全部 `false`）、`writeGate{intent:false,capability:"unavailable",applied:false}`、`bundle`、`plan`、`resultSummary`。`resultSummary` 含 `pages/items/tables/missingFields/fieldReferences/mapping/warnings/build/preconditions/deliverables/acceptanceChecklist/risks/notExecuted`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed）、`form-layout-validated`（inferred）、`write-gate-checked`（observed，写入能力 unavailable）、`smartform-build-planned`、`form-build-rendered`；`inputs` 含 `snapshotId,reportId,snapshotSha256,snapshotSynthetic`；`outputs`=3 个产物路径。输入快照不被改写。

## 警告、结论与错误码

- `tone` 成功时固定 `amber`：仅表示“离线规格已生成、未写入 SAP、待人工确认”，不是通过/就绪结论。`verdict` 带当前警告数；`warnings` 为去重后的警告码数组。
- 构建元数据警告：`BUILD_META_NOT_PROVIDED`（未提供 `build`）。布局警告沿用 form-preview 的 7 类码。`resultSummary.warnings.breakdown` 含 `outsidePage/outsidePrintable/tableColumnOverflow/tableRowOverflow/missingSampleData/emptyPage/tableNoRows/buildMeta`。
- 错误码：`WRITE_CAPABILITY_UNAVAILABLE`（任何写入意图，不写产物/不建 run）、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`、`SNAPSHOT_REQUIRED`、`INVALID_ID`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_BUILD`（build 字段/命名/包/传输非法）、`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`EMPTY_PAGES`、`NO_ITEMS`、`SNAPSHOT_TOO_LARGE`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`、`INTERNAL_ERROR`（退出码 2）。
- 按 stderr 的 `message` 修正参数、build 元数据或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（未实现）

- 不连接 SAP，不读取实时系统/对象目录/授权，不创建/修改/激活/读回 SmartForm，不释放/导入传输，不调用 SAP 表单渲染/打印或 ADS，不产出 PDF/图片/条码。
- 不生成可导入 SAP 的 SmartForm 源码/XML，不解析 SmartForm 源码、窗口、逻辑处理、样式继承、动态分页或折行；构造映射只是按元素 `kind` 的离线基线。
- 不修改输入快照、项目配置或任何 SAP 对象；不替代真实表单测试、打印验证或业务签核。仅交付简体中文（`zh-CN`）。

## 交付回复

中文简洁汇报：`reportId`、`tone`/`verdict`、目标表单/包/传输（或“未提供 build 元数据”警告）、关键计数（页数、元素与各类型、字段引用去重/总数、表格列/行、警告数）、映射构造计数、前置条件/验收清单数量、HTML/Markdown/JSON 路径与 `runId`、是否合成快照；明确“仅离线生成构建规格，未连接/写入 SAP，未创建/激活/打印 SmartForm，未产出真实表单或 PDF，实际写入不可用”。若被 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，说明未写任何产物/未建 run。
