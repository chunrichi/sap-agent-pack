---
name: abap-review
description: 对 ABAP 源码导出快照做只读静态审查并生成中文规则报告：按 Z/Y 命名、SELECT *、未限制读取、硬编码客户端/凭据/URL、READ TABLE sy-subrc、AUTHORITY-CHECK、TABLES、循环内数据库访问与 FOR ALL ENTRIES 保护等启发式规则列出证据与人工确认建议。用于“审查这段 ABAP / 检查自定义程序风险 / 做只读代码检查”。当前 v0.8.0 仅基于输入源码快照做确定性文本规则，不做语法树/数据流、不连接 SAP、不修复代码、不替代 ATC/SLIN。
---

# ABAP 只读静态审查（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只分析输入源码快照，不连接 SAP、不编辑或激活对象。

## 何时使用

- 用户提供一段/多个 ABAP 源码（导出文件或粘贴文本），要求只读审查、找性能/安全/健壮性风险。
- 需要把审查发现整理成可追溯证据的中文报告（HTML/Markdown/JSON）。
- 不用于：自动修复代码、完整语法/语义/数据流分析、运行时跟踪、ATC/SLIN 官方结论、修改 SAP 对象。

## 输入：源码快照

技能脚本只读取规范化 JSON 快照，不直接调用 SAP。取数方式：

1. 查 `.sap-workbench/local/bindings.yaml` 的 `abap.source.read` 绑定。
   - `file-snapshot`：默认读取绑定的 `path`；也可显式传 `--snapshot <file>`。
   - 宿主工具/CLI（`host-tool` / `connector-cli`）：**由你**调用绑定的只读工具读取源码，把结果整理成下方快照，保存到 `.sap-workbench/snapshots/<id>.json`，记录来源与采集时间；传 `--snapshot`。
   - 未绑定/不可用：若用户直接提供导出 JSON，可传 `--snapshot` 分析，并在回复中说明未从 SAP 实时读取。
2. 不要修改输入文件或 `.agents/`。没有源码的字段用 `null`/省略，不要编造。

JSON 快照结构（`schemaVersion` 必须为 `1`）：

```json
{"schemaVersion":1,"meta":{"id":"REVIEW-2026-12","synthetic":true,"capturedAt":"2026-12-19T10:00:00+08:00","source":"用户导出/宿主工具","system":{"sid":"DEV","client":"100","sapVersion":"S/4HANA 2023","abapRelease":"756"}},"objects":[{"name":"ZMMR_PO_TRACK","type":"PROG","module":"MM","description":"采购订单跟踪报表","source":"REPORT zmmr_po_track.\nSELECT * FROM ekko INTO TABLE @DATA(lt).\n"}]}
```

- `meta.id`：2–64 位字母/数字/点/下划线/连字符，用于产物路径。`meta.synthetic` 必须显式为 `true`（合成样例）或 `false`（真实导出）；合成快照会在报告顶部显示醒目声明。
- `objects[]`：至少一个；`name` 唯一（1–60 位字母/数字/下划线/斜杠），`source` 必须是非空字符串，`type` 默认 `PROG`，`module`/`description` 可选。
- 未知附加字段被忽略；不完整对象会导致 `INVALID_SNAPSHOT`。

## 执行

```bash
node .agents/skills/abap-review/scripts/abap-review.mjs --snapshot <file>
# 已绑定 file-snapshot 且 path 可用时可省略 --snapshot；项目不在当前目录时加 --root <dir>
```

脚本只做：校验快照 → 确定性规则分析 → 渲染 HTML/Markdown/JSON → 写入运行证据。不会联网、不调用 SAP、不修改源码。

## 规则与限制

当前 11 条文本启发式规则（详见报告“本次规则集”与语言包）：AR001 非 Z/Y 命名（提示）；AR002 `SELECT *`；AR003 单行 SELECT 未见 WHERE/SINGLE/UP TO；AR004 硬编码 MANDT/sy-mandt 客户端；AR005 READ TABLE 后 3 行内未见 sy-subrc；AR006 未出现 AUTHORITY-CHECK；AR007 TABLES 声明；AR008 疑似硬编码凭据；AR009 硬编码 HTTP(S) URL；AR010 LOOP 内数据库操作关键字；AR011 FOR ALL ENTRIES 前 6 行未见 IS NOT INITIAL。

- 规则为**启发式文本匹配**（去掉注释但不解析 ABAP 语法/数据流/宏/多行完整上下文），可能误报与漏报；不能据此判定越权、漏洞或运行时缺陷。
- 不读取 ST22/SQL 跟踪/ATC/SLIN/增强实现；不自动修改、不生成补丁。
- 高/中/低/提示是审查优先级，不是系统严重度定级。

## 产物与证据

- `sap-artifacts/abap/reviews/AR-<meta.id>/AR-<meta.id>-review-zh-CN.html`（自包含离线中文报告）
- 同目录 `.md` 与 `.json`（规范报告模型）；`.sap-workbench/runs/<runId>/` 记录 `run.json`、`evidence.jsonl`（含快照 SHA-256、是否合成、结论计数、输出路径）。
- 脚本 stdout 返回 JSON：`ok`, `reportId`, `verdict`, `tone`, `resultSummary`, `htmlPath`, `markdownPath`, `jsonPath`, `runId`, `snapshotSynthetic`。

## 失败处理

失败时 stderr 输出 `{ "ok": false, "error": { "code", "message" } }` 且退出码非 0（常见：`NOT_INITIALIZED`、`NO_SNAPSHOT_SOURCE`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`）。按 message 修正输入快照或 `--snapshot` 路径后重试一次；不要修改脚本、伪造快照或声称审查已通过。

## 交付回复

用中文简洁说明：分析了多少个对象、发现数（高/中/低/提示）、报告路径与 runId；明确这是**输入快照的静态启发式审查**（合成样例须说明“合成数据”），列出需要优先人工确认的项目，以及未做运行时/语法树/ATC 验证。对未命中规则不要写“无问题/安全通过”。
