---
name: sap-transport-check
description: 对候选 SAP 传输请求做导入前只读检查并生成中文报告：按请求/任务状态、对象是否来自本地包或未激活、同对象是否在其他未释放请求、依赖是否来自未释放请求，以及目标快照中的覆盖、缺失依赖与回滚风险给出阻断/需检查/就绪结论与证据。用于“检查这个传输请求能不能导入 QA/PRD / 做传输前检查 / 评估传输风险”。当前 v0.8.0 仅消费输入快照，不释放/导入请求、不执行 ATC 或读取实时系统，目标未读取时不会视为通过。
---

# SAP 传输请求只读导入前检查（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只核对快照并报告，不释放任务、不创建请求、不导入、不回滚、不改对象。

## 何时使用

- 已有若干候选传输请求的对象/任务/依赖/目标事实快照，需要在导入前发现明显本地包、未激活、重复对象、未释放依赖及目标风险。
- 不用于：实际导入 QA/PRD、审批、ATC 执行、版本比较、读取导入队列或回滚执行。

## 输入：传输快照

检查 `.sap-workbench/local/bindings.yaml`：主要能力 `sap.transport.requests.search`；可选 `sap.repository.where_used.read`（依赖）、`sap.transport.changes.list`、`sap.transport.target_state.read`（目标）。`file-snapshot` 可直接作为默认 `--snapshot`；宿主工具/CLI 绑定由你调用只读工具收集并规范化成快照（保存 `.sap-workbench/snapshots/<id>.json`，记 `source/capturedAt`）；无绑定/不可用时仅分析用户提供的快照并明确说明。不要编造未读取的目标事实。

快照字段（`schemaVersion: 1`）：

- `meta`：`id`（安全字符，2–64 位；输出 `TR-<id>`）、`synthetic` 显式 true/false、`capturedAt`、`source`、`system`。
- `candidateRequests[]`（非空，id 唯一）：`id`, `description?`, `owner?`, `status?`（`open` 默认 / `released`）, `tasks[]`（非空）：`id?`, `status?`（`open` 默认 / `released`）, `objects[]`：`{type, name, package?, inactive?, localPackage?}`。候选请求是用户选择接受检查的集合，脚本不会自动纳入其他请求作为候选。
- `inactiveObjects?[]`：`{type, name}`，全局标记未激活；对象自身 `inactive:true` 也生效。
- `dependencies?[]`：`{object:{type,name}, uses:{type,name}, released: boolean 必填, usedInRequest?, dependencyRequest?}`；`released:false` 时若 `object` 在请求内则阻断，指明 `uses` 与可选 `dependencyRequest`。
- `target?`：`requested` 默认 false。`requested:false` 时不要给 status/事实；`requested:true` 时 `status` 必须是 `read` 或 `unavailable`（后者需 reason）。`read` 时可带 `overwrites[]`/`missingDependencies[]`/`rollbacks[]`，每项 `{request, object:{type,name}, detail?}`，`request` 必须属于候选请求。目标数据未读取（unavailable）或未请求（requested=false）不得声称已完成目标检查。
- 所有对象名 1–60 位字母/数字/下划线/斜杠，类型 2–30 位大写字母/数字/下划线/斜杠。

```json
{"schemaVersion":1,"meta":{"id":"2026-12-QA","synthetic":true,"capturedAt":"2026-12-19T10:00:00+08:00","source":"合成导出","system":{"sid":"DEV","client":"100"}},"candidateRequests":[{"id":"DEVK900123","description":"采购报表增强","status":"open","tasks":[{"id":"DEVK900124","status":"released","objects":[{"type":"PROG","name":"ZMMR_PO_TRACK","package":"ZMM"}]},{"id":"DEVK900125","status":"open","objects":[{"type":"TABL","name":"ZMMT_PO_HDR","package":"$TMP"}]}]}],"inactiveObjects":[{"type":"PROG","name":"ZMMR_PO_TRACK"}],"dependencies":[{"object":{"type":"PROG","name":"ZMMR_PO_TRACK"},"uses":{"type":"TABL","name":"ZMMT_PO_NEW"},"released":false,"dependencyRequest":"DEVK900201"}],"target":{"requested":true,"status":"unavailable","reason":"尚未导出目标系统对象状态"}}
```

## 执行

```bash
node .agents/skills/sap-transport-check/scripts/sap-transport-check.mjs --snapshot <file>
# 已绑定 file-snapshot 时可用绑定 path；项目不在当前目录加 --root <dir>
```

## 判定规则

- **阻断（block）**：TR002 本地包对象（`package` 以 `$` 开头或 `localPackage:true`）；TR003 请求内对象未激活；TR005 依赖 `released:false`；TR007 目标覆盖风险；TR008 目标缺少被引用对象；TR009 目标回滚风险。
- **需检查（check）**：TR001 存在未释放任务；TR004 同一对象也出现在另一个 `status:open` 的候选请求（候选集合之外无法判断）；TR006 请求了目标检查但快照目标 `unavailable`（会对所有候选请求叠加）。
- 每个请求按 阻断 > 需检查 > 就绪 归并；`ready` 仅表示未命中当前规则，不表示已获准导入。
- 目标 `requested:false` 时明确不评估目标；缺依赖/未激活列表未提供时不能推断不存在；重复对象仅基于候选请求集合。

## 产物与证据

- `sap-artifacts/transport/checks/TR-<meta.id>/TR-<meta.id>-transport-check-zh-CN.html` 及同目录 `.md`、`.json`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`（含快照 SHA-256、合成标记、请求结论计数、输出）。
- stdout JSON：`ok`, `reportId`, `verdict`, `tone`, `resultSummary.counts`（ready/check/blocked）、`resultSummary.findings`、`resultSummary.target`、路径与 `runId`。

## 边界与失败

- 不连接或操作 SAP，不释放/导入请求，不执行 ATC、传输日志检查、版本比较、审批或回滚；快照中的目标事实只是声明，不代表实时系统。
- 常见错误：`NOT_INITIALIZED`、`NO_SNAPSHOT_SOURCE`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT`、`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION`。按 stderr JSON message 修正快照后重试一次；不要编造目标状态或绕过阻断。
- 交付时中文汇报：就绪/需检查/阻断数量、每个请求的关键发现（尤其阻断项）、目标是否已读取、产物路径与 runId；明确合成数据/快照来源与未做实时验证。
