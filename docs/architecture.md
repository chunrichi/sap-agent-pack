# 当前架构与阶段边界（v0.1）

## 设计要点

1. **文件包，不是运行时**：发布物是可复制到项目 `.agents/` 的技能、协议、语言包、知识、模板与确定性工具库；任务执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：遵循 Agent Skills 的通用约定（`SKILL.md` + `name`/`description` frontmatter）。不依赖 Claude 专属插件、hooks、斜杠命令或某个 MCP 产品的工具名。
3. **语义能力与连接器解耦**：技能需要 SAP 动作时引用 `capabilities/registry.yaml` 的语义能力；实际工具/命令来自本机绑定。本阶段注册表只有 `sap.session.describe`，无 SAP 连接时如实记录不可用；不实现 MCP 服务器、不保存凭据。
4. **默认简体中文**：UI/报告文案、模板、错误提示来自 `authoring/lang/zh-CN/`；SAP 标识符保持原文。语言包机制不绑定其他语言，当前只交付 `zh-CN`。
5. **模型先行、页面可重建**：项目以 JSON 规范模型为事实源；看板/组合页由规范模型确定性渲染为自包含离线 HTML，不把页面当唯一数据。
6. **证据可追溯**：脚本动作写入 `.sap-workbench/runs/<run-id>/run.json` 与 `evidence.jsonl`，报告引用运行 ID；模板生成的计划标为基线而非实际进度。
7. **无需运行时依赖**：工具库只使用 Node.js 内置模块与自带 YAML 子集解析器，`.agents/` 复制即用。

## 工作区与产物

```text
<用户项目>/
├── .agents/                         # 复制来的工作能力包
├── .sap-workbench/                  # 本地状态，不提交
│   ├── project.yaml                 # 项目配置（可提交）：项目代码/名称、语言、国家、行业、模块、产物目录
│   ├── .gitignore                   # 排除 local/、runs/、cache/
│   ├── local/                       # 本机状态：bindings.yaml
│   ├── runs/<run-id>/               # run.json + evidence.jsonl
│   └── cache/                       # 预留，可丢弃
└── sap-artifacts/                   # 默认产物目录（可配置）
    ├── setup/capability-report.{md,json}
    └── projects/
        ├── portfolio-zh-CN.html
        └── <CODE>/
            ├── <CODE>-project.json      # 项目规范模型（事实源）
            └── <CODE>-dashboard-zh-CN.html
```

## 组件现状

| 组件 | 位置 | v0.1 状态 |
|---|---|---|
| Agent 契约 | `.agents/sap/agent/AGENT.md` | 单 Agent、边界、行为与证据要求 |
| 协议 | `.agents/sap/protocol/` | `routing.md`（当前技能与路由）、`evidence.md`、`confirmations.md` |
| 语义能力 | `.agents/sap/capabilities/registry.yaml` | 仅 `sap.session.describe`；绑定 Schema 可用 |
| 连接器 | `.agents/sap/connectors/_template.yaml` | 仅声明式卡片模板与说明，无内置连接器实现 |
| 语言与文风 | `.agents/sap/authoring/` | `zh-CN` 语言包、初始术语表、中文写作规范 |
| 知识 | `.agents/sap/knowledge/README.md` | 按阶段增量；当前未迁入模块/行业等知识包 |
| 工具库 | `.agents/sap/toolkit/lib/` | YAML 子集、原子文件、证据运行、i18n、工作区、项目模板/模型/校验/渲染 |
| 技能 | `.agents/skills/` | `sap-setup` v0.1、`project-dashboard` v0.1 |

## 为什么模板生成与负责人匹配是确定性规则

- 项目类型模板放在 `project-dashboard/assets/templates/zh-CN.yaml`：每个类型给出工作流、阶段、任务、里程碑与验收标准，日期由开始/上线/结束日期按比例计算。
- 任务负责人按 `ownerRole` 从团队 `role`（必要时结合 `module`）匹配；匹配不到时保持为空并产生警告，不编造人员。
- 计算得到的健康度是确定性的：有未通过里程碑或逾期高影响风险 → 风险（红）；有条件通过、逾期里程碑、未关闭高影响风险或逾期待决事项 → 关注（黄）；否则正常（绿）。它只是项目治理提示，不是业务结论。

## 阶段路线（增量实现）

| 阶段 | 主要内容 |
|---|---|
| M0 基础 + S1 Prepare（当前 v0.1） | `.agents` 架构、中文语言与渲染底座、证据、`sap-setup`、`project-dashboard` 项目初始化/看板/组合 |
| M1 全角色只读闭环 | 咨询/诊断/运维/传输只读；ABAP 审查/对比；CBO 盘点与关系图；角色矩阵；项目看板扩展（周报/Q-gate/切换与实际数据）等 |
| M2 文档、设计与场景 | 规格、手册、接口映射、配置文档、流程地图/Gap、UAT 场景与检查；表单预览 |
| M3 写入与验证闭环 | ABAP 新建/修改（预览-同意-读回）、程序测试工件与判定、表单构建 |
| M4 业务动作与深度交互 | 业务单据查询/预览/确认后执行、影响分析、更多交互与语言能力 |

每个阶段先交付可运行的一版，再用该版通过实际宿主生成该阶段的结果样例并复核。未实现的能力只在路线中出现，不放进当前技能说明或伪装为可用。
