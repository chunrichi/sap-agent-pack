---
name: abap-test
description: 基于显式测试设计/执行快照只读生成 ABAP 测试结果汇总报告：校验用例 ID 唯一性、status/type/priority 枚举、when/trigger 与 then/expected、证据与缺陷关联，计算已执行口径与总用例口径通过率（notRun 绝不计为通过）、类型/优先级覆盖矩阵、失败/阻塞阻断清单、未执行清单与缺陷缺口，按 red/amber/green 给出快照门禁结论并输出自包含中文 HTML、Markdown、JSON。用于“汇总 ABAP 测试结果 / 看测试通过率 / 生成测试执行报告 / 检查测试阻塞与缺陷关联”等请求。当前 v0.7.0 只读消费显式 --snapshot，不连接 SAP、不执行 SAP 程序、不写测试结果；不替代 ATC/SLIN、真实运行时测试或正式签核。
---

# ABAP 测试设计/执行快照只读汇总（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式 `--snapshot` 测试设计/执行快照并生成本地中文报告与证据；不连接 SAP、不执行 SAP 程序、不写回测试结果、不修改任何系统或快照。

## 何时使用

- 团队已有测试设计/执行快照（测试工具导出或人工整理），需要可复核的中文测试结果汇总：状态计数、通过率、类型/优先级覆盖矩阵、用例明细、失败/阻塞清单、未执行清单与缺陷关联。无法确认的问题用“疑似”而非断言。
- 需要按确定性门禁给出 red/amber/green 提示，并明确哪些用例/证据/缺陷是缺口。
- 不用于：连接 SAP 执行程序或 ABAP Unit、读取实时测试日志、写回测试结果/缺陷系统、自动重跑失败用例、替代 ATC/SLIN、真实运行时测试或正式签核/上线批准、生成测试脚本。

## 强制边界

- **只读**：脚本仅读取显式 `--snapshot` 的本地 JSON，生成报告与运行证据；不发起任何 SAP 调用，不执行 SAP 程序/单元测试，不写测试结果，不修改输入快照或系统。
- **快照即口径**：所有用例状态、actual、evidence、缺陷均来自快照声明（团队人工整理或测试工具导出）；本技能未运行测试、未读取实时日志，未提供的内容保持“未提供”，不按通过/0 填充。合成快照（`synthetic: true`）在报告内置顶显示合成声明。
- **不替代正式验证**：通过率、覆盖矩阵与 tone 只反映输入快照；不替代 ATC/SLIN、ABAP Unit/真实运行时测试、性能/安全测试、正式测试签核或上线批准。green 不是上线批准。

## 前置与输入

1. 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。不需要 project-dashboard 模型或任何 SAP 能力绑定。
2. 必须显式提供 `--snapshot <abap-test.json>`；不从绑定自动取数。输入文件不被修改。
3. `meta.synthetic` 必须显式 `true`/`false`；不得写入凭据、个人敏感信息或不相关业务数据。未知附加字段被忽略。

## 快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`target`、`cases`（非空数组），可选 `environment`、`defects`。类型错误、枚举非法、引用未知对象等都拒绝（见错误码），且不写产物、不建 run。

### meta

- `id`：必填字符串，2–64 位字母/数字/点/下划线/连字符且以字母或数字开头；用于默认产物目录/文件名，`--id` 可只覆盖产物 id。
- `synthetic`：必填布尔（显式 `true`/`false`）。
- `capturedAt`、`source`：必填非空字符串（≤500 字符，无控制字符/换行）。
- `asOf`：必填有效 `YYYY-MM-DD` 日期（状态截至日期）。
- `system?`：可选非空字符串或对象（如 `{"sid":"QAS","client":"100"}`）。

### target / environment

- `target`：必填对象，`object` 或别名 `program`（至少一个；两者同时提供时必须指向同一对象），2–40 位字母/数字/下划线/斜杠且以字母开头，转大写；`package?` 为 `$TMP` 或 `^[ZY][A-Z0-9_]{1,29}$`；`transport?` 为 `^[A-Z0-9]{3}K\d{6}$`（如 `DEVK900123`）；`specRef?` 为 ≤200 字符引用（如构建快照 id）。
- `environment?`：可选对象 `{system, client, note?}`；提供时 `system` 必填非空字符串（≤60），`client` 必须为 3 位数字（字符串或数字，规范化为字符串），`note?` ≤300 字符。仅记录快照声明，不探测该环境。

### cases[]（必须非空，最多 500 个；`id` 唯一）

- `id`：必填，1–64 位字母/数字/点/下划线/连字符且以字母或数字开头，用例内唯一（区分大小写）。
- `title`：必填非空单行（≤200 字符）。
- `type?`：`unit | integration | regression | negative`；省略归入 `unspecified` 桶，不推断类型。
- `priority?`：`high | medium | low`；省略归入 `unspecified` 桶，不按默认优先级处理。
- `status`：必填，`passed | failed | blocked | notRun`。
- `when` 或 `trigger`：同一字段的别名，**必须且只能提供一种**，非空单行（≤500 字符）。
- `then` 或 `expected`：同一字段的别名，**必须且只能提供一种**，非空字符串或非空字符串数组（数组 ≤20 项、每项 ≤500 字符）；规范化后作为预期结果数组。
- `given?`：前置条件（非空单行 ≤500）；`inputs?`：字符串、原始值数组（≤50 项）或键值对象（≤50 键，值为字符串/有限数字/布尔）；`actual?`、`evidence?`、`note?`：提供时为非空单行（≤500 字符，空字符串视为未提供）。
- `defectId?`：若提供，必须引用 `defects[]` 中已存在的缺陷 id；未知引用拒绝。
- 重复用例 id → 拒绝。`defects[].caseIds` 引用未知用例 → 拒绝。

### 证据政策（确定性校验 + 警告）

- `passed`：必须至少提供非空 `actual` 或 `evidence` 之一，否则拒绝快照（`INVALID_SNAPSHOT`）；**没有 `evidence`（仅 actual）时**产生 `PASSED_WITHOUT_EVIDENCE` 警告（证据警告，tone 不会为 green）。
- `failed`：必须至少提供非空 `actual` 或 `evidence` 之一，否则拒绝；未提供 `defectId` 时产生 `FAILED_WITHOUT_DEFECT` 警告。
- `blocked`：必须提供非空 `note`，否则拒绝；不要求 actual/evidence。
- `notRun`：不要求 `actual`/`evidence`/`note`；即使提供了也不计入已执行，绝不计为通过。
- `defects`：缺省或空数组合法；每个缺陷 `{id, title, severity, status, caseIds?, note?}`：`id` 唯一；`title` 必填（≤200）；`severity` ∈ `critical | high | medium | low`；`status` ∈ `open | inProgress | closed`；`caseIds?` 为已知用例 id 数组（重复项去重）；`note?` ≤500。关联用例 = 用例 `defectId` 指向该缺陷的用例 ∪ `defect.caseIds`，按用例输入顺序去重。缺陷未关联任何用例产生 `DEFECT_WITHOUT_CASE` 警告。
- 警告码：`PASSED_WITHOUT_EVIDENCE`、`FAILED_WITHOUT_DEFECT`、`DEFECT_WITHOUT_CASE`；均写入报告 warnings、stdout `warnings` 与逐用例警告。

### 示例（合成样例）

~~~json
{
  "schemaVersion": 1,
  "meta": {"id": "TST-2027-01", "synthetic": true, "capturedAt": "2027-01-18T18:00:00+08:00", "source": "合成样例：测试执行导出整理", "system": {"sid": "QAS", "client": "100"}, "asOf": "2027-01-18"},
  "target": {"object": "ZMMR_PO_LIST", "package": "$TMP", "specRef": "BLD-2027-01"},
  "environment": {"system": "QAS", "client": "100", "note": "合成样例，未连接"},
  "cases": [
    {"id": "TC-001", "title": "按采购订单号查询返回行项目", "type": "integration", "priority": "high", "given": "测试数据已准备", "inputs": {"P_EBELN": "4500000001"}, "when": "执行查询", "then": ["返回对应采购订单行项目", "不出现其他订单数据"], "status": "passed", "actual": "返回 3 行，与预期一致", "evidence": "合成样例：执行记录 TC-001"},
    {"id": "TC-002", "title": "空输入提示错误", "type": "negative", "priority": "medium", "when": "输入为空并执行", "expected": "提示未找到采购订单行", "status": "failed", "actual": "未出现提示，列表为空", "evidence": "合成样例：执行记录 TC-002", "defectId": "DEF-001"}
  ],
  "defects": [{"id": "DEF-001", "title": "空输入未提示错误消息", "severity": "medium", "status": "open", "note": "合成样例"}]
}
~~~

## 统计口径与 tone

- 状态计数：`counts.total / passed / failed / blocked / notRun`；`executed = passed + failed`（真正得到执行结果的用例）；`unexecuted = blocked + notRun`。blocked 与 notRun 都不计入已执行，**notRun 绝不计为通过**。
- 通过率（同时给出两种分母，均基于 counts，不做外推）：
  - **已执行口径（主指标）**：`passRate.executedBasis = passed / (passed + failed)`；
  - **总用例口径（参考）**：`passRate.totalBasis = passed / total`。
  - 分母为 0 时 `percent` 为 `null`，报告显示 `—`（不当作 0%）；百分比四舍五入到 1 位小数。
- 覆盖矩阵：`typeCoverage` 始终包含 `unit、integration、regression、negative、unspecified` 五个桶；`priorityCoverage` 始终包含 `high、medium、low、unspecified` 四个桶；每桶统计 `total/passed/failed/blocked/notRun`，空桶显示 0（不推断未提供的用例）。
- 缺陷汇总：`open` = 状态非 `closed`（即 `open` 或 `inProgress`）；`closed` = 状态 `closed`；`unclosedHighCritical` 统计未关闭且 `severity` 为 `critical` 或 `high` 的缺陷；并给出 `bySeverity`、`byStatus`、`unclosedHigh`、`unclosedCritical`。
- **tone 规则**（确定性）：
  - `red`：存在任一 `failed` 用例，**或**存在未关闭（open/inProgress）的 `critical`/`high` 缺陷。
  - `amber`：非 red，但存在任一 `blocked` 或 `notRun` 用例、任一证据/缺口警告，或任一其他未关闭缺陷（medium/low）。
  - `green`：非 red/amber，即全部用例为 `passed` 且无证据/缺口警告、无阻塞/未执行、无未关闭缺陷（含证据警告时不为 green）。
- `reasonCodes`：`TEST_FAILED`、`OPEN_HIGH_CRITICAL_DEFECT`、`BLOCKED_CASES`、`NOT_RUN_CASES`、`EVIDENCE_WARNINGS`、`OPEN_DEFECTS`（未关闭的 medium/low 缺陷）；green 时为空数组。tone/verdict 仅为快照门禁提示，不是业务验收或正式签核。

## 执行

~~~bash
node .agents/skills/abap-test/scripts/abap-test.mjs --snapshot <abap-test.json> [--id <id>] [--root <dir>]
~~~

- `--snapshot` 必填（相对项目根目录或绝对路径）；`--id` 可选，2–64 位字母/数字/点/下划线/连字符且以字母或数字开头，覆盖产物/报告 id（`snapshot.id` 不变），非法即 `INVALID_ID`；`--root` 指定项目根目录，默认当前目录。
- 成功：退出码 0，stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`snapshotSynthetic`、`verdict`、`tone`、`resultSummary`、`warnings`、`blockerIds`、`notRunIds`、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 失败：退出码 1（已知参数/输入/快照校验错误）或 2（未预期内部错误），stderr 输出 `{"ok":false,"error":{"code","message"}}`；参数或快照错误不写产物、不建 run。

## 产物与证据

- 目录：`sap-artifacts/test/abap/<id>/`（`artifactsDir` 可配置）：
  - `<id>-abap-test-zh-CN.html`：自包含简体中文离线报告（通用只读报告壳，移动端可用）：KPI（总数/通过/失败/阻塞/未执行/已执行口径通过率/未关闭缺陷）、测试范围与环境、类型与优先级覆盖矩阵、失败/阻塞阻断清单、未执行清单、用例明细（触发、预期、实际、证据、警告）、缺陷关联、证据与缺口警告、证据政策与 tone 口径、合成声明。
  - `<id>-abap-test-zh-CN.md`、`<id>-abap-test-zh-CN.json`（规范模型：`kind:"abap-test"`、`snapshot`（sha256/合成/asOf）、`target`、`environment`、`cases`（规范化，含 warnings）、`defects`（含关联 caseIds）、`blockers`、`notRunCases`、`warnings`、`resultSummary`、`sections`）。
- 运行证据：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed，快照 SHA-256/合成/字节数/asOf）、`tests-aggregated`（inferred，tone/counts/通过率/缺陷/警告计数）、`abap-test-rendered`（observed，reportId/tone/verdict/reasonCodes）。`inputs` 含 snapshotId、reportId、snapshotSha256、snapshotSynthetic、asOf、targetObject；`outputs` 列出全部 3 个产物（HTML/JSON/MD），`warnings` 为警告码列表。不修改输入快照。

## 错误码

| 错误码 | 触发 |
| --- | --- |
| `NOT_INITIALIZED` | 项目未初始化（先运行 `sap-setup init`） |
| `UNSUPPORTED_LANGUAGE` | 项目配置语言非 zh-CN/无语言包 |
| `INVALID_ARGUMENTS` | 未知参数、多余位置参数、缺参数值（含传入 `--apply` 等非本技能支持的参数） |
| `SNAPSHOT_REQUIRED` | 缺少 `--snapshot` |
| `INVALID_ID` | `--id` 非法（防路径穿越） |
| `SNAPSHOT_NOT_FOUND` | 快照文件不存在或非普通文件 |
| `INVALID_SNAPSHOT_JSON` | 快照不是有效 JSON |
| `INVALID_SNAPSHOT` | 顶层非对象、cases 为空/超限、字段类型/枚举/别名/重复/引用/证据政策/上限非法等 |
| `UNSUPPORTED_SNAPSHOT_VERSION` | `schemaVersion` 不为 1 |
| `INVALID_SNAPSHOT_META` | `meta` 缺失、`synthetic` 非显式布尔、`id` 非法、`capturedAt/source` 非法、`asOf` 非法日期、`system` 类型错误 |
| `INVALID_PROJECT_CONFIG` / `INVALID_ARTIFACTS_DIR` | 项目配置或产物目录非法（由 workspace 模块返回） |
| `INTERNAL_ERROR` | 未预期内部错误（退出码 2） |

按 stderr 的 message 修正参数或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（未实现）

- **未实现**：连接 SAP、执行 ABAP 程序/ABAP Unit/ATC/SLIN、读取实时测试日志或缺陷系统、写回测试结果、创建/更新缺陷、自动重跑失败用例、生成测试脚本/测试数据、覆盖率（语句/分支）采集、非 zh-CN 语言。
- 本技能只做快照的确定性汇总与门禁提示：不验证测试是否真实执行、证据文件是否真实存在（`evidence` 仅为快照文本，不会访问引用路径）、缺陷是否已在外部系统关闭，也不判断业务需求覆盖是否充分。通过率与覆盖桶只代表快照中已记录用例；未记录的测试范围保持未知。
- green 仅表示输入快照内全部用例 passed 且有证据、无阻塞/未执行/警告/未关闭缺陷；不等于正式测试签核、ATC/SLIN 通过或上线批准。

## 交付回复

用中文简洁说明：tone/verdict 与关键计数（总数、passed/failed/blocked/notRun、已执行与通过率及分母、未关闭缺陷/高严重度未关闭缺陷、警告）、阻断清单与未执行清单要点、证据/缺陷缺口、合成标记、产物路径与 runId；明确“仅只读消费输入快照，未连接 SAP、未执行或写回测试，不替代 ATC/SLIN、真实运行时测试或正式签核”。有警告必须逐项转告；合成快照须说明“合成样例数据，仅用于功能验证”。
