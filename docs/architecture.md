# 当前架构与阶段边界（v0.8 · 全系统逻辑反演 + 解决方案文档中心 + M1–M4 离线/安全门禁基线）

## 设计要点

1. **文件包，不是运行时**：可复制到项目 `.agents/` 的技能、协议、语言包、规则、模块知识包与零依赖工具库；执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：`SKILL.md` frontmatter 仅通用 `name` + `description`；不依赖某家插件、hooks、斜杠命令或具体 MCP 工具名。共 30 个技能（M1 14 + M2 8 + M3–M4 6 + v0.7 `solution-docs` 1 + v0.8 `system-logic` 1）。
3. **连接器无关的只读能力**：`capabilities/registry.yaml` 仍为 14 个只读语义能力；v0.7 **不增加写入/ADS/业务执行能力**。所有脚本不连接 SAP、不收凭据、不写 SAP；新技能均消费显式本地 `--snapshot`。
4. **快照为输入事实，规则为推断**：报告记录快照 SHA-256、来源、采集时间、`synthetic`；结论为确定性规则/启发式结果，需人工复核。合成快照报告显示合成声明。
5. **知识包可追溯静态资产**：49 条中文模块知识（MM/SD/FI/CO/WM 六类 + PP/QM/PM/PS/TM/HCM/BW/Ariba/TR 增强参考 + CROSS）；咨询带引用与 `knowledgeDigest`。新技能不扩展知识包，也不从知识包编造客户事实。
6. **默认简体中文**：全部报告/规则/错误文案来自 `zh-CN` 语言包、内置词表或知识包；SAP 标识符保留原文；仅交付 `zh-CN`。
7. **基线不改写**：`project-dashboard` 生成规范模型；`weekly-status`/`project-actuals` 只读模型+快照输出独立报告，不覆盖基线或输入。
8. **写入安全门禁**：`abap-build`/`smartform-build`/`adobe-build` 的 `--apply` 等与 `business-assist --execute` 在参数解析前直接以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，退出码 1、不写产物、不建 run；离线测试覆盖。
9. **零外部运行时依赖**：Node.js 内置模块 + 自带 YAML 子集解析器；HTML 自包含，SVG 内联（CBO/流程/表单预览），文档中心另导出独立 SVG 图表。
10. **文档是同一事实源的多种视角（v0.7）**：统一解决方案知识模型先做严格校验/规范化、引用解析与缺口识别，再编译为架构/功能/详细设计/开发/配置/用户六卷 + 门户；HTML/Markdown/JSON/SVG 都是视图，逻辑链与 ID 追溯是主干。完整度/缺口数据驱动，缺失与未读取不按 0/通过处理；编译器不连接 SAP、不自动发现需求或编造客户事实。

## 工作区与产物

```text
<用户项目>/
├── .agents/
├── inputs/                                  # 输入/导出快照（约定目录）
├── .sap-workbench/                         # 本地状态（不提交）
│   ├── project.yaml / local/bindings.yaml
│   └── runs/<run-id>/{run.json,evidence.jsonl}
└── sap-artifacts/
    ├── setup/ consult/ projects/ cbo/ roles/ abap/reviews/ abap/compare/
    ├── cutover/ ops/ transport/checks/ diagnose/          # M1
    ├── spec/<id>/ manual/<id>/ interfaces/<id>/ config/<id>/
    ├── process/<id>/ uat/<id>/ forms/preview/<id>/         # M2（UAT 含 2 CSV）
    ├── builds/abap/<id>/                                   # abap-build（源码 .abap + 更新 patch）
    ├── test/abap/<id>/                                     # abap-test
    ├── forms/build/<id>/ forms/convert/<id>/               # smartform-build、adobe-build、to-adobe
    └── business/<id>/                                      # business-assist（--id 可区分多意图）
    └── docs/<id>/                                          # v0.7 solution-docs：六卷 + 门户 + 5 SVG + manifest/knowledge-model（27 文件）
```

## 数据流

```text
用户导出/团队快照 ─► 主 Agent 选择技能并传 --snapshot ─► 确定性校验 ─► 规则/渲染 ─► HTML + MD + JSON（+CSV/代码） + run 证据
project-dashboard 模型 ─┬─ + 执行快照 ─► weekly-status
                       └─ + 实际快照 ─► project-actuals
ABAP 源码快照 ─► abap-to-spec / abap-review / abap-compare；构建计划快照 ─► abap-build ─► 草稿/.abap + diff（不写 SAP）
接口/配置/流程/测试/布局/业务快照 ─► 对应 M2–M4 技能 ─► 离线文档/预览/计划/只读预检（写入意图一律拒绝）
内置模块知识包 49 条（短条目 + 按需增强参考）─► sap-consult（Node 内检索 top-k）─► 带引用简报
v0.7：团队/技能事实整理为统一解决方案知识快照 ─► solution-docs 校验/规范化 ─► knowledge-model.json ─► 六卷结构化 blocks（HTML/MD/JSON）+ 门户 ─► 5 SVG 图表 + manifest + run 证据
```

所有 CLI 统一：要求已初始化项目 → 校验参数/快照（失败不写产物、不建 run）→ 写产物与 `.sap-workbench/runs/` → 记录 observed/inferred/unverified/unavailable、警告与输出清单 → stdout JSON / stderr JSON 错误（已知错误退出码 1、内部 2）。

## v0.7 新增：解决方案文档中心 `solution-docs`（只读离线）

- **目的**：把功能设计、架构、详细设计、开发、配置、用户使用文档收敛到同一知识模型与逻辑链（需求 REQ → 功能 FN → 流程 PR → 规则/异常 → 接口 IF/数据实体 → 开发对象 DEV → 配置 CFG → 用户操作），给评审、开发、配置、培训与知识移交提供共同阅读入口；不是新增实机写入器。
- **输入**：显式 `--snapshot <solution.json>`，`schemaVersion: 1`；顶层 `meta`（安全 ID、显式 `synthetic` 布尔、来源/采集时间/版本/状态等）、`project`，可选 `requirements/functions/processes/architecture/interfaces/dataEntities/configuration/development/users/evidence/openIssues`。至少一个实质领域需有内容否则 `NO_CONTENT`；未知字段忽略。完整 schema、枚举、字符串/数组上限见 `.agents/skills/solution-docs/SKILL.md`；非法 JSON/结构/枚举/重复 ID/超限/路径/参数均在任何产物与 run 前拒绝。
- **统一逻辑与可追溯**：需求↔功能、功能↔流程/接口/配置/数据实体/开发对象/角色、流程↔功能、架构组件↔功能、接口/实体↔功能、开发对象依赖·功能、构建顺序·对象、角色·功能等通过稳定 ID 引用；未知引用记 `BROKEN_REFERENCE` 警告并在文档缺口呈现，不静默补造；开发依赖环记 `DEPENDENCY_CYCLE`；未读取配置、缺失/未核实证据分别记 `CONFIG_NOT_READ`、`EVIDENCE_GAP`；图表超限记 `DIAGRAM_TRUNCATED` 并保留表格/JSON 全量。
- **六卷文档 + 门户**（每卷 HTML/MD/JSON + 统一 `manifest.json` / `knowledge-model.json`）:
  - `architecture-design`：摘要/驱动、原则、业务与系统上下文（上下文 SVG + 系统/流表）、分层与组件（分层 SVG）、集成、ADR、环境/非功能、风险、追溯；
  - `functional-design`：背景/目标/范围/相关人、能力地图、端到端流程、逐功能（职责/触发/前置/输入/输出/逻辑/规则/异常/验收/关联）、需求→功能矩阵、缺口；
  - `detail-design`：实现级逻辑链、规则/异常、流程控制、接口字段映射与错误处理、数据实体字段/关系、约束与待确认、追溯；
  - `development-guide`：对象清单、依赖 SVG、对象详情/职责、构建顺序、仓库布局、规范/检查清单、对象→功能映射、测试/验收注意与缺口；
  - `configuration-guide`：配置范围/活动状态（read 与 unavailable/notProvided 严格区分）、项/表值、基线对比、变更记录、验证步骤、活动→功能矩阵与缺口；
  - `user-guide`：角色/适用对象、快速开始、角色/功能导航、按功能操作步骤/输入字段/预期结果/提示与异常处理、FAQ、术语、支持、边界；
  - `index`：项目全景、文档地图/阅读路线、六卷卡片、覆盖/完整度度量、数据缺口/警告/开放问题、阅读指南、来源/证据/版本/合成声明。
- **可视化**：5 张确定性 SVG（文档地图、架构上下文、架构分层、功能流程、开发依赖），HTML 内联同一 SVG 并导出 `diagrams/*.svg` 供演示/文档复用；卡片、矩阵、覆盖条、时间线、状态胶囊与折叠附录；桌面粘性侧栏目录、移动端折叠目录与内部横滑、打印样式。首轮浏览器视觉 QA 后重构上下文图布局、修复分层/流程文字溢出与表格列宽，并补齐移动端表格与图表横滑提示。
- **质量模型**：每卷按维度加权计算 0–100 与 `complete/partial/draft`（≥80/≥50/<80），总分为六卷加权；覆盖需求→功能、规则/异常/验收、接口字段、实体字段/关系、开发依赖、配置读取等；完整度只测量输入结构，不代表业务正确性、实施完成、审批或验收通过。结果 `tone`：`complete` 且无警告→green；`complete` 但有警告或 `partial`→amber；`draft`→red；`qualityGaps` 列真实缺口，另列规则警告。
- **输出**：`sap-artifacts/docs/<id>/` 固定 27 个文件（`index.html`/`index.md`、六卷各 `.html/.md/.json`、`manifest.json`、`knowledge-model.json`、5 个 SVG）；成功在 `.sap-workbench/runs/<runId>/` 写证据及输入 SHA-256；`--id` 只覆盖产物/报告 ID，不改变快照 id。
- **边界**：不连接 SAP/不联网/不收凭据、不读取实时配置/源码/对象/日志；不生成可部署对象/源码/表单、不调用 ADS、不导出 PDF/DOCX/XLSX/PPTX、不提供在线编辑/协同/搜索服务、仅 zh-CN；旧技能产物只能由主 Agent/团队整理后进入知识快照，当前无自动报告解析器；方案与后续路线见 [solution-docs-blueprint.md](solution-docs-blueprint.md)。

## M2 新增技能（只读离线）

- **abap-to-spec**：输入 `program{name,title?,description?,source,includes?}`（总源码 ≤512KB）；确定性词法/有限块结构逐行观察：程序头/类型、PARAMETERS/SELECT-OPTIONS、数据声明、FROM/JOIN/UPDATE/INSERT/MODIFY/DELETE 表访问（归一 SELECT/JOIN）、关键 SELECT、循环内 DB、事件块/FORM/METHOD/LOOP/IF 等步骤（行号）、AUTHORITY-CHECK、MESSAGE/sy-subrc、RAISE/CATCH、CALL FUNCTION/方法/PERFORM、ENHANCEMENT、WRITE、硬编码线索（凭据只记位置、不展示取值）。tone 固定 `amber`，列 6 条假设与未验证/缺口；不编译、无 AST/数据流。
- **abap-to-manual**：输入最终用户事实快照（program、prerequisites、roles、fields、steps、outputs、messages/errors、notes、contacts）；严格校验步骤 ID/字段等，缺失字段引用/可选内容警告；未提供或 `required` 未说明显示“未提供/未说明”，不从源码或规格补造步骤；tone 仅表示事实完整性（green/amber）。
- **interface-spec**：输入 interface（方向 inbound/outbound/bidirectional、源/目标系统）、sourceFields/targetFields（类型/长度/必填）、mappings（sourceField 或 fixedValue 二选一，唯一目标，transform 仅记录）；校验重复/未知引用/必填映射。发现含 `REQUIRED_TARGET_UNMAPPED`（阻断）、`OPTIONAL_TARGET_UNMAPPED`、`REQUIRED_SOURCE_UNMAPPED`、`OPTIONAL_SOURCE_UNMAPPED`、`TYPE_FAMILY_MISMATCH`、`TYPE_UNKNOWN`、`LENGTH_RISK`、`MANUAL_OPEN_ISSUE`；有阻断→red，无阻断有待确认→amber，仅提示/无发现→green；类型族为启发式，不读 DDIC、不生成/执行转换。
- **config-doc**：输入 project/module/scope、activities（`read`/`unavailable`/`notProvided`，非 read 不得带 items/tables）、changes、baseline；`read` 数据进入配置项/表值章节，`rows: []` 与未提供 rows 区分；缺口码含 activities 未提供/不可用/未提供、read 无数据、表无行、changes/baseline 未提供或不可读。无 read→red；有缺口/警告→amber；所有活动 read 且有数据、每表有 rows、changes 提供、baseline provided 才 green（只表示快照完整度）。不读实时 IMG、不改配置。
- **process-map**：输入 L1–L4 节点树（每节点 id/name/level/parent/owner/system/fit/note/cboObjects/systems）与可选顺序边；校验唯一 ID、父级层级/无环、边端点/无重复/无环；统计层级、fit/partial/gap/notAssessed（未评估不计 fit，分别给已评估/全量分母）、CBO/系统映射、缺失负责人/系统/重复/Gap 无说明等警告；gap→red，partial/notAssessed/警告→amber，全 fit 无警告→green；输出内联 SVG 层级图与流程图（超限截断保留全量 JSON/边表）。
- **uat-scenarios**：输入 meta/scope/scenarios(steps)/defects；步骤结果 passed/failed/blocked/notRun；场景归并 failed>blocked>passed>inProgress/notRun；`notRun` 不计通过，分别给已执行 `passed/(passed+failed+blocked)`、已判定 `passed/(passed+failed)`、全量 `passed/total` 口径；未关闭缺陷=open/inProgress/fixed（fixed 保守计未关闭）；failed 或未关闭严重/高缺陷→red，否则 blocked/notRun/中低未关闭→amber，否则 green；未知缺陷引用记警告不丢记录；输出 2 份 RFC4180 CSV（步骤与缺陷，防公式注入）、HTML/MD/JSON；不执行测试、不写缺陷系统、非验收签核。
- **smartform-preview / adobe-preview**：共享布局模型（schemaVersion 1、meta、form、page/pages、items、sampleData；mm 坐标系）；支持 50 页、500 元素、A4/A5/LETTER/自定义页面、横向、页边距/背景；元素 `text/field/table/line/rect`（style 字号/粗斜体/对齐/颜色/填充/线/虚线）；text 支持多行，field/表格占位符按 sampleData 替换，缺失显示 `{field}` 并告警；表格列宽混合/超宽、行高溢出、元素越界（可打印区/页面）均保留绘制并告警；自动按 y 归页或显式 pages。逐页内联 SVG + 预览报告；绿色/amber；两技能仅标题、产物名、场景说明不同；不解析 SAP/Adobe 源对象、不调用渲染/ADS、不产出 PDF。

## M3–M4 新增技能（离线/只读 + 安全门禁）

- **abap-build**：输入构建计划（mode create-program/update-program、template report/class、target name/package/transport/existingSource、spec purpose/parameters/selects/authorityChecks/steps[write/message/check/call/comment]、requirements/acceptanceCriteria）。校验命名（report `Z/Y`、class `ZCL_/LCL_`）、包 `$TMP`/`Z*`、传输格式及包约束、参数/SELECT/权限/步骤重复与表达式注入；确定性生成 ABAP 源码草稿（55 行样例）与验收/回写清单；update 必须提供 existingSource，整文件重建并输出 Myers unified diff/patch，警告 `UPDATE_REBUILDS_SOURCE`，无差异警告 `NO_SOURCE_CHANGE`；源码/既有源码上限 65536 字节。成功恒 `tone=amber`、`state=offlineBuilt|noChange`、`write.applied=false`；无任何 SAP 连接/写入/激活/读回；`--apply` 等 21+ 写入意图参数直接拒绝 `WRITE_CAPABILITY_UNAVAILABLE`。
- **abap-test**：输入测试目标/环境/用例（id/title/type/priority/when|trigger/then|expected/status/actual?/evidence?/defectId?）与缺陷（open/inProgress/closed）；passed/failed 需 actual 或 evidence（passed 仅 actual 告警），blocked 需 note，notRun 不需；通过率分已执行口径与总用例口径（分母 0 显示 —，notRun/blocked 不计入已执行）；类型/优先级固定桶覆盖；failed 或未关闭 high/critical 缺陷→red，否则 blocked/notRun/证据警告/未关闭缺陷→amber，全 passed 且有 evidence/无警告→green；报告用例明细/阻断/缺陷/未执行/覆盖；不执行测试、不写回、不替代 ATC/SLIN。
- **smartform-build / smartform-to-adobe / adobe-build**：复用 form-preview 布局模型与 `analyzeFormPreview`（只读调用）渲染报告，并在解析前拒绝所有写入门禁参数。`smartform-build` 校验可选 build 元数据（formName/包/传输）与布局；映射 `text→windowText、field→fieldText、table→table、line→line、rect→box`，统计字段引用/表格行列，输出构建规格/前置条件/验收清单/风险；不生成 SmartForm 源码/XML。`smartform-to-adobe` 五类规则映射（text→Text、field→Field、table→SubformTable、line→VectorLine、rect→VectorRectangle），区分 equivalent/manualReview/unsupported，列 7 类缺口（源码/窗口/动态逻辑/复杂窗口/条件打印/分页折行/样式字体未验证 + ADS 不可用），人工步骤/启发式工作量；`converted=false, adsCalled=false`。`adobe-build` 显式 `experimental:true, notExecuted:true, deployableFormGenerated:false`，输出可行性草案、元素分组、未绑定字段候选、5 项缺失能力（设计器/渲染器/写入 API/ADS/SAP 表单连接器）、未来门禁；不生成可部署表单。
- **business-assist**：输入 stocks/salesOrders/purchaseOrders/deliveries/invoices/requestedActions（至少一个数据集；非负数量、单位/币种/引用/ID 全局唯一校验）。意图：`order-delivery`（未交优先 openQty 否则 orderQty−deliveredQty，缺失记缺口不按 0；候选=非限制库存−已预留，预留不完整按上限；不足/部分/可用；未过账发货、信用/交货冻结、质检/冻结提示）、`purchase-fulfillment`（未收=orderQty−receivedQty；收到未开票/开票超收差异；asOf 对比交货日逾期；关联发票状态）、`document-impact`（按订单/交货/发票/物料解析根；销售订单→交货→销售发票链或采购→发票；不推算过账后库存、应收应付/未清金额，未提供金额显示缺口）、`action-plan`（7 类动作生成预览，全部 `executionStatus:notExecuted`、`approvalRequired:true`、`pending`、`writeCapability:unavailable`；含前置/权限/依赖/回滚/读回/未验证；`--execute` 拒绝 `WRITE_CAPABILITY_UNAVAILABLE`）。tone：存在 high 风险→red，否则任一 risk/gap 或 action-plan→amber，否则 green；报告含证据行、依据/计算、开放项、缺口、下一步、动作门禁；不连 SAP、不执行业务动作。

## 语言包与测试

- `authoring/lang/zh-CN/` 共 25 个语言/术语文件（JSON/YAML）：既有的 setup、projectDashboard、readonly/共享报告壳、weeklyStatus、consult、abapReview、ops-report、transport-check、diagnose、cbo、roleMatrix、abapCompare、projectActuals、cutoverReadiness，加上 `abapDocs`（spec/manual）、`interfaceSpec`、`configDoc`、`processMap`、`uatScenarios`、`formPreview`（两预览技能）、`abapBuild`、`abapTest`、`formBuild`（三表单构建/转换技能）、`businessAssist`，以及 v0.7 `solutionDocs`（文档中心，唯一顶层键）。全部用户可见文案由语言包提供，测试覆盖动态键与缺键扫描。
- 运行时零外部依赖；测试 `tests/*.test.mjs` 共 25 个文件、179 项，覆盖既有回归 + `solution-docs` 13 项 + `system-logic` 9 项 + 报告主题 3 项 + 阅读体验契约 2 项 + `business-assist` 多意图防覆盖 1 项，含成功/边界/错误码/不写产物不建 run/输入哈希不变/XSS/CSV/写入门禁/语言键动态范围与 30 技能契约。`npm test` 当前 179/179 通过。
- **实机验证加固**：通过宿主 `abap` CLI 2.9.0 绑定 `test` profile、`$TMP` 专属对象，实机完成 PROG 创建/推送/语法/更新运行与 CLAS+ABAP Unit/classrun/质量门禁/读回；修复 report SELECT 字段须按名称对应的缺陷（`INTO CORRESPONDING FIELDS OF TABLE`）并为 report 参数增加 `default` 支持以适配 `run-report` 静态 SUBMIT。步骤、实际结果和 CLI 支持边界见 [abap-cli-live-testing.md](abap-cli-live-testing.md)。技能脚本仍不连接 SAP，写入门禁保持；实机验证由主 Agent 在用户明确要求下执行外部 CLI。
- 开发过程中的内部验证（不随仓库发布）：在本地隔离工作区对 30 个技能、40 个场景进行重跑（40/40 成功），包含合成样例与 test profile 只读整理；仓库仅保留显式合成测试夹具与脱敏后的边界说明。方案说明见 [solution-docs-blueprint.md](solution-docs-blueprint.md)。

## 路线状态

| 版本 | 状态 |
|---|---|
| v0.1 · M0 + Prepare | 已交付：`.agents` 架构、zh-CN 基础、证据、`sap-setup`、`project-dashboard` 基线 |
| v0.2 · M1 只读分析首版 | 已交付：`abap-review`、`ops-report`、`sap-transport-check`、`sap-diagnose` |
| v0.3 · 周报/Q-gate | 已交付：`weekly-status` |
| v0.4 · 模块知识咨询 | 已交付：`sap-consult` 与中文知识包（v0.8.0 扩充为 49 条并补模块增强参考） |
| v0.5 · M1 只读闭环 | 已交付：`cbo-inventory`、`cbo-relation-map`、`role-matrix`、`abap-compare`、`project-actuals`、`cutover-readiness`；14 技能、66 项测试 |
| v0.6 · M2 + M3–M4 离线/门禁基线（历史交付） | 已交付 14 新技能（28 总数、151 项测试）：M2 8 个离线文档/场景/预览；M3–M4 6 个离线构建/测试汇总/表单规格/映射计划/实验槽/业务只读助手与动作门禁；实机 test-profile 验证后加固 abap-build 的 SELECT 映射与 report 参数默认值 |
| v0.7 · 解决方案文档中心（历史交付） | 已交付 `solution-docs`：统一知识模型、六卷 HTML/MD/JSON、门户、5 SVG 与可复用文档引擎；方案文档 `solution-docs-blueprint.md` |
| v0.8 · 全系统逻辑反演与阅读驾驶舱（当前） | 新增 `system-logic`、阅读驾驶舱与多意图报告冲突保护（30 技能、179 项测试）：全系统证据图反演、8 文件 + 4 SVG、Editorial Cockpit 报告与 Markdown 图形；完整度/覆盖度与缺口显式披露 |
| 未实现范围（技能脚本不提供） | 传输释放/导入、由技能自动执行真实 ABAP 测试、创建/打印 SmartForm、ADS 转换/Adobe 表单部署、业务过账/开票/清账、技能内置写连接器/绑定/确认执行器；页面编辑、XLSX/PDF/DOCX/PPTX 导出、多语言、更多模块知识包。宿主外部 `abap` CLI 的有限 ABAP 源对象实机验证见 [abap-cli-live-testing.md](abap-cli-live-testing.md)，不属于技能脚本能力 |

未实现领域不放进当前技能或伪装为可用；全部快照驱动的分析与离线工件不替代人工决策、正式审批或真实 SAP 验证。

## v0.8 新增：全系统逻辑反演 system-logic（只读离线）

- **目标**：解决“只梳理一个模块/一个功能”的碎片化；同一张全系统证据图上计算整体逻辑。
- **输入**：显式 `--snapshot <system-scan.json>`（schemaVersion 1）：`meta{id,synthetic(显式bool),source,title?,caption?,capturedAt?,asOf?,system?,version?,description?}` + `scope?` + `sources[]?` + `nodes[]`（id/name/type/package/origin/tadirType 等）+ `edges[]`（from/to/kind/confidence/evidence/evidenceRef/occurrences，源是消费者/依赖方/访问方）+ `entries[]`（入口→节点或 unresolvedReason）+ `gaps[]`（采集限制/失败/截断/范围）。上限：快照 64MiB、节点 20000、边 120000、入口 3000、来源 1000、输入 gap 500。
- **确定性推导**：入口可达闭包与数据存储（TABL/VIEW/DDLS）；SCC 凝聚 DAG 上的最长代表链（≤12 步展示并标截断）；共享核心（≥2 入口）；跨包依赖矩阵/内聚度/包级 SCC；依赖类边（calls/uses/implements/inherits/service-binding/exposes）对象 SCC（含依赖自环）；数据+逻辑边凝聚分层（最多30）；数据重力（reads/writes/accesses，不同调用方与入口覆盖）；度数枢纽；孤立/未可达对象；证据覆盖指标。
- **缺口与 verdict**：输入 gaps 原样保留 + 引擎规则 gap（NO_ENTRIES/UNRESOLVED_ENTRIES/ENTRY_NO_OUTGOING/NO_DEPENDENCY_EDGES/NO_DATA_EDGES/DATA_OPERATION_UNKNOWN/ISOLATED_OBJECTS/ENTRY_REACHABILITY_PARTIAL/OTHER_RELATIONS_IGNORED/SELF_REFERENCES/ENTRY_CHAIN_TRUNCATED/CYCLE_LIST_TRUNCATED/NO_CUSTOM_NODES）。verdict（green/amber/red）只反映证据覆盖与规则缺口，不是系统质量/业务正确性分数。
- **产物**：`<artifactsDir>/logic/<id>/` 固定 8 文件（`index.html`、`index.md`、`system-logic.json`、`manifest.json`、`diagrams/{system-topology,entry-flow,logic-layers,data-gravity}.svg`）+ `.sap-workbench/runs/<runId>/` 证据。
- **边界**：不连接 SAP、不抓源码/运行时/配置/角色；必须有显式只读证据；静态 where-used 引用只能标 `uses`/`accesses`，不得升级成运行时 `calls` 或读写操作；未读取/未扫描/失败/截断必须披露。实机只读采集约定见 `system-logic` 的 `SKILL.md`；采集样本与报告保留在本地私有工作区，不随仓库发布，也不是技能自动抓取或运行时实测。
- **测试基线**：`tests/system-logic.test.mjs` 9 项（契约、图算法、规则缺口、校验错误码、输入顺序确定性、长链/矩阵/层级截断、XSS、CLI/证据/失败不写入、快照不可变）；`tests/report-theme.test.mjs` 3 项（共享主题令牌/无渐变与无外链、渲染产物主题加载、SVG 调色板迁移）；`tests/reading-experience.test.mjs` 2 项（system-logic 驾驶舱/环图/关键发现/漏斗/折叠与 Markdown Mermaid；solution-docs 完整度环图/章节密度/章节 meta 与 Markdown 速览/Mermaid 阅读流）；`tests/business-assist.test.mjs` 12 项（其中新增多意图默认 ID 冲突保护 1 项：不同意图不得静默覆盖、`--id` 可区分、失败不建 run）；全套 179 项通过（30 技能契约）。
- **报告界面主题（Editorial Enterprise）**：`report-theme.mjs` 以覆盖层追加到 `DOC_CSS`，统一 `solution-docs` 门户/六卷与 SVG 调色板；`system-logic-css.mjs` / `system-logic-svg.mjs` 采用同一纸面/墨色/石油蓝绿令牌，去渐变/发光/满屏胶囊；390px 移动端无横向溢出，宽表/图在容器内滑动并提示，打印为白底报告。原则、令牌与覆盖范围见 [report-design-system.md](report-design-system.md)。
