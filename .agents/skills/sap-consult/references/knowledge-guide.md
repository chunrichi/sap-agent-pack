# sap-consult 知识使用指南（按需读取）

> 这个文件写给运行 `sap-consult` 的 Agent：先看 `SKILL.md` 的流程与命令。本页说明知识目录结构、覆盖级别、如何检索以及 token 边界。**不要为了回答问题而直接读取整个 `knowledge/` 目录或全部 YAML。**

## 知识分层

| 层 | 位置 | 规模/用途 | 谁读取 |
|---|---|---|---|
| 入口 | `.agents/skills/sap-consult/SKILL.md` | 流程、命令、回答与边界 | Agent（调用该 skill 时） |
| 检索数据 | `.agents/sap/knowledge/modules/index.yaml` + `zh-CN/*.yaml` | 15 个模块/领域、49 条短条目、约 107 KB YAML | **只由 `sap-consult` 的 Node 脚本读取、建立词面索引并评分** |
| 命中简报 | `sap-artifacts/consult/<ID>/<ID>-brief-zh-CN.md` | 默认 top 5；实测 5 条命中约 13 KB Markdown（每次问题不同而变） | Agent 读简报并结合 stdout 摘要回答 |
| 增强全文参考 | `.agents/sap/knowledge/references/modules/<CODE>-enhancements.md` | 15 个文件、约 64 KB Markdown；完整 BAdI / 用户出口 / Enhancement Spot 表格 | **仅在用户明确要完整增强清单时按命中提示读对应一个文件** |

### 为什么不是让 AI 直接读 YAML

- 全量知识约 107 KB（49 条）；如果直接塞给模型，会占用大量上下文且与问题无关。
- 实际路径：`sap-consult` 脚本在 Node 内加载 YAML、构建 ASCII 词/中文二元组 + IDF 的确定性索引，按问题取默认 1–8 条（默认 5）命中，渲染为一份小简报；Agent 只读简报。
- YAML 适合机器解析和稳定 ID；长表格放 Markdown reference。两者都**不会**在未调用 `sap-consult` 时进入模型上下文。
- 也**不要**为了“看看有什么”直接 `cat` 全部 `knowledge/`。需要时先跑检索脚本；需要完整增强表时只读对应的一个 `<CODE>-enhancements.md`。

## 覆盖矩阵（v0.8.0）

| 模块 | 覆盖级别 | 条目/内容 |
|---|---|---|
| MM / SD / FI / CO / WM | 六类基础 + enhancement | 每模块 7 条：概览、流程、主数据与表、配置、集成、陷阱、增强入口 |
| PP / QM / PM / PS / TM / HCM / BW / Ariba / TR | **仅 enhancement（增强参考）** | 每模块 1 条 `*-ENHANCEMENTS-01` + 完整增强参考文件；不含该模块的流程、配置、表字段等完整知识 |
| CROSS | 流程/主数据 + enhancement | 4 条跨模块流程 + `CROSS-ENHANCEMENTS-01`（通用增强） |
| EWM / LE / BC | 未提供专属知识包 | 检索返回 `OUT_OF_SCOPE_ONLY`；WM 条目仅提醒 WM/EWM 边界 |

共 49 条知识条目：5×7 + 9×1 + 5 = 49。

**覆盖级别必须在回复中说明**：例如 QM 命中 `QM-ENHANCEMENTS-01` 只能回答增强入口参考，不能把它当作 QM 配置步骤/流程/表的完整答案；用户问“检验批采样方案怎么配置”时，要明确当前仅覆盖增强入口，未覆盖完整 QM 配置知识。

## 增强参考怎么用

- `sap-consult` 命中的 `enhancement` 条目会列出每类增强的代表名称和完整参考路径。
- 如果用户只需要方向/几个例子：直接基于简报回答并引用条目 ID（如 `[MM-ENHANCEMENTS-01]`）。
- 如果用户要**完整清单**：读该条目指向的**一个** `.agents/sap/knowledge/references/modules/<CODE>-enhancements.md`，不要同时读多个模块。
- 参考资料由 MIT 参考仓库的增强清单整理（去除韩文对照、统一表头）；表格中的说明保留英文原文。**不是 SAP 官方文档**，名称、接口签名、可用性、系统适用性必须在目标版本 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实。

## 常见问题与边界

- 问题是英文缩写/别名时，`sap-consult` 会把模块名/别名加权；仍建议用标准术语（例如 BAdI、CMOD、Enhancement Spot）。
- “绿色/高相关”只表示词面分数，不代表答案权威或正确。
- 结果里的 `knowledgeDigest` 是知识包文件摘要；知识包更新后需重新生成简报。
- 新增知识：在 `knowledge/modules/zh-CN/<CODE>.yaml` 增加稳定 ID 条目（或新模块时更新 `index.yaml` 与模块元数据），在 `knowledge/modules` 对应位置补充参考文档并跑 `node --test tests/consult.test.mjs`。不要直接在 SKILL.md 里堆全文。
