---
name: ops-report
description: 基于 SAP 运行时导出快照生成中文只读运维事件报告：汇总并对比转储、失败作业、更新错误与错误 IDoc，严格区分未读取与 0 条，并可关联时间窗内传输变更。用于“生成本周运维报告 / 汇总 ST22/SM37/SM13/IDoc 事件 / 对比上一周期”。当前 v0.8.0 仅处理输入快照（统计期间 1–31 天），不连接 SAP、不实时监控、不做阈值告警或自动派单。
---

# SAP 只读运维事件报告（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只做读取快照后的确定性聚合，不读 SAP、不重处理 IDoc、不重启作业。

## 何时使用

- 已有一段时间窗内 SAP 运行时导出（转储/失败作业/更新错误/错误 IDoc），需要中文运维摘要并与上一周期对比。
- 需要把相关传输变更作为排查时间线线索，而不是根因结论。
- 不用于：实时监控、完整系统健康体检、告警阈值、趋势预测、自动派单或业务修复。

## 输入：运维快照

脚本只读取规范化 JSON 快照。取数：检查 `.sap-workbench/local/bindings.yaml` 的相关能力（主要 `sap.runtime.dumps.list`，另见 `sap.runtime.job_runs.search`、`sap.runtime.update_errors.list`、`sap.runtime.idocs.search`、`sap.transport.changes.list`）。`file-snapshot` 可直接作为 `--snapshot` 默认来源；宿主工具/CLI 绑定由你只读采集并整理为快照，写入 `.sap-workbench/snapshots/<id>.json`，记录来源与采集时间；未绑定/不可用时可分析用户直接提供的快照，但回复中要说明。不要编造数据或写入 SAP。

快照结构（`schemaVersion: 1`）：

- `meta`：`id`（2–64 位安全字符，生成 `OPS-<id>`）、`synthetic`（显式 true/false）、`capturedAt`、`source`、`system`、`period: {from, to, previousFrom?, previousTo?}`。from/to 为 YYYY-MM-DD，含首尾最多 31 天；提供上一周期时必须首尾同时提供、天数与当前相同且早于当前。
- `datasets`：必须包含 `dumps`、`jobFailures`、`updateErrors`、`idocErrors` 四个键；每个值为 `{current:{status, reason?, items}, previous?:{status, reason?, items}}`。
  - `status: read` 时 `items` 可为空数组（已读取但 0 条）；`status: unavailable` 时必须说明 `reason` 且不得携带 items。未提供 `previous` 与“上一周期不可用”是不同状态。
  - 每条 item 必带 `date`（YYYY-MM-DD，且落在对应期间内）与 `count`（正整数，默认 1）；类型必填字段：dumps→`runtimeError`,`program`；jobFailures→`name`；updateErrors→`message`；idocErrors→`messageType`,`status`。
- `transportChanges?`：`[{request, description?, changedAt?, changedPrograms:[...]}]`，仅用于与当前转储程序做时间线关联提示。

```json
{"schemaVersion":1,"meta":{"id":"2026-W51","synthetic":true,"capturedAt":"2026-12-19T10:00:00+08:00","source":"合成导出","system":{"sid":"PRD","client":"100"},"period":{"from":"2026-12-14","to":"2026-12-20","previousFrom":"2026-12-07","previousTo":"2026-12-13"}},"datasets":{"dumps":{"current":{"status":"read","items":[{"date":"2026-12-17","runtimeError":"COMPUTE_INT_ZERODIVIDE","program":"ZMMR_PO_TRACK"}]},"previous":{"status":"read","items":[]}},"jobFailures":{"current":{"status":"read","items":[]},"previous":{"status":"read","items":[]}},"updateErrors":{"current":{"status":"read","items":[]},"previous":{"status":"read","items":[]}},"idocErrors":{"current":{"status":"unavailable","reason":"未导出 IDoc 错误摘要"}}},"transportChanges":[{"request":"DEVK900123","description":"采购报表修复","changedAt":"2026-12-16","changedPrograms":["ZMMR_PO_TRACK"]}]}
```

## 执行

```bash
node .agents/skills/ops-report/scripts/ops-report.mjs --snapshot <file>
# 已绑定 file-snapshot 时可用绑定 path；项目不在当前目录加 --root <dir>
```

## 产物与证据

- `sap-artifacts/ops/OPS-<meta.id>/OPS-<meta.id>-ops-report-zh-CN.html`（自包含离线中文报告）及同目录 `.md`、`.json`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`，含快照 SHA-256、是否合成、结论计数与输出。
- stdout JSON：`ok`, `reportId`, `verdict`, `tone`, `resultSummary`（各数据集当前/上期是否可读、事件数、未读取列表）, 产物路径, `runId`。

## 规则与边界

- 转储按“运行时错误 · 程序”、失败作业按作业名、更新错误按消息文本、错误 IDoc 按“消息类型 · 状态”分组；仅聚合，不推断根因。
- “未读取”在 KPI、状态表、分组和结论中始终保留为不可用，不按 0 计算；即使部分数据可读，也不能说明未读取范围健康。
- 传输变更与同程序转储重合只是排查线索，不证明因果；组内日期、用户、客户端等明细不进入汇总表，必要时读原始导出核对。
- 未实现：实时监控、阈值告警、趋势预测、自动修复/派单、完整事件明细、Excel 输出。

## 失败处理

stderr JSON 错误码常见：`NOT_INITIALIZED`、`NO_SNAPSHOT_SOURCE`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`。按 message 修正快照（尤其是期间天数、日期范围、unavailable 不得带 items）后重试一次；不要伪造读取结果或把 unavailable 改成空数组冒充已读取。

## 交付回复

中文汇报：统计期间、各数据集当前/上期状态与事件数、关键变化、未读取项、报告路径与 runId；明确数据是否合成、未读取不等于 0、传输关联不代表根因；未实现项不承诺。
