# 证据与运行记录

## 存在哪里

- 每次脚本执行创建一个运行目录：`.sap-workbench/runs/<run-id>/`。默认不提交（`.sap-workbench/.gitignore` 排除 `runs/`、`local/`、`cache/`）。
- `run.json`：运行 ID、技能、阶段、触发方式、状态（`running` / `completed` / `failed`）、开始/完成时间、输入摘要、结果摘要、输出路径、警告。
- `evidence.jsonl`：追加式事件，每行包含时间、runId、skill、type、status、detail。
- 只读分析报告在 `.json` 规范模型中保存快照标识、`synthetic`、来源、采集时间、系统信息与 `snapshot.sha256`；运行记录同样记录快照摘要、是否合成、报告结论计数与输出路径。

## 状态用词

| 状态 | 含义 |
|---|---|
| `observed` | 系统实际返回、命令实际成功且已读回的事实（包括读取到的快照字节/元信息） |
| `inferred` | 根据模板、规则或关键词推断的候选，需要人工确认 |
| `unverified` | 尚未核实或缺少证据 |
| `unavailable` | 能力缺失、数据未读取或被拒绝，无法读取/执行 |

## 报告要求

- 脚本输出的 JSON 是本次动作的事实依据；`ok: true` 表示脚本完成校验并写出产物。
- **合成快照**（`meta.synthetic: true`）在报告顶部固定显示合成声明；回复必须说明“合成样例数据，仅用于功能验证，不代表真实系统/客户”。真实导出使用 `synthetic: false`，来源与采集时间必须如实填写。
- `abap-review` 的所有规则发现是启发式 `inferred` 观察，不是缺陷/漏洞定论；`sap-diagnose` 是根因候选，不是已确认根因；`ops-report` 的分组与传输重合是确定性聚合/线索，不是因果；`sap-transport-check` 的“就绪”是未命中规则，不是导入批准。
- 未读取的数据集与未提供的前一周期必须在 KPI、表格与结论中保留为不可用/未提供，不能按 0 计算。目标未读取（`status: unavailable`）叠加 TR006，不得给“就绪”。
- 模板生成的项目计划（`project-dashboard`）是计划基线，不是实际进度；`weekly-status` 基于人工/项目执行快照给出周报与 Q-gate 证据检查，未上报任务不计入平均完成度，未提供检查视为未核实，未通过证据不算通过；基线模型与看板不被改写。
- `sap-consult` 的简报记录问题、限定范围、命中的知识条目 ID/得分、知识包摘要（`knowledgeDigest`）与未覆盖模块提示；命中只是文本相关度，`hitCount=0`/`warnings: ["NO_KNOWLEDGE_HIT"]` 必须在回复中体现。知识条目来自内置通用中文基线，不是客户 SAP 配置、官方文档全文或实时查询；引用应使用条目 ID，不把相关性当成权威验证。
- `project-actuals` 区分基线与实际上报：未上报任务保留未上报、不计入实际平均完成度或 0%；`cutover-readiness` 的红/黄/绿来自快照门禁项，缺失演练/回滚/审批不算通过；`role-matrix` 的 SoD 冲突来自声明规则与快照用户分配，必须标为待安全负责人复核；`cbo-inventory`/`cbo-relation-map` 的复用、孤立、枢纽与关系来源（stated/inferred）必须保留；`abap-compare` 的差异/新增移除信号是文本启发式线索，不替代 ATC/运行时测试。
- 警告（未分配负责人、缺少 PM/PMO、不可用数据集、阻断请求、未覆盖知识、数据警告等）必须转告用户，不能只报成功。
- 产物文件（报告 HTML/Markdown/JSON、项目模型）是查看/复核入口；运行日志可用于二次核对。
