# 当前架构与阶段边界（v0.3）

## 设计要点

1. **文件包，不是运行时**：可复制到项目 `.agents/` 的技能、协议、语言包、规则与确定性工具库；执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：`SKILL.md` frontmatter 仅通用 `name` + `description`；不依赖某家插件、hooks、斜杠命令或具体 MCP 工具名。
3. **连接器无关的只读能力**：SAP 只读技能引用 `capabilities/registry.yaml` 中 14 个只读语义能力；实际工具/命令或导出文件由本机绑定提供。`weekly-status` 的执行快照是项目人工/工具数据，不映射为 SAP 能力。脚本不连 SAP、不收凭据。
4. **快照为输入事实，规则为推断**：报告记录 `snapshot.sha256`、来源、采集时间、系统信息与 `synthetic` 标记；只读结论与周报关注原因均为待人工确认的确定性规则结果。
5. **默认简体中文**：报告界面、规则标题/消息/建议、周报标签均来自 `authoring/lang/zh-CN/`；SAP 标识符保持原文；当前只交付 `zh-CN`。
6. **模型先行、基线不改写**：`project-dashboard` 生成规范基线模型；`weekly-status` 读取模型+执行快照生成独立周报，不覆盖项目模型或基线看板；全部报告有 JSON 规范模型、Markdown 与自包含离线 HTML（内联 CSS，无外链脚本/样式/图片）。
7. **零外部运行时依赖**：Node.js 内置模块 + 自带 YAML 子集解析器；`.agents/` 复制即用。

## 工作区与产物

```text
<用户项目>/
├── .agents/                              # 技能与工具包
├── inputs/                               # 用户输入/导出快照（示例约定，非强制目录）
├── .sap-workbench/                       # 本地状态（不提交）
│   ├── project.yaml                      # 项目配置（可提交）
│   ├── local/bindings.yaml               # 本机语义能力绑定
│   ├── snapshots/                        # 宿主只读工具采集/规范化快照（按需）
│   ├── runs/<run-id>/                    # run.json + evidence.jsonl
│   └── .gitignore                        # 排除 local/、runs/、cache/
└── sap-artifacts/                        # 默认产物目录
    ├── setup/capability-report.{md,json}
    ├── projects/
    │   ├── <CODE>/<CODE>-project.json     # 基线模型（只读输入给周报）
    │   ├── <CODE>/<CODE>-dashboard-zh-CN.html
    │   ├── <CODE>/weekly/<id>/<CODE>-weekly-<id>-zh-CN.{html,md,json}
    │   └── portfolio-zh-CN.html
    ├── abap/reviews/AR-<id>/…
    ├── ops/OPS-<id>/…
    ├── transport/checks/TR-<id>/…
    └── diagnose/DG-<id>/…
```

## 数据流

```text
用户导出快照 / file-snapshot 绑定 ─────────────┐
宿主绑定只读工具 ─► 主 Agent 规范化快照 ────────┼─► 只读分析脚本 ─► 报告 + 运行证据
                                                 │   （abap-review/ops-report/transport/diagnose）
project-dashboard 基线模型 ─┐
PMO 人工/工具执行快照 ──────┴─► weekly-status 引擎 ─► 周报 + Q-gate 证据检查（不改写模型）
```

- `report-cli` 统一处理 SAP 只读分析快照的参数、绑定路径、合成标记、SHA-256、报告 ID、证据与三格式写盘。
- `weekly-status-cli` 校验模型与执行快照，写入 `projects/<CODE>/weekly/<id>/` 和证据；要求显式 `--snapshot`，不修改基线模型/看板。
- `meta.synthetic` 必须显式为 `true`/`false`；合成快照报告显示固定声明。安全 ID 与路径约束防止穿越；所有写入限产物目录与 `.sap-workbench/runs/`。

## 周报与 Q-gate 规则（v0.3）

- **任务**：只允许更新模型叶子任务；`planned→0`、`done→100`，`in_progress` 需 0–99 进度，`blocked/at_risk` 需进度与非空说明。未上报任务单列、不计入平均完成度；计划到期未上报、已上报逾期（按预测或计划完成）、预测延期晚于计划、受阻/有风险进入关注。
- **里程碑**：更新状态/预测/实际；`passed` 必须有实际日期，`conditional/failed` 必须有说明。逾期按当前日期（预测或基准）< 评估日；预测延期或实际延期、失败进入关注/红色。未更新沿用基线 `planned`。
- **Q-gate**：模型所有带 `criteria[]` 的里程碑逐项核对。`passed` 检查必须有非空 `evidence`；`failed` 需证据或说明；`notApplicable` 需说明；缺失项自动视为未核实。结论：任一失败→未通过；任一未核实或没有通过项→证据不完整；否则通过。检查失败、逾期仍未通过、里程碑已标记通过但证据未通过→红色；未来 7 天内到期且证据不完整→关注。
- **风险/待决/KPI**：与基线合并后仍开放的高风险、逾期风险/待决→关注；KPI 仅人工填报值，未更新显示基线并标注。
- **总体**：红 > 关注 > 通过（规则意义上）；无任务上报必然触发关注，不判健康。规则为确定性启发式，不替代正式 Go/No-Go、审批或文档系统证据核验。

## 技能与规则总览（v0.3）

| 技能 | 输入 | 说明 | 产物子目录 |
|---|---|---|---|
| `weekly-status` | 基线模型 + 执行快照 | 任务/里程碑/Q-gate/风险/待决/KPI 只读周报，不写回模型 | `projects/<CODE>/weekly` |
| `abap-review` | 源码对象数组 | AR001–AR011 文本启发式审查 | `abap/reviews` |
| `ops-report` | 四类数据集 current/previous + period + 可选传输变更 | 周期 1–31 天；unavailable 不当 0；同程序时间线线索 | `ops` |
| `sap-transport-check` | candidateRequests、tasks、objects、依赖/target | TR001–TR009；阻断 > 需检查 > 就绪；目标未读取不让就绪 | `transport/checks` |
| `sap-diagnose` | incident + evidence.sources/recentChanges | 错误码/文本分类、源码片段、变更重合、可信度排序 | `diagnose` |

## 路线状态

| 版本/阶段 | 状态 |
|---|---|
| v0.1 · M0 基础 + S1 Prepare | 已交付：`.agents` 架构、zh-CN 基础、证据、`sap-setup`、`project-dashboard` 基线计划/看板/组合 |
| v0.2 · M1 只读分析首版 | 已交付：14 项只读能力、共享报告壳、审查/运维/传输/诊断 |
| v0.3 · M1 周报与 Q-gate 增量（当前） | 已交付：`weekly-status`（模型+执行快照的只读周报与 Q-gate 证据检查）；29 项测试 |
| 后续 M1 增量（未实现） | 模块知识咨询问答、ABAP 双版本对比、CBO 对象盘点与关系图、角色/权限矩阵；基线/实际数据融合看板、页面内编辑/导入导出、已有模型修改；切换就绪/演练/runbook |
| 后续阶段（未实现） | 规格/手册/流程/接口/配置文档、UAT、表单、ABAP 构建与测试工件、业务单据助手与更多交互/语言 |

每个增量以同一版代码通过宿主实际驱动，产出样例报告后复核。未实现领域只出现在路线中，不放进当前技能或伪装为可用。
