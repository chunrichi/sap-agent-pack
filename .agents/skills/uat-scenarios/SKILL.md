---
name: uat-scenarios
description: 基于团队整理的 UAT/SIT 测试场景与执行快照生成中文只读测试执行报告：校验场景、步骤、结果、缺陷及关联，按优先级归并场景结果，区分已执行与全量口径计算通过率（notRun 不计通过），列出阻断项、注意项、未执行清单、步骤明细与缺陷台账，输出自包含离线 HTML、Markdown、JSON 以及平铺步骤/缺陷 CSV。用于“生成 UAT 报告 / SIT 测试执行汇总 / 场景通过率 / 未执行步骤清单 / 阻断与失败步骤 / 缺陷台账导出 CSV / 看哪些场景失败或被阻断”。当前 v0.7.0 只读消费显式 --snapshot 的本地 JSON 快照，不连接 SAP 或测试管理工具、不执行测试步骤、不创建/更新/关闭缺陷、不代表验收签核。
---

# UAT/SIT 测试场景与执行只读报告（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式传入的 UAT/SIT 场景与执行快照，写本地报告、CSV 与证据；不连接 SAP、不执行测试步骤、不修改快照或任何系统。

## 何时使用

- 团队已整理 UAT 或 SIT 的场景、步骤执行结果、实际结果、证据与缺陷台账，需要一份可复核的中文执行报告。
- 需要明确区分“通过 / 失败 / 阻断 / 未执行”，按清晰口径计算通过率（**notRun 绝不计为通过**），并列出阻断项、注意项、未执行清单、步骤明细与缺陷台账。
- 需要把步骤明细与缺陷台账导出为可离线打开和二次处理的 CSV。
- 不用于：连接 SAP 或测试管理工具实时采集/执行场景；自动执行测试步骤或附件下载；创建、更新、关闭或重新定级缺陷；UAT/SIT 验收签核、上线批准；环境检查或准入/退出准则门禁判定。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化，存在 `.sap-workbench/project.yaml`；项目不在当前目录时用 `--root <dir>`。本技能不依赖 `project-dashboard` 模型，不创建或修改模型。
2. 必须显式提供 `--snapshot <uat.json>`；快照由人工/项目团队或宿主整理，是声明性输入，不是 SAP 遥测。脚本不读取绑定、不连接实时系统、不补造缺失数据。
3. `meta.synthetic` 必须显式 true/false；true 时报告显示合成样例 banner。不得写入凭据、个人敏感信息或不相关业务数据。输入只读，不被改写。

## 快照结构（schemaVersion 1）

顶层：`schemaVersion`（必须为 1）、`meta`、`scope`、`scenarios`，以及可选 `defects`、`environment`、`entryCriteria`、`exitCriteria`。未知字段被忽略。

- **`meta`（必填对象）**：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头；用于产物目录与默认报告 id）、`synthetic`（**必须显式 true 或 false**）、`capturedAt`（必填非空字符串，建议 ISO 8601）、`source`（必填非空字符串）、`asOf`（必填有效 `YYYY-MM-DD` 评估日）、`system?`（非空字符串或对象）、`round?`（字符串或数字，如 `UAT-2` 或 `2`）。
- **`scope`（必填对象）**：`kind`（必填 `UAT` 或 `SIT`，大小写敏感）、`module?`、`process?`、`tester?`（提供时为非空字符串，最长 120 字符）。仅用于展示与过滤说明。
- **`scenarios`（必填非空数组，最多 200 个）**：每个场景 `{ id, title, description?, priority?, owner?, steps }`：
  - `id`：必填，1–64 位字母/数字/点/下划线/连字符且以字母或数字开头；全局唯一。
  - `title`：必填非空字符串（≤200 字符）；`description?`（≤2000 字符）；`owner?`（≤120 字符）。
  - `priority?`：可选 `critical | high | medium | low`，仅展示，**不参与 tone 判定**。
  - `steps`：必填非空数组（**缺失、非数组或空数组都拒绝**），单场景最多 100 个步骤，全部场景合计最多 2000 个步骤。
- **`steps[]`**：`{ id?, action, expected, result, actual?, evidence?, defectId? }`：
  - `id?`：省略时自动生成 `S<场景序号两位>-T<步骤序号两位>`（如 `S01-T02`），全局唯一；显式提供时须为 1–64 位安全 ID。**步骤 ID 在所有场景间全局唯一**（重复即拒绝）。
  - `action`、`expected`：必填非空字符串（各 ≤500 字符）；缺失即拒绝。
  - `result`：必填，`passed | failed | blocked | notRun` 之一。
  - `actual?`（≤1000 字符）、`evidence?`（≤1000 字符）：可选非空字符串。
  - `defectId?`：可选缺陷 ID 引用（≤64 字符）；引用未知缺陷记 `UNKNOWN_DEFECT_ID` 警告，不拒绝。
- **`defects?`（可选数组，最多 1000 个）**：`{ id, title, severity, status, scenarioId?, stepId?, note? }`：
  - `id`：必填安全 ID，全局唯一；`title` 必填非空（≤300 字符）。
  - `severity`：必填 `critical | high | medium | low`；`status`：必填 `open | inProgress | fixed | closed | rejected`。
  - `scenarioId?`、`stepId?`：可选引用（≤64 字符，不得含控制字符）；未知引用**不拒绝**，记入数据警告，缺陷仍进入台账与统计。
  - `note?`：可选非空字符串（≤1000 字符）。
- **可选展示字段（不做门禁判定）**：
  - `environment?`：非空字符串（≤500 字符）或对象（序列化后 ≤2000 字符）；对象按紧凑 JSON 展示。
  - `entryCriteria?`、`exitCriteria?`：各为字符串数组（最多 50 条，每条 ≤300 字符）；空数组等同未提供。**仅展示，不判断是否满足、不影响 tone**。
- **限额**（超过任意上限返回 `UAT_TOO_LARGE`，不写产物）：见上；各项文案上限同时适用于对象内所有可选文本（超长同样 `UAT_TOO_LARGE`）。

示例（合成样例）：

```json
{"schemaVersion":1,"meta":{"id":"UAT-2027-01","synthetic":true,"capturedAt":"2027-03-01T18:00:00+08:00","source":"合成样例：UAT 执行记录","system":{"sid":"QAS","client":"100"},"asOf":"2027-03-01","round":"UAT-2"},"scope":{"kind":"UAT","module":"MM","process":"采购到付款","tester":"采购关键用户组"},"environment":{"sid":"QAS","client":"100"},"entryCriteria":["合成样例：关键配置已传输"],"exitCriteria":["合成样例：无未关闭严重/高缺陷"],"scenarios":[{"id":"SC-PO-001","title":"创建采购订单","description":"合成样例：标准采购订单创建","priority":"high","owner":"采购关键用户","steps":[{"id":"ST-PO-001","action":"使用参考采购申请创建采购订单","expected":"采购订单保存成功且金额与申请一致","result":"passed","actual":"已保存，金额一致","evidence":"合成样例：执行截屏记录"},{"id":"ST-PO-002","action":"检查审批策略触发","expected":"按金额触发审批","result":"notRun"}]},{"id":"SC-PO-002","title":"收货与发票校验","priority":"critical","owner":"采购关键用户","steps":[{"id":"ST-PO-003","action":"参照采购订单收货","expected":"物料凭证生成","result":"failed","actual":"移动类型报错","evidence":"合成样例：错误消息","defectId":"DEF-001"}]}],"defects":[{"id":"DEF-001","title":"合成样例：收货移动类型报错","severity":"high","status":"open","scenarioId":"SC-PO-002","stepId":"ST-PO-003","note":"合成样例"}]}
```

## 执行

```bash
node .agents/skills/uat-scenarios/scripts/uat-scenarios.mjs --snapshot <uat.json> [--id <id>] [--root <dir>]
```

- `--snapshot` 必填，相对路径按项目根解析（也可用绝对路径）；`--root` 指定已初始化项目根目录（默认当前目录）；`--id` 可选，覆盖报告 id 与产物目录/文件名（默认 `meta.id`），必须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`；`--id` 不改变快照身份（`snapshot.id` 仍为 `meta.id`）。
- 成功 stdout 为 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`warnings`（唯一警告码数组）、`htmlPath`、`markdownPath`、`jsonPath`、`stepsCsvPath`、`defectsCsvPath`、`outputCount`（5）、`runId`。
- 成功退出码 0；已知参数/输入/快照校验错误退出码 1；未预期内部错误退出码 2。错误写 stderr JSON：`{ ok:false, error:{ code, message } }`。
- 全部参数、ID 与快照校验在写产物和创建 run 之前完成；失败不写任何产物、不创建 run 目录、不改写输入或项目配置。

## 确定性规则与口径

### 场景结果归并（优先级从高到低）

1. 任一 `failed` → `failed`；
2. 否则任一 `blocked` → `blocked`；
3. 否则全部 `passed` → `passed`；
4. 否则存在 `passed`（即含 `notRun` 且部分通过）→ `inProgress`（部分执行/进行中）；
5. 全部 `notRun` → `notRun`。

（`passed + notRun` → `inProgress`；`blocked + notRun` → `blocked`；`failed + 任意` → `failed`。）

### 步骤统计与通过率（分母必须区分）

- 步骤计数：`total / passed / failed / blocked / notRun`；`executed = passed + failed + blocked`（已执行/已尝试，记录任意非 notRun 结果）；`decided = passed + failed`（已判定通过或失败）。
- `rates.stepPassExecuted = passed / executed`（已执行口径；**notRun 不计入分子也不计入此分母**）；`rates.stepPassAll = passed / total`（全量口径；未执行按未通过计）；`rates.stepPassDecided = passed / decided`；`rates.execution = executed / total`；`rates.scenarioPass = 场景 passed 数 / 场景总数`。
- 每个 rate 为 `{ numerator, denominator, rate }`，`rate` 为 0–1 小数（保留 4 位）；分母为 0 时 `rate: null`，报告显示 “—”。**notRun 永远不计为通过；两种口径分别列示、不得混用。**

### 缺陷状态、未关闭与严重度

- `unclosed`（未关闭）= 状态 `open`、`inProgress`、`fixed` 的缺陷；`fixed` 表示已修复但尚未验证关闭，按保守原则仍计未关闭；`closed`、`rejected` 不计未关闭。
- `unclosedHigh` = 未关闭且 `severity` 为 `critical` 或 `high`；`unclosedMediumLow` = 未关闭且 `severity` 为 `medium` 或 `low`。`bySeverity / byStatus / bySeverityStatus` 覆盖全部缺陷（含已关闭/已拒绝）。
- 缺陷统计按快照顺序与固定枚举顺序输出；严重度为快照声明标签，不代表真实业务影响评级。

### 缺陷关联与数据警告（不拒绝，不丢记录）

缺陷关联可来自缺陷自身的 `scenarioId` / `stepId`，或步骤的 `defectId` 反向关联；解析后的 `effectiveScenarioId` / `effectiveStepId` 用于台账、CSV 与重复判定。

| 警告码 | 触发条件 |
| --- | --- |
| `DUPLICATE_DEFECT` | 后出现的缺陷与先出现者“归一化标题（去首尾空白、折叠空白、小写）+ 已解析场景/步骤关联”相同；疑似重复记录（不自动合并） |
| `ORPHAN_DEFECT` | 缺陷没有可解析的场景/步骤关联（未提供引用或引用均无效，且无步骤反向引用） |
| `DEFECT_UNKNOWN_SCENARIO` | 缺陷的 `scenarioId` 不在 `scenarios` 中 |
| `DEFECT_UNKNOWN_STEP` | 缺陷的 `stepId` 不在全局步骤 ID 中 |
| `DEFECT_STEP_MISMATCH` | 缺陷的 `scenarioId` 与 `stepId` 均有效但步骤属于另一个场景 |
| `UNKNOWN_DEFECT_ID` | 步骤的 `defectId` 不在 `defects` 中 |
| `FAILED_STEP_WITHOUT_DEFECT` | 失败步骤所属场景没有任何已关联缺陷记录（请确认是否漏登缺陷） |

- 警告按以上顺序分组排序；同一警告码可有多条；发现不了的引用不丢弃原始字段（保留在 `defects[].scenarioId/stepId` 与 `steps[].defectId`）。警告不直接改变 tone，但需人工核实。
- 步骤的 `defectIds` = 自身 `defectId`（含未知引用，保留溯源）+ 台账中解析到该步骤的缺陷 ID（按快照顺序去重）；CSV 中用 `; ` 连接。

### tone、verdict 与 reasonCodes

- **red**：存在失败步骤（`failedSteps > 0`）或存在未关闭的严重/高缺陷（`unclosedHigh > 0`）。
- **否则 amber**：存在阻断步骤、未执行步骤或未关闭的中/低缺陷（`blocked > 0 || notRun > 0 || unclosedMediumLow > 0`）。
- **否则 green**：全部步骤通过（场景全部 passed）且无未关闭缺陷（允许存在 closed/rejected 缺陷与数据警告）。
- `reasonCodes`（按固定顺序，命中即列入，red 时也列出已命中的 amber 原因）：`FAILED_STEPS`、`UNCLOSED_HIGH_DEFECTS`、`BLOCKED_STEPS`、`NOT_RUN_STEPS`、`UNCLOSED_MEDIUM_LOW_DEFECTS`。
- 阻断项 `blocking.total` = 失败步骤数 + 阻断步骤数 + 未关闭严重/高缺陷数；注意项 `attention.total` = 未执行步骤数 + 未关闭中/低缺陷数（按发现计数，同一问题可能同时计入步骤与缺陷）。
- **本报告不是验收签核、上线批准或缺陷关闭决定；tone 只表示快照规则结论。**

### 校验错误码（不写产物、不新增 run）

stderr JSON `{ ok:false, error:{ code, message } }`，退出码 1（内部错误 2）。

- 环境/参数：`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`（未知参数/多余位置参数/缺值）、`SNAPSHOT_REQUIRED`、`INVALID_ID`、`SNAPSHOT_NOT_FOUND`、`INVALID_ARTIFACTS_DIR`（或 `INVALID_PROJECT_CONFIG`，来自工作区配置）。
- 快照通用：`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION`（仅 `schemaVersion: 1`）、`INVALID_SNAPSHOT_META`（meta 缺失、`synthetic` 非显式布尔、`id`/`capturedAt`/`source`/`asOf`/`system`/`round` 非法）、`INVALID_SNAPSHOT`（顶层非对象、`environment`/`entryCriteria`/`exitCriteria`/`defects` 类型非法等）。
- 场景与步骤：`NO_SCENARIOS`（缺失/非数组/空）、`INVALID_SCOPE`（scope 缺失/非对象/kind 非 UAT/SIT/可选字段非法）、`INVALID_SCENARIO`（场景字段/ID 非法）、`DUPLICATE_SCENARIO_ID`、`EMPTY_STEPS`（steps 缺失/非数组/空）、`INVALID_STEP`（动作/预期缺失或字段非法，或自动生成步骤 ID 冲突）、`INVALID_STEP_RESULT`（result 非 passed/failed/blocked/notRun）、`DUPLICATE_STEP_ID`。
- 缺陷：`INVALID_DEFECT`（字段/ID 非法）、`INVALID_DEFECT_SEVERITY`、`INVALID_DEFECT_STATUS`、`DUPLICATE_DEFECT_ID`。
- 上限：`UAT_TOO_LARGE`（场景/步骤/缺陷/准则条数或各文本长度超限）。
- 按 message 修正命令或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 产物与证据

- **HTML/MD/JSON**：`sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.html`、`.md`、`.json`（`<id>` 为报告 id，默认 `meta.id`，可用 `--id` 覆盖；`artifactsDir` 可配置）。
  - HTML 复用通用自包含只读报告壳：移动端可用、不加载外部资源或脚本；含 hero 状态、合成 banner（仅 `synthetic: true`）、只读 banner、8 个 KPI、10 个章节（阻断项、注意项、场景进度表、缺陷统计、步骤明细、缺陷台账、未执行清单、覆盖与风险口径、范围/环境/准入退出准则、数据警告）、边界 notices 与快照 SHA-256 指纹。
  - JSON 含 `kind: "uat-scenarios"`、`id`、`title`、`subtitle`、`verdict`、`tone`、`summary`、`kpis`、`sections`、`notices`、`resultSummary`、`snapshot`（含 `sha256`、`synthetic`、`asOf`、`round`）、`scope`、`environment`、`entryCriteria`、`exitCriteria`、`scenarios`（嵌套步骤与结果/计数）、`steps`（平铺步骤）、`defects`（含 `effectiveScenarioId/effectiveStepId/linked/linkState`）、`blockingItems`、`attentionItems`、`warnings`（完整消息）。
- **CSV（UTF-8，无 BOM，RFC4180；行结束符 CRLF，末尾 CRLF）**：
  - **步骤平铺**：`sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.csv`，表头「场景 ID, 场景, 步骤 ID, 操作步骤, 预期结果, 执行结果, 实际结果, 证据, 缺陷 ID」；每步骤一行；枚举使用中文标签；缺失可选单元格为空；缺陷 ID 用 `; ` 连接。
  - **缺陷台账**：`sap-artifacts/uat/<id>/<id>-uat-defects-zh-CN.csv`，表头「缺陷 ID, 标题, 严重度, 状态, 场景 ID, 步骤 ID, 说明」；无缺陷时也写表头；场景/步骤列为解析后的有效关联（无则空）。
  - 转义：含逗号、双引号、CR/LF 的单元格用双引号包裹并将 `"` 变为 `""`；以 `=`、`+`、`-`、`@`（允许前置空白）或制表符/回车开头的文本单元格前置 `'` 以防御 CSV 公式注入（导出的单元格会以 `'` 开头，去除该保护前缀后为原值）。CSV 为纯文本输出，不做 HTML 转义。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`。记录 `snapshot-read`（observed，快照 id/SHA-256/字节数/是否合成）、`uat-scenarios-analyzed`（inferred，场景/步骤/缺陷计数、tone、reasonCodes、警告）、`uat-scenarios-rendered`（observed，报告 id、verdict、tone、5 个输出）；`outputs` 恰为 5 项（HTML/JSON/Markdown/步骤 CSV/缺陷 CSV），`inputs` 含 snapshotId/reportId/snapshotSha256/snapshotSynthetic；最终 `warnings` 为唯一警告码。
- `--id` 只覆盖产物路径与报告 id；`snapshot.id` 与 `resultSummary.snapshotSha256` 保持快照身份。

## 范围限制

- **未实现**：连接 SAP 或测试管理工具实时采集场景/步骤/缺陷、执行自动化或手工测试步骤、创建/更新/关闭缺陷、附件下载、签核审批、环境核对、准入/退出准则门禁判定、非 zh-CN 交付语言。
- 结论只基于输入快照与上述确定性规则；快照未提供的场景、未执行的步骤、未登记的缺陷均未核实，不能据“green”推断真实系统无缺陷或验收通过，也不能据 green 豁免人工验收流程。
- 场景结果、通过率、阻断/注意项与缺陷关联都是快照口径的派生指标；缺陷严重度为团队声明，不替代业务影响分析。CSV 的公式注入防护只针对以危险字符开头的文本单元格，导出后请勿在未核实来源时直接执行公式。

## 交付回复

中文简洁汇报：`tone`/`verdict` 与关键计数（场景、步骤通过/失败/阻断/未执行、已执行口径与全量口径通过率、未关闭严重/高与中/低缺陷、阻断项/注意项、数据警告），列出阻断项与未执行要点、快照是否合成、产物路径（HTML/MD/JSON/两份 CSV）与 `runId`；明确未连接 SAP、未执行测试步骤、未修改输入与系统，报告不是验收签核。
