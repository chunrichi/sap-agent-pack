# SAP Agent Pack（阶段一 · 0.1.0）

让支持 `.agents/skills` 的 AI 开发工具变成可用的 SAP 项目实施助手：**同一套 Skills + 宿主自带的同一个主 Agent + 可变的能力来源**，默认交付简体中文。

> 当前是**阶段一（Prepare / 项目准备）基线版本**，只交付环境准备与项目启动所需的两个技能及基础设施；完整蓝图按阶段增量实现，尚未交付的领域不会伪装成可用。

## 现在能用什么

| 技能 | 当前 v0.1 能力 | 产物 |
|---|---|---|
| `sap-setup` | 初始化/检查项目配置（语言、业务国家、行业、模块、产物目录）；检查当前宿主可见能力；记录本机绑定并生成中文能力报告。不安装连接器、不写 SAP。 | `.sap-workbench/project.yaml`、`.sap-workbench/local/bindings.yaml`、`sap-artifacts/setup/capability-report.md/.json` |
| `project-dashboard` | 按项目类型（实施、S/4 转换、推广、AMS 发布、小型任务）生成中文基线计划：团队、工作流、WBS、里程碑、WRICEF、风险与待决事项；渲染离线项目看板与项目组合页。 | `sap-artifacts/projects/<CODE>/<CODE>-project.json`、`<CODE>-dashboard-zh-CN.html`、`projects/portfolio-zh-CN.html` |

**当前明确未实现**：读取 SAP 实际数据；周报/Q-gate 检查；切换就绪/演练/runbook；页面内编辑与已有项目修改；中文以外语言与双语伴随；以及其他领域的技能（咨询诊断、ABAP 审查/构建/测试、规格/手册、流程/接口/配置文档、UAT、角色、传输、运维、表单、业务助手等）。

## 快速开始

前置：Node.js ≥ 20，以及一个自动发现项目 `.agents/skills/` 的 AI 开发工具（本阶段以 `.agents` 标准为入口）。

1. 把本仓库的 `.agents/` 目录复制到你的 SAP 项目根目录（团队共享）或 `~/.agents/`（个人使用）；不要只复制单个技能目录，工具库与语言包在 `.agents/sap/`。
2. 在项目根目录用开发工具对话：例如“**准备 SAP 环境**：项目代码 RETAIL-S4，名称……，模块 MM、SD、FI，业务国家 CN，行业零售”。
   - 若未配置 SAP 连接器，`sap-setup` 会完成本地配置并如实生成“能力不可用”的报告；这是预期行为。
3. 继续对话：“**按项目实施模板新建项目计划并生成看板**”，并提供开始/上线日期、团队与初始 WRICEF/风险。
4. 打开生成的 `<artifactsDir>/projects/<CODE>/<CODE>-dashboard-zh-CN.html` 与 `projects/portfolio-zh-CN.html` 查看。每次脚本动作都会在 `.sap-workbench/runs/<run-id>/` 留下 `run.json` 与 `evidence.jsonl`。

### 手工运行（与技能相同的工具脚本）

```bash
# 在尚未初始化的项目根目录（工具包位于 <项目>/.agents，或把下面路径指向本仓库 .agents）
node .agents/skills/sap-setup/scripts/sap-setup.mjs init --answers <setup-answers.json>
node .agents/skills/sap-setup/scripts/sap-setup.mjs record --input <probe-results.json>
node .agents/skills/sap-setup/scripts/sap-setup.mjs check

node .agents/skills/project-dashboard/scripts/project.mjs init --answers <project-answers.json>
node .agents/skills/project-dashboard/scripts/project.mjs build --project <CODE>
node .agents/skills/project-dashboard/scripts/project.mjs check --project <CODE>
node .agents/skills/project-dashboard/scripts/project.mjs portfolio
```

完整参数、输入字段与失败处理以两个 `SKILL.md` 为准；脚本只使用 Node.js 内置模块 + 本包自带的 `yaml.mjs` 子集解析器，不需要 `npm install`。

## 目录

```text
.agents/
├── skills/
│   ├── sap-setup/            # SKILL.md + skill.yaml + scripts/
│   └── project-dashboard/    # SKILL.md + skill.yaml + scripts/ + assets/templates/zh-CN.yaml
└── sap/
    ├── agent/AGENT.md        # 唯一主 Agent 行为契约
    ├── protocol/             # 路由、证据、确认边界
    ├── capabilities/         # registry.yaml + schemas/binding.schema.json
    ├── connectors/           # 声明式连接器卡片模板（不含实现与凭据）
    ├── authoring/            # zh-CN 语言包、术语表、中文写作规范
    ├── knowledge/            # 领域知识入口（后续阶段增量）
    └── toolkit/              # 无外部依赖的确定性工具库
docs/architecture.md          # 当前实现的架构与分阶段说明
tests/                        # Node 内置测试：YAML、模型、渲染、CLI、技能契约
```

## 开发与验证

```bash
npm test
```

测试只依赖 Node.js 内置模块，使用临时目录与测试夹具，不需要 SAP 或网络。架构与阶段边界见 [docs/architecture.md](docs/architecture.md)。
