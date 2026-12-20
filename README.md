# SAP Agent Pack（0.6.0 · M2 完整 + M3–M4 离线/安全门禁基线）

让支持 `.agents/skills` 的 AI 开发工具成为 SAP 项目实施助手：**同一套 Skills + 宿主自带的同一个主 Agent + 连接器无关的语义能力、知识包与显式快照**，默认交付简体中文。

> v0.6 在 v0.5 的 14 个 M1 只读技能之上新增 14 个技能，共 **28 个技能**：M2 的规格/手册/接口规格/配置文档/流程地图/UAT 场景/SmartForm 与 Adobe 离线打印预览完整落地；M3 的 ABAP 离线构建草稿与 diff、ABAP 测试结果汇总、SmartForm 构建规格、SmartForm→Adobe 映射计划、实验性 Adobe 构建可行性槽；M4 的业务单据只读预检、影响分析与动作计划预览。**脚本不连接 SAP、不收凭据、不写 SAP**；当前不存在写连接器/绑定、ADS 或实时业务接口，全部 M3–M4 写入/执行意图一律以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，仅交付离线工件、安全门禁与只读预检。实机创建/修改/激活/读回、测试执行、实际表单转换/PDF 输出与业务动作未实现、未验证。

## 技能总览（28 个）

### M1 只读闭环（14 个，v0.5 已完成）

| 技能 | 当前能力 | 产物 |
|---|---|---|
| `sap-setup` | 初始化/检查项目配置、探测宿主可见能力并记录绑定。不安装连接器、不写 SAP。 | `.sap-workbench/project.yaml`、`.sap-workbench/local/bindings.yaml`、`sap-artifacts/setup/capability-report.{md,json}` |
| `project-dashboard` | 五种项目类型的基线计划（团队/WBS/里程碑/WRICEF/风险/待决/KPI）、离线看板与组合页。 | `sap-artifacts/projects/<CODE>/<CODE>-project.json`、`<CODE>-dashboard-zh-CN.html`、`portfolio-zh-CN.html` |
| `weekly-status` | 基线模型 + 执行快照：周报、里程碑/Q-gate 证据检查、风险/待决/KPI 更新。 | `sap-artifacts/projects/<CODE>/weekly/<id>/<CODE>-weekly-<id>-zh-CN.{html,md,json}` |
| `project-actuals` | 基线模型 + 实际快照：基线/实际进度对比、延迟天数、里程碑偏差、KPI 更新；未上报不计 0%。 | `sap-artifacts/projects/<CODE>/actuals/<id>/<CODE>-actuals-<id>-zh-CN.{html,md,json}` |
| `cutover-readiness` | 切换任务/依赖/演练/回滚/审批只读门禁；区分阻断与关注，输出 `ready`；缺数据不视为就绪。 | `sap-artifacts/cutover/<id>/<id>-cutover-readiness-zh-CN.{html,md,json}` |
| `sap-consult` | 34 条内置中文模块知识（MM/SD/FI/CO/WM + 跨模块流程）确定性检索与带引用简报。 | `sap-artifacts/consult/<id>/<id>-brief-zh-CN.{html,md,json}` |
| `abap-review` | 单份 ABAP 源码 11 条文本启发式审查（命名、SELECT、硬编码、sy-subrc、权限检查、循环 DB 等）。 | `sap-artifacts/abap/reviews/AR-<id>/AR-<id>-review-zh-CN.{html,md,json}` |
| `abap-compare` | 2–5 个 ABAP 版本按对象对齐做行级 diff/hunk、独有/缺失对象与 12 条文本信号新增/移除对比。 | `sap-artifacts/abap/compare/<id>/<id>-abap-compare-zh-CN.{html,md,json}` |
| `cbo-inventory` | 客户对象包盘点：类型/包计数、复用入度、Top 可复用、未引用/孤岛、重复描述与近似名称线索。 | `sap-artifacts/cbo/<id>/<id>-cbo-inventory-zh-CN.{html,md,json}` |
| `cbo-relation-map` | 节点/边关系快照：stated/inferred 来源、业务枢纽、连通分组、孤立点、影响面与内联 SVG 关系图。 | `sap-artifacts/cbo/<id>/<id>-cbo-relation-map-zh-CN.{html,md,json}` |
| `role-matrix` | 角色/T-code F/C/D 矩阵、用户分配、授权对象与角色内/用户级 SoD 冲突线索。 | `sap-artifacts/roles/<id>/<id>-role-matrix-zh-CN.{html,md,json}` |
| `ops-report` | 1–31 天周期运维事件汇总与环比：转储/失败作业/更新错误/错误 IDoc、传输重合线索；未读取不当 0。 | `sap-artifacts/ops/OPS-<id>/OPS-<id>-ops-report-zh-CN.{html,md,json}` |
| `sap-transport-check` | 候选传输请求导入前只读检查：未释放任务/本地包/未激活/重复对象/依赖/目标覆盖与回滚风险。 | `sap-artifacts/transport/checks/TR-<id>/TR-<id>-transport-check-zh-CN.{html,md,json}` |
| `sap-diagnose` | dump/失败作业/错误 IDoc：事件事实、根因候选、源码上下文、变更线索与下一步验证。 | `sap-artifacts/diagnose/DG-<id>/DG-<id>-diagnose-zh-CN.{html,md,json}` |

### M2 文档、设计与测试场景（8 个，只读离线）

| 技能 | 当前能力 | 产物 |
|---|---|---|
| `abap-to-spec` | ABAP 源码快照的行号级启发式规格观察：程序头/选择屏幕/字段/数据库表访问/步骤/权限/消息/依赖/增强/硬编码与 ASSUMPTIONS、缺口。 | `sap-artifacts/spec/<id>/<id>-abap-spec-zh-CN.{html,md,json}` |
| `abap-to-manual` | 面向最终用户的操作事实快照渲染最终用户手册：前置/角色/字段/编号步骤/预期输出/消息/注意事项/联系人；未提供显式标注、不补造。 | `sap-artifacts/manual/<id>/<id>-manual-zh-CN.{html,md,json}` |
| `interface-spec` | 接口字段、方向、映射、固定值/转换说明快照：目标/必填/源覆盖率、必填未映射阻断、类型族/长度启发式风险、未解决项与假设。 | `sap-artifacts/interfaces/<id>/<id>-interface-spec-zh-CN.{html,md,json}` |
| `config-doc` | 配置活动/项/表行/客户变更/基线快照：只展示声明为已读取的数据，`unavailable`/`notProvided` 单列缺口；含核验步骤。 | `sap-artifacts/config/<id>/<id>-config-doc-zh-CN.{html,md,json}` |
| `process-map` | L1–L4 流程层级、负责人/系统/CBO、fit/partial/gap/notAssessed、顺序边与 Gap 处置；内联 SVG 层级图与流程图；未评估不计为 fit。 | `sap-artifacts/process/<id>/<id>-process-map-zh-CN.{html,md,json}` |
| `uat-scenarios` | UAT/SIT 场景与步骤结果快照：场景归并、已执行/全量双口径通过率（notRun 不计通过）、缺陷台账、阻断与未执行；导出 RFC4180 CSV 并防公式注入。 | `sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.{html,md,json,csv}`、`<id>-uat-defects-zh-CN.csv` |
| `smartform-preview` | SmartForm 打印布局 JSON 快照 → 逐页内联 SVG 离线预览：文本/字段/表格/线/框、字段替换、页边距、越界/缺数/溢出告警。 | `sap-artifacts/forms/preview/<id>/<id>-smartform-preview-zh-CN.{html,md,json}` |
| `adobe-preview` | Adobe 表单布局 JSON 快照 → 逐页内联 SVG 离线预览与相同告警/字段占位；共用布局引擎、不同场景文案与产物。 | `sap-artifacts/forms/preview/<id>/<id>-adobe-preview-zh-CN.{html,md,json}` |

### M3–M4 构建、测试、表单与业务助手（6 个，离线/只读 + 安全门禁）

| 技能 | 当前能力 | 产物 |
|---|---|---|
| `abap-build` | 结构化构建计划快照 → 离线生成 ABAP `report`/`class` 源码草稿（选择屏幕、SELECT、AUTHORITY-CHECK、有限步骤、消息）；`update-program` 整文件重建并输出 unified diff/patch 与 `UPDATE_REBUILDS_SOURCE` 警告。**不写 SAP**，`--apply` 等拒绝。 | `sap-artifacts/builds/abap/<id>/<id>-abap-build-zh-CN.{html,md,json}`、`<id>-<OBJECT>.abap`（更新变化时 `.abap.patch`） |
| `abap-test` | 测试用例/执行结果/缺陷快照 → 用例通过率（已执行/全量口径）、notRun/阻塞不计通过、类型/优先级覆盖、证据政策、阻断与未关闭缺陷；**不执行 SAP 测试、不写回**。 | `sap-artifacts/test/abap/<id>/<id>-abap-test-zh-CN.{html,md,json}` |
| `smartform-build` | 布局快照 + 可选构建元数据 → 离线 SmartForm 构建规格/构造映射（窗口文本/字段文本/表/线/框）、字段与表格统计、前置条件/验收清单/风险。**不生成可导入 SmartForm 源码/XML、不创建/激活/打印**。 | `sap-artifacts/forms/build/<id>/<id>-smartform-build-zh-CN.{html,md,json}` |
| `smartform-to-adobe` | 布局快照 → 逐元素 SmartForm→Adobe 映射计划、等价/需人工确认/缺口、人工步骤与启发式工作量。**不执行转换、不调用 ADS、不产出 Adobe 表单或 PDF**。 | `sap-artifacts/forms/convert/<id>/<id>-smartform-to-adobe-zh-CN.{html,md,json}` |
| `adobe-build` | **实验/未来槽（非基线承诺）**：布局快照 → Adobe 表单构建可行性/离线规格草案、缺失能力（表单设计器/渲染器/写入 API/ADS/SAP 连接器）、前置条件与未来写入门禁。**不生成可部署表单、不调用 ADS**。 | `sap-artifacts/forms/build/<id>/<id>-adobe-build-zh-CN.{html,md,json}` |
| `business-assist` | 显式业务快照只读预检：`order-delivery`（未交/库存候选/缺口与待发货）、`purchase-fulfillment`（未收/已收未开票/逾期）、`document-impact`（订单→交货/发票链或物料汇总）、`action-plan`（`requestedActions` → 前置/权限/审批/回滚/读回/未验证项）。**不连接 SAP、不执行业务动作**，`--execute` 拒绝。 | `sap-artifacts/business/<id>/<id>-business-assist-zh-CN.{html,md,json}` |

所有报告为自包含离线中文 HTML，并写 Markdown/JSON（UAT 另写 CSV、abap-build 另写源码与 diff）；每次成功在 `.sap-workbench/runs/<runId>/` 写 `run.json` 与 `evidence.jsonl`。合成快照（`meta.synthetic: true`）显示合成声明；真实导出为 `false`。

## 输入与知识来源

- 所有新技能只读显式 `--snapshot <file.json>` 的本地 JSON；项目须先由 `sap-setup init` 初始化。快照来自人工、团队或宿主整理，脚本不连接 SAP、不访问网络、不改写快照/输入。
- M1 原有技能继续消费项目模型/内置知识或显式快照；SAP 语义能力注册表保留 14 个只读能力，不包含写入、ADS、业务执行或凭据能力。
- `sap-consult` 继续只检索 `.agents/sap/knowledge/modules/` 的 34 条内置中文知识，不联网、不查 SAP Help。
- 缺失、未读取、未上报、未核实、未提供均保留原状，不按 0/完成/通过/就绪/安全处理；表单字段缺失显示 `{field}` 占位并告警；业务预检缺库存/未交等保留缺口。
- **技能脚本没有内置实机写连接器**：`abap-build`/`smartform-build`/`adobe-build` 的 `--apply` 等与 `business-assist --execute` 仍被拒绝。v0.6 的实机验证由宿主外部 `abap` CLI 2.9.0 在用户明确要求后、绑定 `test` 工作区并只操作 `$TMP` 专用对象完成，已验证 ABAP 源对象的 create/push/语法/ABAP Unit/classrun/run-report/更新/激活版读回；步骤与安全性见 [docs/abap-cli-live-testing.md](docs/abap-cli-live-testing.md)。未来若把实机写入内置到技能脚本，仍须逐次“预览精确目标/差异 → 明确确认 → 执行 → 真实读回 → 证据”。

## 当前明确边界与未实现

- **M2**：全部 8 个文档/场景/预览技能已交付离线快照版本；不做实时 SAP 读取，不生成官方标准文档或正式签核。
- **M3/M4**：离线构建工件/计划、测试结果汇总、表单构建规格/映射/未来可行性槽与业务只读预检/动作计划预览均已交付；**ABAP 源对象的 create/push/更新/语法/ABAP Unit/classrun/run-report/读回**已通过外部 abap CLI 在 `test` profile、`$TMP` 专用对象上实机验证（见 [实机记录](docs/abap-cli-live-testing.md)）。仍未实现：技能脚本内置实机写入路径、传输创建/释放/导入、ATC/SLIN（本次 ATC 因无 variant 记录 gap）、真实 SmartForm 创建/打印、ADS 转换、Adobe 表单部署、业务过账/收货/发货/开票/清账/主数据写入。
- 未交付页面内编辑、导入导出 XLSX/PDF、多语言（仅 `zh-CN`）、实时 SAP 看板或外部数据接入；没有安装连接器或接收凭据的流程。
- 知识包仅 MM/SD/FI/CO/WM 与跨模块流程 34 条；PP/QM/PM/PS/EWM/TM/LE/HCM/BW/Ariba/TR/BC 无详细包。
- 全部结果是快照 + 确定性规则线索：离线生成的 ABAP 草稿/差异/信号不做真实语法/DDIC 校验与 ATC（实机验证需按 [实机记录](docs/abap-cli-live-testing.md) 由外部 CLI 执行并 `pull --active` 读回）；接口类型族/长度是启发式；配置/流程/UAT/表单映射/业务预检需人工复核；`abap-test` 技能汇总快照，不自行执行测试（实机 ABAP Unit 仅由外部 CLI 在本次验证中运行）；离线 `abap-build` 输出不代表已激活或可上线。

## 快速开始

前置：Node.js ≥ 20；支持项目 `.agents/skills/` 的 AI 开发工具；无外部 npm 依赖。把 `.agents/` 复制到 SAP 项目根目录（或 `~/.agents/`），不要只复制单个技能目录。

常用对话：
- “准备 SAP 环境并记录本机能力” → `sap-setup`；基线/周报/实际看板/切换就绪 → `project-dashboard` / `weekly-status` / `project-actuals` / `cutover-readiness`
- “把这段 ABAP 源码整理成带行号的规格/用户手册” → `abap-to-spec` / `abap-to-manual`
- “写采购订单同步接口规格/配置文档/采购流程地图” → `interface-spec` / `config-doc` / `process-map`
- “生成 UAT 报告并导出步骤 CSV” → `uat-scenarios`；预览 SmartForm/Adobe 打印版式 → `smartform-preview` / `adobe-preview`
- “离线生成 ABAP 报表草稿/看变更 diff” → `abap-build`；“汇总 ABAP 测试结果” → `abap-test`
- “规划 SmartForm 构建/映射到 Adobe/评估 Adobe 构建可行性” → `smartform-build` / `smartform-to-adobe` / `adobe-build`
- “看这张销售订单能否交付/采购订单到货与发票状态/单据影响/生成动作计划” → `business-assist`

## 手工运行

```bash
# 先初始化一次项目（项目根内 .agents）
node .agents/skills/sap-setup/scripts/sap-setup.mjs init --answers <setup-answers.json>

# M1 原有命令（节选，完整见各 SKILL.md）
node .agents/skills/project-dashboard/scripts/project.mjs init --answers <project-answers.json>
node .agents/skills/weekly-status/scripts/weekly-status.mjs --project <CODE> --snapshot <execution.json>
node .agents/skills/project-actuals/scripts/project-actuals.mjs --project <CODE> --snapshot <actuals.json>
node .agents/skills/cutover-readiness/scripts/cutover-readiness.mjs --snapshot <cutover.json>
node .agents/skills/sap-consult/scripts/sap-consult.mjs --question "<模块知识问题>" --top 5

# M2 文档/设计/场景/预览
node .agents/skills/abap-to-spec/scripts/abap-to-spec.mjs --snapshot inputs/program-source.json
node .agents/skills/abap-to-manual/scripts/abap-to-manual.mjs --snapshot inputs/manual-facts.json
node .agents/skills/interface-spec/scripts/interface-spec.mjs --snapshot inputs/interface.json
node .agents/skills/config-doc/scripts/config-doc.mjs --snapshot inputs/config.json
node .agents/skills/process-map/scripts/process-map.mjs --snapshot inputs/process.json
node .agents/skills/uat-scenarios/scripts/uat-scenarios.mjs --snapshot inputs/uat.json
node .agents/skills/smartform-preview/scripts/smartform-preview.mjs --snapshot inputs/layout-smartform-preview.json
node .agents/skills/adobe-preview/scripts/adobe-preview.mjs --snapshot inputs/layout-adobe-preview.json

# M3–M4 离线/只读（--apply/--execute 会被拒绝，不写 SAP）
node .agents/skills/abap-build/scripts/abap-build.mjs --snapshot inputs/build-plan-create.json
node .agents/skills/abap-test/scripts/abap-test.mjs --snapshot inputs/abap-test.json
node .agents/skills/smartform-build/scripts/smartform-build.mjs --snapshot inputs/layout-build.json
node .agents/skills/smartform-to-adobe/scripts/smartform-to-adobe.mjs --snapshot inputs/layout-convert.json
node .agents/skills/adobe-build/scripts/adobe-build.mjs --snapshot inputs/layout-adobe-build.json
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot inputs/business.json --intent order-delivery --doc SO-1000
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot inputs/business.json --intent purchase-fulfillment --doc PO-2000
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot inputs/business.json --intent document-impact --doc SO-1000
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot inputs/business.json --intent action-plan
```

可选 `--id <ID>`、`--root <dir>` 等按各 `SKILL.md`；各快照 schema、规则、错误码与边界以 **28 个 `SKILL.md`** 为准。

## 目录

```text
.agents/
├── skills/                     # 28 个技能（M1 14 + M2 8 + M3/M4 6）
└── sap/
    ├── agent/AGENT.md          # 唯一主 Agent 行为契约（v0.6）
    ├── protocol/               # 路由、证据、确认边界
    ├── capabilities/           # 14 个只读语义能力 registry + 绑定 Schema（无写入能力）
    ├── connectors/             # 声明式连接器卡片（只读模板、file-snapshot 说明）
    ├── knowledge/modules/      # 34 条中文模块知识包：MM/SD/FI/CO/WM/CROSS
    ├── authoring/              # zh-CN 语言包与术语/文风（JSON/YAML）
    └── toolkit/lib/            # 零依赖工具库：YAML、证据、模型、渲染、SVG、文档/流程/UAT/表单/构建/业务规则
docs/architecture.md             # 架构、数据流、技能规则与路线
tests/                           # 151 项 Node 内建测试（21 个测试文件）
```

## 开发与验证

```bash
npm test
```

测试只依赖 Node.js 内置模块与临时夹具，不访问 SAP 或网络；当前 **151 项全部通过**（新增技能测试 85 项；既有回归、语言包与 28 技能契约全部通过）。架构与规则见 [docs/architecture.md](docs/architecture.md)。

**实机验证（可选，需用户明确要求）**：宿主提供 `abap` CLI 时，可在隔离工作区用 `abap init --profile test --yes` 绑定 test（CLI 2.9.0 无 `profile use` 子命令）并验证 `abap-build` 生成物的 create/push/syntax/ABAP Unit/run-report/readback；已实机发现并修复 SELECT 对应字段映射和 report 参数默认值问题。步骤与边界见 [docs/abap-cli-live-testing.md](docs/abap-cli-live-testing.md)；技能脚本仍不连接 SAP、`--apply`/`--execute` 仍拒绝，实机命令由主 Agent 逐次确认后执行。
