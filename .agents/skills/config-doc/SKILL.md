---
name: config-doc
description: 基于配置范围与活动快照生成中文只读配置文档：校验活动状态、重复 ID、空配置项与表行，汇总范围与活动索引、配置项明细、配置表值、客户变更/传输记录和标准值/客户值基线，单列 unavailable/notProvided 未读取项与数据缺口，输出统计、核验步骤及自包含 HTML、Markdown 与 JSON。用于“生成配置文档 / 整理 SAP 配置清单 / 配置活动与配置项文档 / 配置表值记录 / 客户变更与传输记录 / 标准值与客户值对比 / 数据缺口说明”。当前 v0.8.0 只读消费显式 --snapshot 的本地 JSON 快照，不连接 SAP、不读取实时 IMG 或自定义表、不修改任何配置；未读取/未提供状态不按无配置或默认值处理，合成快照会显式标注。
---

# SAP 配置文档（只读快照，v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只校验显式传入的配置快照并写本地中文配置文档与证据；不连接 SAP、不读取实时 IMG、不修改配置、传输或快照。

## 何时使用

- 已有项目团队或配置顾问整理的配置范围/活动/配置表快照，需要一份可离线评审、可留档的中文配置文档。
- 需要按活动索引展示配置项与配置表值，附客户变更/传输记录、标准值/客户值基线和核验步骤。
- 需要把 `unavailable` / `notProvided` 的活动与未提供表行、基线、变更记录单列为数据缺口，避免被误读为“无配置”或“默认值”。
- 不用于：从 SAP 实时读取 IMG/自定义表/基线、修改配置或传输请求、验证配置正确性、自动生成配置手册或正式签核。

## 前置与输入

- 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的语言与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。
- 必须显式提供 `--snapshot <config.json>`；路径相对项目根解析，也可给绝对路径。快照是人工或只读导出整理的声明性输入，不是实时系统配置；脚本不读取绑定、不补造数据。
- **不得写入凭据、个人敏感信息或不相关业务数据**。所有输出顺序与计数均为确定性（`generatedAt` 与 runId 除外）；输入数组顺序决定表格行序与缺口编号。

## 输入快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`project`、`module`、`scope`、`activities` 或 `areas`（别名，二选一）、`changes` 或 `customizing`（别名，二选一）、`baseline?`、`verificationSteps?`。

- **`meta`**：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头，用于产物目录/文件名）、`synthetic`（**必须显式 true 或 false**；true 时报告显示合成样例横幅）、`capturedAt?`、`source?`（提供时为非空字符串）、`system?`（非空字符串或对象）、`asOf?`（有效 YYYY-MM-DD，仅记录）。
- **`project`**（非空，≤200）、**`module`**（非空字符串，≤64，如 `MM`）、**`scope`**（非空，≤2000，说明配置范围与口径）。三者均为必填字符串。
- **`activities[]`**（别名 `areas`；两者同时出现即报错）：≤200 个活动；可以为空数组或省略，此时如实报告“未提供活动”。活动对象：
  - `id`：必填，1–64 位字母/数字/点/下划线/连字符、以字母或数字开头；活动内唯一（区分大小写按原文比较）。
  - `name`：必填非空，≤200。`path?`（≤500）、`imgActivity?`（≤200，IMG 活动/事务标识）、`description?`（≤2000）、`note?`（≤1000）：可选非空字符串。
  - `status`：**必填**，严格取 `read | unavailable | notProvided`。`read` 表示快照声明已读取；`unavailable` 表示目标不可读/未取得；`notProvided` 表示未提供该活动的配置记录。**非 `read` 的活动不得携带任何 `items` 或 `tables`（空数组允许）**，否则报快照错误；未读取/未提供不等于无配置。
  - `items?[]`：配置项；每项 `{name, value?, description?, note?}`：`name` 必填非空（≤200）；`value` 可选字符串（非空）/数字/布尔值；`description?`（≤1000）、`note?`（≤1000）可选非空。`value/description/note` 至少一个非空，否则为空配置项（报错）。空字符串 `value` 视为非法，请省略或填写说明。
  - `tables?[]`：配置表；每张表 `{table, view?, description?, rows?}`：`table` 必填非空（≤128，同一活动内不区分大小写唯一；重复报错）；`view?`（≤128）、`description?`（≤500）可选；`rows?` 为表行数组。
    - 表行 `{key?, fields | values}`：`key?` 为字符串（去首尾空白后非空）或有限数字（输出统一为字符串）；`fields` 与 `values` 是同一字段值映射的别名，**必须且只能提供一个**，且为非空对象；字段名非空、≤128 字符、不得含控制字符/换行；字段值只能是字符串（可为空串）、数字或布尔值（null、数组、对象非法）。空对象/空表行/两者并存或缺失均为“非法表行”（报错）。
    - `rows` 省略或为 null：表已声明但**未提供表行**（产生 `TABLE_WITHOUT_ROWS` 缺口，不得当成空表）。`rows: []`：显式读取并记录 0 行（不算缺口，但报告提示“0 行不能推断无配置”）。提供 `rows` 时每行必须合法。
- **`changes[]`**（别名 `customizing`；两者同时出现即报错）：可选；数组 ≤2000 条，可为空数组（显式“无记录”）或省略（未提供，产生 `CHANGES_NOT_PROVIDED` 缺口）。每条变更 `{transport?, owner?, date?, object?, oldValue?, newValue?, note?}`：`transport`（≤128）、`owner`（≤100）、`object`（≤200）、`note`（≤1000）为可选非空字符串；`date` 为有效 YYYY-MM-DD；`oldValue`、`newValue` 为可选字符串（可为空串，表示空值）/数字/布尔值；全空对象为非法（“空变更记录”）。
- **`baseline?`**：可选对象，显式表达“是否提供基线对比”：`{status: 'provided' | 'notProvided' | 'unavailable', source?, description?, rows?}`。
  - `status` 必填；`status !== 'provided'` 时不得提供 `rows`（非空即报错），且产生 `BASELINE_NOT_READ` 缺口；省略整个 `baseline` 产生 `BASELINE_NOT_PROVIDED` 缺口。`status === 'provided'` 时必须提供非空 `rows`，否则报错。
  - `rows[]`（≤2000）：`{object, standardValue?, customerValue?, note?}`；`object` 必填非空（≤200）；`standardValue/customerValue` 为可选字符串（可为空串）/数字/布尔值且至少提供一个（否则无法形成对比）；`note?`（≤1000）可选非空。基线只是快照声明，不代表“与标准一致”。
- **`verificationSteps?`**：可选字符串数组（≤30 条、每条 ≤1000、非空），追加在内置 6 条核验步骤之后。
- 上限：活动 200、配置项 2000、表 500、表行 20000、变更 2000、基线行 2000、核验步骤 30、单表字段并集 80 列；超限报 `SNAPSHOT_TOO_LARGE`。
- 顶层未列出的扩展字段不参与校验与报告；本技能只按上述结构消费快照。

合成样例：

```json
{"schemaVersion":1,"meta":{"id":"CFG-MM-01","synthetic":true,"capturedAt":"2027-02-02T10:00:00+08:00","source":"合成样例：采购配置工作底稿","system":{"sid":"DEV","client":"100"},"asOf":"2027-02-02"},"project":"示例采购实施项目","module":"MM","scope":"采购组织、工厂与采购订单类型的客户配置","activities":[{"id":"A-01","name":"采购组织配置","path":"SPRO > 企业结构 > 定义 > 采购","imgActivity":"OX08","status":"read","items":[{"name":"采购组织 1000 的采购组","value":"001","description":"合成样例值"}],"tables":[{"table":"T024E","view":"V_024E","description":"采购组织","rows":[{"key":"1000","fields":{"EKORG":"1000","EKOTX":"总部采购组织"}},{"key":"2000","values":{"EKORG":"2000","EKOTX":"工厂采购组织"}}]}]},{"id":"A-02","name":"库存地点配置","path":"SPRO > 物料管理 > 库存管理","status":"unavailable","note":"合成样例：目标系统未读取"}],"changes":[{"transport":"DEVK900001","owner":"配置组","date":"2027-01-28","object":"T024E 1000","oldValue":"","newValue":"总部采购组织","note":"合成样例变更"}],"baseline":{"status":"provided","source":"合成样例基线","rows":[{"object":"采购组织 1000 的采购组","standardValue":"000","customerValue":"001","note":"差异待业务确认"}]}}
```

## 执行

```bash
node .agents/skills/config-doc/scripts/config-doc.mjs --snapshot <config.json> [--id <id>] [--root <dir>]
```

- `--id` 可选，覆盖产物/报告 id（默认 `meta.id`），须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`；报告内 `snapshot.id` 仍为 `meta.id`。所有路径由该安全 id 组成，防止路径穿越。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`dataGaps`、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 退出码：0 成功；1 参数/输入/快照校验错误或已知错误；2 未预期内部错误。失败时 stderr 输出 JSON：`{ok:false,error:{code,message}}`。

## 硬校验（失败即拒绝，不写产物/不建 run）

| 情况 | 错误码 |
| --- | --- |
| 未初始化项目、未知参数/多余位置参数/缺少参数值、未传 `--snapshot`、快照不存在/不是文件、JSON 解析失败、非 `schemaVersion: 1` | `NOT_INITIALIZED`、`INVALID_ARGUMENTS`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION` |
| `meta` 缺失、`meta.synthetic` 非显式布尔、`meta.id` 非法、`asOf` 日期非法、`capturedAt/source/system` 类型错误 | `INVALID_SNAPSHOT_META` |
| 顶层非对象；`project/module/scope` 缺失或空；`activities` 与 `areas` 并存；活动非数组/重复 id/非法 id/空 name/非法 status；非 `read` 活动携带 items/tables 数据；空配置项或 item 字段非法；非法表行（空、fields 与 values 并存或都缺、空对象、字段值非标量）；同一活动表名重复；`changes` 与 `customizing` 并存；空变更记录/日期非法/字段类型非法；`baseline` 状态非法、provided 无 rows、非 provided 带 rows、行缺 object/两值都未提供；`verificationSteps` 非法；`--id` 非法 | `INVALID_SNAPSHOT`（`--id` 为 `INVALID_ID`） |
| 数组/行数/列数超过上限 | `SNAPSHOT_TOO_LARGE` |
| 语言不支持、产物目录配置非法、项目配置损坏 | `UNSUPPORTED_LANGUAGE`、`INVALID_ARTIFACTS_DIR`、`INVALID_PROJECT_CONFIG` |

校验失败时不会创建 `sap-artifacts/config/` 产物或新的运行目录；按 stderr message 修正参数或快照后重试一次，不要修改脚本、伪造快照或绕过校验。

## 状态语义与数据缺口

- **`read`**：快照声明已读取；其 `items` 与 `tables` 才进入“配置项明细”和“配置表与表值”章节。若 `items` 为空且 `tables` 为空，产生 `READ_ACTIVITY_WITHOUT_DATA`（不能据此认定无配置）。
- **`unavailable` / `notProvided`**：不进入配置项/表值章节，只在“未读取/未提供活动（单列）”、活动索引（数量显示“—”）与数据缺口章节中出现。分别产生 `ACTIVITY_UNAVAILABLE` / `ACTIVITY_NOT_PROVIDED`；**不得当成无配置、默认值或已核实**。
- **表行**：`rows` 未提供 → `TABLE_WITHOUT_ROWS` 缺口（该表不生成表值章节）；`rows: []` → 已读取的 0 行，生成空表章节并提示“0 行不能推断无配置”；字段并集生成列，缺失字段显示“—”，空字符串显示“（空字符串）”。
- **变更**：`changes/customizing` 省略 → `CHANGES_NOT_PROVIDED`（不代表无变更）；显式空数组 → 0 条记录，不产生缺口；空对象或非法类型报错。
- **基线**：省略 → `BASELINE_NOT_PROVIDED`；`status` 为 `notProvided`/`unavailable` → `BASELINE_NOT_READ`；`provided` 且有 rows → 展示标准值/客户值对比，但仍不代表与标准一致。
- 缺口码固定顺序并编号 `GAP-01…`：`ACTIVITIES_NOT_PROVIDED` → 按活动顺序的 `ACTIVITY_UNAVAILABLE` / `ACTIVITY_NOT_PROVIDED` / `READ_ACTIVITY_WITHOUT_DATA` / `TABLE_WITHOUT_ROWS` → `CHANGES_NOT_PROVIDED` → `BASELINE_NOT_PROVIDED` / `BASELINE_NOT_READ`。

### 结论（完整度口径，不是配置正确性）

- `tone = red`：没有任何 `status=read` 的活动（活动缺失/为空或全部未读取）→ 未取得可读配置内容，不能作为配置文档使用。
- `tone = amber`：至少有一个已读取活动，但存在任一数据缺口（未读取/未提供活动、读取但无数据、表无行、未提供变更记录或基线等）→ 需补齐或由责任人确认。
- `tone = green`：所有活动均 `read` 且有配置项/表定义、所有表均提供 `rows`（含显式 0 行）、`baseline.status='provided'`、`changes/customizing` 已提供（可为空数组）且无其他缺口。**green 只表示输入快照范围内没有识别到缺口，不代表配置正确、完整或与生产一致。**
- `resultSummary.counts`：活动（总数及 read/unavailable/notProvided）、配置项总数、表（总数/有表行/无表行/显式 0 行）、表行总数、变更（是否提供/总数/含 transport 数）、基线（是否提供/状态/行数）、缺口（总数与 byCode）；`gapCodes` 为命中的缺口码（按固定顺序）；`reasonCodes`：red 为 `['NO_READABLE_CONFIG', …gapCodes]`，amber 为 `gapCodes`，green 为空数组。
- `resultSummary.counts.items/rows` 只统计 `read` 活动的已读取内容；非 read 活动数量在表格中显示“—”，不显示为 0。

## 产物与证据

- 报告：`sap-artifacts/config/<id>/<id>-config-doc-zh-CN.html`（自包含简体中文离线 HTML，使用通用只读报告壳）、同目录 `.md`、`.json`；`<id>` 为报告 id（`--id` 或 `meta.id`）。
- 章节（section id）：`overview`（文档范围与口径）、`activityIndex`（活动索引）、`items`（配置项明细）、按表动态生成的 `table-1…n`（配置表与表值）、`unreadActivities`（未读取/未提供活动单列）、`changes`（客户变更与传输记录）、`baseline`（标准值/客户值对比）、`dataGaps`（数据缺口与未读取项）、`verificationSteps`（核验步骤）。HTML 顶部含 KPI、合成样例横幅（仅 `synthetic: true`）、只读声明、快照 SHA-256 指纹；移动端可用且无外部资源或脚本。
- JSON：报告字段 + `project`、`module`、`scope`、`activities`（含 items/tables/rows 与 rowsProvided 标记）、`changes`、`changesProvided`、`baseline`、`verificationSteps`、`dataGaps`、`resultSummary`、`snapshot`（含 `sha256`、`synthetic`）。
- 证据：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`：`snapshot-read`（observed，快照 ID/SHA-256/字节数/是否合成）、`config-doc-analyzed`（inferred，计数/缺口码）、`config-doc-rendered`（observed，报告 id/结论/tone/摘要）；`outputs` 为 3 个产物相对路径，`warnings` 为缺口码。输入快照只读，SHA-256 写入报告后不变。

## 错误码与失败处理

- 参数/环境：`INVALID_ARGUMENTS`、`INVALID_ID`、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARTIFACTS_DIR`、`INVALID_PROJECT_CONFIG`。
- 快照：`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`（结构、状态、重复 ID、空配置项、非法表行、空变更记录、别名并存、基线/核验步骤非法等）、`INVALID_SNAPSHOT_META`、`UNSUPPORTED_SNAPSHOT_VERSION`、`SNAPSHOT_TOO_LARGE`。
- 失败一律在写产物与创建 run 之前发生：不生成报告、不新增运行证据、不改写快照或项目配置。按 stderr 的 message 修正输入后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制

- **未实现**：连接 SAP、读取实时 IMG/SPRO 配置/自定义表/基线、修改配置或传输请求、自动生成或更新配置手册、验证配置正确性或与生产一致性、截图、非 zh-CN 交付。
- 文档内容仅为输入快照的整理与缺口呈现：`read` 只表示快照声明已读取，不代表配置正确；`unavailable` / `notProvided` / 省略表行/基线/变更均保持缺口状态，不被当作无配置、默认值或“与标准一致”。核验步骤为待人工执行的清单，本技能未执行任何核验。
- 报告不是 SAP 官方配置文档、配置签核或上线依据；合成快照（`meta.synthetic: true`）仅用于功能验证，不代表任何真实系统。

## 交付回复

中文简洁汇报：项目/模块/范围、活动状态计数（read/unavailable/notProvided）、配置项/表/表行/变更/基线统计与缺口计数、tone/verdict 要点（未读取/未提供与缺口码）、报告路径与 runId；明确快照是否合成、未连接 SAP、未读取实时 IMG、未修改配置，并提醒 unavailable/notProvided 与未提供项不得视为无配置或默认值，下一步由配置责任人按核验步骤只读确认。
