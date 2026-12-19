# SAP Agent Pack（0.3.0 · 项目周报与 Q-gate 只读检查）

让支持 `.agents/skills` 的 AI 开发工具变成可用的 SAP 项目实施助手：**同一套 Skills + 宿主自带的同一个主 Agent + 连接器无关的语义能力与快照**，默认交付简体中文。

> v0.3 在 v0.2（审查/运维/传输/诊断）之上交付 M1 的第二个只读增量：**`weekly-status`**——基于项目基线与执行快照生成中文项目周报，并做里程碑/Q-gate 验收标准证据检查。只读消费快照，不连接或修改 SAP，不改写基线模型/看板。

## 已交付技能（7 个）

| 技能 | 当前能力 | 产物 |
|---|---|---|
| `sap-setup` | 初始化/检查项目配置、检查当前宿主可见能力并记录绑定、生成中文能力报告。不安装连接器、不写 SAP。 | `.sap-workbench/project.yaml`、`.sap-workbench/local/bindings.yaml`、`sap-artifacts/setup/capability-report.md/.json` |
| `project-dashboard` | 按五种项目类型（实施、转换、推广、AMS 发布、小型任务）生成中文基线计划（团队/WBS/里程碑/WRICEF/风险/待决/KPI），校验并渲染离线看板与组合页。 | `sap-artifacts/projects/<CODE>/<CODE>-project.json`、`<CODE>-dashboard-zh-CN.html`、`projects/portfolio-zh-CN.html` |
| `weekly-status` | 基于 `project-dashboard` 模型与本期执行快照生成周报：叶子任务实际上报状态/预测完成、里程碑预测与实际、Q-gate 验收标准通过/未通过/未核实证据，风险/待决/手动 KPI 更新；按确定性规则给出红色/关注原因。未上报任务与未提供检查不按完成/通过处理。 | `sap-artifacts/projects/<CODE>/weekly/<id>/<CODE>-weekly-<id>-zh-CN.{html,md,json}` |
| `abap-review` | 对 ABAP 源码快照做 11 条只读启发式规则审查（命名、SELECT、硬编码、sy-subrc、权限检查、循环 DB 等），列出证据与建议。 | `sap-artifacts/abap/reviews/AR-<id>/AR-<id>-review-zh-CN.{html,md,json}` |
| `ops-report` | 按 1–31 天周期聚合转储/失败作业/更新错误/错误 IDoc 并与上一周期对比；未读取严格不当 0；提示与同程序转储重合的传输变更。 | `sap-artifacts/ops/OPS-<id>/OPS-<id>-ops-report-zh-CN.{html,md,json}` |
| `sap-transport-check` | 对候选传输请求做导入前只读检查：未释放任务、本地包、未激活、开放请求间重复对象、未释放依赖、目标覆盖/缺依赖/回滚；目标未读取时不会给“就绪”。 | `sap-artifacts/transport/checks/TR-<id>/TR-<id>-transport-check-zh-CN.{html,md,json}` |
| `sap-diagnose` | 对 dump、失败作业或错误 IDoc 快照给出事件事实、按可信度排序的根因候选、源码上下文与近期变更线索及下一步验证。 | `sap-artifacts/diagnose/DG-<id>/DG-<id>-diagnose-zh-CN.{html,md,json}` |

所有报告均为自包含离线中文 HTML，同时写 Markdown 与 JSON 规范模型；每次脚本运行在 `.sap-workbench/runs/<runId>/` 留下 `run.json`、`evidence.jsonl`，报告记录快照 SHA-256 与是否为合成样例。

## 快照工作方式

技能脚本只消费各 `SKILL.md` 规定的规范化 JSON 快照，不直接连 SAP：

- 四个 SAP 只读分析技能：绑定为 `file-snapshot` 时从 `.sap-workbench/local/bindings.yaml` 的绑定 `path` 读取（或显式 `--snapshot <file>`）；宿主只读工具/CLI 绑定时由主 Agent 调用并把结果整理成快照。
- `weekly-status`：执行快照由 PMO/团队人工整理或从项目工具导出后规范化，必须显式 `--snapshot <file>`；它不是 SAP 自动遥测，脚本不会自动填数。
- 未绑定/不可用时仅分析用户提供的导出快照，并明确说明来源；合成数据必须写 `meta.synthetic: true`，报告会显示醒目声明；未上报/未核实不计为 0% 或通过。

## 当前明确未实现（不要当成已可用）

- `weekly-status` 仅输出独立周报，**不改写基线模型或基线看板**，也不支持页面内编辑/导入导出或修改已有项目模型；不会自动从 SAP 读取任务进度、里程碑、文档或审批状态。
- 切换就绪/演练/runbook 尚未实现；`project-dashboard` 的基线看板本身仍不读 SAP 实际数据。
- M1 其余未交付：模块知识咨询问答、ABAP 双版本对比、CBO 对象盘点与关系图、角色/权限矩阵。
- 后续阶段尚未开始：规格/手册/流程/接口/配置文档、UAT、表单构建、ABAP 构建与测试工件、业务单据助手等。
- 没有独立产品 CLI；没有内置 MCP 服务器或实时连接器实现；不接收凭据；没有中文以外语言或双语伴随版本。
- 所有审查/诊断/传输/周报结论均为输入快照与确定性规则的结果；不是实时验证、正式签核或审批，Q-gate“已通过”只基于快照证据字段。

## 快速开始

前置：Node.js ≥ 20，以及能发现项目 `.agents/skills/` 的 AI 开发工具。无外部 npm 依赖，复制即用。

1. 把本仓库的 `.agents/` 复制到 SAP 项目根目录（或 `~/.agents/` 个人使用）；不要只复制单个技能目录，工具库与语言包在 `.agents/sap/`。
2. 对话：“准备 SAP 环境：项目代码 RETAIL-S4，名称…，模块 MM、FI、SD，业务国家 CN，行业零售”。`sap-setup` 写入配置并如实报告能力状态。
3. 建基线：“按实施模板新建项目计划并生成看板”，提供日期、团队、WRICEF、风险、待决事项与 KPI。
4. 生成周报：“生成本周项目周报并检查 Q-gate 通过情况”，提供执行快照（实际任务进度、里程碑预测/实际、验收标准证据、风险/待决/KPI 更新），或按 `weekly-status/SKILL.md` 整理为 JSON。
5. 或提供只读导出快照，要求“审查 ABAP 源码”“汇总本周运维事件并与上周对比”“检查传输请求能否导入”“诊断 dump/失败作业/IDoc”。
6. 打开 `sap-artifacts/` 下对应报告 HTML/JSON 与运行记录复核。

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
node .agents/skills/abap-review/scripts/abap-review.mjs --snapshot <source-snapshot.json>
node .agents/skills/ops-report/scripts/ops-report.mjs --snapshot <ops-snapshot.json>
node .agents/skills/sap-transport-check/scripts/sap-transport-check.mjs --snapshot <transport-snapshot.json>
node .agents/skills/sap-diagnose/scripts/sap-diagnose.mjs --snapshot <event-snapshot.json>
```

快照格式、规则、失败错误码与交付要求以七个 `SKILL.md` 为准。脚本只用 Node.js 内置模块 + `yaml.mjs`，不需要 `npm install`。

## 目录

```text
.agents/
├── skills/
│   ├── sap-setup/            # 环境初始化与能力绑定
│   ├── project-dashboard/    # Prepare 基线计划/看板 + 模板
│   ├── weekly-status/        # 执行周报与 Q-gate 只读检查
│   ├── abap-review/          # ABAP 源码只读审查
│   ├── ops-report/           # 运维事件聚合对比
│   ├── sap-transport-check/  # 传输导入前只读检查
│   └── sap-diagnose/         # 事件诊断与根因候选
└── sap/
    ├── agent/AGENT.md        # 唯一主 Agent 行为契约（v0.3）
    ├── protocol/             # 路由、证据、确认边界
    ├── capabilities/         # 14 个只读语义能力 registry + 绑定 Schema
    ├── connectors/           # 声明式卡片（宿主工具模板、file-snapshot 说明）
    ├── authoring/            # zh-CN 语言包/规则文案、术语表、中文写作规范
    ├── knowledge/            # 领域知识入口（后续阶段增量）
    └── toolkit/lib/          # 无外部依赖工具库：YAML、证据、模型、报告渲染、周报、四类分析
docs/architecture.md          # 当前架构、快照流与路线边界
tests/                        # Node 内建测试：YAML、模型、CLI、周报、只读分析、语言与契约
```

## 开发与验证

```bash
npm test
```

测试只依赖 Node.js 内置模块与临时夹具，不访问 SAP 或网络。当前为 29 项测试（含周报聚合/Q-gate 红与关注规则/未上报语义/基线不改写/输入校验，以及 v0.2 回归）。架构与后续边界见 [docs/architecture.md](docs/architecture.md)。
