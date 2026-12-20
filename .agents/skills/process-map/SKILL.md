---
name: process-map
description: 基于本地流程地图快照生成中文只读流程地图报告：校验 L1–L4 层级与流程顺序边，统计节点数、层级分布与 fit/partial/gap/notAssessed，列出 Gap 与处置清单、未评估与未确认项，绘制内联 SVG 层级图与流程顺序图，输出 CBO/系统对应表、流程明细、KPI 与自包含 HTML、Markdown、JSON 报告。用于“画流程地图 / 梳理业务流程层级 / 看流程适配性 Gap / 生成流程现状报告 / 检查流程步骤负责人和系统 / 看 CBO 对象支撑哪些流程”。当前 v0.8.0 只读消费显式 --snapshot 的本地 JSON 快照，不连接 SAP、不读取实时流程或配置、不修改对象；notAssessed 不计为 fit，合成快照会显式标注。
---

# 流程地图与适配性只读报告（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式传入的流程地图快照并写本地报告与证据；不连接 SAP、不读取实时流程/配置/对象、不修改任何系统或快照。

## 何时使用

- 已有团队整理的流程层级快照（L1 流程域 → L2 流程 → L3 步骤 → L4 活动），需要一份中文流程地图与适配性（fit）评审报告。
- 想按层级统计节点数、fit / partial / gap / notAssessed 分布、Gap 数、CBO 覆盖对象数与未评估数，并列出 Gap 与处置清单。
- 需要查看每个节点的负责人、系统、CBO 对象、输入/输出/控制，以及 CBO 对象和系统分别对应哪些流程节点。
- 需要可离线查看、内联 SVG 层级图与流程顺序图、移动端可用、带快照指纹与合成声明的 HTML/Markdown/JSON 报告留档。
- 不用于：实时连接 SAP 读取流程/配置/对象或日志、流程挖掘、自动生成改造方案或工作量、修改 SAP 配置/对象、替代业务验收或正式评估结论。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的语言与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。本技能不依赖 `project-dashboard` 模型或任何 SAP 能力绑定。
2. 必须显式提供 `--snapshot <process.json>`：本地只读 JSON 快照，由用户/团队整理，**不是**从 SAP 实时读取的流程证据。脚本不读取实时系统、不补造缺失节点。
3. `meta.synthetic` 必须显式 true/false；true 时报告与 HTML 显示合成声明。不得写入凭据、个人敏感信息或不相关业务数据。
4. 输入快照只读，不被改写；参数、ID 与快照校验全部在写产物与创建 run 之前完成，非法输入不写任何产物、不建 run。

## 输入快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`scope`、`nodes`（非空数组）、`edges?`。

### `meta`

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `id` | 是 | 2–64 位字母、数字、点、下划线或连字符，以字母或数字开头；用作默认报告 ID/产物目录 |
| `synthetic` | 是 | **必须显式** true 或 false，字符串/缺省均拒绝 |
| `capturedAt` | 否 | 提供时为非空字符串（仅记录/展示） |
| `source` | 否 | 提供时为非空字符串（来源说明） |
| `system?` | 否 | 非空字符串或对象（如 `{"sid":"QAS","client":"100"}`，仅展示） |
| `asOf` | 否 | 有效 `YYYY-MM-DD` 日期（评估日，仅展示） |

### `scope`

- `module`：必填，1–32 字符的非空字符串（如 `MM`、`SD`）。
- `processName?`：可选，1–120 字符的流程范围名称（如“采购到付款”）。

### `nodes[]`（1–500 个；`id` 唯一且安全）

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `id` | 是 | 1–64 位字母、数字、点、下划线或连字符，以字母或数字开头；全局唯一、区分大小写 |
| `name` | 是 | 非空字符串，≤200 字符，不含控制字符 |
| `level` | 是 | `L1`（流程域）`|` `L2`（流程）`|` `L3`（步骤）`|` `L4`（活动） |
| `parent?` | 条件 | L1 根节点不得提供；L2–L4 必须提供，且指向**存在且层级恰为上一级**的节点（L2→L1、L3→L2、L4→L3）；禁止自引用/循环 |
| `owner?` | 否 | 非空字符串 ≤100；缺失产生 `MISSING_OWNER` 警告 |
| `system?` | 否 | 非空字符串 ≤100；与 `systems` 合并去重后作为节点系统；均缺失产生 `MISSING_SYSTEM` 警告 |
| `systems?` | 否 | 字符串数组，≤20 项、每项 ≤100；与 `system` 合并去重（不区分大小写，保留首次写法） |
| `description?` | 否 | 非空字符串 ≤500 |
| `fit` | 是 | `fit`（满足）`|` `partial`（部分满足）`|` `gap`（缺口）`|` `notAssessed`（未评估） |
| `cboObjects?` | 否 | CBO 对象名数组，≤100 项；每项 1–80 位字母、数字、下划线、斜杠、美元符号、点或连字符，必须匹配 `^[A-Za-z0-9_/$][A-Za-z0-9_/$.-]{0,79}$`；节点内不区分大小写去重并记 `DUPLICATE_CBO` 警告 |
| `inputs?` / `outputs?` / `controls?` | 否 | 字符串数组，各 ≤50 项、每项 ≤200；重复项按首次出现去重 |
| `note?` | 否 | 非空字符串 ≤500；gap 节点缺 note 记 `GAP_WITHOUT_NOTE`，partial 缺 note 记 `PARTIAL_WITHOUT_NOTE` |

`nodes` 数组顺序即声明顺序：同一父节点下的子节点按数组顺序展示；层级树先序（DFS）决定摘要、明细和处置清单的平局顺序。

### `edges?[]`（0–1000 条，可选）

`{ from, to, label? }`：`from`、`to` 必须为已存在节点 ID 且不能相同；同一 `from → to` 只允许一条（`DUPLICATE_EDGE`）；`label?` 为非空字符串 ≤80；边形成有向循环时拒绝（`EDGE_CYCLE`）。边表示声明的先后/衔接（from 先于 to），不是运行时流程日志。`flowOrder` 是仅取边涉及节点、按节点声明顺序为同层平局决胜的稳定拓扑序。

示例（合成样例）：

```json
{"schemaVersion":1,"meta":{"id":"PROC-MM-01","synthetic":true,"capturedAt":"2027-01-20T09:00:00+08:00","source":"流程工作坊人工整理（合成样例）","system":{"sid":"QAS","client":"100"},"asOf":"2027-01-20"},"scope":{"module":"MM","processName":"采购到付款"},"nodes":[{"id":"DOM-P2P","name":"采购到付款","level":"L1","owner":"采购流程组","system":"S/4HANA","fit":"partial","description":"合成样例：端到端采购流程域"},{"id":"PR","name":"采购申请","level":"L2","parent":"DOM-P2P","owner":"采购部","system":"S/4HANA","fit":"fit","cboObjects":["ZMMT_PR_HDR","ZMMT_PR_ITEM"]},{"id":"PR-CREATE","name":"创建采购申请","level":"L3","parent":"PR","owner":"采购员","system":"S/4HANA","fit":"fit","cboObjects":["ZMMT_PR_HDR"],"inputs":["需求清单"],"outputs":["采购申请"],"controls":["预算检查"]},{"id":"PO","name":"采购订单","level":"L2","parent":"DOM-P2P","owner":"采购部","systems":["S/4HANA","ZMM_APPROVAL"],"fit":"gap","cboObjects":["ZMMT_PO_HDR"],"note":"合成样例：审批未覆盖委外订单"}],"edges":[{"from":"PR-CREATE","to":"PO","label":"转采购订单"}]}
```

## 执行

```bash
node .agents/skills/process-map/scripts/process-map.mjs --snapshot <process.json>
# 可选：--id <id> 覆盖产物/报告 id（默认 meta.id）；项目不在当前目录：--root <dir>
```

- `--id` 与 `meta.id` 均须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`，防止路径穿越；`--id` 不改变快照身份（`report.snapshot.id` 仍为 `meta.id`）。
- `--snapshot` 相对路径按项目根解析，也可给绝对路径。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`warnings`（唯一警告码）、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。退出码 0；参数/输入/快照错误退出码 1；未预期内部错误退出码 2。错误写 stderr JSON `{ok:false,error:{code,message}}`。

## 校验与错误码

| 错误码 | 触发条件 |
| --- | --- |
| `NOT_INITIALIZED` / `UNSUPPORTED_LANGUAGE` / `INVALID_ARTIFACTS_DIR` / `INVALID_ARGUMENTS` / `SNAPSHOT_REQUIRED` / `INVALID_ID` / `SNAPSHOT_NOT_FOUND` | 项目未初始化、语言不支持、产物目录非法、未知参数/多余位置参数/缺少参数值、缺少 `--snapshot`、`--id` 非法、快照文件不存在或不是文件 |
| `INVALID_SNAPSHOT_JSON` / `UNSUPPORTED_SNAPSHOT_VERSION` / `INVALID_SNAPSHOT` | JSON 解析失败、不是 `schemaVersion: 1`、顶层不是对象 |
| `INVALID_SNAPSHOT_META` | `meta` 缺失/非对象、`meta.synthetic` 非显式布尔、`meta.id` 非法、`capturedAt`/`source` 非字符串或为空、`asOf` 非法日期、`system` 不是字符串/对象 |
| `INVALID_SCOPE` | `scope` 缺失/非对象、`module` 缺失或非法、`processName` 类型/长度非法 |
| `NO_NODES` / `SNAPSHOT_TOO_LARGE` | `nodes` 缺失/非数组/空数组；节点数 >500 或边数 >1000 |
| `INVALID_NODE` / `DUPLICATE_NODE` | 节点字段缺失/类型/枚举/长度/字符非法（含 `cboObjects` 名称非法）；节点 `id` 重复 |
| `INVALID_HIERARCHY` | L1 提供了 parent；L2–L4 缺少 parent、parent 不存在、parent 层级不是上一级、自引用或循环 |
| `INVALID_EDGE` / `UNKNOWN_EDGE_NODE` / `DUPLICATE_EDGE` / `EDGE_CYCLE` | 边结构/字段非法或自环；端点节点不存在；同一 `from → to` 重复；边形成有向循环 |

校验失败时不会创建 `sap-artifacts/process/` 产物或新的运行证据。按 stderr message 修正参数或快照后重试一次；不要修改脚本、伪造快照或绕过校验。

## 确定性规则与口径

### 层级与顺序

- 根节点只能是 L1 流程域；L2–L4 的 parent 必须存在、层级恰为上一级（L2→L1、L3→L2、L4→L3），`parent` 不能是自身；层级链不允许循环。
- 有向边 `edges` 只允许引用已存在节点，不能自环、重复或成环；无 `edges` 时仍按 `nodes` 声明顺序与父子层级定义流程顺序（树先序）。
- `flowOrder` 仅在存在 `edges` 时用于流程顺序图与 Markdown 流程链：只包含边涉及节点，按“同层以节点层级树先序平局决胜”的稳定拓扑排序输出。

### fit 语义与结论（tone）

- `fit` / `partial` / `gap` / `notAssessed` 完全沿用快照声明；**`notAssessed` 表示未评估，绝不计为 `fit`，也不计入已评估占比的分母**。缺失负责人/系统或重复项等只产生警告。
- `tone=red`：存在至少 1 个 `gap` 节点。`tone=amber`：无 gap，但存在 `partial` 或 `notAssessed` 节点，或存在数据警告。`tone=green`：全部节点为 `fit` 且无数据警告。
- `reasonCodes` 按 `GAP_PRESENT`、`PARTIAL_PRESENT`、`NOT_ASSESSED_PRESENT`、`DATA_WARNINGS` 顺序取命中项。
- `green` 仅表示快照口径下没有命中当前规则，不代表真实系统已验证、流程已验收或改造完成。

### KPI 与分母口径

- `resultSummary.counts.nodes`：`total`、`byLevel {L1..L4}`、`byFit {fit,partial,gap,notAssessed}`、`assessed = fit+partial+gap`、`gaps`、`partial`、`notAssessed`、`fit`。
- `ratios.fitOfTotal = fit / 节点总数`（分母**包含** `notAssessed`）；`ratios.fitOfAssessed = fit / (fit+partial+gap)`（分母**不含** `notAssessed`，无已评估节点时为 `null`，界面显示 `—`，不按 0 或 fit 处理）。
- `assessedOfTotal`、`partialOfTotal`、`gapOfTotal`、`notAssessedOfTotal` 均以节点总数为分母；比例保留 4 位小数。
- KPI 卡：节点总数、fit、partial、Gap 数、未评估数、CBO 覆盖对象数、流程顺序连接（边数/覆盖节点）、数据警告；KPI 说明文字中写明上述分母口径。

### 警告（数据质量，不阻断生成）

| 警告码 | 触发条件 |
| --- | --- |
| `MISSING_OWNER` | 节点未提供 `owner` |
| `MISSING_SYSTEM` | 节点既无 `system` 也无 `systems` |
| `DUPLICATE_CBO` | 同一节点 `cboObjects` 中不区分大小写重复出现某 CBO 名；按首次出现去重并计数 |
| `DUPLICATE_NODE_NAME` | 同父同层节点出现重复名称（trim 后不区分大小写），列出全部节点 ID |
| `GAP_WITHOUT_NOTE` | `fit=gap` 但未提供 `note` |
| `PARTIAL_WITHOUT_NOTE` | `fit=partial` 但未提供 `note` |

警告数组按上表规则码顺序汇总；`resultSummary.counts.warnings.codes` 为命中的唯一规则码。

### 聚合与排序

- **流程总览**：每个 L2 流程一行，统计其整棵子树（含自身与下级）的节点数、L3/L4 数、fit/partial/gap/notAssessed、去重 CBO 数、负责人与系统；某 L1 没有 L2 子节点时回退为该 L1 一行。
- **流程明细**：按层级树先序列出全部 L2/L3/L4 节点。
- **Gap 与处置清单**：按 `gap → partial → notAssessed → fit` 排序，同级别按层级树先序；每项含结论徽标、说明/备注、规则建议（fit 需人工复核、partial 补缺、gap 制定处置方案、notAssessed 不得按 fit 处理）及节点/上级/负责人/系统/CBO 元信息。
- **CBO 对象对应表**：节点 `cboObjects` 按名称不区分大小写归并（显示首次出现写法）；表列含关联节点数、涉及节点、涉及层级、涉及系统、最高关注（按 gap → partial → notAssessed → fit 计算）；按最高关注、关联节点数降序、名称升序排序。同一对象出现在多个节点属于正常复用，不算警告。
- **系统对应表**：合并节点 `system` 与 `systems`（不区分大小写去重）后按系统汇总关联节点数、节点、负责人、各评估数量与最高关注；排序同 CBO 对应表。
- **图示截断**：HTML 内联 SVG 层级图最多展示 80 个节点（层级树先序），流程顺序图最多展示 60 个边涉及节点；超出时在图下方说明“展示 N / 总数”，Markdown 与 JSON 始终保留全部节点/边。

## 产物与证据

- **报告**：`sap-artifacts/process/<id>/<id>-process-map-zh-CN.html`（自包含简体中文离线 HTML，无外部资源或脚本；含 hero 结论、元信息、合成声明与只读声明、KPI 卡、内联 SVG 层级树图与流程顺序图/图例、流程总览表、流程明细表、Gap 与处置清单、CBO/系统对应表、数据警告、未确认项与边界、快照 SHA-256 指纹；移动端可横向滚动表格与图示）、同目录 `.md`（含嵌套层级列表与流程链）、`.json`。
- **JSON**：`kind: "process-map"`、`id`、`language`、`title`、`subtitle`、`verdict`、`tone`、`summary`、`scope`、`kpis`、`sections`（`hierarchy`、有边时的 `flowChain`、`overview`、`details`、`disposition`、`cboMapping`、`systemMapping`、`warnings`、`unconfirmed`）、`notices`、`snapshot`（含 `sha256`、`synthetic`、`asOf` 等）、`nodes`、`edges`、`roots`、`flowOrder`、`overview`、`cboMapping`、`systemMapping`、`disposition`、`warnings`、`notAssessedNodeIds`、`gapNodeIds`、`partialNodeIds`、`diagram`、`resultSummary`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`。事件：`snapshot-read`（`observed`，快照 ID/SHA-256/是否合成/字节数）、`process-map-analyzed`（`inferred`，节点/层级/评估/Gap/CBO/警告计数与 reasonCodes）、`process-map-rendered`（`observed`，报告 ID、verdict、tone、counts）、`run-finished`。`run.json` 的 `inputs` 含 `snapshotId`、`reportId`、`snapshotSha256`、`snapshotSynthetic`，`outputs` 为 3 个产物路径，`warnings` 为警告码。
- 不修改输入快照、项目配置或任何既有产物。

## 范围限制（明确未实现）

- 未实现：连接 SAP 实时读取流程、配置、对象或日志；流程挖掘/运行时日志还原；自动生成改造方案、工作量估算或排期；修改 SAP 配置、对象或业务数据；非 zh-CN 交付语言；除 HTML/Markdown/JSON 外的交付格式。
- 所有 fit/partial/gap/notAssessed、负责人、系统、CBO 与顺序边均为快照声明，属于只读快照口径，不是 SAP 官方流程结论、实时验证或验收签核；处置建议需业务与 IT 负责人确认。

## 交付回复

中文简洁汇报：先给 `tone`/verdict 与关键计数（节点、L1–L4、fit/partial/gap/notAssessed、Gap、CBO 覆盖对象、警告），再列 Gap/partial/未评估要点与警告，说明是否合成快照、三格式产物路径与 runId；明确未连接 SAP、未修改输入快照、notAssessed 未按 fit 处理，下一步由人工确认评估证据与处置方案。
