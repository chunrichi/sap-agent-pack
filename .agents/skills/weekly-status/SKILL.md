---
name: weekly-status
description: 基于 project-dashboard 规范模型与项目执行快照生成中文项目周报，并做里程碑/Q-gate 准入的只读证据检查：对比叶子任务实际上报状态与预测完成、里程碑预测/实际日期、验收标准通过/未通过/未核实证据，更新风险/待决事项/手动 KPI，输出红色/关注原因与 HTML/Markdown/JSON 报告。用于“生成本周项目周报 / 更新实际进度 / 检查 Q-gate 是否通过 / 看里程碑是否延期”。当前 v0.8.0 只读消费人工或宿主整理的执行快照，不连接 SAP、不修改基线模型或看板、不自动更正数据。
---

# 项目执行周报与 Q-gate 只读检查（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读评估输入快照并写本地报告，不改基线模型/看板，不写 SAP。

## 何时使用

- 已有 `project-dashboard` 创建的项目模型，PMO/团队提供本期实际执行快照，需要生成周报与 Q-gate 证据检查。
- 需要严格区分“未上报/未核实”与 0% 或通过，并列出逾期、预测延期、受阻、Q-gate 未通过/证据不完整等关注原因。
- 不用于：自动从 SAP 获取实际进度、实际事务数据、文档审批状态；不修改基线模型/看板/数据；不替代正式 Go/No-Go 决策、审批或 QA 签核；不实现切换就绪/演练/runbook。

## 前置与输入

1. 项目已由 `sap-setup` 初始化、由 `project-dashboard` 创建基线模型 `sap-artifacts/projects/<CODE>/<CODE>-project.json`。若模型不存在，先按项目类型创建基线；本技能不会创建模型。
2. 执行快照由用户/PMO 人工整理，或由宿主从项目工具导出后整理为下方规范 JSON；不是 SAP 自动遥测。脚本必须显式 `--snapshot <file>`。**未提供的任务/检查项不是完成**：模型未列出的 ID、阶段汇总行或未知验收标准会被拒绝。
3. 快照中的 `meta.synthetic` 必须显式 true/false；合成样例报告会显示醒目声明。不得写入凭据、个人敏感信息或不相关业务数据。

## 执行快照结构（`schemaVersion: 1`）

- `meta`：`id`（2–64 位字母/数字/点/下划线/连字符，用于目录/文件名）、`synthetic`、`capturedAt?`、`source?`、`system?`、`asOf`（评估日 YYYY-MM-DD）、`period: {from, to}`（报告周期，≤31 天，`asOf >= to`）。
- `projectCode?`：若提供必须等于模型 `code`，否则 `PROJECT_MISMATCH`。
- `tasks?[]`：`{id, status, progress?, forecastEnd?, note?}`。`id` 必须是叶子任务（不能是阶段汇总行）；`status` ∈ `planned | in_progress | done | blocked | at_risk`。
  - `planned`：progress 省略或 0；`done`：progress 省略或 100；`in_progress`：必须提供 0–99 的 progress；`blocked` / `at_risk`：必须提供 0–100 的 progress 和非空 `note`；`planned/done` 也可带 note。
  - `forecastEnd?` 为 YYYY-MM-DD；用于预测延期与预测完成后的逾期判断。缺省该任务即“本期未上报”，保持未验证。
- `milestones?[]`：`{id, status, forecastDate?, actualDate?, note?}`。`status` ∈ `planned | passed | conditional | failed`；`passed` 必须提供 `actualDate`；`conditional`/`failed` 必须提供非空 `note`；`planned` 不得提供 `actualDate`；`forecastDate` 可选。未更新里程碑沿用基线 `planned`。
- `risks?[]`：`{id, status, due?, note?}`，`status` ∈ `open | closed`；关闭必须提供非空 `note`。可选用 `due` 修订当前期限；未更新沿用模型状态/期限。
- `decisions?[]`：`{id, status, decidedDate?, note?}`，`status` ∈ `open | decided`；`decided` 必须提供 `decidedDate` 与非空 `note`；`open` 不得提供 `decidedDate`。
- `kpis?[]`：`{id, current, note?}`，`current` 为非空字符串；未更新则显示基线值并标注“沿用基线值（本期未更新）”。KPI 是人工填报值，不是 SAP 自动计算。
- `gates?[]`：`{milestoneId, checks:[{criterion, status, evidence?, note?}]}`。`milestoneId` 必须是带验收标准的模型里程碑；`criterion` 必须逐字匹配该里程碑 `criteria[]` 中的一项。
  - `status` ∈ `passed | failed | notVerified | notApplicable`；`passed` 必须有非空 `evidence`（文档/会议纪要/测试记录等引用）；`failed` 必须有 `evidence` 或 `note`；`notApplicable` 必须有 `note`；`notVerified` 可只有 note 或省略。
  - 同一 `milestoneId`、同一 `criterion` 不得重复。未列出的验收标准自动视为 `notVerified`（本期未提供证据），不会自动通过。

```json
{"schemaVersion":1,"projectCode":"RETAIL-S4","meta":{"id":"W51-2027","synthetic":true,"capturedAt":"2027-01-18T09:00:00+08:00","source":"项目周会人工上报（合成样例）","asOf":"2027-01-18","period":{"from":"2027-01-12","to":"2027-01-18"}},"tasks":[{"id":"P-01-01","status":"done"},{"id":"P-02-01","status":"in_progress","progress":60,"note":"蓝图评审进行中"}],"milestones":[{"id":"M-01","status":"passed","actualDate":"2027-01-20"}],"risks":[{"id":"R-001","status":"open","note":"接口方仍在排期"}],"decisions":[{"id":"DC-001","status":"open"}],"kpis":[{"id":"KPI-001","current":"35%"}],"gates":[{"milestoneId":"M-01","checks":[{"criterion":"项目范围、模块、团队与里程碑已确认","status":"passed","evidence":"项目启动会纪要 2027-01-08"},{"criterion":"项目配置与能力检查已记录","status":"passed","evidence":"capability-report.md"}]}]}
```

## 执行

```bash
node .agents/skills/weekly-status/scripts/weekly-status.mjs --project <CODE> --snapshot <execution.json>
# --project 可省略取项目配置的 projectCode；项目不在当前目录时加 --root <dir>
```

## 确定性规则摘要

- **任务**：未上报叶子任务单列，不计入平均完成度、不按 0% 或完成处理；计划完成日早于 `asOf` 仍未上报→关注；已上报未完成且（预测完成或计划完成）早于 `asOf`→逾期；预测完成晚于计划→预测延期；`blocked`/`at_risk`→关注；阶段汇总行不允许更新。
- **里程碑**：未更新沿用基线；`passed` 必须有实际日期；预测日期晚于基准或实际通过晚于基准→延期；非通过且当前日期早于 `asOf`→逾期；`failed`→红色关注。
- **Q-gate**：检查所有带 `criteria[]` 的模型里程碑。结论：存在 `failed` → 未通过；否则存在 `notVerified`/缺失项，或没有任何 `passed` → 证据不完整；否则已通过。已过期仍非通过、里程碑标记 `passed` 但证据未通过、检查存在 `failed` → 红色关注；未来 7 天内到期且证据不完整→关注。未来超过 7 天的未开始 Q-gate 未通过不会单独触发关注，但仍计入未通过数量。
- **风险/待决/KPI**：以模型为底合并本期更新；仍开放的高影响风险、逾期开放风险/待决→关注；KPI 仅反映人工填报。
- **总体**：任一红色原因→tone=red；否则任一关注原因→amber；否则 green。无任何任务上报时必然触发“未提供任务更新”关注，不会给出健康结论。

## 产物与证据

- `sap-artifacts/projects/<CODE>/weekly/<meta.id>/<CODE>-weekly-<meta.id>-zh-CN.html`（自包含中文离线报告）及同目录 `.md`、`.json`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`，记录模型/快照摘要、合成标记、结论计数与输出；不修改基线模型或看板。
- stdout JSON：`ok`, `reportId`（`WS-<meta.id>`）, `projectCode`, `verdict`, `tone`, `snapshotSynthetic`, `resultSummary`（任务覆盖/状态计数、逾期/预测延期/受阻等、Q-gate passed/failed/incomplete/overdue、里程碑、风险/待决/KPI、原因编码）, 产物路径与 `runId`。

## 失败处理与边界

- 失败时 stderr JSON `{ok:false,error:{code,message}}`，常见：`NOT_INITIALIZED`、`MODEL_NOT_FOUND`、`INVALID_PROJECT_MODEL`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`PROJECT_MISMATCH`、`INVALID_PROJECT_CODE`。按 message 修正输入快照或命令后重试一次；不要改脚本、伪造证据或伪造时间。
- 未实现：从 SAP 自动读取实际任务/里程碑/文档状态、修改基线模型/看板、页面编辑、切换就绪/演练/runbook。报告是只读管理视图，不是正式审批/签核，也不把候选风险结论当成事实认定。
- 交付回复用中文：本期总体 tone/红色与关注原因、上报覆盖、关键逾期/受阻/延期、Q-gate 通过情况与未核实项（不要把未核实写成通过）、报告路径与 runId；明确快照是否合成、基线未改写、未连接 SAP。
