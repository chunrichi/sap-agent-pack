# 领域知识目录（按阶段增量）

当前 v0.1 交付的是第一阶段（Prepare）读取技能：`sap-setup` 与 `project-dashboard`。因此这里不预建一堆没有技能消费的空知识包；后续阶段按实际技能需求逐项迁移和审校领域知识。

规划中的目录（在对应阶段实现）：

- `abap/`：ABAP 版本/发布、命名、字段类型、Clean ABAP、模板/模式等（ABAP 开发阶段）。
- `modules/`：各模块 SPRO/T-code/BAPI/表/增强/工作流与共享模块资料（咨询、流程、文档等阶段）。
- `integration/`：跨模块流程链、共享上下文与交接（流程/角色/UAT/咨询阶段）。
- `localization/`：国家业务参考（与语言解耦；`cn` 优先整理）。
- `industries/`：行业参考；`policies/`：数据提取与安全政策。

`authoring/lang`、`authoring/terminology`、`authoring/style` 目前只有简体中文 `zh-CN`。所有用户可见文案应先查语言包；新增语言需要补齐对应键并通过缺键检查。
