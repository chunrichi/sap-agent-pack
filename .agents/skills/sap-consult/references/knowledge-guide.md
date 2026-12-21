# sap-consult 知识使用指南（按需读取）

> 这个文件写给运行 `sap-consult` 的 Agent：先看 `SKILL.md` 的流程与命令。本页说明知识目录结构、覆盖级别、如何检索以及 token 边界。**不要为了回答问题而直接读取整个 `knowledge/` 目录或全部 YAML。**

## 知识分层

| 层 | 位置 | 规模/用途 | 谁读取 |
|---|---|---|---|
| 入口 | `.agents/skills/sap-consult/SKILL.md` | 流程、命令、回答与边界 | Agent（调用该 skill 时） |
| 检索数据 | `.agents/sap/knowledge/modules/index.yaml` + `zh-CN/*.yaml` | 18 个模块代码、127 条短条目、约 207 KB YAML | **只由 `sap-consult` 的 Node 脚本读取、建立词面索引并评分** |
| 命中简报 | `sap-artifacts/consult/<ID>/<ID>-brief-zh-CN.md` | 默认 top 5；实测 5 条命中约 13 KB Markdown（随问题变化） | Agent 读简报并结合 stdout 摘要回答 |
| 模块详细参考 | `.agents/sap/knowledge/references/modules/<CODE>-{workflows,tcodes,tables,spro,bapi,enhancements}.md` | 14 模块 × 6 类，约 276 KB Markdown | **仅在需要详细清单时按命中提示读对应一个文件** |
| 通用/关系/国家/行业等 | `references/{common,country,industry,relations}/`、`abap/`、`policies/` | 约 146 KB 的按需参考 | 仅在触发相应主题时读取**一个**文件 |

### 为什么不是让 AI 直接读 YAML

- 全量检索知识约 207 KB（127 条）；如果直接塞给模型，会占用大量上下文且与问题无关。
- 实际路径：`sap-consult` 脚本在 Node 内加载 YAML、构建 ASCII 词/中文二元组 + IDF 的确定性索引，按问题取默认 1–8 条（默认 5）命中，渲染为一份小简报；Agent 只读简报。
- YAML 适合机器解析和稳定 ID；长表格放 Markdown reference。两者都**不会**在未调用 `sap-consult` 时进入模型上下文。
- 也**不要**为了“看看有什么”直接 `cat` 全部 `knowledge/`。需要时先跑检索脚本；需要详细参考时只读对应的一个文件。

## 覆盖矩阵（v0.8.0 补齐后）

| 模块 | 条目 | 详细参考 |
|---|---|---|
| MM / SD / FI / CO / WM | 各 7：六类基础 + enhancement | 6 类参考齐全 |
| PP / QM / PM / PS / TM / HCM / BW / Ariba / TR | 各 7：六类基础 + enhancement | 6 类参考齐全 |
| EWM / LE / BC | 各 6：六类基础 | 无 enhancement 参考（参考仓库没有该文档） |
| CROSS | 11：4 跨模块流程 + 增强 + 通用/关系/国家/行业/ABAP/政策索引 | 通用参考在 `references/common/` 等目录 |

共 **127 条知识条目、18 个模块代码**。17 个模块全部有六类基础；14 个模块有增强参考。原 `outOfScopeModules` 已清空。

**覆盖边界必须如实说明**：所有条目都是通用参考，不代表目标 SAP 版本或客户现状；增强参考未逐项实机核实。提及国家/税务/合规或 EWM/LE/BC 等细节时，说明是通用参考并建议目标系统/负责人核实。

## 参考文件怎么用（按需，一次只读一个）

- 一次命中只给短条目与相关路径。用户要“完整清单/详细步骤/表/SPRO/BAPI”时，读条目指向的**一个**文件，例如 `.agents/sap/knowledge/references/modules/QM-workflows.md` 或 `QM-tcodes.md`；不要一次读同模块全部文件，更不要读全目录。
- 通用知识：`references/common/{tcodes,tables,spro,bapi,naming-conventions,naming-conventions-objects}.md`（按问题取一个）。
- 国家/地区：`references/country/<code>.md`（16 个，含 `eu-common.md`；仅当用户问某国家/地区时读一个）。
- 行业：`references/industry/<name>.md`（14 个；按项目行业读一个）。
- 跨模块关系：`references/relations/<domain>.json`（5 个域：procurement、orders、supply、controlling、finance；按需读一个）。
- ABAP 命名规范在 `knowledge/abap/`；数据/只读政策在 `knowledge/policies/README.md`。
- 参考资料由 MIT 参考仓库整理（`THIRD-PARTY-NOTICES.md`）；去除韩文对照、统一中文表头、保留英文技术说明；不是 SAP 官方文档，必须在目标版本 SE18/SE19、SMOD/CMOD、SE11/SE24 等核实。

## 常见问题与边界

- 问题是英文缩写/别名时，`sap-consult` 会把模块名/别名加权；仍建议用标准术语（例如 BAdI、CMOD、Enhancement Spot、MRP）。
- “高相关”只表示词面分数，不代表答案权威或正确。
- 检索只加载 `modules/` 的短条目；`references/`、国家、行业等长文档**不会**自动进入简报。
- 结果里的 `knowledgeDigest` 是知识包文件摘要；知识包更新后需重新生成简报。
- 新增知识：在 `modules/zh-CN/<CODE>.yaml` 增加条目（新模块还要更新 `index.yaml` 与模块元数据），长参考放对应 references 目录并运行 `node --test tests/consult.test.mjs` 与 `npm test`。不要直接在 SKILL.md 里堆全文。
