# 当前架构与阶段边界（v0.5 · M1 只读闭环）

## 设计要点

1. **文件包，不是运行时**：可复制到项目 `.agents/` 的技能、协议、语言包、规则、模块知识包与确定性工具库；执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：`SKILL.md` frontmatter 仅通用 `name` + `description`；不依赖某家插件、hooks、斜杠命令或具体 MCP 工具名。
3. **连接器无关的只读能力**：SAP 只读技能引用 `capabilities/registry.yaml` 的 14 个只读语义能力；实际绑定或导出由本机连接器/用户提供。脚本不连接 SAP、不收凭据、不写 SAP。v0.5 的 CBO/角色/实际看板/切换/ABAP 对比额外接受显式快照，仍不直接连 SAP。
4. **快照为输入事实，规则为推断**：所有报告记录输入快照 SHA-256、来源、采集时间、系统信息与 `synthetic`（知识咨询记录知识包摘要）；结论、候选、SoD 冲突、就绪门禁等均为确定性规则结果，需人工复核。
5. **知识包是可追溯静态资产**：34 条中文模块知识条目（MM/SD/FI/CO/WM + CROSS）有稳定 ID/标签/要点/注意事项，咨询简报带引用与 `knowledgeDigest`；未覆盖不编造。
6. **默认简体中文**：报告界面、规则、周报、咨询、CBO/角色/对比/看板/切换的标签均来自 `zh-CN` 语言包或知识包；SAP 标识符保持原文；当前只交付 `zh-CN`。
7. **模型先行、基线不改写**：`project-dashboard` 生成规范基线模型；`weekly-status`/`project-actuals` 只读模型+快照生成独立周报/融合看板，不覆盖基线模型、看板或输入快照；全部报告写 HTML/Markdown/JSON。
8. **零外部运行时依赖**：Node.js 内置模块 + 自带 YAML 子集解析器；HTML 自包含（内联 CSS；CBO 关系图内联 SVG）。

## 工作区与产物

```text
<用户项目>/
├── .agents/
├── inputs/                                  # 用户输入/导出快照（约定，非强制目录）
├── .sap-workbench/                         # 本地状态（不提交）
│   ├── project.yaml                         # 项目配置
│   ├── local/bindings.yaml                  # 本机语义能力绑定
│   ├── runs/<run-id>/{run.json,evidence.jsonl}
│   └── .gitignore
└── sap-artifacts/
    ├── setup/capability-report.{md,json}
    ├── consult/<id>/<id>-brief-zh-CN.{html,md,json}
    ├── projects/
    │   ├── <CODE>/<CODE>-project.json
    │   ├── <CODE>/<CODE>-dashboard-zh-CN.html
    │   ├── <CODE>/weekly/<id>/…
    │   ├── <CODE>/actuals/<id>/…
    │   └── portfolio-zh-CN.html
    ├── cbo/<id>/<id>-cbo-{inventory,relation-map}-zh-CN.{html,md,json}
    ├── roles/<id>/<id>-role-matrix-zh-CN.{html,md,json}
    ├── abap/reviews/AR-<id>/…
    ├── abap/compare/<id>/…
    ├── cutover/<id>/…
    ├── ops/OPS-<id>/…
    ├── transport/checks/TR-<id>/…
    └── diagnose/DG-<id>/…
```

知识资产位于 `.agents/sap/knowledge/modules/`：`index.yaml` 与 `zh-CN/{MM,SD,FI,CO,WM,CROSS}.yaml`。

## 数据流

```text
用户导出快照 / file-snapshot 绑定 ─► 主 Agent 规范化 ─► 只读分析脚本 ─► 报告 + 运行证据
                                               （abap-review/ops-report/transport/diagnose）
project-dashboard 基线模型 ─┬─ + 执行快照 ─► weekly-status ─► 周报/Q-gate（不改基线）
                            └─ + 实际快照 ─► project-actuals ─► 基线/实际融合看板（不改基线）
PMO 切换计划/演练快照 ─► cutover-readiness ─► 就绪门禁检查
角色设计/导出快照 ─► role-matrix ─► 矩阵 + SoD 线索
ABAP 版本源码快照（2–5）─► abap-compare ─► 差异/hunk + 信号变化 + 矩阵
客户对象包盘点/关系快照 ─► cbo-inventory / cbo-relation-map ─► 复用索引 / SVG 关系图
内置模块知识包（34 条）─► sap-consult 检索/排序 ─► 带引用简报 ─► 主 Agent 依据条目 ID 中文解答
```

所有 CLI 统一模式：要求已初始化项目 → 校验参数与快照（失败不写产物/不建 run）→ 只写产物目录与 `.sap-workbench/runs/` → 记录 observed/inferred/unavailable 状态、警告与输出清单 → stdout JSON / stderr JSON 错误。

## 新增只读技能（v0.5）

### cbo-inventory / cbo-relation-map
- 输入：显式 `--snapshot` 客户对象包盘点或关系图（schemaVersion 1，meta.synthetic/id、objects/nodes/edges、类型、包、描述、module，引用 `from/to/kind`，关系 `provenance: stated|inferred`）。
- 盘点：按类型/包计数；入度/出度与复用排行；Top 可复用对象；未引用/孤岛候选；重复描述与近似名称线索；明确“线索待人工核实”。
- 关系图：校验重复/悬挂/自环/重复边/类型与 provenance、节点 ≤60、边 ≤120；业务度排除纯 typing；业务 hub/typing hub、连通分组、孤立点、有向可达影响面；确定性内联 SVG（圆/双环，按类型着色、stated 实线/inferred 虚线、>30 节点绘制 Top hub 子图并 `GRAPH_TRUNCATED` 警告，边表保留全量）。
- 边界：不连接 SAP Repository、不做全系统调用链/语法树/数据流；仅快照及来源声明。

### role-matrix
- 输入：角色设计/导出快照；roles（business/technical，T-codes F/C/D）、users/assignments（仅 userId/roleIds）、授权对象、SoD 规则（sideA/sideB T-code 集合，severity high/medium/low）。
- 规则：重复 T-code 按 F>C>D 归并并警告；同一主体同持两侧→冲突；角色内与用户级（跨角色合并去重）分别计数；缺 SoD 规则/用户等产生警告；任一 high→red，否则中低/警告→amber，完整无冲突→green。
- 边界：不读取真实 SAP PFCG/USR*、不写角色、不做 SU53/鉴权排障；SoD 是复核线索，不是正式审计结论或权限保证。

### abap-compare
- 输入：2–5 个 variants（唯一 id/label/sources，源码总 ≤500KB）；按对象名大写对齐，variant[0] 为基线。
- 算法：Myers/LCS 行级最短编辑；hunk 带旧/新行号；统计行数、独有/缺失对象、objectStates；12 条文本启发式信号（SELECT *、无界读取、循环内 DB、FOR ALL ENTRIES/READ TABLE sy-subrc、AUTHORITY-CHECK、硬编码客户端/凭据/URL、CALL FUNCTION 异常、TABLES 声明等）新增/移除/仍存在。
- 结论：新增高严重度信号或移除基线权限检查→red；其他有效差异/中低风险新增/对象增删/信号变化→amber；完全一致或仅注释/空白/大小写→green；tone 取所有版本最严；不判断哪个版本更安全，仅提示审查重点。

### project-actuals
- 输入：基线模型 + 实际快照（tasks/milestones/kpis，schema 类似 weekly-status 但独立实现）；校验 projectCode/ID/状态、未上报保留未上报。
- 口径：基线计划进度=叶子任务按计划起止日期的线性时间进度平均；实际=仅已上报叶子 progress 平均（无上报→未上报/null，不显示 0%）；gap=实际−计划，≥−5 green、≥−15 amber、其余 red；延迟/提前天数按实际完成度映射回基线时间曲线；里程碑偏差=实际/预测−基准日。
- 输出：总体与工作流/阶段基线 vs 实际进度条、状态分布、需关注任务、里程碑偏差、KPI 更新（未更新沿用基线并标注）、未上报语义；基线/看板/快照哈希不变且验证。

### cutover-readiness
- 输入：切换计划/演练快照（tasks 含负责人/重要度/状态/依赖/证据；rehearsals；rollback；goNoGo approvals/openIssues）；校验日期/依赖存在/无环/状态/blocked 说明/evidence 政策；缺失数据保留未提供。
- 规则：18 个规则码。关键/高重要 blocked、逾期未完成、依赖未完成、关键/高重要演练 failed、回滚计划未就绪/未测试、Go-No-Go rejected 或关键审批 pending、关键任务 done 缺证据、任务/演练/审批/回滚缺失→红色阻断；中低重要异常、非关键审批 pending、非关键演练 planned/notRun、非关键依赖/证据、openIssues→amber；全部门禁通过才 green/ready=true。
- 边界：只读快照门禁检查，不执行切换/回滚/演练、不连接 SAP、不批准 Go/No-Go；`ready` 仅表示快照清单通过，不保证上线成功。

## 既有只读能力（v0.2–v0.4）

### 模块知识咨询 `sap-consult`：34 条知识（MM/SD/FI/CO/WM 各 6 + CROSS 4）
- 词面检索（ASCII 词 + 中文二元组、停用词/单字清理、字段权重+IDF、标签与模块提及加权）；按模块过滤；纯未覆盖模块问题 0 命中并提示未覆盖；部分未覆盖在 `outOfScopeMentions` 警示。
- 知识是人工整理的通用基线，不是客户配置、SAP 官方文档全文或实时查询；需目标版本/系统核实。检索不做向量语义/网络请求。

### 周报与 Q-gate `weekly-status`
- 叶子任务实际上报/进度/预测；未上报不计入平均完成度；里程碑 passed 需实际日期，conditional/failed 需说明；Q-gate 逐条 criteria 检查，passed 需 evidence，failed 需 evidence 或说明，notApplicable 需说明，缺失=未核实；red 关注规则来自快照证据与确定性规则。
- 不修改基线模型/看板，不正式签核。

### 四个 SAP 只读分析
- `abap-review`：11 条源码文本规则；`ops-report`：1–31 天事件聚合/环比，未读取不当 0；`sap-transport-check`：请求/任务/对象/依赖/目标检查，未读取目标不让就绪；`sap-diagnose`：错误事实、根因候选、源码上下文、变更线索与验证建议。

## 路线状态

| 版本 | 状态 |
|---|---|
| v0.1 · M0 + Prepare | 已交付：`.agents` 架构、zh-CN 基础、证据、`sap-setup`、`project-dashboard` 基线 |
| v0.2 · M1 只读分析首版 | 已交付：`abap-review`、`ops-report`、`sap-transport-check`、`sap-diagnose` |
| v0.3 · 周报/Q-gate | 已交付：`weekly-status` |
| v0.4 · 模块知识咨询 | 已交付：`sap-consult` 与 34 条中文知识包 |
| v0.5 · M1 只读闭环（当前） | 已交付：`cbo-inventory`、`cbo-relation-map`、`role-matrix`、`abap-compare`、`project-actuals`、`cutover-readiness`；共 14 技能、66 项测试 |
| M2+（未实现） | 规格/用户手册/接口规格/配置文档/流程地图/UAT 场景/表单预览；ABAP/表单构建、测试执行与写入；业务助手；页面编辑/导出/多语言；详细其他模块知识包 |

每个增量以同一版代码通过宿主实际驱动，产出样例报告后复核。未实现领域只出现在路线中，不放进当前技能或伪装为可用；所有快照驱动的只读诊断不替代人工决策。
