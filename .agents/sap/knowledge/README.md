# 领域知识目录（按阶段增量）

当前 v0.3 交付：环境/项目计划基础技能、基于项目模型+执行快照的周报与 Q-gate 检查（`weekly-status`），以及 4 个 SAP 只读分析技能（`abap-review`、`ops-report`、`sap-transport-check`、`sap-diagnose`）。规则与中文规则文案位于 `toolkit/lib/` 与 `authoring/lang/zh-CN/`，未建立独立的模块知识包；不预建没有技能消费的空目录。

规划中的目录（在对应阶段实现）：

- `abap/`：ABAP 版本/发布、命名、字段类型、Clean ABAP、模板/模式等。
- `modules/`：各模块 SPRO/T-code/BAPI/表/增强/工作流与共享模块资料。
- `integration/`：跨模块流程链、共享上下文与交接。
- `localization/`：国家业务参考（与语言解耦）。
- `industries/`：行业参考；`policies/`：数据提取与安全政策。

当前仅 `zh-CN` 语言包，包含 setup / projectDashboard / reports 共享壳 / 四个只读技能规则文案。所有用户可见新文案应先查语言包；新增语言需补齐对应键并通过缺键测试。
