---
name: project-actuals
description: 基于 project-dashboard 基线模型与本期实际快照生成中文基线/实际进度融合看板：对比总体与工作流/阶段的基线计划进度和实际上报平均完成度、进度偏差以及延迟/提前天数，列出里程碑基准/实际/预测日期偏差、任务状态分布、需关注任务与 KPI 基线/本期更新，输出自包含离线 HTML、Markdown 与 JSON。用于“生成实际进度融合看板 / 对比基线计划与实际进度 / 看里程碑偏差和 KPI 更新 / 看实际完成度与基线差距”。当前 v0.8.0 只读消费人工或宿主整理的实际快照，不连接 SAP、不改写基线模型/看板/快照、不自动更正数据。
---

# 项目基线 / 实际进度融合看板（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读消费基线模型与实际快照并写本地看板，不改写基线模型、基线看板或快照，不写 SAP。

## 何时使用

- 已有 `project-dashboard` 创建的项目基线模型，PMO/团队提供本期实际快照，需要一张“基线 vs 实际”的进度融合看板。
- 需要对比总体、工作流与阶段的基线计划进度与实际上报平均完成度，查看延迟/提前天数、里程碑日期偏差、状态分布、需关注任务与 KPI 更新。
- 不用于：从 SAP 自动获取实际进度、实际事务数据、文档审批状态；修改基线模型/看板/快照；Q-gate 验收证据检查（用 `weekly-status`）；切换就绪/演练/runbook；正式签核或工期索赔结论。

## 前置与输入

1. 项目已由 `sap-setup` 初始化，且已由 `project-dashboard` 创建基线模型 `sap-artifacts/projects/<CODE>/<CODE>-project.json`。模型不存在时先用 `project-dashboard` 创建，本技能不创建模型。
2. 实际快照由用户/PMO 人工整理，或由宿主从项目工具导出后整理为下方规范 JSON；不是 SAP 自动遥测。脚本必须显式 `--snapshot <file>`。
3. 快照 `meta.synthetic` 必须显式 `true`/`false`；合成样例看板会显示醒目合成声明。不得写入凭据、个人敏感信息或不相关业务数据。
4. 未上报的任务/里程碑不按 0%、完成或生效处理：未上报叶子任务不参与平均完成度计算，未上报里程碑沿用基线状态与日期并标注“本期未更新”。模型未列出的 ID、阶段汇总行、重复 ID、未知字段取值会被拒绝。

## 实际快照结构（`schemaVersion: 1`）

- `projectCode?`：可选；若提供必须等于模型 `code`，否则 `PROJECT_MISMATCH`。
- `meta`：`id`（2–64 位字母/数字/点/下划线/连字符，用于目录/文件名）、`synthetic`（必填布尔）、`capturedAt?`、`source?`、`system?`、`asOf`（评估日 YYYY-MM-DD，必填）、`period?`（`{from, to}`，可选；提供时 `from <= to`、跨度 ≤31 天、`asOf >= to`）。
- `tasks?[]`：`{id, status, progress?, forecastEnd?, note?}`。`id` 必须是叶子任务（不能是阶段汇总行）；`status` ∈ `planned | in_progress | done | blocked | at_risk`。
  - `planned`：`progress` 省略或 0；`done`：`progress` 省略或 100；`in_progress`：必须提供 0–99 的 `progress`；`blocked` / `at_risk`：必须提供 0–100 的 `progress` 和非空 `note`；`planned/done` 也可带 `note`。
  - `progress` 为 0–100 整数；`forecastEnd?` 为 YYYY-MM-DD。未在 `tasks` 中出现的叶子任务本期视为“未上报”，不计入平均完成度，不按 0% 处理。
- `milestones?[]`：`{id, status, forecastDate?, actualDate?, note?}`。`status` ∈ `planned | passed | conditional | failed`；`passed` 必须提供 `actualDate`；`conditional`/`failed` 必须提供非空 `note`；`planned` 不得提供 `actualDate`。未更新的里程碑沿用基线状态、日期并标注。
- `kpis?[]`：`{id, current, note?}`。`current` 为非空字符串；未更新则显示基线值并标注“沿用基线值（本期未更新）”。KPI 是人工填报值，不是 SAP 自动计算。
- `tasks`/`milestones`/`kpis` 可省略或为空数组；出现时必须是数组；同一集合内 ID 不得重复；所有 ID 必须存在于模型。未列出的里程碑/ KPI 不视作本期更新。

```json
{"schemaVersion":1,"projectCode":"RETAIL-S4","meta":{"id":"A-2027-01","synthetic":true,"capturedAt":"2027-01-18T09:00:00+08:00","source":"项目周会人工上报（合成样例）","system":{"sid":"QAS","client":"100"},"asOf":"2027-01-18","period":{"from":"2027-01-12","to":"2027-01-18"}},"tasks":[{"id":"P-01-01","status":"done","note":"合成样例：已评审"},{"id":"P-02-01","status":"in_progress","progress":45},{"id":"P-04-01","status":"blocked","progress":20,"forecastEnd":"2027-02-20","note":"等待测试环境"}],"milestones":[{"id":"M-01","status":"passed","actualDate":"2027-01-20"},{"id":"M-02","status":"conditional","forecastDate":"2026-11-05","note":"蓝图待补签"}],"kpis":[{"id":"KPI-001","current":"35%","note":"周会人工填报"}]}
```

## 执行

```bash
node .agents/skills/project-actuals/scripts/project-actuals.mjs --project <CODE> --snapshot <actuals.json>
node .agents/skills/project-actuals/scripts/project-actuals.mjs --project <CODE> --snapshot <actuals.json> --id <id> --root <dir>
```

- `--project <CODE>`：可省略并从项目配置 `projectCode` 取值；模型必须已存在。
- `--snapshot <actuals.json>`：必须显式提供；脚本只读该文件，不修改它。
- `--id <id>`：可选；2–64 位字母/数字/点/下划线/连字符，用作产物目录与文件名；缺省使用快照 `meta.id`。
- `--root <dir>`：项目根目录，缺省为当前目录。

## 计算口径与确定性规则

- **基线计划进度（时间进度）**：对每个叶子任务按“截至 `asOf` 已过计划工期 ÷ 计划总工期”线性折算：`asOf <= start` 为 0%，`asOf >= end` 为 100%，期间线性并四舍五入到整数；范围内基线计划进度 = 全部叶子任务时间进度平均（含未上报任务）。阶段/工作流取各自叶子任务平均。基线计划进度不是模型 `progress` 字段，也不是关键路径计算。
- **实际上报平均完成度**：仅对本期快照明确上报的叶子任务取 `progress` 平均并四舍五入到整数；`done` 记 100、`planned` 记 0；`reported == 0` 时实际完成为 `null`，看板显示“未上报”，**不显示 0% 为实际完成**。未上报任务不计入、也不按 0% 处理。
- **进度偏差**：`gapPp = 实际上报平均完成度 − 基线计划进度`（百分点，整数）。颜色阈值：`gapPp >= -5` → green；`-15 <= gapPp < -5` → amber；`gapPp < -15` → red；未上报 → gray。工作流/阶段行按同一阈值着色。
- **延迟 / 提前天数**：取总体实际完成度在基线时间进度曲线上的等效日期，与 `asOf` 比较并取整；实际低于计划 → `scheduleStatus=behind`、`delayDays>0`；高于计划 → `ahead`、`aheadDays>0`；相等 → `onTrack`；无上报 → `notReported`、两者为 `null`。仅为线性折算的进度参考，不是 CPM/合同工期分析。
- **里程碑**：偏差 = 实际通过日期（若无则预测日期）− `baseDate`，正值为延后；未通过且生效日期（预测优先、否则基准）早于 `asOf` 记逾期；`failed` → 红色关注；已通过但延后 → 关注；快照未更新的里程碑沿用基线状态/日期并标注“未更新”。
- **状态分布**：仅按快照上报状态统计叶子任务（`done / in_progress / blocked / at_risk / planned`），并单列“未上报”；未上报不按 0% 或完成处理。
- **需关注任务**：已上报未完成且（预测完成或计划完成）早于 `asOf` → 逾期；预测完成晚于计划 → 预测延期；`blocked`/`at_risk` → 关注；计划已到期但未上报 → 关注；已上报完成度低于时间进度 ≥15 个百分点 → 关注。
- **KPI**：以模型 KPI 为底合并本期 `kpis[]`；未更新的显示基线值并标注“沿用基线值（本期未更新）”。
- **总体 tone**：存在 `failed` 里程碑 → `red`；否则存在关注原因（里程碑延期/逾期、任务受阻/有风险/逾期/预测延期/明显落后、计划到期未上报、总体进度落后、无任务上报）→ `amber`；否则 `green`。`reported == 0` 必然触发 `NO_TASK_UPDATES`，不会给出健康结论。

## 产物与证据

- `sap-artifacts/projects/<CODE>/actuals/<id>/<CODE>-actuals-<id>-zh-CN.html`（自包含中文离线看板，含 CSS 进度条、合成数据 banner、移动端适配）及同目录 `.md`、`.json`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`，记录模型/快照 SHA-256 与摘要、合成标记、结论计数、tone/verdict 与输出；不修改基线模型、基线看板或输入快照。
- stdout JSON：`ok`, `reportId`, `projectCode`, `title`, `tone`, `verdict`, `snapshotSynthetic`, `resultSummary`（`leafTasks / reportedTasks / unreportedTasks / plannedProgress / actualProgress / gapPp / scheduleStatus / delayDays / aheadDays / statusCounts / attentionTasks / milestones / kpis / reasonCodes` 等）, 三个产物路径与 `runId`。
- `resultSummary.actualProgress` 在无上报时为 `null`；HTML/Markdown 中实际完成显示“未上报”，不显示 0%。

## 失败处理与错误码

失败时 stderr JSON `{ok:false,error:{code,message}}`，非法输入在写产物/创建运行记录前失败（不写产物）。常见错误码：`INVALID_ARGUMENTS`、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_PROJECT_CODE`、`MODEL_NOT_FOUND`、`INVALID_PROJECT_MODEL`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`、`PROJECT_MISMATCH`、`INVALID_ID`。按 message 修正输入快照或命令后重试一次；不要改脚本、伪造证据或伪造时间。

## 范围限制

- 不连接 SAP、不读取实时系统、不自动生成或补全实际数据；不写 SAP、不执行任何业务动作。
- 不修改基线模型、基线看板或输入快照；不自动更正数据、责任归属或状态；不替代项目团队确认。
- 不做 Q-gate 验收标准证据检查、风险/待决事项管理（由 `weekly-status` 负责）；不做关键路径/资源平衡、成本预测或正式工期结论。
- 不做页面编辑、导入导出、历史趋势对比；仅交付简体中文（zh-CN）。
- 交付回复用中文：总体 tone/verdict、上报覆盖、基线/实际完成度与延迟/提前天数、里程碑与 KPI 关键偏差、产物路径与 runId；明确快照是否合成、基线未改写、未连接 SAP。
