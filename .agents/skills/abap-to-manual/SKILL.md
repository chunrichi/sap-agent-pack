---
name: abap-to-manual
description: 基于面向最终用户的程序与操作事实快照生成中文最终用户操作手册：校验步骤 ID 唯一性、空步骤与关键字段，渲染概览/适用对象、前置条件、字段说明表（必填性未说明时明确标注）、按编号操作步骤、预期结果与输出、常见消息与处理、注意事项与联系人，并给出事实缺口/字段引用警告，输出自包含 HTML、Markdown 与 JSON。用于“生成最终用户操作手册 / 从操作事实快照整理用户手册 / 写 SAP 程序使用说明 / 整理字段说明与常见消息处理 / 输出用户操作步骤文档”。当前 v0.6.0 只读消费显式 --snapshot 人工事实快照，不连接 SAP、不截图或不执行界面、不自动发现真实字段、不从规格输出补造步骤，未提供内容明确标注“未提供”。
---

# ABAP 最终用户操作手册生成（v0.6.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只读消费显式人工事实快照并写本地报告与证据；不连接 SAP、不执行界面、不补造步骤。

## 何时使用

- 已经有面向最终用户整理好的程序用途、前置条件、字段、操作步骤、预期输出、常见消息与注意事项，需要一份可离线阅读、带合成声明与快照指纹的中文用户手册。
- 需要先校验快照完整性：重复步骤 ID、空步骤、步骤缺少标题/指令、重复字段、步骤引用未定义字段、事实缺口等，并在手册中显式标注“未提供”。
- 不用于：从 ABAP 源码自动推断操作步骤或界面字段、读取 SAP 实时数据、截图/录屏/界面自动化、发布到文档平台、审批或签核。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（`.sap-workbench/project.yaml`）；项目不在当前目录时用 `--root <dir>`。
2. 必须显式 `--snapshot <manual-facts.json>`：由用户/团队人工整理的最终用户事实快照（不是 SAP 遥测）。脚本不连接 SAP、不读取源码、不调用 `abap-to-spec`、不修改输入快照。
3. `meta.synthetic` 必须显式 true/false；true 时 HTML/Markdown 顶部与 notices 显示合成样例声明。

## 输入快照结构（schemaVersion 1）

顶层仅允许 `schemaVersion`、`meta`、`program`、`prerequisites`、`roles`、`fields`、`steps`、`outputs`、`messages`、`errors`、`notes`、`contacts`；**任意层级出现未列出字段都会以 `UNKNOWN_FIELD` 拒绝**。全部文本为字符串并去除首尾空白；控制字符非法；超长/类型错误拒绝。

- **`meta`**：`id`（必填，2–64 位字母、数字、点、下划线或连字符，以字母或数字开头）、`synthetic`（必填布尔）、`capturedAt`（必填非空字符串）、`source`（必填非空字符串）、`system?`（字符串或对象）。
- **`program`**：`name`（必填 ABAP 程序名，1–80 位字母/数字/下划线/斜杠，可带 `/命名空间/`）、`title`（必填 ≤200）、`purpose`（必填 ≤2000）、`audience?`（≤500，适用对象）；`relatedSpecProgram?`（可选，仅记录关联的 `abap-to-spec` 程序名，不据此补造任何步骤/字段）。
- **`prerequisites?`**：字符串数组（≤50 项，每项 ≤500）；省略或空数组会记 `NO_PREREQUISITES_PROVIDED`。**`roles?`**：字符串数组（≤30 项，每项 ≤100）。
- **`fields?[]`**：`{ name, label, required?, help?, type? }`。`name` 必填（1–80 字符，不区分大小写唯一，重复 → `DUPLICATE_FIELD`）、`label` 必填（≤120）、`required?` 仅接受布尔（省略表示“未说明”，不是 false）、`help?` ≤1000、`type?` ≤100；最多 300 项。字段缺失/非法 → `INVALID_FIELD`。
- **`steps[]`（必填，1–200 项，空数组或缺失 → `NO_STEPS`）**：`{ id?, title, instruction, expected?, screen?, fields? }`。
  - `id?`：1–32 位字母、数字、点、下划线或连字符且以字母或数字开头，不区分大小写唯一（重复 → `DUPLICATE_STEP_ID`；格式非法 → `INVALID_STEP`）；省略时按顺序编号并显示“步骤 n”。
  - `title`（必填 ≤200）与 `instruction`（必填 ≤4000）是步骤关键字段，缺失/空白 → `INVALID_STEP`；`expected?`/`screen?` ≤1000，未提供时手册显示“未提供”并记 `STEP_EXPECTED_MISSING`（仅 expected）。
  - `fields?`：字符串数组（≤30，每项 ≤80），显式声明本步骤引用的字段名；引用未在 `fields` 定义的字段 → 警告 `STEP_FIELD_UNDEFINED`（不阻断，仍生成手册）。
- **`messages?[]` 或 `errors?[]`**（同一字段的别名，只能提供其一，两者并存 → `INVALID_SNAPSHOT`；缺省视为空数组）：`{ code?, text, meaning, cause?, action? }`。`code?` ≤40、`text` 必填 ≤500、`meaning` 必填 ≤500、`cause?`/`action?` ≤1000；非法 → `INVALID_MESSAGE`。归一化输出为 `messages`。
- **`outputs?`**：字符串数组（≤50，每项 ≤500）；**`notes?`**：字符串数组（≤50，每项 ≤1000）。
- **`contacts?[]`**：`{ name, role?, contact? }`；`name` 必填 ≤100，`role?` ≤100，`contact?` ≤200；最多 30 项；非法 → `INVALID_CONTACT`。仅填写必要的工作联系方式，禁止写入密码、令牌、个人敏感信息。

```json
{"schemaVersion":1,"meta":{"id":"MANUAL-PO-TRACK","synthetic":true,"capturedAt":"2027-01-10T09:00:00+08:00","source":"合成样例：采购订单跟踪报表用户访谈整理","system":{"sid":"QAS","client":"100"}},"program":{"name":"ZMMR_PO_TRACK","title":"采购订单跟踪报表","purpose":"按工厂与日期范围查询采购订单执行情况并导出清单。","audience":"采购执行人员与采购主管","relatedSpecProgram":"ZMMR_PO_TRACK"},"prerequisites":["已获得该报表的事务代码权限","工厂与采购组织主数据已维护"],"roles":["采购执行人员"],"fields":[{"name":"P_WERKS","label":"工厂","required":true,"type":"CHAR(4)","help":"输入要查询的工厂代码"},{"name":"S_BUDAT","label":"凭证日期","required":false}],"steps":[{"id":"S1","title":"打开报表","instruction":"在命令框中输入事务代码并回车，进入采购订单跟踪报表选择屏幕。","screen":"采购订单跟踪报表选择屏幕","fields":[]},{"id":"S2","title":"输入查询条件","instruction":"在“工厂”输入 1000，在“凭证日期”选择本月范围后执行。","expected":"系统列出符合条件的采购订单。","screen":"选择屏幕","fields":["P_WERKS","S_BUDAT"]}],"outputs":["采购订单跟踪清单（可按 ALV 导出）"],"messages":[{"code":"E001","text":"未找到符合条件的采购订单","meaning":"当前条件下无数据","cause":"筛选范围过窄或数据尚未创建","action":"放宽日期范围后重试"}],"notes":["导出前请确认清单中的数据范围符合授权要求。"],"contacts":[{"name":"采购系统支持组","role":"业务支持","contact":"内线 8000"}]}
```

## 执行

```bash
node .agents/skills/abap-to-manual/scripts/abap-to-manual.mjs --snapshot <manual-facts.json> [--id <id>] [--root <dir>]
```

- `--snapshot` 必填，相对路径按项目根解析，也可给绝对路径；`--id` 可选，覆盖报告/产物 id（默认 `meta.id`；不改快照身份）；`--root` 指定项目根目录。
- 成功时 stdout 输出 JSON：`ok`、`skill`、`reportId`、`snapshotId`、`program`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`warnings`（警告码去重）、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。
- 退出码：0 成功；1 参数/输入/快照校验等已知错误；2 未预期内部错误。错误写 stderr JSON `{ok:false,error:{code,message}}`。

## 规则与语义

- **不补造**：所有内容原样来自快照（仅去首尾空白）；未提供的字段帮助、类型、消息原因/处理、预期结果、界面、前置条件、输出、注意事项、联系人等保持“未提供”，并产生对应警告，不做推断。未在快照出现的字段/步骤不会生成。
- **步骤**：按输入顺序编号（`badge` 为“步骤 n”）；若提供 `id` 则同时展示；每个步骤的“预期结果/界面”未提供时显示“未提供”；`fields` 引用用于交叉校验并展示在 meta 中。
- **字段**：`required` 缺省显示“未说明”（不当作否则非必填）；帮助/类型未提供显示“未提供”。
- **消息**：`code` 未提供显示“—”；原因/处理未提供显示“未提供”；表格列包含代码、消息文本、含义、可能原因、建议处理。
- **数据缺口警告**（不阻断生成；写入 `warnings`、报告与 `resultSummary.warnings`）：`AUDIENCE_NOT_PROVIDED`（未提供适用对象）、`NO_PREREQUISITES_PROVIDED`、`NO_FIELDS_PROVIDED`、`NO_OUTPUTS_PROVIDED`、`NO_MESSAGES_PROVIDED`、`NO_NOTES_PROVIDED`、`NO_CONTACTS_PROVIDED`、`STEP_EXPECTED_MISSING`（某步缺预期结果，带步骤序号/id/标题）、`STEP_FIELD_UNDEFINED`（步骤引用未定义字段，带步骤序号/id 与字段名）。
- **结论语义**：`completeness`：无警告为 `complete`，有警告为 `partial`；`tone` 仅为输入事实完整性提示（无警告 green、有警告 amber），`verdict` 说明缺口数量。**不是**对业务正确性、权限、界面一致性或上线就绪的判定，也不是签核。
- 输出顺序确定：sections 固定为 `overview`、`prerequisites`、`fields`、`steps`、`outputs`、`messages`、`notes`、`contacts`、`limitations`、`warnings`。

## 产物与证据

- **报告**：`sap-artifacts/manual/<id>/<id>-manual-zh-CN.html`（自包含、移动端可用、简体中文离线 HTML，复用通用报告壳，含合成样例横幅、概览、前置条件、字段说明表、编号步骤、预期输出、消息处理表、注意事项、联系人、范围与限制、缺口警告）及同目录 `.md`、`.json`。
- **JSON**：`kind: "abap-to-manual"`、`id`、`title`、`subtitle`、`verdict`、`tone`、`language`、`generatedAt`、`summary`、`kpis`、`sections`、`notices`、`snapshot`（含 `sha256`、`synthetic`）、`links.specProgram`、`program`、`prerequisites`、`roles`、`fields`、`steps`、`outputs`、`messages`、`notes`、`contacts`、`limitations`、`warnings`、`resultSummary`（各计数、`warnings.codes`、`completeness`）。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`，事件 `snapshot-read`（observed，快照 id/SHA-256/字节数/合成标记）、`manual-validated`（inferred，计数/警告/完整性）、`abap-manual-rendered`（observed）；`inputs` 含 `snapshotId/snapshotSha256/snapshotSynthetic`，`outputs` 为 3 个产物路径。输入快照只读，不被改写。

## 错误码（stderr JSON；退出码 1；内部错误 2）

- 环境/参数：`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`、`INVALID_ID`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`。
- 快照：`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`（顶层结构、prerequisites/roles/outputs/notes 类型、messages 与 errors 并存等）、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`、`UNKNOWN_FIELD`、`INVALID_PROGRAM`、`NO_STEPS`（steps 缺失/为空）、`INVALID_STEP`（步骤非对象、id 格式、title/instruction/expected/screen/fields 非法）、`DUPLICATE_STEP_ID`、`INVALID_FIELD`、`DUPLICATE_FIELD`、`INVALID_MESSAGE`、`INVALID_CONTACT`。
- 校验失败不创建 `sap-artifacts/manual/` 产物、不新建 run 目录。按 message 修正命令或快照后重试一次；不要修改脚本、伪造快照或绕过校验。

## 范围限制（明确未实现）

- 未实现：连接 SAP 或任何业务系统；截图、录屏、界面自动化或执行事务；自动发现真实字段/按钮/菜单/屏幕；从 ABAP 源码或 `abap-to-spec` 输出推断或补造步骤；发布/审批/签核流程；非 zh-CN 交付语言。
- 手册内容是人工事实快照的渲染结果：字段是否真实存在、必填性与帮助是否准确、步骤与界面是否与目标系统一致，需由流程负责人、业务用户和测试在目标环境核实；`relatedSpecProgram` 仅记录程序名，不做交叉核对。
- 仅交付简体中文（zh-CN）；合成样例仅用于功能验证。

## 交付回复

中文简洁：先给程序名/报告 id、完整性（`completeness` 与警告数）、步骤/字段/消息/前置条件等计数与警告码，再说明合成标记，附 3 个产物路径与 `runId`；明确“仅基于人工事实快照渲染，未连接 SAP、未执行界面、未自动发现字段，未提供内容标注未提供，不构成上线或权限结论”。
