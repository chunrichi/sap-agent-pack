# SAP Agent Pack（0.5.0 · M1 只读闭环完成）

让支持 `.agents/skills` 的 AI 开发工具变成可用的 SAP 项目实施助手：**同一套 Skills + 宿主自带的同一个主 Agent + 连接器无关的语义能力、知识包与快照**，默认交付简体中文。

> v0.5 补齐 M1 剩余只读能力：新增 **CBO 盘点与关系图、角色/授权矩阵与 SoD 线索、ABAP 版本/实现对比、基线/实际融合看板、切换就绪检查**，共 **14 个只读技能** 覆盖环境/计划/周报/实际看板/切换/咨询/审查/对比/CBO/角色/运维/传输/诊断。所有脚本只消费快照、模型、知识包或导出数据；不连接 SAP、不写 SAP、不收凭据、不替代审批或正式审计。

## 已交付技能（14 个）

| 技能 | 当前能力 | 产物 |
|---|---|---|
| `sap-setup` | 初始化/检查项目配置、探测当前宿主可见能力并记录绑定、生成中文能力报告。不安装连接器、不写 SAP。 | `.sap-workbench/project.yaml`、`.sap-workbench/local/bindings.yaml`、`sap-artifacts/setup/capability-report.{md,json}` |
| `project-dashboard` | 按五种项目类型（实施、转换、推广、AMS 发布、小型任务）生成中文基线计划（团队/WBS/里程碑/WRICEF/风险/待决/KPI），校验并渲染离线基线看板与组合页。 | `sap-artifacts/projects/<CODE>/<CODE>-project.json`、`<CODE>-dashboard-zh-CN.html`、`projects/portfolio-zh-CN.html` |
| `weekly-status` | 基线模型 + 执行快照：任务实际上报状态/预测、里程碑、Q-gate 验收标准证据、风险/待决/KPI 的周期更新；给出红色/关注原因。未上报/未核实不按完成或通过。 | `sap-artifacts/projects/<CODE>/weekly/<id>/<CODE>-weekly-<id>-zh-CN.{html,md,json}` |
| `project-actuals` | 基线模型 + 实际快照：基线 vs 实际完成度、进度差/延迟天数、按工作流计划与实际进度条、里程碑偏差、状态分布、需关注任务与 KPI 更新。未上报不计 0%，不改写基线。 | `sap-artifacts/projects/<CODE>/actuals/<id>/<CODE>-actuals-<id>-zh-CN.{html,md,json}` |
| `cutover-readiness` | 切换计划/演练快照只读检查：任务/依赖/负责人/重要度/日期与证据、演练、回滚、Go-No-Go 审批与未决问题；区分红色阻断与关注项，给出 `ready` 布尔。缺失数据不视为就绪。 | `sap-artifacts/cutover/<id>/<id>-cutover-readiness-zh-CN.{html,md,json}` |
| `sap-consult` | 34 条内置中文模块知识（MM/SD/FI/CO/WM + 跨模块流程）确定性检索与引用简报；未命中/未覆盖不编造。 | `sap-artifacts/consult/<id>/<id>-brief-zh-CN.{html,md,json}` |
| `abap-review` | 单份 ABAP 源码快照 11 条只读启发式审查（命名、SELECT、硬编码、sy-subrc、权限检查、循环 DB 等）与证据。 | `sap-artifacts/abap/reviews/AR-<id>/AR-<id>-review-zh-CN.{html,md,json}` |
| `abap-compare` | 2–5 个 ABAP 版本/实现按对象对齐做行级 diff/hunk、对象独有/缺失、12 条文本信号新增/移除对比与逐版本结论矩阵；不判定哪个更安全。 | `sap-artifacts/abap/compare/<id>/<id>-abap-compare-zh-CN.{html,md,json}` |
| `cbo-inventory` | 客户对象包盘点快照：按类型/包计数、复用入度排行/Top 可复用对象、未引用/孤岛候选、重复描述与近似名称线索。 | `sap-artifacts/cbo/<id>/<id>-cbo-inventory-zh-CN.{html,md,json}` |
| `cbo-relation-map` | 节点/边关系快照：stated/inferred 来源、业务枢纽、连通分组、孤立点、邻接与影响面；自包含 HTML 输出内联 SVG 关系图（>30 节点绘制 Top hub 子图并告警）。 | `sap-artifacts/cbo/<id>/<id>-cbo-relation-map-zh-CN.{html,md,json}` |
| `role-matrix` | 角色设计/导出快照：业务/技术角色、T-code F/C/D 矩阵、用户分配与授权对象；按 T-code 规则检查角色内与用户级 SoD 冲突线索，输出红/关注/通过。 | `sap-artifacts/roles/<id>/<id>-role-matrix-zh-CN.{html,md,json}` |
| `ops-report` | 1–31 天周期运维事件汇总与环比：转储/失败作业/更新错误/错误 IDoc，未读取不当 0，可关联同程序传输线索。 | `sap-artifacts/ops/OPS-<id>/OPS-<id>-ops-report-zh-CN.{html,md,json}` |
| `sap-transport-check` | 候选传输请求导入前只读检查：未释放任务/本地包/未激活/跨请求重复对象/未释放依赖/目标覆盖、缺依赖、回滚风险；目标未读取不给“就绪”。 | `sap-artifacts/transport/checks/TR-<id>/TR-<id>-transport-check-zh-CN.{html,md,json}` |
| `sap-diagnose` | dump/失败作业/错误 IDoc 快照：事件事实、按可信度排序的根因候选、源码上下文、近期变更线索与下一步验证。 | `sap-artifacts/diagnose/DG-<id>/DG-<id>-diagnose-zh-CN.{html,md,json}` |

所有报告均为自包含离线中文 HTML，同时写 Markdown 与 JSON；每次运行在 `.sap-workbench/runs/<runId>/` 写入 `run.json`、`evidence.jsonl`，报告记录输入快照 SHA-256、`synthetic`、结论计数与证据；合成快照显示合成声明。

## 输入与知识来源

- 四个 SAP 只读分析技能：`file-snapshot` 绑定从 `.sap-workbench/local/bindings.yaml` 路径读取或显式 `--snapshot`；宿主只读工具/CLI 绑定时由主 Agent 调用并规范化快照。
- `weekly-status` / `project-actuals`：PMO/团队人工上报或项目工具导出的实际数据规范化快照，必须显式 `--snapshot`；不是 SAP 自动遥测。
- `cutover-readiness`、`role-matrix`、`abap-compare`、`cbo-inventory`、`cbo-relation-map`：均显式 `--snapshot`，消费切换计划、角色设计/导出、源码变体、对象包盘点或关系快照；不读取实时系统。
- `sap-consult`：读取 `.agents/sap/knowledge/modules/` 34 条内置中文通用知识条目，词面检索，不联网/不查 SAP Help/不向量检索。
- 合成快照写 `meta.synthetic: true`；真实导出为 `false`；未读取/未上报/未核实/未提供保持原状，不按 0/完成/通过/就绪/安全处理。

## 当前明确未实现（M2–M4 不在 v0.5 范围）

- **M2 交付物**：ABAP→规格/用户手册、接口映射规格、模块配置文档、流程地图/Gap、UAT/SIT 场景集、SmartForm/Adobe 预览/转换等均未实现。
- **M3/M4**：ABAP 新建/修改/激活/测试执行、SmartForm 创建、写入 SAP/传输释放/导入/回滚、角色 PFCG 写入、业务单据助手与自动化动作均未实现；没有连接器实现、不接收凭据。
- 未交付页面内编辑、导入导出、XLSX/PDF 产出、多语言（只 `zh-CN`）；实际数据只以离线快照融合，不做实时看板/实时数据接入。
- 知识包只覆盖 MM/SD/FI/CO/WM 与跨模块流程；PP/QM/PM/PS/EWM/TM/LE/HCM/BW/Ariba/TR/BC 无详细包。
- 所有技能输出是快照 + 确定性规则的只读线索或门禁检查：ABAP/CBO 规则不做 AST/数据流/ATC/SLIN 或全量调用链；角色 SoD 不替代正式审计/真实授权验证；切换 `ready` 不保证上线成功、不替代 Go/No-Go 审批；Q-gate 不是正式签核。

## 快速开始

前置：Node.js ≥ 20，支持项目 `.agents/skills/` 的 AI 开发工具；无外部 npm 依赖。把 `.agents/` 复制到 SAP 项目根目录（或 `~/.agents/`）；不要只复制单个技能目录。

常用对话：
- “准备 SAP 环境：项目代码 RETAIL-S4，模块 MM、FI、SD、CO、WM，业务国家 CN，行业零售” → `sap-setup`
- “按实施模板新建项目基线计划并生成看板” → `project-dashboard`
- “生成本周项目周报并检查 Q-gate 证据” / “生成基线 vs 实际融合看板” / “检查切换是否就绪” → `weekly-status` / `project-actuals` / `cutover-readiness`
- “解释采购收货后发票校验差异怎么排查” → `sap-consult`
- “对比旧版与新版 ABAP 程序差异和风险信号” / “审查这段 ABAP” → `abap-compare` / `abap-review`
- “盘点这个客户对象包并画关系图” / “评审角色权限矩阵与 SoD” → `cbo-inventory` / `cbo-relation-map` / `role-matrix`
- “汇总本周运维并对比上周” / “检查这个传输能不能导入” / “分析这个 dump/失败作业” → `ops-report` / `sap-transport-check` / `sap-diagnose`

### 手工运行（与技能相同的工具脚本）

```bash
# 项目根目录；工具包位于 <项目>/.agents
node .agents/skills/sap-setup/scripts/sap-setup.mjs init --answers <setup-answers.json>
node .agents/skills/sap-setup/scripts/sap-setup.mjs record --input <probe.json>
node .agents/skills/sap-setup/scripts/sap-setup.mjs check

node .agents/skills/project-dashboard/scripts/project.mjs init --answers <project-answers.json>
node .agents/skills/project-dashboard/scripts/project.mjs build --project <CODE>
node .agents/skills/project-dashboard/scripts/project.mjs check --project <CODE>
node .agents/skills/project-dashboard/scripts/project.mjs portfolio

node .agents/skills/weekly-status/scripts/weekly-status.mjs --project <CODE> --snapshot <execution.json>
node .agents/skills/project-actuals/scripts/project-actuals.mjs --project <CODE> --snapshot <actuals.json>
node .agents/skills/cutover-readiness/scripts/cutover-readiness.mjs --snapshot <cutover.json>
node .agents/skills/sap-consult/scripts/sap-consult.mjs --question "<模块知识问题>" --top 5

node .agents/skills/abap-review/scripts/abap-review.mjs --snapshot <source-snapshot.json>
node .agents/skills/abap-compare/scripts/abap-compare.mjs --snapshot <compare.json>
node .agents/skills/cbo-inventory/scripts/cbo-inventory.mjs --snapshot <inventory.json>
node .agents/skills/cbo-relation-map/scripts/cbo-relation-map.mjs --snapshot <graph.json>
node .agents/skills/role-matrix/scripts/role-matrix.mjs --snapshot <roles.json>
node .agents/skills/ops-report/scripts/ops-report.mjs --snapshot <ops-snapshot.json>
node .agents/skills/sap-transport-check/scripts/sap-transport-check.mjs --snapshot <transport-snapshot.json>
node .agents/skills/sap-diagnose/scripts/sap-diagnose.mjs --snapshot <event-snapshot.json>
```

可选 `--id <ID>`、`--root <dir>` 等按各 `SKILL.md`；快照格式、规则、错误码与交付边界以 14 个 `SKILL.md` 为准。

## 目录

```text
.agents/
├── skills/                     # 14 个只读技能（见上表）
└── sap/
    ├── agent/AGENT.md          # 唯一主 Agent 行为契约（v0.5）
    ├── protocol/               # 路由、证据、确认边界（README/架构链接）
    ├── capabilities/           # 14 个只读语义能力 registry + 绑定 Schema
    ├── connectors/             # 声明式连接器卡片（宿主工具模板、file-snapshot 说明）
    ├── knowledge/modules/      # 34 条中文模块知识包：MM/SD/FI/CO/WM/CROSS
    ├── authoring/              # zh-CN 语言包（setup/projectDashboard/reports/weeklyStatus/consult/cbo/roleMatrix/abapCompare/projectActuals/cutoverReadiness 等）与术语/文风
    └── toolkit/lib/            # 无依赖工具库：YAML、证据、模型、渲染、周报、知识检索、CBO、角色、对比、看板、切换、四类分析
docs/architecture.md             # 架构、快照/知识流、规则与路线
tests/                           # 66 项 Node 内建测试，含所有新技能与契约/语言回归
```

## 开发与验证

```bash
npm test
```

测试只依赖 Node.js 内置模块与临时夹具，不访问 SAP 或网络；当前 **66 项全部通过**。架构、规则口径与路线见 [docs/architecture.md](docs/architecture.md)。
