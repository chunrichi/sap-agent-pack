---
name: abap-compare
description: 对 2–5 个 ABAP 实现版本（如上线前版本/优化版本，或 MM 实现/CO 实现）的只读源码快照做多维对比并生成中文报告：按对象名对齐，输出 LCS/行级 diff 与 hunk、各版本独有/缺失对象，以及 SELECT *、LOOP 内 SELECT、FOR ALL ENTRIES/READ TABLE 的 sy-subrc、AUTHORITY-CHECK 增删、硬编码客户端/URL/凭据、CALL FUNCTION 异常处理等文本启发式信号的新增/移除/仍存在；给出逐版本结论矩阵、KPI、变更摘要与截断 diff、对象清单。用于“对比两个 ABAP 版本 / 看改了什么 / 优化前后差异 / MM 与 CO 两种实现对比”。当前 v0.5.0 仅消费显式 --snapshot 的 JSON 快照，不连接 SAP、不改源码、不替代完整代码审查/运行时测试/ATC/SLIN；tone 只表示人工审查关注度，不判定哪个版本更安全。
---

# ABAP 多版本对比（v0.5.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读输入快照并写本地报告，不连接 SAP、不编辑/激活/修复对象，不修改输入文件。

## 何时使用

- 用户提供 2–5 个 ABAP 版本或实现的源码快照（如“上线前版本 / 优化版本”“MM 实现 / CO 实现”），需要逐对象回答“改了什么、哪里要重点看”。
- 需要快速看到公共对象的行级 hunk、独有/缺失对象，以及文本级风险信号（`SELECT *`、`LOOP` 内 SELECT、`READ TABLE`/`FOR ALL ENTRIES` 的 `sy-subrc`、`AUTHORITY-CHECK` 增删、硬编码客户端/URL/凭据、`CALL FUNCTION` 异常处理等）的新增/移除。
- 不用于：连接 SAP 取源码、自动修改/修复代码、完整语法/数据流分析、运行时跟踪、ATC/SLIN 官方结论、传输审批，或断言“哪个版本更安全/更正确/更快”。

## 输入：多版本对比快照（`schemaVersion: 1`）

脚本只读规范化 JSON 快照，不直接读取 SAP，也不读取源码文件路径。由用户/宿主把各版本导出整理为快照并显式传 `--snapshot`；未提供的对象不视为一致，不要编造。

- `schemaVersion`：必须为 `1`。
- `meta`：`id`（2–64 位字母/数字/点/下划线/连字符，也是默认报告 ID）、`synthetic`（**必须显式 true/false**）、`capturedAt`（非空）、`source`（非空，采集来源）、`system?`（字符串或对象）、`scenario?`（字符串）。
- `variants[]`：**2–5** 个版本；`variants[0]` 是参照基线，其余逐一与基线比较。
  - `id`：唯一安全 slug（2–48 位字母/数字/点/下划线/连字符，大小写不敏感唯一）；`label`：展示名（如 上线前版本 / 优化版本，或 MM 实现 / CO 实现）；`system?`、`note?` 可选。
  - `sources[]`：**非空**，每个版本至少一个对象：`name`（1–60 位字母/数字/下划线/斜杠，如程序/类/包含/函数模块/接口名，按大写对齐）、`kind?` ∈ `program | class | include | function | interface`（默认 `program`）、`source`（非空 ABAP 文本）、`note?`。
  - **同一版本内对象名（不区分大小写）不得重复**；不同版本同名对象用于对齐。重复 variant id、重复对象名、空源码、非法 kind/name 均拒绝。
  - **全部版本源码 UTF-8 总大小 ≤ 500KB**，超过返回 `SOURCE_TOO_LARGE`。未知附加字段忽略。

```json
{"schemaVersion":1,"meta":{"id":"MM-CO-IMP-2026","synthetic":true,"capturedAt":"2026-12-20T09:00:00+08:00","source":"合成样例：用户导出的两版实现","system":{"sid":"DEV","client":"100"},"scenario":"采购订单校验的 MM 与 CO 两种实现对比"},"variants":[{"id":"baseline","label":"MM 实现（基线）","sources":[{"name":"ZMM_PO_CHECK","kind":"program","source":"REPORT zmm_po_check.\nAUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'.\nSELECT * FROM ekko INTO TABLE @DATA(lt) WHERE ebeln = @lv_ebeln.\n"}]},{"id":"co-variant","label":"CO 实现","sources":[{"name":"ZMM_PO_CHECK","kind":"program","source":"REPORT zmm_po_check.\nSELECT SINGLE ernam FROM ekko INTO @DATA(lv_user) WHERE ebeln = @lv_ebeln.\nIF sy-subrc <> 0. RETURN. ENDIF.\n"}]}]}
```

## 执行

```bash
node .agents/skills/abap-compare/scripts/abap-compare.mjs --snapshot <compare.json>
# 可选：--id <reportId> 覆盖报告 ID；--root <dir> 指定已初始化项目根
```

- 项目必须已由 `sap-setup` 初始化（读取 `.sap-workbench/project.yaml`）；`--snapshot` 是**必需**参数（不回退绑定）；相对路径按项目根解析。
- 报告 ID 默认等于 `meta.id`，`--id` 可覆盖（2–64 位安全 slug）；产物目录/文件名使用报告 ID。
- 脚本只做：校验快照 → 对齐与行级 diff → 文本信号检测与对比 → 渲染 HTML/Markdown/JSON → 写运行证据。**校验失败时不创建产物目录、不写运行记录**。
- 只读输入快照与源码；不联网、不调用 SAP、不修改任何输入。

## 对齐、diff 与有效代码口径

- 按 `source.name`（转大写）对齐：**公共对象** = 基线与该版本都有；**独有对象** = 该版本有而基线无；**缺失对象** = 基线有而该版本无。
- 公共对象做行级最短编辑脚本 diff（Myers，等价 LCS），生成带旧/新行号的 hunk；变更行 = 新增行 + 删除行。差异过大超出内部预算时退化为整段删除 + 整段新增（仍为合法行级 diff）。
- 删除注释（列首 `*`、字符串外 `"`）、去掉空白并统一小写后若有效代码一致 → 记为“仅注释/格式变化”，不参与 amber 的有效代码改动判断。
- 行数与 diff 仅针对快照中显式提供的对象；基线不存在于某版本的对象不视为“一致”。

## 文本启发式信号（12 条，去除注释后的行/窗口匹配）

| 编号 | 信号 | 严重度 | 判定要点 |
| --- | --- | --- | --- |
| AC001 | selectStar | 中 | 行内 SELECT * |
| AC002 | unboundedSelect | 中 | SELECT 语句（向后最多拼接 30 行）未见 WHERE / SINGLE / UP TO n ROWS |
| AC003 | dbInLoop | 中 | LOOP AT … ENDLOOP 嵌套内出现 SELECT/INSERT/UPDATE/DELETE/MODIFY |
| AC004 | forAllEntriesNoGuard | 中 | FOR ALL ENTRIES 前 6 行未见 IS NOT INITIAL |
| AC005 | forAllEntriesNoSubrc | 中 | FOR ALL ENTRIES 语句结束后 3 行内未见 sy-subrc |
| AC006 | readTableNoSubrc | 中 | READ TABLE 当行及后 3 行未见 sy-subrc |
| AC007 | noAuthorityCheck | 中 | 有 SELECT/READ TABLE/CALL FUNCTION 但全文无 AUTHORITY-CHECK |
| AC008 | hardcodedClient | 高 | MANDT/sy-mandt 条件出现字面量三位客户端 |
| AC009 | hardcodedCredential | 高 | PASSWORD/PWD/API_KEY/SECRET 相关变量赋值为字符串字面量 |
| AC010 | hardcodedEndpoint | 中 | 出现 http(s):// URL 字面量 |
| AC011 | callFunctionNoException | 中 | CALL FUNCTION 语句无 EXCEPTIONS，且前后窗口无 TRY/CATCH |
| AC012 | tablesDeclaration | 低 | 出现 TABLES: 声明 |

信号是**文本级线索**，不解析语法树/数据流/宏，可能误报与漏报，不能据此判定漏洞、越权或运行时缺陷。`AUTHORITY-CHECK` 的“存在”仅指对象全文出现该语句。

## 结论与 tone（确定性规则，报告“判定规则与口径”章节同步展示）

对每个对比版本（非基线）相对基线计算：

1. **red / 需重点审查**（`priority`）：新增高严重度信号（含独有对象中的高严重度信号），**或**公共对象基线的 `AUTHORITY-CHECK` 在本版本消失（权限检查被移除）。
2. **amber / 需关注**（`attention`）：未触发 red，但存在有效代码改动、独有/缺失对象、新增中/低风险信号、权限检查新增、数据访问/调用语句增加、风险信号移除等其他差异。
3. **green / 无有效差异**：与基线源码完全一致（`identical`），或仅注释/空白/大小写等不改变有效代码的变化（`formatOnly`）且无对象增删与信号变化。
4. 基线行自身记为 `baseline`（灰色“基线参照”），不参与 tone 判定。**总体 tone 取所有对比版本中最严重者**（red > amber > green）；全部一致时报告明确写“完全一致，无差异”，仍产出完整报告。

信号对比以基线为参照：**新增** = 本版本比基线多出的次数（含独有对象），**移除** = 比基线少的次数（含缺失对象），**仍存在** = 两边共同保留的次数；“有增有减/减少”按总数变化与双向变化细分。tone 与结论只是相对基线的差异和人工审查关注度，**不是**对哪个版本更安全、更正确或更快的绝对判断。

## 产物与证据

- `sap-artifacts/abap/compare/<id>/<id>-abap-compare-zh-CN.html`（自包含简体中文报告，移动端可用；KPI、结论对比表、变更摘要+截断 diff、新增/移除信号、对象清单、判定规则与规则集）
- 同目录 `.md` 与 `.json`（同一报告模型：`kind`, `title`, `verdict`, `tone`, `summary`, `kpis`, `sections`, `notices`, `resultSummary`, `snapshot`（含 `sha256`/`synthetic`）, `variants`, `objects`, `comparisons`（`objectDiffs[].hunks`、`signalDiffs`、`authorityCheck`、`reasons`、`stats`）, `verdictRules`, `signalCatalog`）
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`，记录快照 SHA-256、是否合成、版本/基线、结论计数、变更行/hunk/信号统计与输出路径（事件 `snapshot-read` / `compare-analyzed` / `compare-report-rendered`）。不修改输入与源码。
- stdout JSON：`ok`, `skill`, `reportId`, `snapshotId`, `snapshotSynthetic`, `title`, `verdict`, `tone`, `resultSummary`, `htmlPath`, `markdownPath`, `jsonPath`, `runId`。`resultSummary` 含 `baselineId`, `counts`, `objects`, `changedLines`, `hunks`, `signals`, `authorityCheckRemoved`, `variants[]`（逐版本 changedLines/hunks/uniqueObjects/signalCounts/addedSignals/removedSignals/reasonCodes）、`allIdentical`, `verdictKey`。

## 失败处理与错误码

失败时 stderr 为 `{"ok":false,"error":{"code","message"}}` 且退出码非 0；失败不写产物目录、不创建运行记录。

- 环境/参数：`NOT_INITIALIZED`、`INVALID_ARGUMENTS`（未知参数/位置参数）、`SNAPSHOT_REQUIRED`（缺 `--snapshot`）、`SNAPSHOT_NOT_FOUND`、`INVALID_ID`（`--id` 非法）、`UNSUPPORTED_LANGUAGE`。
- 快照：`INVALID_SNAPSHOT_JSON`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`（meta/id/synthetic/capturedAt/source 等）、`INVALID_SNAPSHOT`。
- 版本/对象：`INVALID_VARIANT_COUNT`（非 2–5 个）、`DUPLICATE_VARIANT`、`INVALID_VARIANT`（id/label/note/system）、`INVALID_SOURCE`（sources 为空、name/kind/source 非法或空源码）、`DUPLICATE_SOURCE`（同版本对象名重复）、`SOURCE_TOO_LARGE`（总源码 > 500KB）。

按 message 修正快照或命令后重试一次；不要修改脚本、绕过校验或伪造证据。

## 范围限制

- 不连接 SAP，不读取实时系统、运行时数据、ST22/SQL 跟踪、ATC/SLIN；不修改/激活/修复任何对象。
- 不做完整代码审查或业务正确性、性能实测、安全认证；启发式规则存在误报漏报。tone 只是人工审查关注度。
- 未实现：基线自动选择（固定 `variants[0]`）、超过 5 个版本、超过 500KB 源码、非 zh-CN 交付语言、页面交互编辑、三路合并。

## 交付回复

用中文简洁说明：以哪个版本为基线、对比了几个版本、各版本结论与需重点审查/关注原因、关键新增/移除信号（如新增高风险或权限检查被移除）、公共对象变更行/hunk 与独有/缺失对象、产物路径与 runId；明确快照是否合成（合成样例不代表真实系统或客户数据）、未连接 SAP、未修改源码，以及这是文本级对比而非完整审查/运行时验证的结论。不要写“某版本更安全/无问题”。
