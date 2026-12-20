---
name: solution-docs
description: 基于统一解决方案快照离线编译中文文档中心：只读消费显式 --snapshot 的本地 JSON 快照（schemaVersion 1），校验结构、枚举、重复 ID、超限与跨域引用，生成门户与架构设计、功能设计、详细设计、开发、配置、用户使用六卷文档的离线 HTML、Markdown 与结构化 JSON，内联 5 张 SVG 图表并输出 manifest 与 knowledge-model；数据驱动完整度评分、缺口与数据警告，不连接 SAP、不联网、不修改系统或快照，未提供项显式标注。用于“生成解决方案文档 / 写架构与详细设计文档 / 整理功能、开发、配置与用户文档 / 生成文档中心门户与文档地图 / 基于快照盘点文档缺口”。
---

# 解决方案文档中心 solution-docs（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式传入的本地 JSON 快照并写本地文档产物与证据；不连接 SAP、不联网、不读实时系统、不修改任何系统、配置、对象、源码或输入快照。

## 何时使用

- 已有团队/宿主整理的统一解决方案快照，需要一次性生成六卷结构化文档：架构设计、功能设计、详细设计、开发、配置、用户使用文档。
- 需要面向不同读者的门户：项目全景、文档地图与阅读路线、六卷卡片、覆盖度量、数据缺口/警告/开放问题、来源与证据。
- 需要更可视化、更结构化的输出：自包含离线 HTML（粘性侧边目录、卡片、时间线、矩阵、覆盖条、折叠附录、打印样式）、5 张确定性 SVG 图表、Markdown 可读版、可被机器消费的 blocks JSON。
- 需要数据驱动的文档完整度（0–100 / complete / partial / draft）、需求→功能追溯、功能规则/异常/验收完整度、接口字段与配置读取状态口径、跨域引用缺口（BROKEN_REFERENCE）与图表截断警告。
- 不用于：连接 SAP 或实时读取流程、配置、对象、源码、日志、业务数据；生成或激活 ABAP/表单源码；修改配置/对象/传输；执行测试、接口联调、业务过账、审批或验收签核；替代正式评审、ATC/SLIN、UAT 或安全审计。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的语言与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。本技能不需要项目看板模型，也不依赖任何 SAP 能力绑定。
2. 必须显式提供 `--snapshot <solution.json>`：本地只读 JSON 快照，由团队/宿主整理，**不是** SAP 实时遥测或自动导出结果。脚本不读取实时系统、不补造缺失内容。
3. `meta.synthetic` 必须显式 true/false；为 true 时在门户与每卷顶部显示合成样例声明，回复也必须标注“合成样例，不代表真实系统”。不得写入凭据、密钥、个人敏感信息或不相关客户数据。
4. 输入快照只读不被改写；参数、ID 与快照校验（含全部引用扫描、渲染）都在创建 run 与写产物之前完成。任何失败都不写任何产物、不建 run。
5. 未知字段策略：各对象上的未知/附加字段被忽略，不进入规范化模型、不渲染、不产生警告；已知字段严格校验类型/枚举/上限。需要保留的内容请写入规格列出的字段。

## 命令

~~~bash
node .agents/skills/solution-docs/scripts/solution-docs.mjs --snapshot <solution.json>
# 可选：--id <id> 覆盖报告/产物目录名（默认 meta.id）；--root <dir> 指定项目根
node .agents/skills/solution-docs/scripts/solution-docs.mjs --snapshot inputs/solution.json --id SOL-2027-01 --root /path/to/project
~~~

- `--snapshot` 相对路径按项目根解析，也可给绝对路径；读取上限 2 MiB（2,097,152 字节）。`--id` 与 `meta.id` 均须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`；`--id` 不改变 `snapshotId`/`knowledge-model.snapshot.id`。
- 成功：退出码 0，stdout 输出精简 JSON：`ok:true`、`skill:"solution-docs"`、`reportId`、`snapshotId`、`title`、`tone`、`verdict`、`snapshotSynthetic`、`snapshotHash`、`resultSummary`（文档覆盖/完整度/计数/追溯/警告/图表统计/产物统计）、`warnings`（唯一警告码数组）、`portalPath`、`portalMarkdownPath`、`manifestPath`、`knowledgeModelPath`、`documents`（六卷标题、html/md/json 路径、完整度）、`diagrams`（5 张图的路径/尺寸/是否截断）、`outputCount:27`、`runId`。
- 失败：stderr 输出单行 JSON `{ok:false,error:{code,message}}`；已知参数/输入/快照/写入门禁类错误退出码 1，未预期内部错误退出码 2。`--apply`/`--execute` 等未知参数按 `INVALID_ARGUMENTS` 拒绝，不写产物、不建 run。

## 产物（固定 27 个文件）

输出目录：`<artifactsDir>/docs/<reportId>/`（默认 `sap-artifacts/docs/<id>/`）。

| # | 文件 | 说明 |
| --- | --- | --- |
| 1 | `index.html` | 门户：项目全景、文档地图/阅读路线、六卷卡片、覆盖度量、缺口/警告/开放问题、阅读指南、来源与证据 |
| 2 | `index.md` | 门户 Markdown 可读版 |
| 3–5 | `architecture-design-zh-CN.{html,md,json}` | 架构设计文档：摘要/驱动、原则、上下文 SVG、分层 SVG、集成与数据流、ADR、环境/非功能、风险/开放问题、追溯 |
| 6–8 | `functional-design-zh-CN.{html,md,json}` | 功能设计文档：背景/目标/范围/相关人、能力地图、端到端流程时间线、逐功能折叠明细、需求→功能追溯矩阵、缺口 |
| 9–11 | `detail-design-zh-CN.{html,md,json}` | 详细设计文档：实现级逻辑链（触发→输入→步骤→规则→输出→异常）、流程控制/异常、接口字段映射与错误处理、数据实体字段/关系、约束/假设/待确认、追溯 |
| 12–14 | `development-guide-zh-CN.{html,md,json}` | 开发文档：对象清单/分类、依赖 SVG、构建/交付顺序、仓库结构/规范/检查清单、对象→功能/模块映射、测试验收与审查注意、状态与缺口 |
| 15–17 | `configuration-guide-zh-CN.{html,md,json}` | 配置文档：范围、活动/状态/路径/配置项/配置表行、基线对比、变更记录、验证步骤、缺口、活动→功能矩阵 |
| 18–20 | `user-guide-zh-CN.{html,md,json}` | 用户使用文档：角色/适用对象、快速开始、角色/功能导航矩阵、逐功能操作指引、FAQ、术语表、支持渠道、边界与缺口 |
| 21 | `manifest.json` | 文档索引、27 个文件清单（含字节数与 SHA-256）、各卷完整度/统计/目录/交叉链接/图表、快照摘要、版本、生成时间、警告与缺口、结果摘要 |
| 22 | `knowledge-model.json` | 规范化知识模型（meta/project/全部领域数组、引用图与缺口、警告、统计、追溯、质量检查、图表元数据、边界） |
| 23 | `diagrams/document-map.svg` | 文档地图与阅读路线（门户内联同一 SVG） |
| 24 | `diagrams/architecture-context.svg` | 架构上下文图（按 actor/channel/sap/external/data/platform 分组 + 声明流向） |
| 25 | `diagrams/architecture-layers.svg` | 架构分层图（层带 + 组件卡） |
| 26 | `diagrams/functional-process.svg` | 功能流程图（process/step 顺序） |
| 27 | `diagrams/development-dependencies.svg` | 开发对象依赖图（节点 + 依赖箭头） |

- 六卷 `.json` 必含 `kind:"solution-docs-volume"`、`key`、`title`、`project`、`meta`、`snapshotHash`、`generatedAt`、`completeness`、`sections`（结构化 blocks）、`crossLinks`、`warnings`，另含 `kpis`、`summary`、`toc`、`nav`、`stats`、`qualityGaps`。
- blocks 类型：`heading`、`paragraph`、`callout`、`list`、`cards`、`table`、`matrix`、`kpis`、`timeline`、`figure`、`progress`、`facts`、`code`、`details`、`empty`；`figure` 在 JSON 中同时保留 `svg`、`file`、`legend`、`caption`。
- HTML 自包含：无外链字体/CSS/JS/图片、无脚本；同一结构模型渲染 HTML / Markdown / JSON。合成快照的合成声明显示在每卷与门户顶部；所有页面/文件均有只读边界声明与快照 SHA-256 指纹。

## 统一输入快照（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`project` 必填；可选 `requirements`、`functions`、`processes`、`architecture`、`interfaces`、`dataEntities`、`configuration`、`development`、`users`、`evidence`、`openIssues`。至少一个实质领域（requirements / functions / processes / architecture / interfaces / dataEntities / configuration / development）有内容，否则 `NO_CONTENT`。

### `meta`（必填对象）
| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `id` | 是 | 2–64 位 `[A-Za-z0-9._-]`，以字母或数字开头；默认报告 ID/产物目录 |
| `synthetic` | 是 | 必须显式布尔 true/false（字符串/缺省拒绝） |
| `capturedAt` | 是 | 非空字符串 ≤100 字符 |
| `source` | 是 | 非空字符串 ≤600 字符 |
| `system?` | 否 | 字符串 ≤500 或对象（值仅限字符串/有限数字/布尔，≤20 个键，键名 `[A-Za-z][A-Za-z0-9_]*`） |
| `asOf?` | 否 | 有效 `YYYY-MM-DD` |
| `title?` `subtitle?` `version?` | 否 | 字符串 ≤300 / ≤400 / ≤80 |
| `status?` | 否 | `draft \| inReview \| approved \| baseline \| archived`（快照声明状态） |

### `project`（必填对象）
`name` 必填 ≤200；`code?` ≤80、`type?` ≤120、`description?` ≤10000、`businessContext?`/`vision?` ≤5000、`owner?` ≤200；`goals?`/`scopeIn?`/`scopeOut?`/`constraints?`/`assumptions?` 字符串数组各 ≤40 项、每项 ≤600；`modules?`/`audiences?` ≤30 项、每项 ≤80/≤120；`stakeholders?` ≤60 个 `{name, role, responsibility?, concern?}`（name/role 必填）；`timeline?{start?, goLive?, milestones?:[{id?, name, date?, status?, description?}]}` milestones ≤80。

### 领域字段（严格类型/枚举/长度；未知字段忽略）
- `requirements` ≤300：`{id, title, kind?:business|functional|nonFunctional|constraint, priority?:must|should|could, status?:proposed|approved|inProgress|done|deferred, description?, rationale?, source?, functions?:id[], acceptanceCriteria?:string[]}`；id 唯一（重复 `DUPLICATE_REQUIREMENT_ID`）；acceptanceCriteria ≤30 项、每项 ≤1000；functions ≤200 项。
- `functions` ≤200：`{id, name, module?, group?, description?, benefit?, priority?(must|should|could), status?(proposed|approved|inProgress|done|deferred), owners?≤30, actors?≤30, triggers?≤30, preconditions?≤30, inputs?:[{name,type?,required?:bool,description?}]≤40, outputs?:[{name,type?,description?}]≤30, logic?:[{step,detail?,actor?,system?}]≤60, businessRules?:[{id?,rule,rationale?}]≤40, exceptions?:[{code?,message,handling?}]≤30, acceptanceCriteria?≤30, relates?:{requirements?,processes?,interfaces?,configActivities?,dataEntities?,developmentObjects?,roles?} 各 ≤200 项}`；id 唯一（`DUPLICATE_FUNCTION_ID`）；`step` 可为字符串或有限数字（规范化为字符串）。
- `processes` ≤80：`{id, name, description?, owner?, trigger?, outcome?, frequency?, actors?, systems?, steps:[{id?,step,actor?,system?,description?,inputs?,outputs?,controls?,exceptions?}] (≤80 步，每数组 ≤30 项，每项 ≤600), relatedFunctions?≤200}`；id 唯一（`DUPLICATE_PROCESS_ID`）；steps 必填数组（可为空，仅空步骤流程不计实质内容）。
- `architecture` 对象：`overview?`；`principles?≤40 {id?,title,description,rationale?,implications?}`；`context?{systems:[{id,name,kind:actor|channel|sap|external|data|platform,description?,technology?,owner?,responsibility?,tags?}](≤80), flows:[{from,to,label,protocol?,direction?:oneWay|twoWay}](≤200)}`；`layers?≤30 {id,name,description?,components:[{id,name,description?,technology?,module?,responsibility?,functions?,tags?}](≤100), flows?[{from,to,label?}]≤200}`；`decisions?≤100 {id?,title,status:proposed|accepted|superseded|rejected,context,decision,consequences?,alternatives?,owners?,relatedRequirements?}`；`environments?≤40 {name,purpose?,system?,client?,note?}`；`nonFunctional?≤60 {id?,title,target(字符串或有限数字),description?}`；`risks?≤80 {id?,title,description,probability?:low|medium|high,impact?:low|medium|high,response?,owner?,status?}`。系统 id 唯一（`DUPLICATE_SYSTEM_ID`）、分层 id 唯一（`DUPLICATE_LAYER_ID`）、层内组件 id 唯一（`DUPLICATE_COMPONENT_ID`）、决策 id 唯一（`DUPLICATE_DECISION_ID`）。
- `interfaces` ≤200：`{id, name, source, target, direction:inbound|outbound|bidirectional, protocol?, trigger?, description?, frequency?, status?, fields?:[{name,targetName?,type?,length?,required?:bool,description?,transform?}](≤200), security?:string[](≤30), errorHandling?:string[](≤30), relatedFunctions?}`；id 唯一（`DUPLICATE_INTERFACE_ID`）；length 可为字符串/有限数字/布尔。
- `dataEntities` ≤300：`{id?, name, type:table|structure|view|dataElement|domain|entity, description?, module?, owner?, keyFields?:string[](≤60), fields?:[{name,type?,key?:bool,description?}](≤150), relationships?:[{to,cardinality?,description?}](≤50), relatedFunctions?}`；有效键为 `id` 或 `name`，唯一（`DUPLICATE_DATA_ENTITY`）。
- `configuration` 对象：`scope?`；`activities?≤100 {id,name,path?,description?,status:read|unavailable|notProvided,note?,items?:[{name,value?,description?}](≤80),tables?:[{table,description?,columns?:string[](≤60),rows?:object[](≤200)}](≤30)}`；活动 id 唯一（`DUPLICATE_CONFIG_ACTIVITY_ID`）；配置表行总数 ≤2000；每行必须是普通对象且值只能是标量（字符串 ≤2000 / 有限数字 / 布尔 / null），字段名 ≤80，禁止嵌套；`changes?≤300 {transport?,owner?,date?,object?,oldValue?,newValue?,note?}`（值可为标量，规范化为字符串）；`baseline?{status:provided|notProvided|unavailable,source?,description?,rows?:[{object?,standardValue?,customerValue?,note?}](≤500)}`；`verificationSteps?:string[](≤50，每项 ≤1000)`。
- `development` 对象：`overview?`；`objects?≤400 {name,type,description?,module?,layer?,package?,transport?,status?,owner?,responsibility?,functions?≤100,dependencies?≤60,sourceRef?,notes?}`；name 唯一（`DUPLICATE_DEVELOPMENT_OBJECT`）；`standards?≤80 {id?,title,detail}`；`buildSequence?≤200 {order?(字符串/有限数字),object,description?,checkpoint?}`；`repositoryLayout?≤80 {path,description?}`；`checklists?:string[](≤80，每项 ≤1000)`。
- `users` 对象：`roles?≤80 {id?,name,description?,responsibilities?,functions?,trainingNotes?}`（有效键 id 或 name，唯一 `DUPLICATE_ROLE`）；`quickStart?≤60 {step(字符串/有限数字),title,detail?,expected?}`；`faq?≤120 {question,answer}`；`support?≤30 {role,when?,channel?}`；`glossary?≤200 {term,definition}`。
- `evidence?≤200`：`{id?,title,kind?,source?,path?,summary?,status?:provided|missing|unverified}`。`openIssues?≤100`：`{id?,title,description?,impact?,owner?,status?:open|inProgress|closed}`（无 id 时显示键为 `ISSUE-001`…，仅用于展示）。
- 所有字符串去除首尾空白后不得为空；除多行文本字段外不允许换行/制表符；拒绝 NUL 等控制字符；超过字符串上限报 `LIMIT_EXCEEDED`。所有数组超过上限报 `LIMIT_EXCEEDED`。

### 跨域引用（解析失败记 `BROKEN_REFERENCE` 警告并显式呈现缺口，不静默编造）
`requirements[].functions`→function id；`functions[].relates.requirements/processes/interfaces/configActivities/dataEntities/developmentObjects/roles`→对应 id 或名称（数据实体 id 或 name；角色 id/name；开发对象 name）；`processes[].relatedFunctions`→function id；`architecture.context.flows.from/to`→system id；`layers[].components[].functions`→function id；`layers[].flows.from/to`→同一层 component id；`decisions[].relatedRequirements`→requirement id；`interfaces[].relatedFunctions`/`dataEntities[].relatedFunctions`→function id；`dataEntities[].relationships.to`→实体 id 或 name；`development.objects[].functions`→function id；`development.objects[].dependencies`→开发对象 name；`development.buildSequence[].object`→开发对象 name；`users.roles[].functions`→function id。

### 示例（最小快照）
~~~json
{"schemaVersion":1,"meta":{"id":"SOL-MIN-01","synthetic":true,"capturedAt":"2027-01-20T09:00:00+08:00","source":"团队工作底稿（合成样例）"},"project":{"name":"最小示例项目"},"functions":[{"id":"FN-01","name":"示例功能"}]}
~~~

## 校验与错误码
| 错误码 | 触发条件 |
| --- | --- |
| `NOT_INITIALIZED` / `UNSUPPORTED_LANGUAGE` / `INVALID_ARTIFACTS_DIR` / `INVALID_ARGUMENTS` / `SNAPSHOT_REQUIRED` / `INVALID_ID` / `SNAPSHOT_NOT_FOUND` | 项目未初始化、语言不支持、artifactsDir 非法、未知参数/位置参数/缺少参数值、缺少 `--snapshot`、`--id` 或 `meta.id` 非法、快照文件不存在 |
| `SNAPSHOT_TOO_LARGE` / `INVALID_SNAPSHOT_JSON` / `UNSUPPORTED_SNAPSHOT_VERSION` / `INVALID_SNAPSHOT` | 超过 2 MiB、JSON 解析失败、非 `schemaVersion:1`、顶层不是对象 |
| `INVALID_SNAPSHOT_META` / `INVALID_PROJECT` | meta 必填/类型/枚举/日期错误；project 缺失/字段类型/长度错误 |
| `NO_CONTENT` | 八个实质领域均无内容 |
| `INVALID_REQUIREMENT` / `DUPLICATE_REQUIREMENT_ID` / `INVALID_FUNCTION` / `DUPLICATE_FUNCTION_ID` / `INVALID_PROCESS` / `DUPLICATE_PROCESS_ID` / `INVALID_INTERFACE` / `DUPLICATE_INTERFACE_ID` / `INVALID_DATA_ENTITY` / `DUPLICATE_DATA_ENTITY` / `INVALID_CONFIGURATION` / `DUPLICATE_CONFIG_ACTIVITY_ID` / `INVALID_DEVELOPMENT` / `DUPLICATE_DEVELOPMENT_OBJECT` / `INVALID_USERS` / `DUPLICATE_ROLE` / `INVALID_EVIDENCE` / `INVALID_OPEN_ISSUE` | 对应领域字段缺失/类型/长度/枚举/重复 ID/非法结构 |
| `INVALID_ARCHITECTURE` / `DUPLICATE_SYSTEM_ID` / `DUPLICATE_LAYER_ID` / `DUPLICATE_COMPONENT_ID` / `DUPLICATE_DECISION_ID` | architecture 字段/枚举/重复 id 错误 |
| `INVALID_ENUM` / `INVALID_FIELD` / `LIMIT_EXCEEDED` | 通用枚举（kind/priority/status/type/direction/level 等）非法、字段类型/空串/控制字符错误、数组/字符串/字节超限 |

校验失败时不创建 `sap-artifacts/docs/<id>/` 产物或新的运行证据；按 stderr 的 `code`/`message` 修正参数或快照后重试。不要修改脚本、伪造快照或绕过校验。

## 质量/完整度模型（数据驱动，0–100）
- 每卷按检查项加权：`points = round(weight × ratio, 1)`，`score = round(Σ weight×ratio)`；等级：`complete ≥80`、`partial ≥50`、`draft <50`。总体分数为六卷加权平均（架构 18%、功能 22%、详细 20%、开发 15%、配置 12%、用户 13%），等级阈值相同。
- 检查项与权重（详见 knowledge-model.json 的 `quality.volumes[].checks`）：
  - 架构：overview 10、principles 10、context 20（系统 3 个+流向 2 条）、layers 20（2 层+4 组件）、decisions 15（2 项）、environments 10（2 个）、nonFunctional 5（3 项）、risks 10（2 项）。
  - 功能：requirements 10（5 条）、functions 15（5 项，避免把完整小项目误报为缺口）、descriptions 10、logic 15、rules 10、exceptions 10、acceptance 10（均按功能占比）、trace 20（需求覆盖 60% + 被需求引用功能占比 40%）。
  - 详细：logic 25、rules 10、exceptions 15、processes 15（含步骤流程占比）、interfaces 15（含字段接口占比）、entityFields 9（提供字段或关键字段的实体占比）、entityRelationships 6（至少声明一条实体关系即满足，避免把独立主数据表误报为缺关系）、trace 5（有关联对象功能占比）。
  - 开发：objects 30（6 个）、descriptions 10、ownership 10、metadata 10（包/传输/来源引用）、dependencies 15（每条依赖对象占比）、buildSequence 15（5 步）、standards 10（规范 2 条+清单 3 条）。
  - 配置：activities 25（4 个）、activityDetail 15、readRate 20（read 占比，未读取的扣分由 `CONFIG_NOT_READ` 警告解释，不再重复生成质量缺口文案）、itemsTables 10（read 活动有配置项/表占比）、changes 10（2 条）、baseline 10（provided 且含行）、verification 10（3 步）。
  - 用户：roles 20（3 个）、quickStart 20（4 步）、faq 15（4 条）、glossary 15（5 条）、operations 20（逻辑步骤 50% + 输入/输出 50%）、support 10（1 条）。
- 不满足 100% 的检查项生成 `qualityGaps` 文案并在门户/相关卷展示（`configuration.readRate` 例外：仅扣分，由 `CONFIG_NOT_READ` 数据警告说明）；**不同快照得到不同分值与缺口，不写死假分数**。
- `tone`/`verdict` 只表示输入完整度与编译结果，不是合规判决：`tone=red` 当总体等级为 draft；`tone=amber` 当等级为 partial，或等级为 complete 但存在任意数据警告；`tone=green` 当等级为 complete 且无数据警告。`green` 仍不代表 SAP 已验证或已上线。

### 警告码（`warnings` 为唯一警告码数组；详情见 `model.warnings`、各卷 JSON 与门户）
| 警告码 | 触发条件 |
| --- | --- |
| `BROKEN_REFERENCE` | 任一跨域引用目标不存在；逐条列出 sourceType/sourceId/field/targetType/targetId，矩阵/追溯不计为已关联 |
| `DIAGRAM_TRUNCATED` | 架构上下文（系统 >24 或流向 >14）、架构分层（分层 >8 或单层组件 >8 或总组件 >36）、功能流程（流程 >4 或单流程步骤 >10）、开发依赖（对象 >24 或依赖边 >36）；SVG 截断展示并警告，表格/JSON 保留全量 |
| `DEPENDENCY_CYCLE` | 开发对象 `dependencies` 形成有向环（仍生成报告，开发文档显式提示） |
| `CONFIG_NOT_READ` | 存在状态 `unavailable`/`notProvided` 的配置活动，或 `baseline.status` 非 `provided` |
| `EVIDENCE_GAP` | 证据条目状态为 `missing` 或 `unverified` |

## 图表（5 张确定性 SVG）
- 共同特性：`xmlns`、`viewBox`、`width/height`、渐变背景、标题/副标题、`role="img"` 与 `aria-label`、`<title>/<desc>`、图例/说明；无脚本、无外链、无随机；文本统一转义并安全换行/截断；空数据也输出清晰占位 SVG。独立 SVG 文件带 XML 声明；HTML 内联同一 SVG 字符串。
- 文档地图（`document-map.svg`，门户）：门户枢纽、六卷卡片（序号/标题/文件名/完整度条与等级/章节/表格/图/关联数）、主线阅读实线箭头、按需跳转虚线关系与图例。
- 架构上下文（`architecture-context.svg`）：按 actor → channel → sap → external → data → platform 分列；系统卡展示名称/ID/技术/负责人；流向使用卡片外侧走线与底部独立泳道，箭头指向目标、标签为白底胶囊；同列/跨列/双向自动路由。上限：24 个系统、14 条流向（按类型轮询保证公平）。
- 架构分层（`architecture-layers.svg`）：层带 + 组件卡（4 列网格），层标题、说明、组件计数/层内流向计数、层内流向摘要；上限：8 层、每层 8 组件、合计 36 组件。
- 功能流程（`functional-process.svg`）：按流程分带的步骤时间线，步骤卡含序号、文本（最多 2 行）、执行角色/系统；同行箭头与换行折线连接，流程头含负责人/步骤计数/系统；上限：4 个流程、每个 10 步。
- 开发依赖（`development-dependencies.svg`）：按关联度（入度+出度）选取节点的 4 列网格，节点显示对象名/类型/模块/入出度；声明依赖用曲线箭头（A → B 表示 A 依赖 B）；上限：24 个节点、36 条依赖。

## 文档引擎（HTML / Markdown / JSON）
- HTML：深色渐变 hero（按卷主题色 + 点阵/几何纹理）、顶栏（项目/文档类别/门户外链/Markdown/JSON/版本状态/合成标记）、要点摘要、KPI 卡、桌面粘性侧边目录（`position:sticky`）+ 正文双栏、≤1180px 移动端折叠目录（`<details>`）、章节编号锚点、回门户/上一卷下一卷、相关文档卡片、页脚证据/指纹/边界声明；语义组件：callout（info/warning/risk/success/note）、徽章/胶囊、卡片、响应式表格、矩阵图例、编号时间线、覆盖条、可折叠 details、代码块、图表卡。打印 `@media print` 隐藏导航与链接、控制背景墨耗、避免卡片/表格行内断页；`prefers-reduced-motion` 降级；无脚本/外链。窄屏横滑可读性：≤780px 表格保持 680px 最小宽度（矩阵 640px）、≤860px 图表 `figure-canvas` 横向滚动，页面根不横向溢出；窄屏在滚动容器外显示“← 左右滑动查看完整表格/图表 →”轻提示（`show only narrow` via `.scroll-hint--table/.scroll-hint--figure` + `solutionDocs.shell.scrollTableHint/scrollFigureHint`），桌面隐藏，打印隐藏提示、表格 `min-width:0` 且 SVG 回落 100% 宽。
- Markdown：标题、元信息、合成与边界声明、要点、KPI 表、TOC 锚点、每章实质内容（列表/表格/矩阵符号/时间线/折叠小节/图 SVG 链接）、相关文档链接、上一卷/下一卷、页脚指纹。用户文本统一转义 `& < > | [ ]` 与换行（表格内为 `<br>`），不会破坏表格或注入 HTML。
- JSON：见“产物”；`sections[].blocks` 为完整结构化数据；`completeness.checks` 含每项 label/weight/points/ratio/gap；`manifest.json` 含文件字节数与 SHA-256。

## 证据与运行记录
- 成功执行在 `.sap-workbench/runs/<runId>/` 写 `run.json` 与 `evidence.jsonl`：`run-started` → `snapshot-read`（observed：快照 ID/SHA-256/是否合成/字节/来源/采集时间）→ `solution-docs-analyzed`（inferred：tone/grade/score/计数/警告/缺口/文档覆盖）→ `solution-docs-rendered`（observed：27 个产物/六卷/门户/manifest/knowledge-model/5 图/截断数/verdict）→ `run-finished`。`run.json.outputs` 列出 27 个产物相对路径，`warnings` 为唯一警告码，`inputs` 含快照摘要与 `outputCount`。
- 失败（参数/校验/无内容等）不写产物、不建 run；不修改输入快照、项目配置或既有产物（同名文件原子覆盖）。

## 范围限制（明确未实现）
- 不连接 SAP/MCP/宿主连接器，不联网、不读取实时配置/流程/对象/源码/日志/业务数据，不收集凭据；不执行任何写 SAP 操作。
- 不生成 ABAP 源码/表单/XML、不调用 ADS、不产出 PDF/DOCX/PPTX；SVG/HTML/MD/JSON 为全部产物。
- 不替代设计评审、真实配置验证、接口联调、代码审查、ATC/SLIN、UAT 或正式验收；完整度、覆盖率、tone/verdict 与追溯仅为快照口径。
- 仅交付简体中文（zh-CN）；SAP 标识符/代码保持原文并使用等宽字体。

## 交付回复
先给 `reportId`/标题/`tone` 与 verdict、总体完整度与六卷分值、关键计数与警告码；列出 27 个产物所在目录与门户/清单/manifest 路径、runId；说明是否合成快照与未读取/未提供缺口；明确未连接 SAP、未修改输入、未验证实时系统，下一步按缺口清单补充快照后重新生成并人工评审。
