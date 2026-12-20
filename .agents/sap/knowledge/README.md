# 领域知识目录（按阶段增量）

当前 v0.8 交付 30 个技能（v0.7 起 29 + v0.8 system-logic）：M1 只读闭环 14 个、M2 文档/场景/预览 8 个（`abap-to-spec`、`abap-to-manual`、`interface-spec`、`config-doc`、`process-map`、`uat-scenarios`、`smartform-preview`、`adobe-preview`）、M3–M4 离线/只读与门禁 6 个（`abap-build`、`abap-test`、`smartform-build`、`smartform-to-adobe`、`adobe-build`、`business-assist`）。知识包本身未扩容，仍为下列内置模块基线；新技能的领域知识来自显式输入快照与规则，不从知识包编造。

## 已交付知识资产

- `modules/index.yaml` 与 `modules/zh-CN/{MM,SD,FI,CO,WM,CROSS}.yaml`：初始模块知识包（5 个模块各 6 条 + 4 条跨模块流程，共 34 条；随 v0.8.0 发布，内容与 v0.4/v0.5 基线相同）。每条有稳定 ID、类别（概览/流程/主数据与表/配置/集成/陷阱）、标签、要点与注意事项；全部用户可见简报标签来自 `authoring/lang/zh-CN/consult.json`。
- 知识包是人工整理的**通用参考基线**，不是 SAP 官方文档全文、客户配置快照或实时数据。事务代码、表名、配置路径、BAPI/增强名称与版本可用性须在目标 SAP 版本与项目中核实。
- 当前仅覆盖 MM/SD/FI/CO/WM 与跨模块流程；PP、QM、PM、PS、EWM、TM、LE、HCM、BW、Ariba、TR、BC 等没有详细包，未命中/未覆盖时 `sap-consult` 返回空命中/提示，回答必须说明未覆盖。
- 规则与中文规则文案位于 `toolkit/lib/` 与 `authoring/lang/zh-CN/`；知识文本在 `knowledge/modules/zh-CN/`。

## 规划中的目录（后续增量，不预建空目录）

- `abap/`：ABAP 源码规范/模板/模式等详细知识（当前 `abap-build` 只按结构化构建计划生成有限模板，不依赖该目录）。
- `modules/`：扩展其他模块与 EWM 详细知识包、行业模板化知识；当前仅有上列初始包。
- `integration/`：共享集成模式/关系图；当前跨模块流程仅以 `CROSS` 知识条目存在。
- `localization/`：国家/地区业务与格式参考（与语言解耦）。
- `industries/`：行业参考；`policies/`：数据提取与安全政策。

当前仅 `zh-CN` 语言目录（24 个语言/术语文件，JSON/YAML）：既有 setup/projectDashboard/readonly/共享报告壳/weeklyStatus/consult/abapReview/ops-report/transport-check/diagnose/cbo/roleMatrix/abapCompare/projectActuals/cutoverReadiness，以及新增 abapDocs/interfaceSpec/configDoc/processMap/uatScenarios/formPreview/abapBuild/abapTest/formBuild/businessAssist 对应顶层键。新增语言需补齐全部键并通过缺键测试。
