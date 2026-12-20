---
name: sap-diagnose
description: 基于 SAP 事件证据快照只读生成中文诊断报告：对运行时转储、失败作业或错误 IDoc 列出事件事实、按可信度排序的根因候选、源码上下文与近期变更线索，并给出下一步验证方法。用于“这个 dump/作业失败/IDoc 错误可能是什么原因 / 帮我做只读诊断”。当前 v0.8.0 只分析输入快照与启发式规则；不连接 SAP、不确认根因、不修复或重处理，证据不足时如实输出低可信候选。
---

# SAP 事件只读诊断与根因候选（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只输出待验证假设与证据边界，不把候选写成已确认根因，不执行修复、回退、重处理或任何写入。

## 何时使用

- 用户提供 dump 信息、失败作业事实或错误 IDoc 事实，并可能附带源码片段/近期传输变更，要求只读排查建议。
- 证据不足时也应输出“低可信候选 + 需要补充的证据”，而不是编造原因。
- 不用于：读取实时 SAP、获取完整转储/日志（这些需宿主只读工具或用户导出）、自动修复、重处理 IDoc、自动回退传输。

## 输入：诊断快照

按事件类型检查绑定：dump 主要 `sap.runtime.dump.read` 与 `abap.source.read`（可选 `sap.transport.changes.list`）；job_failure 主要 `sap.runtime.job_log.read`；idoc_error 主要 `sap.runtime.idoc.read`。`file-snapshot` 可直接作为默认 `--snapshot`；宿主工具/CLI 由你只读调用并整理为快照保存到 `.sap-workbench/snapshots/<id>.json`；无绑定/不可用时只分析用户提供的快照并说明来源。不要把令牌、口令或无关业务数据写入快照。

结构（`schemaVersion: 1`）：

- `meta`：`id`（安全字符；输出 `DG-<id>`）、`synthetic` 显式 true/false、`capturedAt`、`source`、`system`。
- `incident`：`title`, `kind`（`dump` / `job_failure` / `idoc_error`）, `symptom`, `occurredAt`（含 YYYY-MM-DD）, `subject`：
  - dump：必填 `runtimeError`；可选 `program`,`include`,`line`（正整数）；
  - job_failure：必填 `jobName`；可选 `jobStatus`,`program`,`step`,`errorText`；
  - idoc_error：必填 `messageType`、`idocStatus`（或 `status`）；可选 `idocNumber`,`errorText`。
  - 三类均可带 `lastKnownGoodAt`（含 YYYY-MM-DD），用于标明近期变更是发生在已知良好时点之后还是关系未知。
- `evidence?`：`sources[]`（`{name, type?, role?, source}`，`source` 非空；用于匹配 `program`/`include` 并显示异常行附近 ±2 行）与 `recentChanges[]`（`{request, changedAt, description?, objects:[{type,name}]}`）。只有对象名/消息类型与事件主体重合的变更才列为线索，不代表因果。

```json
{"schemaVersion":1,"meta":{"id":"INC-2026-1201","synthetic":true,"capturedAt":"2026-12-19T10:00:00+08:00","source":"合成导出","system":{"sid":"PRD","client":"100"}},"incident":{"title":"采购订单跟踪报表运行时转储","kind":"dump","symptom":"用户执行报表时触发短转储","occurredAt":"2026-12-18T09:20:00+08:00","subject":{"runtimeError":"COMPUTE_INT_ZERODIVIDE","program":"ZMMR_PO_TRACK","line":2,"lastKnownGoodAt":"2026-12-15"}},"evidence":{"sources":[{"name":"ZMMR_PO_TRACK","type":"PROG","source":"REPORT zmmr_po_track.\nDATA(lv_rate) = lv_amount / lv_qty.\n"}],"recentChanges":[{"request":"DEVK900123","changedAt":"2026-12-17","description":"采购报表调整","objects":[{"type":"PROG","name":"ZMMR_PO_TRACK"}]}]}}
```

## 执行

```bash
node .agents/skills/sap-diagnose/scripts/sap-diagnose.mjs --snapshot <file>
# 已绑定 file-snapshot 时可用绑定 path；项目不在当前目录加 --root <dir>
```

## 分析规则（确定性启发式）

- **Dump**：将 `runtimeError` 映射到算术/除零、内存/分页耗尽、数据库访问、引用/字段符号或未映射分类；若匹配源码存在，则查看异常行附近 ±3 行是否有 `DIVIDE`/除号等直接线索，决定高/中可信度，并显示 ±2 行源码片段。高可信仍只是候选，需 ST22 与实际数据确认。
- **作业失败 / IDoc 错误**：依据 `errorText` 关键词（锁/超时/授权/数据缺失/语法）给出中等可信文本线索；未命中关键词或无错误文本则为低可信“信息不足”候选。
- **近期变更**：仅当变更对象名称与 `program`/`include` 重合，或对象名包含 IDoc 消息类型时才列为重合候选；`changedAt` 晚于 `lastKnownGoodAt` 时在证据中标注。重合不证明因果，不提供自动回退。
- 所有候选按 高 > 中 > 低 排序；可信度是证据强弱，不是故障概率或业务严重度。

## 产物与证据

- `sap-artifacts/diagnose/DG-<meta.id>/DG-<meta.id>-diagnose-zh-CN.html` 及同目录 `.md`、`.json`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`（含快照 SHA-256、合成标记、候选计数/最高候选、匹配变更、输出）。
- stdout JSON：`ok`, `reportId`, `verdict`, `tone`, `resultSummary`（候选数、最高候选类别/可信度、匹配变更、检查源码数）、路径与 `runId`。

## 边界与失败

- 未读取 SAP 实时堆栈、完整转储、作业日志、IDoc 日志或外部系统；源码只按行号截取/匹配，未做语法树或数据流分析。
- 不要把候选结论写成已确认根因；不得自动修改代码、回退传输、重处理 IDoc、改主数据或重启作业。
- 常见错误：`NOT_INITIALIZED`、`NO_SNAPSHOT_SOURCE`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT`、`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION`。按 stderr JSON 修正快照后重试一次；仍不足则如实报告缺失证据。
- 交付回复用中文：事件事实一句话、按可信度列候选与证据、明确合成/真实来源、下一步验证；不要丢掉未验证与隐私声明。
