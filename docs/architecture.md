# 当前架构与阶段边界（v0.4）

## 设计要点

1. **文件包，不是运行时**：可复制到项目 `.agents/` 的技能、协议、语言包、规则、模块知识包与确定性工具库；执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：`SKILL.md` frontmatter 仅通用 `name` + `description`；不依赖某家插件、hooks、斜杠命令或具体 MCP 工具名。
3. **连接器无关的只读能力**：SAP 只读技能引用 `capabilities/registry.yaml` 中 14 个只读语义能力；实际工具/命令或导出文件由本机绑定提供。`weekly-status` 的执行快照是项目人工/工具数据，不映射为 SAP 能力；`sap-consult` 使用内置知识包，不依赖 SAP 连接。脚本不连 SAP、不收凭据。
4. **快照为输入事实，规则为推断**：分析/周报简报记录 `snapshot.sha256`、来源、采集时间、系统信息与 `synthetic` 标记；只读结论与周报关注原因均为待人工确认的确定性规则结果。
5. **知识包是可追溯的静态资产，不是官方文档或系统现状**：`sap-consult` 的知识条目有稳定 ID、类别、标签、要点与注意事项；咨询简报记录问题范围、命中条目、IDF 得分与知识包摘要（`knowledgeDigest`）。未命中/未覆盖不补全为猜测。
6. **默认简体中文**：报告界面、规则标题/消息/建议、周报标签、模块知识包与咨询简报均来自 `zh-CN` 语言包/知识包；SAP 标识符保持原文；当前只交付 `zh-CN`。
7. **模型先行、基线不改写**：`project-dashboard` 生成规范基线模型；`weekly-status` 读取模型+执行快照生成独立周报，不覆盖项目模型或基线看板；全部报告有 JSON 规范模型、Markdown 与自包含离线 HTML（内联 CSS，无外链脚本/样式/图片）。
8. **零外部运行时依赖**：Node.js 内置模块 + 自带 YAML 子集解析器；`.agents/` 复制即用。

## 工作区与产物

```text
<用户项目>/
├── .agents/                              # 技能、工具包、知识包
├── inputs/                               # 用户输入/导出快照（示例约定，非强制目录）
├── .sap-workbench/                       # 本地状态（不提交）
│   ├── project.yaml                      # 项目配置（可提交）
│   ├── local/bindings.yaml               # 本机语义能力绑定
│   ├── snapshots/                        # 宿主只读工具采集/规范化快照（按需）
│   ├── runs/<run-id>/                    # run.json + evidence.jsonl
│   └── .gitignore                        # 排除 local/、runs/、cache/
└── sap-artifacts/                        # 默认产物目录
    ├── setup/capability-report.{md,json}
    ├── consult/<id>/<id>-brief-zh-CN.{html,md,json}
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

知识资产位于 `.agents/sap/knowledge/modules/`（随包分发，只读）：`index.yaml` 索引模块、未覆盖清单与别名；`zh-CN/MM.yaml` 等为模块知识包。

## 数据流

```text
用户导出快照 / file-snapshot 绑定 ─────────────┐
宿主绑定只读工具 ─► 主 Agent 规范化快照 ────────┼─► 只读分析脚本 ─► 报告 + 运行证据
                                                 │   （abap-review/ops-report/transport/diagnose）
project-dashboard 基线模型 ─┐
PMO 人工/工具执行快照 ──────┴─► weekly-status 引擎 ─► 周报 + Q-gate 证据检查（不改写模型）

内置模块知识包（34 条，v0.4.0）──► consult 检索/排序 ─► 带引用简报 ─► 主 Agent 依据条目 ID 中文解答
```

- `report-cli` 统一处理 SAP 只读分析快照的参数、绑定路径、合成标记、SHA-256、报告 ID、证据与三格式写盘。
- `weekly-status-cli` 校验模型与执行快照，写入 `projects/<CODE>/weekly/<id>/` 和证据；要求显式 `--snapshot`，不修改基线模型/看板。
- `consult-cli` 读取项目配置与语言包，对问题与知识条目做确定性检索并写 `sap-artifacts/consult/<id>/` 与证据；不读取 SAP、不修改知识包。
- `meta.synthetic` 必须显式为 `true`/`false`；合成快照报告显示固定声明。安全 ID 与路径约束防止穿越；所有写入限产物目录与 `.sap-workbench/runs/`。

## 模块知识咨询（v0.4）

- **覆盖范围**：MM、SD、FI、CO、WM 各 6 条（概览；流程与事务；主数据与表；配置框架；跨模块集成；版本差异与陷阱），加 `CROSS` 4 条（P2P、O2C、R2R、跨模块企业结构/主数据）；共 34 条。知识以中文整理、SAP 标识符保留原文。
- **知识模型**：每模块 YAML 有 `schemaVersion/language/module/entries`；条目含 `id/category/title/tags/summary/bullets/caveats/relatedModules`。`index.yaml` 另列 `outOfScopeModules` 及中文别名，用于未覆盖提示与过滤错误。
- **检索**：纯确定性本地文本检索。对标题、标签、摘要、要点、注意事项与问题做 ASCII 词与中文二元组分词，去掉常见停用词/单字噪声；按字段权重与 IDF 计分、标签命中与模块提及加权排序；`--module` 限定已覆盖模块。无向量、无外部检索、无生成模型。
- **证据与呈现**：命中条目以 ID/类别/摘要/要点/注意事项列入 HTML/MD/JSON 简报，并写入 `knowledgeHits`、`resultSummary`、`knowledgeDigest`（索引+全部知识包 SHA-256）与运行证据；HTML 复用通用报告壳并支持列表条目要点。
- **不足与未覆盖**：`--module` 指向未覆盖代码报 `UNSUPPORTED_MODULE`；问题只提到未覆盖模块/领域（如 PP/QM/EWM…）时仅返回未覆盖提示、不返回借用通用词的低质量命中；有已覆盖模块提及但部分主题未覆盖时，在 `outOfScopeMentions` 与简报中警示。命中阈值与相关性是词面启发式，不代表权威性。
- **边界**：知识是通用基线，不是 SAP 官方文档全文、客户配置快照或实时查询；事务代码、表名、BAPI/增强、配置路径与版本可用性必须在目标系统核实。回复须引用条目 ID，并说明通用基线与未覆盖范围；不生成可直接执行的配置步骤。

## 周报与 Q-gate 规则（v0.3 起）

- **任务**：只允许更新模型叶子任务；`planned→0`、`done→100`，`in_progress` 需 0–99 进度，`blocked/at_risk` 需进度与非空说明。未上报任务单列、不计入平均完成度；计划到期未上报、已上报逾期（按预测或计划完成）、预测延期晚于计划、受阻/有风险进入关注。
- **里程碑**：更新状态/预测/实际；`passed` 必须有实际日期，`conditional/failed` 必须有说明。逾期按当前日期（预测或基准）< 评估日；预测延期或实际延期、失败进入关注/红色。未更新沿用基线 `planned`。
- **Q-gate**：模型所有带 `criteria[]` 的里程碑逐项核对。`passed` 检查必须有非空 `evidence`；`failed` 需证据或说明；`notApplicable` 需说明；缺失项自动视为未核实。结论：任一失败→未通过；任一未核实或没有通过项→证据不完整；否则通过。检查失败、逾期仍未通过、里程碑已标记通过但证据未通过→红色；未来 7 天内到期且证据不完整→关注。
- **风险/待决/KPI**：与基线合并后仍开放的高风险、逾期风险/待决→关注；KPI 仅人工填报值，未更新显示基线并标注。
- **总体**：红 > 关注 > 通过（规则意义上）；无任务上报必然触发关注，不判健康。规则为确定性启发式，不替代正式 Go/No-Go、审批或文档系统证据核验。

## 技能与知识总览（v0.4）

| 技能 | 输入 | 说明 | 产物子目录 |
|---|---|---|---|
| `sap-consult` | 内置知识包 + 问题（可选模块过滤） | 34 条中文通用知识条目检索与引用简报；未覆盖不编造 | `consult` |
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
| v0.3 · M1 周报与 Q-gate 增量 | 已交付：`weekly-status`（模型+执行快照的只读周报与 Q-gate 证据检查） |
| v0.4 · M1 模块知识咨询增量（当前） | 已交付：`sap-consult`、34 条内置中文知识条目、知识检索/引用简报与证据；32 项测试 |
| 后续 M1 增量（未实现） | 其他模块与 EWM 详细知识包/外部文档检索；ABAP 双版本对比；CBO 对象盘点与关系图；角色/权限矩阵；基线/实际数据融合看板、页面内编辑/导入导出、已有模型修改；切换就绪/演练/runbook |
| 后续阶段（未实现） | 规格/手册/流程/接口/配置文档、UAT、表单、ABAP 构建与测试工件、业务单据助手与更多交互/语言 |

每个增量以同一版代码通过宿主实际驱动，产出样例报告后复核。未实现领域只出现在路线中，不放进当前技能或伪装为可用。
