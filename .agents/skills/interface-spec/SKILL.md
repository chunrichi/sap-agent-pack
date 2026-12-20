---
name: interface-spec
description: 基于接口定义快照生成中文接口映射规格说明书：校验接口字段、方向、映射引用与重复，计算目标/源字段映射覆盖率、必填缺口与类型/长度启发式风险，输出接口映射规格表、校验发现、未解决项与前置假设，并写出自包含 HTML、Markdown 与 JSON。用于“写接口映射规格 / 生成接口规格说明书 / 梳理源字段到目标字段的映射 / 检查接口必填字段是否漏映射 / 评估字段类型与长度风险”。当前 v0.8.0 只读消费显式 --snapshot 的本地 JSON 快照，不连接 SAP、不读取真实 DDIC、不生成或执行转换代码；类型与长度兼容只是启发式提示，不替代联调验证。
---

# 接口映射规格说明书（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读取显式传入的 JSON 接口定义快照并写本地规格与证据；不连接 SAP、不读取真实 DDIC、不生成或执行转换代码、不修改快照。

## 何时使用

- 接口设计评审前，需要一份可复核的中文接口映射规格表：源字段、目标字段、转换规则、必填与状态/备注。
- 想系统检查必填目标是否漏映射、源字段是否未被使用、同一目标是否重复映射、字段类型族/长度是否存在启发式风险。
- 生成带快照指纹、合成声明与校验发现的离线 HTML/Markdown/JSON 规格留档。
- 不用于：实时读取 SAP DDIC/接口仓库、生成或运行转换程序、执行接口联调、验证域值/小数位/单位/消息映射、替代接口开发或测试。

## 前置与输入

- 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的语言与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。
- 必须显式提供 `--snapshot <interface.json>`；路径相对项目根解析，也可给绝对路径。快照是人工或只读导出整理的声明性输入，来源写入 `meta.source`；脚本不读取绑定、不补造字段。
- **不得写入凭据、个人敏感信息或不相关业务数据**。所有输出顺序与计数均为确定性（`generatedAt` 与 runId 除外）；输入数组顺序决定表格行序与发现编号。

## 输入快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`interface`、`sourceFields`、`targetFields`、`mappings`、`assumptions?`、`openIssues?`。

- **`meta`**：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头，用于产物目录/文件名）、`synthetic`（**必须显式 true 或 false**；true 时报告显示合成样例横幅）、`capturedAt?`、`source?`（提供时为非空字符串）、`system?`（非空字符串或对象）、`asOf?`（有效 YYYY-MM-DD，仅记录）。
- **`interface`**：`name`（非空，≤200 字符）、`direction`（严格取 `inbound | outbound | bidirectional`）、`description`（非空，≤2000）、`sourceSystem`（非空，≤200）、`targetSystem`（非空，≤200）、`trigger?`（触发方式，非空字符串，≤500；省略在表格中显示“未提供”）。
- **`sourceFields[]` / `targetFields[]`**：各自为非空数组（各 ≤500 个字段）。字段对象：
  - `name`：必填，1–64 字符、去首尾空白后非空、不得含控制字符/换行；同一数组内**不区分大小写唯一**；源与目标是两个独立命名空间。
  - `type`：必填，1–32 位字母/数字/下划线（如 `CHAR`、`INT4`、`DATS`），输出规范化为大写；内置类型族见下。
  - `length?`：可选，1–100000 的整数；省略表示未声明长度，不参与长度比较。
  - `required?`：可选布尔，默认 `false`。
  - `label?`（≤100）、`description?`（≤500）：可选非空字符串，仅展示。
- **`mappings[]`**：非空数组（≤1000 条）；每条映射对象：
  - `targetField`：必填，必须引用 `targetFields` 中的字段（不区分大小写解析到规范名）；一个目标字段**只能被映射一次**。
  - `sourceField?` 与 `fixedValue?`：**必须二选一**。`sourceField` 必须引用 `sourceFields` 中的字段；`fixedValue` 仅接受非空字符串、有限数字或布尔值。两者同时提供或都未提供均为快照错误。
  - `transform?`：可选非空字符串（≤1000），原样记录，不生成、不执行；`required?`：可选布尔，与目标字段 `required` 取逻辑或决定该目标的“有效必填”；`note?`：可选非空字符串（≤500）。
- **`assumptions?[]`**、**`openIssues?[]`**：可选字符串数组，各 ≤50 条、每条 ≤500 字符、不得为空串；重复项去重并保留首次顺序。`openIssues` 每条生成一条 `MANUAL_OPEN_ISSUE` 待确认发现。
- 上限：字段各 500、映射 1000、数组 50；超限报 `SNAPSHOT_TOO_LARGE`。状态数组/对象类型错误、重复、未知引用、空字段名、空映射列表都是快照错误（见错误码）。
- 顶层未列出的扩展字段（如预置 `messages` / `errors`）不参与校验与报告；本技能只按上述结构消费快照。

合成样例：

```json
{"schemaVersion":1,"meta":{"id":"IF-MM-PO-01","synthetic":true,"capturedAt":"2027-02-01T10:00:00+08:00","source":"合成样例：采购订单接口定义工作底稿","system":{"sid":"DEV","client":"100"}},"interface":{"name":"采购订单同步接口","direction":"outbound","description":"将采购订单抬头与行项目同步至外部系统","sourceSystem":"S/4HANA 采购","targetSystem":"外部采购平台","trigger":"采购订单审批通过后触发"},"sourceFields":[{"name":"EBELN","type":"CHAR","length":10,"required":true,"label":"采购订单号"},{"name":"BUKRS","type":"CHAR","length":4,"required":true,"label":"公司代码"},{"name":"WAERS","type":"CUKY","length":5,"required":false,"label":"币种"}],"targetFields":[{"name":"PoNumber","type":"CHAR","length":10,"required":true,"label":"采购订单号"},{"name":"CompanyCode","type":"CHAR","length":4,"required":true,"label":"公司代码"},{"name":"SourceSystem","type":"CHAR","length":10,"required":true,"label":"来源系统"},{"name":"Currency","type":"CHAR","length":3,"required":false,"label":"币种"}],"mappings":[{"sourceField":"EBELN","targetField":"PoNumber","transform":"去除首尾空白","required":true,"note":"示例转换说明"},{"sourceField":"BUKRS","targetField":"CompanyCode"},{"targetField":"SourceSystem","fixedValue":"S4-PROD"},{"sourceField":"WAERS","targetField":"Currency"}],"assumptions":["外部系统只接受 ISO 币种代码，转换由接口中间件负责"],"openIssues":["合成样例：错误消息回传格式待确认"]}
```

## 执行

```bash
node .agents/skills/interface-spec/scripts/interface-spec.mjs --snapshot <interface.json> [--id <id>] [--root <dir>]
```

- `--id` 可选，覆盖产物/报告 id（默认 `meta.id`），须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`；报告内 `snapshot.id` 仍为 `meta.id`。所有路径由该安全 id 组成，防止路径穿越。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`findings`、`unresolvedItems`、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 退出码：0 成功；1 参数/输入/快照校验错误或已知错误；2 未预期内部错误。失败时 stderr 输出 JSON：`{ok:false,error:{code,message}}`。

## 硬校验（失败即拒绝，不写产物/不建 run）

| 情况 | 错误码 |
| --- | --- |
| 未初始化项目、未知参数/多余位置参数/缺少参数值、未传 `--snapshot`、快照不存在/不是文件、JSON 解析失败、非 `schemaVersion: 1` | `NOT_INITIALIZED`、`INVALID_ARGUMENTS`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION` |
| `meta` 缺失、`meta.synthetic` 非显式布尔、`meta.id` 非法、`asOf` 日期非法、`capturedAt/source/system` 类型错误 | `INVALID_SNAPSHOT_META` |
| 顶层非对象；`interface` 缺失/字段非法；`direction` 不在枚举；`sourceFields/targetFields` 缺失、空或非数组；空字段名/非法类型/长度/required；重复字段名（不区分大小写）；`mappings` 缺失/空/非数组；映射引用未知源/目标字段；同一目标多次映射；映射既无 `sourceField` 也无 `fixedValue` 或两者同时提供；`transform/fixedValue/note` 非法；`assumptions/openIssues` 非法或含空串；`--id` 非法 | `INVALID_SNAPSHOT`（`--id` 为 `INVALID_ID`） |
| 字段/映射/数组超过上限 | `SNAPSHOT_TOO_LARGE` |
| 语言不支持、产物目录配置非法、项目配置损坏 | `UNSUPPORTED_LANGUAGE`、`INVALID_ARTIFACTS_DIR`、`INVALID_PROJECT_CONFIG` |

校验失败时不会创建 `sap-artifacts/interfaces/` 产物或新的运行目录；按 stderr message 修正参数或快照后重试一次，不要修改脚本、伪造快照或绕过校验。

## 确定性规则与口径

### 字段映射状态（每个目标字段一行，按目标字段输入顺序）

- **有效必填** = `targetField.required === true` 或该目标映射的 `mapping.required === true`（逻辑或）；否则为可选。
- **已映射**：目标有映射且使用 `sourceField`；**固定值**：目标有映射且使用 `fixedValue`；**缺失（必填）/缺失（可选）**：目标无映射。缺失不是错误，而是“未解决项”（必填=阻断，可选=待确认）。
- 映射规则列仅原样展示 `transform`（若有）与 `fixedValue = "值"`；没有声明则显示“—”，不推断、不编造转换代码。`note` 与相关规则码写在“状态/备注”。

### 校验发现

| 规则码 | 触发条件 | 级别 |
| --- | --- | --- |
| `REQUIRED_TARGET_UNMAPPED` | 有效必填的目标字段无映射 | 阻断（blocking） |
| `OPTIONAL_TARGET_UNMAPPED` | 可选的目标字段无映射 | 待确认（attention） |
| `REQUIRED_SOURCE_UNMAPPED` | 必填源字段未被任何映射引用为 `sourceField` | 待确认（attention） |
| `OPTIONAL_SOURCE_UNMAPPED` | 可选源字段未被任何映射引用 | 提示（info） |
| `TYPE_FAMILY_MISMATCH` | 映射两端类型规范化后不同，且两者类型族均已识别且不同 | 待确认（attention） |
| `TYPE_UNKNOWN` | 映射两端类型不同，且至少一端不在内置类型族（无法启发式判断） | 待确认（attention） |
| `LENGTH_RISK` | 映射两端都声明了 `length` 且源长度 > 目标长度（可能截断） | 待确认（attention） |
| `MANUAL_OPEN_ISSUE` | `openIssues` 中每一条人工未决项 | 待确认（attention） |

- 发现按固定顺序编号 `FND-001…`：目标缺口（按目标字段顺序）→ 源字段未使用（按源字段顺序）→ 映射类型/长度风险（按映射顺序，同一映射先类型后长度）→ 人工未决项（按输入顺序）。同一规则码可在多行重复出现。
- **类型族是内置简单映射，不是 SAP 类型系统**：`character` = CHAR、C、STRING、SSTRING、TEXT、CLNT、LANG、UNIT、CUKY；`numeric` = NUMC、INT/INT1/INT2/INT4/INT8、DEC、CURR、QUAN、FLTP、DECF、NUM、DECIMAL、PREC；`date` = DATS、DATE；`time` = TIMS、TIME；`timestamp` = TIMESTAMP、TIMESTAMPL、UTCLONG、TZNTSTMPS；`binary` = RAW、RAWSTRING、XSTRING、HEX、RAW16；`boolean` = BOOLEAN、BOOL；其余为 `other`。两端类型文本完全相同（大写后）视为同类型，不报类型风险；同族不报类型风险。即使提供 `transform` 仍保留风险提示供人工确认。
- 规则只检查“已声明的字段/映射/长度”；未声明长度的字段不比较长度。`MANUAL_OPEN_ISSUE` 无条件计入待确认，不阻断生成。

### 结论与统计

- `tone = red`：存在任一 **blocking** 发现；`tone = amber`：无阻断但存在任一 **attention** 发现；`tone = green`：仅有提示级发现或无发现。`tone` 只表示本规格的完善度，不是接口正确性或可上线结论。
- `resultSummary.counts`：字段/映射总数、source/fixed 映射数、带 transform 的映射数、已映射/未映射目标数、必填/可选目标数、必填目标缺口、已使用/未使用源字段数、必填/可选源字段未使用数。
- `resultSummary.coverage`：`target`、`requiredTarget`、`source` 各含 `total / mapped / ratePct`（百分比保留 1 位小数；分母为 0 时 `ratePct = null`，显示“—”）。`requiredTargets` 按“有效必填”统计。
- `resultSummary.risks`：`familyMismatch / lengthInsufficient / unknownType / mappingsWithRisk / total`（`mappingsWithRisk` 为涉及至少一条类型/长度风险的映射数，`total` 为风险发现条数）。
- `resultSummary.findings`：`total / blocking / attention / info / byCode`（`byCode` 含全部规则码的计数）；`reasonCodes` 为阻断/待确认发现的规则码（按上表顺序去重）；`unresolvedCount` = blocking + attention 发现数；`assumptions` = 4 条内置口径假设 + 输入 `assumptions` 去重后的总数。

## 产物与证据

- 报告：`sap-artifacts/interfaces/<id>/<id>-interface-spec-zh-CN.html`（自包含简体中文离线 HTML，使用通用只读报告壳）、同目录 `.md`、`.json`；`<id>` 为报告 id（`--id` 或 `meta.id`）。
- 报告章节（section id）：`overview`（接口概览）、`mappingTable`（五列：源字段 | 目标字段 | 转换规则 | 必填 | 状态/备注）、`sourceUsage`（源字段使用情况）、`validationFindings`（校验发现）、`unresolved`（未解决项）、`assumptions`（前置假设）。HTML 顶部含 KPI、合成样例横幅（仅 `synthetic: true`）、只读声明、快照 SHA-256 指纹；移动端可用且无外部资源或脚本。
- JSON：报告字段 + `interface`、`sourceFields`、`targetFields`、`mappings`、`assumptions`、`findings`、`unresolvedItems`、`resultSummary`、`snapshot`（含 `sha256`、`synthetic`）。
- 证据：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`：`snapshot-read`（observed，快照 ID/SHA-256/字节数/是否合成）、`interface-spec-validated`（inferred，计数/风险/发现/未解决项）、`interface-spec-rendered`（observed，报告 id/结论/tone/摘要）；`outputs` 为 3 个产物相对路径，`warnings` 为待确认/阻断规则码。输入快照只读，SHA-256 写入报告后不变。

## 错误码与失败处理

- 参数/环境：`INVALID_ARGUMENTS`、`INVALID_ID`、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARTIFACTS_DIR`、`INVALID_PROJECT_CONFIG`。
- 快照：`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`（结构/字段/方向/重复/未知引用/重复目标映射/映射二选一/空映射列表/空字段名/空 transform 等）、`INVALID_SNAPSHOT_META`、`UNSUPPORTED_SNAPSHOT_VERSION`、`SNAPSHOT_TOO_LARGE`。
- 失败一律在写产物与创建 run 之前发生：不生成报告、不新增运行证据、不改写快照或项目配置。按 stderr 的 message 修正输入后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制

- **未实现**：连接 SAP 或读取真实 DDIC/接口仓库/IDoc 元数据、生成或执行转换代码/映射程序、运行接口联调或数据验证、解析 `transform` 内容做真实类型推导、验证域值/小数位/单位/消息与错误映射/幂等与异常处理、多语言交付。
- 类型族与长度判断仅为基于声明的启发式提示，**不是 SAP 类型系统**，也不能证明映射在运行时正确；源字段未使用/可选目标未映射仅是快照口径，不代表字段可删除或接口可交付。所有发现需由接口责任人在联调与数据字典核对中确认。
- 报告不是 SAP 官方接口规格、开发任务书或上线批准；合成快照（`meta.synthetic: true`）仅用于功能验证，不代表任何真实系统。

## 交付回复

中文简洁汇报：接口名称/方向、目标字段覆盖率与必填缺口、未使用源字段（必填/可选）、类型/长度风险与未解决项计数、tone/verdict 要点（阻断/待确认规则码）、报告路径与 runId；明确快照是否合成、未连接 SAP、未执行转换、类型/长度仅为启发式提示，下一步由接口责任人在联调前核实。
