---
name: abap-to-spec
description: 对 ABAP 源码快照做只读、确定性的行号级启发式规格观察并生成中文规格报告：抽取程序头/程序类型/作者、选择屏幕 PARAMETERS/SELECT-OPTIONS、字段与数据声明、读取与修改的表/视图（FROM/JOIN/UPDATE/INSERT/MODIFY/DELETE）、关键 SELECT 与循环内数据库访问、AUTHORITY-CHECK、事件块/FORM/METHOD/LOOP/IF 等步骤（带行号）、MESSAGE/sy-subrc/异常、CALL FUNCTION/类/方法依赖、增强点与硬编码线索，并列出未验证/缺口与 ASSUMPTIONS 声明，输出自包含 HTML、Markdown 与 JSON。用于“生成 ABAP 程序规格 / 从 ABAP 源码整理设计规格 / 抽取选择屏幕与表访问清单 / 看权限检查与消息处理 / 输出带行号规格报告”。当前 v0.8.0 仅做文本启发式观察，不编译、不做 AST/数据流、不连接 SAP、不修改源码，不替代完整代码审查或运行时测试。
---

# ABAP 源码 → 程序规格观察（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读消费显式源码快照并写本地报告与证据；不连接 SAP、不编译、不修改源码。

## 何时使用

- 已有一份 ABAP 程序源码导出快照，需要一份带源码行号的中文程序规格观察：程序头与元信息、选择屏幕、字段/数据声明、表/视图访问、关键 SELECT、循环内数据库访问、权限检查、处理块步骤、消息与错误处理、调用依赖、增强点、硬编码线索。
- 需要把“观察到什么、依据哪一行、还有什么未验证”讲清楚，供设计评审、交接或后续手工整理规格使用。
- 不用于：编译或语法校验、完整语义还原、运行时行为确认、代码生成/重构/修复、ATC/SLIN 替代、读取 SAP 实时源码或 DDIC。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（存在 `.sap-workbench/project.yaml`）；项目不在当前目录时用 `--root <dir>`。
2. 必须显式 `--snapshot <program-source.json>`：由用户/宿主从只读导出整理的本地 JSON 源码快照，不是实时读取。脚本不连接 SAP、不自动读取绑定、不修改输入快照。
3. `meta.synthetic` 必须显式 true/false；true 时报告显示合成样例声明。

## 输入快照结构（schemaVersion 1）

顶层仅允许 `schemaVersion`、`meta`、`program`；**任何层级出现未列出的字段都会以 `UNKNOWN_FIELD` 拒绝**（防止拼写错误被静默忽略）。

- **`meta`**：`id`（必填，2–64 位字母、数字、点、下划线或连字符，以字母或数字开头；产物目录/默认报告 id）、`synthetic`（必填布尔）、`capturedAt`（必填非空字符串）、`source`（必填非空字符串，≤500 字符）、`system?`（字符串或对象，仅展示）。
- **`program`**（必填对象，主程序）：`name`（必填，1–80 位字母、数字、下划线或斜杠，可带 `/命名空间/`；不用于文件路径）、`title?`、`description?`（提供时为非空字符串，≤200 / ≤1000 字符）、`source`（必填非空字符串；空或仅空白 → `EMPTY_SOURCE`）、`includes?`（数组，最多 32 个）：`{ name, source }`，`name` 规则同程序名、`source` 必填非空；include 名与主程序名之间不区分大小写唯一（重复 → `DUPLICATE_INCLUDE`）。
- **大小上限**：主程序与全部 include 源码的 UTF-8 字节数合计 ≤ 512000；超过 → `SOURCE_TOO_LARGE`。单次有效输入非法/超限/缺字段都在写产物与建 run 之前失败。
- 源码按文本读取：换行归一，整行 `*` 注释与 `"` 行内注释不参与语句匹配；字符字面量 `'…'` 与 `|…|` 不当作语句结束符；行号从 1 开始按文件内物理行计数；链式声明（`:`）的各子项共享语句起始/结束行。

```json
{"schemaVersion":1,"meta":{"id":"SPEC-PO-TRACK","synthetic":true,"capturedAt":"2027-01-10T09:00:00+08:00","source":"合成样例：ABAP 源码导出","system":{"sid":"DEV","client":"100"}},"program":{"name":"ZMMR_PO_TRACK","title":"采购订单跟踪报表","description":"合成样例","source":"*&---------------------------------------------------------------------*\n*& Report ZMMR_PO_TRACK\n*& Author: Sample Dev\n*& Created on: 2027-01-01\n*& 采购订单跟踪报表（合成样例）\n*&---------------------------------------------------------------------*\nREPORT zmmr_po_track.\nPARAMETERS: p_werks LIKE ekpo-werks OBLIGATORY DEFAULT '1000'.\n","includes":[{"name":"ZMMR_PO_TRACK_F01","source":"FORM fill_data.\n  SELECT * FROM ekpo INTO TABLE @DATA(lt_po) WHERE werks = @p_werks.\nENDFORM."}]}}
```

（上例中的 `\n` 为 JSON 字符串内的换行转义；实际文件按合法 JSON 书写。）

## 执行

```bash
node .agents/skills/abap-to-spec/scripts/abap-to-spec.mjs --snapshot <program-source.json> [--id <id>] [--root <dir>]
```

- `--snapshot` 必填，相对路径按项目根解析，也可给绝对路径；`--id` 可选，覆盖报告/产物 id（默认 `meta.id`；不改快照身份，`report.snapshot.id` 仍为 `meta.id`）；`--root` 指定项目根目录。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`program`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`warnings`（警告码去重）、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 退出码：0 成功；1 参数/输入/快照校验等已知错误；2 未预期内部错误。错误写 stderr JSON `{ok:false,error:{code,message}}`。

## 确定性规则摘要（全部为启发式观察，带源码行号）

1. **程序头/元信息**：识别开头 `*&` 注释块的 Report/Include 行、Author/作者、Created/日期、Changed by、Description/描述，并扫描 `REPORT / PROGRAM / FUNCTION-POOL / CLASS-POOL / INTERFACE-POOL / TYPE-POOL` 声明得到源码声明类型与名称。快照 `title/description` 与源码头注释描述分列并标注来源；声明的程序名与 `program.name` 不一致（不区分大小写）记 `PROGRAM_NAME_MISMATCH` 警告；未识别到头注释块记 `HEADER_NOT_FOUND`。不推断缺失的作者或日期。
2. **选择屏幕**：`PARAMETERS` / `SELECT-OPTIONS`（支持 `:` 链式声明）记录名称、`TYPE/LIKE` 参照、`DEFAULT`、`OBLIGATORY`、`NO-DISPLAY`、`AS CHECKBOX`、`RADIOBUTTON`、`LOWER CASE`、`NO INTERVALS`、`NO EXTENSIONS`、`FOR` 字段与位置；选择文本未提供时列入缺口。
3. **字段与数据声明**：有限抽取 `DATA`（含 `DATA(lv) = …` 内联）、`TYPES`、`CONSTANTS`、`STATICS`、`CLASS-DATA`、`FIELD-SYMBOLS`、`RANGES`、`TABLES`，以及 `BEGIN OF …` 结构体名称；不展开结构组件、不解析 DDIC。最多保留 150 条（超出记 `FIELDS_TRUNCATED`）。
4. **表/视图访问**：从 `SELECT … FROM / JOIN`（读取）与 `UPDATE / INSERT INTO / MODIFY / DELETE FROM`（修改）语句按名称抽取；带 `@` 的表名去掉前缀；`FROM (lv_tab)` 这类动态表名记入 `dynamicTargets` 与缺口，不计入表清单。`MODIFY TABLE …`、`INSERT INTO TABLE …`、`INSERT LINES OF …` 视为内表操作跳过；其他 `MODIFY` 目标可能是内表或透明表，列入 `MODIFY_TARGET_AMBIGUOUS` 缺口。未连接 DDIC，不确认对象类型（透明表/视图/其他）。
5. **SELECT 明细**：记录 `SINGLE/DISTINCT`、读取字段（截断 200 字符）、表、`WHERE` 条件文本（截断 240 字符，去掉 ORDER BY/INTO 等后续子句）、`UP TO n ROWS`、`FOR ALL ENTRIES [IN …]`、`INTO` 子句与是否在循环内；每条分配稳定编号 `SEL-001…`。不解析子查询语义、连接条件或客户端处理（`USING CLIENT` 等）。
6. **循环内数据库访问**：按有限块结构 `LOOP / DO / WHILE / SELECT…ENDSELECT` 判断；`SELECT` 若为 `SINGLE / UP TO 1 ROWS` 或带 `INTO TABLE / APPENDING TABLE / INTO @DATA(…)` 则不视为循环开头，`ENDSELECT` 配对最近的非单行 `SELECT`。宏、动态或其他未识别循环不保证识别。
7. **步骤/处理块**：抽取事件块（`START-OF-SELECTION` 等）、`FORM`、`METHOD`、`FUNCTION`、`LOOP`、`IF`、`CASE`、`DO`、`WHILE`、`TRY`、`SELECT…ENDSELECT`、`CLASS`（跳过 `DEFERRED/LOAD`）、`ENHANCEMENT` 的起止行；按文件顺序、起始行与嵌套深度稳定编号 `STEP-001…`，记录父步骤、摘录与是否未闭合；最多展示 200 个（超出记 `BLOCKS_TRUNCATED`）。事件块在下一个事件块或文件末尾结束。
8. **权限检查**：`AUTHORITY-CHECK OBJECT … ID …` 记录对象（字面量或标识符；动态表达式标 `dynamic`）与全部 `ID` 字段名，不验证权限对象/字段是否存在。
9. **消息/错误处理**：`MESSAGE` 支持 `e001(zmsg)`、`ID … TYPE … NUMBER …`、`'文本' TYPE 'E'` 等常见形式，记录类型（E/W/I/S/A/X/dynamic/unknown）、编号、消息类、字面量文本；收集含 `SY-SUBRC` 的语句，以及 `RAISE EXCEPTION` / `CATCH` 的异常类。消息文本元素与运行时上下文未核实。
10. **调用依赖**：`CALL FUNCTION`（字面量为静态名称，变量/括号表达式标动态）、`CALL METHOD` 与 `cls=>meth( ) / obj->meth( )` 形式的方法调用、`CREATE OBJECT … TYPE` 与 `NEW cls( )`、`PERFORM`、`SUBMIT`、`CALL TRANSACTION / LEAVE TO TRANSACTION`、`INCLUDE`；每条带位置与所在块；同一文件内“类别 + 名称/目标 + 动态标记”完全相同的调用只保留首次出现。
11. **增强点线索**：`ENHANCEMENT` / `ENHANCEMENT-POINT` / `ENHANCEMENT-SECTION` 与 `CALL CUSTOMER-FUNCTION`。
12. **硬编码线索**：字面量中的 `http(s)://` URL（去掉查询串/片段并截断）、与 `SY-MANDT / MANDT` 同语句的 3 位客户端字面量、名称含 PASSWORD/PASSWD/PWD/SECRET/TOKEN/API_KEY/APIKEY/CREDENTIAL 的标识符被赋字面量（或字面量含 `password=`）等。**疑似凭据只记录标识符与位置，不展示取值**。线索仅为模式匹配，可能漏报/误报。
13. **输出语句线索**：`WRITE` 语句的输出表达式（含 `:` 链），截断展示；ALV/表单/文件等输出未纳入。
14. **缺口与假设**：`gaps` 逐项给出 `unverified`（未验证）/`unavailable`（不可用）状态、代码、说明与行引用，至少含 `STATIC_SCOPE` 与 `SAP_NOT_CONNECTED`；另按输入追加 `INCLUDES_NOT_PROVIDED/INCLUDES_PARTIAL`、`DDIC_UNVERIFIED`、`DYNAMIC_TARGETS`、`NO_AUTHORITY_CHECK_OBSERVED`、`NO_ERROR_HANDLING_OBSERVED`、`NO_DB_ACCESS_OBSERVED`、`MODIFY_TARGET_AMBIGUOUS`、`SELECTION_TEXTS_NOT_PROVIDED`、`MESSAGE_TEXT_NOT_PROVIDED`、`HEADER_METADATA_PARTIAL`、`HARDCODING_HEURISTIC`、`SELECT_WITHOUT_WHERE`。`assumptions` 固定声明 ASSUMPTIONS/未验证/启发式范围。未发现某项不等于不存在。

## 产物与证据

- **报告**：`sap-artifacts/spec/<id>/<id>-abap-spec-zh-CN.html`（自包含、移动端可用、简体中文离线 HTML，复用通用报告壳，含合成样例横幅、KPI、全部章节、ASSUMPTIONS 与缺口/警告清单）及同目录 `.md`、`.json`。
- **JSON**：`kind: "abap-to-spec"`、`id`、`title`、`verdict`、`tone`（固定 `amber`：始终含未验证项）、`summary`、`kpis`、`sections`、`notices`、`snapshot`（含 `sha256`、`synthetic`）、`program`、`programType`、`header`、`files`、`selectionScreen`、`fields`、`tables`、`tableAccesses`、`selects`、`loopDbAccess`、`steps`、`authorityChecks`、`messages`、`sySubrcChecks`、`exceptions`、`dependencies`、`enhancements`、`hardcoding`、`outputs`、`dynamicTargets`、`gaps`、`assumptions`、`warnings`、`lineRefs`（全文行引用索引：`{file,line,endLine,category,ref}`）与 `resultSummary`。Chapter ids：`programHeader`、`selectionScreen`、`fields`、`tables`、`selects`、`loopDbAccess`、`steps`、`authorityChecks`、`messages`、`dependencies`、`enhancements`、`outputs`、`hardcoding`、`gaps`、`assumptions`、`warnings`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`，事件 `snapshot-read`（observed，快照 id/SHA-256/字节数/合成标记）、`abap-spec-analyzed`（inferred，计数）、`abap-spec-rendered`（observed）；`inputs` 含 `snapshotId/snapshotSha256/snapshotSynthetic`，`outputs` 为 3 个产物路径。输入快照只读，不被改写。

## 错误码（stderr JSON；退出码 1；内部错误 2）

- 环境/参数：`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`（未知参数/多余位置参数）、`INVALID_ID`（`--id` 非法）、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`。
- 快照结构与输入：`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`（仅 1）、`INVALID_SNAPSHOT_META`、`UNKNOWN_FIELD`（任意层级出现未允许字段）、`INVALID_PROGRAM`（program 非对象、name 缺失/非法、title/description/source 类型错误等）、`EMPTY_SOURCE`（主程序或 include 源码为空）、`INVALID_INCLUDE`、`DUPLICATE_INCLUDE`、`TOO_MANY_INCLUDES`（>32）、`SOURCE_TOO_LARGE`（主程序+include 合计 >512000 字节）。
- 校验失败不创建 `sap-artifacts/spec/` 产物、不新建 run 目录。按 message 修正命令或快照后重试一次；不要修改脚本、伪造快照或绕过校验。

## 范围限制（明确未实现）

- 未实现：连接 SAP 读取源码/DDIC/文本元素/变式；编译、语法检查、AST、数据流/控制流分析、完整语义还原；运行时追踪或结果验证；生成/修改/激活 ABAP 代码；访问未提供的 include、宏展开、动态调用目标或外部逻辑；非 zh-CN 交付语言。
- “表/视图”仅按语句名称记录，未核实是否透明表、视图或内表（`MODIFY` 目标存在歧义）；权限对象/字段、函数模块、类、异常类、消息文本是否存在未验证；`SELECT` 条件、嵌套子查询、客户端处理与授权语义未完整解析。
- 本报告不是 SAP 官方规格、代码审查结论、ATC/SLIN 结果或上线依据；ASSUMPTIONS 与缺口清单必须与结论一起阅读。人工需在目标系统核实后，方可作为正式设计文档使用。

## 交付回复

中文简洁：先给程序名/报告 id、源码文件与行数、关键计数（选择屏幕、表对象读/写、SELECT 与循环内访问、权限检查、步骤块、消息、依赖、增强/硬编码、缺口与警告数），再指明显著未验证项与合成标记，附 3 个产物路径与 `runId`；明确“仅源码文本启发式观察，未编译、未连接 SAP、未修改源码，非完整语义还原”。
