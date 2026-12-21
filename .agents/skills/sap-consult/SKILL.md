---
name: sap-consult
description: 基于内置中文模块知识包做只读咨询检索并生成带引用的咨询简报：18 个模块代码（17 个模块 + CROSS）全六类基础；14 个模块含增强入口参考（BAdI、用户出口、Enhancement Spot、Append、S/4HANA 扩展）；通用/关系/国家/行业/ABAP 参考按需读取。按问题检索并引用条目 ID。当前 v0.8.0 只读本地检索与引用，不连接 SAP、不替代目标版本核实。
---

# SAP 模块知识咨询（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。只从内置知识包检索并生成证据简报；不连接 SAP、不修改知识包、不给出可执行的配置指令。

## 何时使用

- 询问 SAP 模块业务流程、事务代码、主数据/关键表、配置框架、跨模块集成或版本差异，并需要带条目 ID 的中文解释与核实建议。
- 不用于：客户实时 SAP 配置/数据、可直接执行的配置步骤或代码、替代 SAP Help/SAP Note/项目蓝图、财务/税务正式意见。

## 知识覆盖与加载（重要）

- **不要直接读取整个 knowledge/ 目录或 YAML**。运行下方脚本：它在 Node 内加载并评分 127 条短条目，取 1–8 条命中（默认 5）写入简报；Agent 只读简报。
- **六类基础（概览/流程/主数据与表/配置/集成/陷阱）**：17 个模块全部具备（MM/SD/FI/CO/WM/PP/QM/PM/PS/TM/HCM/BW/Ariba/TR/EWM/LE/BC）；每个模块另有详细参考文件（workflows/tcodes/tables/spro/bapi）。
- **增强入口参考（enhancement）**：MM/SD/FI/CO/WM/PP/QM/PM/PS/TM/HCM/BW/Ariba/TR 共 14 个模块；EWM/LE/BC 没有增强参考。
- **CROSS**：4 条跨模块流程 + 通用增强 + 通用/关系/国家/行业/ABAP/政策索引，共 11 条。
- **没有 out-of-scope 模块**（18 个模块代码均可检索）。覆盖矩阵、token 与参考读取规则见 [references/knowledge-guide.md](references/knowledge-guide.md)（按需读取）。

## 执行

1. 保留用户问题的完整语义（含模块/对象/任务），不要补造系统名或配置值。
2. 运行（项目须先由 `sap-setup` 初始化；脚本只写本地简报与证据）：

```bash
node .agents/skills/sap-consult/scripts/sap-consult.mjs --question "<用户问题>" --top 5
# 可选：--module MM,SD 限定；--id <ID> 指定输出目录；--root <dir> 指定项目根
```

3. 读 stdout JSON 与 `markdownPath` 的简报作答。不要读全部知识 YAML，也不要一次读多个增强参考文件。

## 如何回答（重要）

- **有命中**：先给结论/主线，再按需列流程、关键对象/T-code/表、集成点；每个关键结论用条目 ID 标注（如 `[MM-PROCESS-01]`），结尾附简报路径。不要整篇复制简报，也不要补充条目未支撑的配置路径、增强名称或字段值。
- **命中 enhancement**：增强条目只给入口参考。用户要完整增强清单时，按提示读取对应的**一个** `.agents/sap/knowledge/references/modules/<CODE>-enhancements.md`；要流程/T-code/表/SPRO/BAPI 时读对应 `<CODE>-<topic>.md`（一次一个），并按目标版本核实。
- **零命中或未覆盖**：明确说当前内置知识包未覆盖/无足够相关条目，列出 `outOfScopeMentions` 与支持范围；不要猜测或声称查过 SAP 文档。
- **命中已覆盖内容但提到 EWM 等未覆盖领域**：可回答已覆盖模块的边界，但必须说明其余内容不在当前范围（如 WM/EWM 选型仅 WM 包）。
- **版本/环境**：说明是通用基线，事务代码/表/配置路径/增强可用性必须按目标版本与项目配置核实；不得声称已验证客户配置，不给出可直接执行的生产变更命令。

## 产物与证据

- `sap-artifacts/consult/<ID>/<ID>-brief-zh-CN.{html,md,json}`（JSON 含完整 `knowledgeHits` 与 `resultSummary`）；run 证据在 `.sap-workbench/runs/<runId>/`，记录问题、限定模块、命中 ID 与 `knowledgeDigest`。
- stdout 摘要：`ok`、`consultationId`、`hitCount`、`matchedModules`、`outOfScopeMentions`、`topHits`（id/module/category/title/score）、`warnings`、`resultSummary`、三个产物路径与 `runId`。

## 检索与限制

- 确定性文本匹配/排序（标题、标签、摘要、要点、注意事项的 ASCII 词与中文二元组 + IDF，标签命中与模块加权）；不理解语义改写、不调用外部搜索/大模型/SAP。
- `--module` 只返回该模块条目，不混入 CROSS；跨模块问题建议不加过滤。分数只表示词面相关度，不代表权威或正确性。
- 未实现：自动知识更新/同步、实时配置查询、向量语义检索、其他语言知识包、外部 SAP Help/Note 检索；18 个模块覆盖为通用参考，不等于官方文档或项目现状。

## 失败处理

stderr JSON `{ok:false,error:{code,message}}`：`NOT_INITIALIZED`、`INVALID_ARGUMENTS`、`INVALID_QUESTION`（<2 或 >500 字符）、`INVALID_TOP`、`INVALID_ID`、`UNSUPPORTED_MODULE`（过滤未知模块）、`INVALID_KNOWLEDGE_INDEX`/`KNOWLEDGE_MISSING`/`INVALID_KNOWLEDGE_PACK`（知识包内部错误）。修正参数后重试一次；不要改知识包或绕过错误。

## 交付回复

中文、简洁、有引用 ID：先结论，再给与问题相关的流程/对象/集成与边界；未命中或仅部分覆盖必须直说，并给出简报或检索状态。不要只输出文件路径而不回答问题。
