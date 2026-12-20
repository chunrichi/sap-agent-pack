---
name: adobe-build
description: 【实验/未来项，非基线承诺】基于显式布局快照只读生成 Adobe 表单构建可行性/离线规格草案与缺口报告：校验布局，按静态文本、字段绑定候选、表格/子表单结构、矢量图形分组元素，列出潜在字段绑定候选（均未绑定真实数据源）、前置条件、依赖的缺失能力（表单设计器、渲染器、写入 API、ADS、SAP 表单连接器均未提供）、未来写入门禁与逐次用户确认要求，输出自包含中文 HTML、Markdown、JSON 与证据。用于“评估 Adobe 表单构建可行性 / 生成 Adobe 表单离线规格草案 / 规划 Adobe 表单构建缺口 / 检查 Adobe 表单设计器与写入能力是否具备”等请求。当前 v0.7.0 为实验/未来槽，无 Adobe LiveCycle/AEM Forms/ADS/SAP 写入连接器时不生成可部署 Adobe 表单，不连接 SAP、不调用 ADS、不产出 PDF；传入 --apply 等写入意图会以 WRITE_CAPABILITY_UNAVAILABLE 拒绝；报告徽标为“实验/未来项 · 未执行/未生成可部署表单”。
---

# Adobe 表单构建可行性草案（实验/未来项，v0.7.0）

> ⚠ **实验/未来项 · 未执行/未生成可部署表单**：adobe-build 是**实验/未来槽，不是 v0.7.0 基线承诺**。先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式 `--snapshot` 的布局快照，输出**离线可行性/规格草案与缺口报告**；不生成可部署 Adobe 表单，不连接 SAP、不调用 ADS、不产出 PDF。

## 何时使用

- 想评估“把这份布局迁移成 Adobe 表单”是否可行、还缺哪些能力/前置条件、有哪些字段绑定候选与元素分组、未来需要哪些写入门禁。
- 需要一份带“实验/未来项 · 未执行/未生成可部署表单”徽标的离线报告，明确当前能力的缺口，而不是承诺交付。
- 不用于：生成可部署 Adobe 表单/XDP/XML、调用 Adobe LiveCycle/AEM Forms/ADS、渲染或打印、产出 PDF、写入 SAP/Adobe 系统、读取实时能力绑定以外的系统信息。

## 强制边界（实验槽与写入门禁）

- **实验/未来槽、非基线承诺**：本技能的产出只是可行性/规格草案与缺口，不是已交付的 Adobe 构建能力；成功运行只证明本地离线草案已写出，不代表具备设计器、渲染器或写入能力。
- **默认仅离线**：只读 `--snapshot` 本地 JSON，写本地报告与运行证据；不连接 SAP、不调用 ADS、不生成 Adobe 表单模板、脚本、交互、字体嵌入、可部署表单或 PDF。
- **写入意图一律拒绝**：传入 `--apply` 或其他写入/执行意图参数（`--execute`、`--exec`、`--activate`、`--deploy`、`--create`、`--write`、`--commit`、`--publish`、`--release`、`--confirm`、`--yes`、`--force`、`--allow-write`、`--convert`、`--migrate`、`--render`、`--print`、`--upload`、`--generate`、`--build`、`--send`、`--ads`、`--pdf`、`--export`、`--save`、`--install`、`--run`、`--sync`、`--push`，以及 `--mode` 为 apply/execute/write/activate/deploy/create/commit/publish/release/convert/migrate/render/print/upload/generate/build/send/ads/pdf/export/save/install/run/sync/push，含 `=value` 写法）时，在参数解析前以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，**不写任何产物、不建 run**。
- **缺失能力不得伪造**：当前**没有** Adobe LiveCycle/AEM Forms 表单设计器、表单渲染器、ADS（Adobe Document Services）、表单写入 API/连接器或 SAP 表单对象连接器。任务说明中的“表单设计器/渲染器/写入 API 均未提供”必须如实写入报告；能力注册表只读检查仅用于说明当前已注册能力数，注册不等于已绑定，**不得**伪造绑定或声称能力可用。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的 `language` 与 `artifactsDir`）；项目不在当前目录时传 `--root <dir>`。不依赖 SAP 实时能力。
2. 必须显式传 `--snapshot <layout.json>`（相对项目根或绝对路径）。快照只读、不被改写；可来自人工整理的布局基线或离线导出，但不是从 SAP/Adobe 实时读取的证明。可选的 `build` 等额外顶层元数据在本技能中忽略（仅 smartform-build 校验）。
3. `meta.synthetic` 必须显式 `true`/`false`；为 `true` 时报告显示合成样例横幅。不要写入凭据、个人敏感信息或不相关业务数据。

## 输入快照结构（schemaVersion 1）

与 `adobe-preview` / `smartform-preview` 共用，本技能复用 form-preview 的只读分析，不修改共享模块。概要：

- 顶层 `schemaVersion: 1`、`meta{id,synthetic,capturedAt,source,system?}`、`form{name,title,description?}`、`page?`、`pages?[]`、`items[]`（1–500 个）、`sampleData?{}`；坐标/尺寸单位 mm。
- `items[].kind` 仅支持 `text | field | table | line | rect`。结构、类型、枚举非法在写产物前拒绝，错误码沿用 form-preview（`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`EMPTY_PAGES`、`NO_ITEMS`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`SNAPSHOT_TOO_LARGE` 等）。
- 布局警告沿用分析结果：`MISSING_SAMPLE_DATA`、`TABLE_NO_ROWS`、`TABLE_COLUMN_OVERFLOW`、`TABLE_ROW_OVERFLOW`、`ITEM_OUTSIDE_PRINTABLE_AREA`、`ITEM_OUTSIDE_PAGE`、`EMPTY_PAGE`。警告不阻断生成，但进入报告、`resultSummary.warnings` 与 stdout `warnings`。

## 确定性规则（可行性草案）

- **元素分组**（按 `kind`，空组不输出）：`staticText` 静态文本组（text）、`fieldBindings` 字段绑定候选组（field）、`tableStructures` 表格/子表单结构组（table）、`vectorGraphics` 矢量图形组（line/rect）。每组含 `key,kinds,itemIds,count,title,description`。
- **潜在字段绑定清单**：扫描 `field` 元素与表格字符串单元格 `{field}` 占位符，输出 `potentialFieldBindings[]`（`field,count,itemIds,locations,sampleProvided,status:"candidate",bound:false,target:null`）。**全部为候选、未绑定真实数据源或目标字段**；`sampleData` 缺失的字段标为未提供，不编造。
- **依赖的缺失能力**（`missingCapabilities[]`，状态 `unavailable`）：`formDesigner` 表单设计器/建模、`renderer` 表单渲染器、`writeApi` 表单写入 API/连接器、`ads` Adobe Document Services（ADS）、`sapFormConnector` SAP 表单对象连接器。每项含 `title/description/impact`。
- **能力注册表只读检查**：运行时只读 `.agents/sap/capabilities/registry.yaml`，记录已注册能力总数与其中与 form/adobe/smart/pdf/print/ads/render/document 相关的 id（`capabilityRegistry{checked,capabilityCount,formRelatedIds}`）。即使存在相关注册，也不代表已绑定；报告不伪造任何绑定。
- **前置条件**（`prerequisites[]`，状态 `pending`，6 项）：是否立项/开放能力、目标环境与版本、表单设计器访问、渲染器与 ADS、写入门禁与逐次确认、人工评审规格草案。
- **未来写入门禁**（`futureWriteGate[]`，状态 `pending`，6 项）：能力绑定前置、写入前预览、逐次用户确认、写入后读回、审计与回滚、不伪造绑定与结果。若未来开放能力，必须逐项满足并在每次写入前取得用户明确确认。

## 执行

```bash
node .agents/skills/adobe-build/scripts/adobe-build.mjs --snapshot <layout.json> [--id <id>] [--root <dir>]
```

- `--id` 可选（同预览安全 ID 规则），只影响报告 id 与产物目录/文件名，不改变 `snapshot.id`/`meta.id`；`--root` 指定已初始化项目根。
- 成功退出码 0，stdout 输出 JSON：`ok, skill, reportId, snapshotId, title, verdict, tone, snapshotSynthetic, experimental:true, notExecuted:true, deployableFormGenerated:false, missingCapabilities, resultSummary, warnings, htmlPath, markdownPath, jsonPath, runId`。`verdict` 即徽标“实验/未来项 · 未执行/未生成可部署表单”。
- 失败退出码 1（已知参数/输入/校验/写入意图错误）或 2（未预期内部错误），stderr 输出 `{"ok":false,"error":{"code","message"}}`，不输出堆栈。参数、ID、快照校验全部在写产物与创建 run 之前完成；失败不新增报告目录或运行证据，也不改写快照/配置。

## 产物与证据

- 报告（默认 `sap-artifacts`）：`sap-artifacts/forms/build/<id>/<id>-adobe-build-zh-CN.html` 及同目录 `.md`、`.json`（`<id>` 为 `--id` 或 `meta.id`）。
- **HTML**：复用通用只读报告壳，自包含、移动端可用；头部结论徽标为“实验/未来项 · 未执行/未生成可部署表单”，含头部元信息/合成与只读声明/快照指纹、KPI（实验/未来项、页面、元素、分组、字段绑定候选、缺失能力、警告）、实验/未来项声明与可行性结论、元素分组、潜在字段绑定清单（未绑定）、依赖的缺失能力（含注册表只读检查结果）、前置条件、未来写入门禁、元素清单、布局/数据警告、缺失字段、未执行声明。
- **JSON**：`kind:"adobe-build"`、`skill`、`schemaVersion`、`language`、`generatedAt`、`id`、`experimental:true`、`notExecuted:true`、`title`、`verdict`（实验徽标）、`tone`（固定 `amber`）、`summary`、`snapshot`（含 sha256/合成标记）、`form`、`kpis`、`sections`、`notices`、`pages`、`items`、`missingFields`、`warnings`、`layoutWarnings`、`groups`、`potentialFieldBindings`、`prerequisites`、`missingCapabilities`、`futureWriteGate`、`capabilityRegistry`、`plan`（`experimental:true,baselineCommitment:false,feasibility:"draft",deployableFormGenerated:false,notExecuted:true`）、`execution`（全部 `false`）、`writeGate`、`resultSummary`。`resultSummary` 含 `experimental,notExecuted,pages,items,tables,missingFields,groups,fieldBindings,missingCapabilities,prerequisites,futureWriteGate,warnings,deployableFormGenerated:false,capabilityRegistry`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed）、`form-layout-validated`（inferred）、`write-gate-checked`（observed）、`adobe-build-feasibility-drafted`（inferred，`experimental:true`）、`form-build-rendered`（observed）；`inputs` 含 `snapshotId,reportId,snapshotSha256,snapshotSynthetic`；`outputs`=3。输入快照不被改写。

## 警告、结论与错误码

- `tone` 成功时固定 `amber`，`verdict` 固定为“实验/未来项 · 未执行/未生成可部署表单”。`warnings` 为去重后的布局警告码数组；`resultSummary.warnings.breakdown` 同布局分析口径（`buildMeta:0`）。
- 错误码：`WRITE_CAPABILITY_UNAVAILABLE`（任何写入意图，不写产物/不建 run）、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`、`INVALID_ARGUMENTS`、`SNAPSHOT_REQUIRED`、`INVALID_ID`、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`、`INVALID_FORM`、`INVALID_PAGE`、`EMPTY_PAGES`、`NO_ITEMS`、`SNAPSHOT_TOO_LARGE`、`INVALID_ITEM`、`INVALID_ITEM_KIND`、`INVALID_ITEM_PAGE`、`DUPLICATE_ITEM_ID`、`INVALID_SAMPLE_DATA`、`INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`、`INTERNAL_ERROR`（退出码 2）。本技能不校验 `build`。
- 按 stderr 的 `message` 修正参数或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（未实现）

- 不连接 SAP、不调用 ADS、不调用 Adobe LiveCycle/AEM Forms 或任何表单设计器/渲染器；不创建、上传或激活 Adobe 表单，不生成 XDP/XML、脚本、交互、字体嵌入、可部署表单或 PDF/图片/条码。
- 不读取实时系统/对象目录/权限，不校验表单设计器、渲染器或写入 API 是否可用（除只读能力注册表计数外）；不修改输入快照、项目配置或任何 SAP/Adobe 对象。
- 不替代真实的 Adobe 表单设计、绑定、渲染、打印测试或业务签核；本报告不是设计定稿、立项批准或可部署交付物。仅交付简体中文（`zh-CN`）。

## 交付回复

中文简洁汇报：`reportId`、`verdict`（实验/未来项 · 未执行/未生成可部署表单）、`experimental/notExecuted`、页数/元素/分组/潜在字段绑定候选（未绑定）/缺失能力数、警告与缺失字段、HTML/Markdown/JSON 路径与 `runId`、是否合成快照；明确“仅实验/未来项的离线可行性草案，未生成可部署 Adobe 表单、未调用 ADS、未产出 PDF、未连接 SAP”。若被 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，说明未写任何产物/未建 run。
