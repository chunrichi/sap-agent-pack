# 领域知识目录（按阶段增量）

当前 v0.5 交付：环境与项目计划基础、周报与 Q-gate（`weekly-status`）、模块知识咨询（`sap-consult`）、CBO 盘点与关系图、角色授权矩阵、ABAP 对比、实际进度融合看板、切换就绪检查，以及 4 个 SAP 只读分析技能（`abap-review`、`ops-report`、`sap-transport-check`、`sap-diagnose`）。

## 已交付知识资产

- `modules/index.yaml` 与 `modules/zh-CN/{MM,SD,FI,CO,WM,CROSS}.yaml`：初始模块知识包（5 个模块各 6 条 + 4 条跨模块流程，共 34 条；随 v0.5.0 交付）。每条有稳定 ID、类别（概览/流程/主数据与表/配置/集成/陷阱）、标签、要点与注意事项；全部用户可见简报标签来自 `authoring/lang/zh-CN/consult.json`。
- 知识包是人工整理的**通用参考基线**，不是 SAP 官方文档全文、客户配置快照或实时数据。事务代码、表名、配置路径、BAPI/增强名称与版本可用性须在目标 SAP 版本与项目中核实。
- 当前仅覆盖 MM/SD/FI/CO/WM 与跨模块流程；PP、QM、PM、PS、EWM、TM、LE、HCM、BW、Ariba、TR、BC 等没有详细包，未命中/未覆盖时 `sap-consult` 返回空命中/提示，回答必须说明未覆盖。
- 规则与中文规则文案位于 `toolkit/lib/` 与 `authoring/lang/zh-CN/`；知识文本在 `knowledge/modules/zh-CN/`。

## 规划中的目录（后续增量实现，不预建空目录）

- `abap/`：ABAP 版本/发布、命名、字段类型、Clean ABAP、模板/模式等（双版本对比尚未实现）。
- `modules/`：扩展其他模块与 EWM 详细知识包、行业模板化知识；当前仅有上列初始包。
- `integration/`：共享集成模式/关系图；当前跨模块流程仅以 `CROSS` 知识条目存在，不提供实体关系图/CBO 盘点。
- `localization/`：国家/地区业务与格式参考（与语言解耦）。
- `industries/`：行业参考；`policies/`：数据提取与安全政策。

当前仅 `zh-CN` 语言包，包含 setup / projectDashboard / reports 共享壳 / weeklyStatus / consult / 四个只读技能规则文案。所有用户可见新文案应先查语言包；新增语言需补齐对应键并通过缺键测试。
