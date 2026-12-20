---
name: cutover-readiness
description: 基于项目团队整理的切换计划与演练快照生成中文只读“切换就绪”检查报告：校验任务依赖、负责人、重要度、状态与日期，按规则列出关键/高重要任务受阻、逾期未完成、依赖未完成、已完成缺证据、演练 failed/planned/notRun、回滚计划未就绪或未演练、Go/No-Go 审批 pending/rejected 与未决问题，区分红色阻断与关注项，给出 ready 布尔、KPI、阻断/关注清单（含规则码与证据）、任务检查表、演练与审批表、数据缺口声明，输出自包含离线 HTML、Markdown 与 JSON。用于“检查切换是否就绪 / 生成 cutover readiness 报告 / 演练结果够不够 / 回滚计划是否验证 / Go/No-Go 审批是否齐全”等请求。当前 v0.8.0 只读消费输入快照，不连接 SAP、不执行切换或回滚演练、不修改系统或快照、不批准 Go/No-Go；合成快照会显式标注。
---

# 切换就绪与演练只读检查（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读校验输入快照并按确定性规则生成中文报告；不连接 SAP、不执行切换或回滚、不修改任何系统、项目配置或快照，不构成 Go/No-Go 批准。

## 何时使用

- 项目团队已整理切换计划、演练结果、回滚计划与 Go/No-Go 审批记录，需要可复核的中文“切换就绪”检查报告。
- 需要区分红色阻断与关注项，列出规则码、证据、任务依赖检查、演练/审批表与数据缺口。
- 不用于：从 SAP 实时采集任务、审批或演练状态；执行切换、回滚演练或审批流程；生成或执行 runbook；替代正式 Go/No-Go 决策或签核；非 zh-CN 报告。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化，存在 `.sap-workbench/project.yaml`；项目不在当前目录时用 `--root <dir>`。本技能不依赖 `project-dashboard` 模型，不会创建或修改模型。
2. 必须显式提供 `--snapshot <cutover.json>`。快照由人工/项目团队整理，是声明性输入，不是 SAP 遥测；脚本不读取实时系统、不补造缺失数据。
3. `meta.synthetic` 必须显式 true/false；true 的报告显示合成样例 banner。不得写入凭据、个人敏感信息或不相关业务数据。

## 快照结构（`schemaVersion: 1`）

- 顶层：`schemaVersion`（必须为 1）、`meta`、`tasks?[]`、`rehearsals?[]`、`rollback?`、`goNoGo?`。未提供或为空的任务/演练/审批、未提供的回滚对象会被标为未提供并按红色阻断处理，不会当作通过。
- `meta`：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头，用于产物目录/文件名，默认报告 id）、`synthetic`（显式布尔值）、`capturedAt`（非空字符串）、`source`（非空字符串）、`system?`（非空字符串或对象）、`asOf`、`plannedCutoverStart`、`plannedGoLive`（有效 YYYY-MM-DD）。`plannedCutoverStart <= plannedGoLive`。`asOf` 是评估日，可与计划日期先后不同；逾期按 `end < asOf` 判定。
- `tasks?[]`：`{id, title, owner, start?, end?, status, criticality, dependsOn?, evidence?, note?}`。
  - `id` 为 1–64 位字母/数字/点/下划线/连字符且以字母或数字开头，任务内唯一；`title`、`owner` 必填；`status ∈ done | in_progress | planned | blocked`；`criticality ∈ critical | high | medium | low`。
  - `start?`、`end?` 为有效日期，若同时提供则 `start <= end`；逾期指 `end < asOf` 且状态不是 `done`。
  - `dependsOn?` 为任务 id 数组（省略等同空数组）；数组内不得重复、不得引用不存在的任务、不得自依赖或形成循环；`tasks` 中的任务 ID 不得重复。
  - `blocked` 必须提供非空 `note`。`done` 的 `evidence` 在结构校验中可省略，但规则 `TASK_DONE_NO_EVIDENCE` 会将缺证据视为未验证：critical/high 为红色阻断，medium/low 为关注。
  - `evidence?`、`note?` 为提供时的非空字符串（省略用 null 表示未提供）。
- `rehearsals?[]`：`{id, name, date?, status, criticality?, issues?}`。`id` 安全且唯一；`status ∈ passed | failed | planned | notRun`；`criticality` 省略按 `high` 保守处理；`date` 为有效日期，`passed`/`failed` 时不得晚于 `asOf`。`issues?` 为非空字符串。
- `rollback?`：`{planReady, tested, owner?, lastTestedAt?, note?}`。`planReady`、`tested` 必须为布尔值；`owner?`、`note?` 为非空字符串；`lastTestedAt?` 为有效日期且不得晚于 `asOf`；`tested=false` 时不得提供 `lastTestedAt`。
- `goNoGo?`：`{approvals?, openIssues?}`。`approvals[]` 项为 `{role, name?, status, criticality?, note?}`：`role` 必填；`status ∈ approved | pending | rejected`；`name?`、`note?` 为非空字符串。**为区分关键/非关键审批，本快照在审批项上扩展可选字段 `criticality`（critical/high/medium/low），省略按 `high` 保守处理。** `openIssues?` 为提供时的非空字符串；非空会触发关注（无未决问题时省略）。
- 若未提供 `tasks`/`rehearsals`/`goNoGo.approvals`（缺失或为空数组）或未提供 `rollback`，按未提供处理，不满足就绪条件；类型错误或字段内容非法则是快照错误（见错误码）。

```json
{
  "schemaVersion": 1,
  "meta": {"id": "CUT-2027-Q1", "synthetic": true, "capturedAt": "2027-01-18T09:00:00+08:00", "source": "切换演练周会人工整理（合成样例）", "asOf": "2027-01-18", "plannedCutoverStart": "2027-02-06", "plannedGoLive": "2027-02-08"},
  "tasks": [
    {"id": "T-01", "title": "冻结并备份生产配置", "owner": "Basis", "start": "2027-01-20", "end": "2027-02-05", "status": "done", "criticality": "critical", "dependsOn": [], "evidence": "合成样例：备份校验记录 2027-01-15"},
    {"id": "T-02", "title": "切换后冒烟验证", "owner": "业务负责人", "start": "2027-02-08", "end": "2027-02-08", "status": "done", "criticality": "high", "dependsOn": ["T-01"], "evidence": "合成样例：演练验证记录"}
  ],
  "rehearsals": [{"id": "R-01", "name": "端到端切换演练", "date": "2027-01-16", "status": "passed", "criticality": "critical"}],
  "rollback": {"planReady": true, "tested": true, "owner": "Basis", "lastTestedAt": "2027-01-16", "note": "合成样例"},
  "goNoGo": {"approvals": [{"role": "业务负责人", "name": "示例审批人", "status": "approved", "criticality": "critical"}, {"role": "IT 负责人", "name": "示例审批人", "status": "approved", "criticality": "high"}]}
}
```

## 执行

```bash
node .agents/skills/cutover-readiness/scripts/cutover-readiness.mjs --snapshot <cutover.json> [--id <id>] [--root <dir>]
```

- `--snapshot` 必填；路径相对项目根目录解析（也可用绝对路径）。`--id` 可选，覆盖报告/产物 id（默认 `meta.id`），必须 2–64 位字母/数字/点/下划线/连字符且以字母或数字开头；路径只使用该安全 id，防止路径穿越。`--root` 指定项目根目录，默认当前目录。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`ready`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 退出码：0 成功；1 参数/输入/快照校验错误或已知错误；2 未预期内部错误。错误写 stderr JSON：`{ok:false,error:{code,message}}`。

## 确定性规则

`critical/high` 简称关键/高重要，`medium/low` 简称中低重要；未在快照中提供的数据保持未提供并阻止绿色结论。

| 规则码 | 触发条件 | 级别 |
| --- | --- | --- |
| `TASKS_NOT_PROVIDED` | `tasks` 缺失或为空 | 红色阻断 |
| `TASK_BLOCKED` | 任务 `status=blocked` | critical/high 红；medium/low 关注 |
| `TASK_OVERDUE` | `status != done` 且 `end < asOf` | critical/high 红；medium/low 关注 |
| `TASK_NOT_DONE` | `status` 为 `planned` 或 `in_progress` | critical/high 红；medium/low 关注 |
| `TASK_DONE_NO_EVIDENCE` | `status=done` 且未提供 `evidence` | critical/high 红；medium/low 关注 |
| `DEPENDENCY_INCOMPLETE` | 任务依赖的前置任务状态不是 `done` | 按依赖方任务 criticality：critical/high 红；medium/low 关注 |
| `REHEARSALS_NOT_PROVIDED` | `rehearsals` 缺失或为空 | 红色阻断 |
| `REHEARSAL_FAILED` | 演练 `status=failed` | critical/high 红；medium/low 关注 |
| `REHEARSAL_PLANNED` | 演练 `status=planned` | 关注 |
| `REHEARSAL_NOT_RUN` | 演练 `status=notRun` | 关注 |
| `ROLLBACK_NOT_PROVIDED` | 未提供 `rollback` 对象 | 红色阻断 |
| `ROLLBACK_PLAN_NOT_READY` | `rollback.planReady=false` | 红色阻断 |
| `ROLLBACK_NOT_TESTED` | `rollback.tested=false` | 红色阻断 |
| `APPROVALS_NOT_PROVIDED` | `goNoGo.approvals` 缺失或为空 | 红色阻断 |
| `APPROVAL_REJECTED` | 任一审批 `status=rejected` | 红色阻断 |
| `APPROVAL_PENDING_CRITICAL` | critical/high 审批 `status=pending` | 红色阻断 |
| `APPROVAL_PENDING_NONCRITICAL` | medium/low 审批 `status=pending` | 关注 |
| `GONOGO_OPEN_ISSUES` | `goNoGo.openIssues` 非空 | 关注 |

补充语义：

- **全部任务均为必需**：快照中列出的 `tasks` 全部参与就绪判断，不提供可选/豁免任务标记。
- **依赖检查不只看关键任务**：每条依赖边都检查；级别取依赖方（下游任务）的 criticality，因此低重要任务依赖未完成也可出现在关注清单。已标记 `done` 的任务若依赖未完成，同样触发该规则。
- **证据政策**：`done` 任务缺 `evidence` 按上表分级触发 `TASK_DONE_NO_EVIDENCE`；无证据的完成不等于已验证。
- **演练/审批默认值**：`rehearsals[].criticality` 与 `goNoGo.approvals[].criticality` 省略时按 `high`；如需把 pending 的审批按非关键处理，必须显式写 `medium` 或 `low`。`tasks[].criticality` 必填。
- **缺失即未提供**：`tasks`、`rehearsals`、`goNoGo.approvals` 缺失/为空数组，或 `rollback` 缺失，触发对应红色规则；数据缺口章节同时逐项声明。可选字段缺失在表格中显示“未提供”或“—”，不会当作通过。
- **日期**：`plannedCutoverStart <= plannedGoLive`；`task.start <= task.end`；`passed/failed` 演练的 `date <= asOf`；`rollback.lastTestedAt <= asOf` 且 `tested=false` 时不得提供 `lastTestedAt`。逾期只用 `end < asOf` 与任务状态判断。非法日期是快照错误，不会生成报告。

## 结论与就绪语义

- 每条命中的“规则码 + 证据”是一条发现；同一规则码聚合为一个清单项，清单项级别取其发现中的最高级别（有红即红），并列出该规则下的全部证据。`summary` 中的红色/关注数量按发现条数计，`reasonCodes` 按规则码去重。
- `tone=red`：存在任一红色发现；`tone=amber`：无红色但有任一关注发现；`tone=green`：没有任何发现。
- `ready = (tone === green)`。`ready=true` 当且仅当：所有任务 `done` 且均提供 `evidence`、没有未完成的依赖、所有演练 `passed`、`rollback.planReady=true` 且 `tested=true`、至少有一个审批且全部 `approved`、没有非空 `openIssues`、没有缺失数据。关注项同样阻止 `ready=true`；缺失或未验证不会按通过处理。
- `red` 与 `amber` 都是“未就绪”的原因；报告不给出“批准上线”的结论。就绪检查结论只是确定性规则结果，不是正式 Go/No-Go 决策或签核。

## 产物与证据

- `sap-artifacts/cutover/<id>/<id>-cutover-readiness-zh-CN.html`（自包含、移动端可用、简体中文离线报告）、同目录 `.md`、`.json`；`<id>` 为报告 id（`--id` 或 `meta.id`）。HTML 显示总 verdict/tone、`ready`、KPI（就绪判定、任务完成、红色阻断、演练、回滚、审批）、阻断与关注清单（规则码/证据）、任务检查表、演练表、审批表、回滚表、数据缺口声明；合成快照显示合成 banner。
- JSON 与 MD 同结构：顶层 `ready`、`tone`、`verdict`、`summary`、`kpis`、`sections`、`notices`、`resultSummary`、`snapshot`（含 SHA-256、合成标记、asOf 与计划日期）；`resultSummary` 含各类计数、依赖边/未满足数、`findings.byCode`、`reasonCodes`、`dataGaps`、快照是否合成。
- `.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`：记录 `snapshot-read`、`cutover-readiness-rendered` 等事件，输入快照 id/SHA-256/是否合成与报告 id，输出路径和摘要；均放在项目根目录内。输入快照只读，不被改写。

## 错误码与失败处理

- `INVALID_ARGUMENTS`（未知参数、多余位置参数、缺少参数值）、`INVALID_ID`（`--id` 非法）、`NOT_INITIALIZED`（无项目配置）、`UNSUPPORTED_LANGUAGE`、`INVALID_ARTIFACTS_DIR`。
- `SNAPSHOT_REQUIRED`（未传 `--snapshot`）、`SNAPSHOT_NOT_FOUND`（文件不存在/不是文件）、`INVALID_SNAPSHOT_JSON`（JSON 解析失败）、`UNSUPPORTED_SNAPSHOT_VERSION`（不是 `schemaVersion: 1`）。
- `INVALID_SNAPSHOT_META`（meta 缺失/非对象、id/synthetic/capturedAt/source/asOf/计划日期非法、`plannedCutoverStart > plannedGoLive` 等）、`INVALID_SNAPSHOT`（顶层/任务/演练/回滚/审批字段非法、重复 ID、未知依赖、依赖循环、自依赖、非法日期、非法状态/重要度、blocked 缺 note、类型错误等）。
- 参数错误与快照校验错误都在写入产物和运行证据之前失败：不创建报告、不创建运行目录、不改写快照或项目配置。按 message 修正输入或命令后重试一次，不要修改脚本、伪造快照或绕过错误。

## 范围限制

- 仅只读消费输入快照；不连接 SAP，不调用任何 SAP 接口，不读取实时任务、演练、审批、变更或传输状态，不写任何业务系统。
- 不执行切换、不执行回滚/演练、不运行 runbook、不发起或处理审批；快照内容为项目团队/人工声明，不等于实时系统事实，需由责任人核实。
- 不替换 `weekly-status` 的项目周报/Q-gate 检查，不修改 `project-dashboard` 基线模型，不创建/编辑快照。
- 仅交付简体中文（zh-CN）；不提供其他语言、实时数据采集或正式签核。

## 交付回复

中文、简洁：先给 `ready` 与 `tone`/verdict（并注明不是 Go/No-Go 批准），再列关键阻断/关注规则码与原因、缺失数据与未验证项；附报告路径、runId、是否合成快照；提醒该结论仅基于输入快照与确定性规则，不连接 SAP、未执行切换或演练。不要只输出路径而不说明结论，也不要把未提供写成通过。
