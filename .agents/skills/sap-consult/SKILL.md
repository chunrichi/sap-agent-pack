---
name: sap-consult
description: 基于内置中文模块知识包做只读咨询检索并生成带引用的咨询简报：当前覆盖 MM 物料管理、SD 销售与分销、FI 财务会计、CO 管理会计、WM 仓库管理及跨模块流程（P2P、O2C、R2R、企业结构/主数据），按问题检索相关流程、事务代码、主数据/表、配置框架、集成与版本陷阱。用于“MM 采购流程怎么走 / FI 与 SD 怎么衔接 / 成本中心和总账关系 / WM 和 EWM 怎么选 / 帮我解释某个模块知识点”等咨询问题。当前 v0.8.0 只做文本检索与引用，不连接 SAP、不读取客户系统配置、不替代目标版本/标准文档核实；PP、QM、PM、PS、EWM 等未提供详细知识包。
---

# SAP 模块知识咨询（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只从内置知识包检索并生成证据简报；不连接 SAP、不修改知识包、不给出可执行的配置指令。

## 何时使用

- 用户询问 SAP 模块的业务流程、常见事务代码、主数据/关键表、配置框架、跨模块集成点或版本差异。
- 希望得到带可追溯知识条目 ID 的中文解释与后续核实建议。
- 不用于：查询客户实时 SAP 配置/数据、生成可直接执行的配置步骤或代码、替代 SAP Help/SAP Note/项目蓝图、详细 EWM/PP/QM/PM/PS 等未交付知识包的问题、财务/税务正式意见。

## 当前知识覆盖（v0.8.0）

- 模块包：`MM` 物料管理、`SD` 销售与分销、`FI` 财务会计、`CO` 管理会计、`WM` 仓库管理（经典 LE-WM 概念与边界）；另有 `CROSS` 跨模块集成：P2P、O2C、R2R、企业结构/主数据。
- 每个模块包含 6 类条目：概览、流程与事务、主数据与表、配置框架、集成、版本陷阱；共 34 条知识条目（5×6 + 4）。知识源位于 `.agents/sap/knowledge/modules/`（`index.yaml` 与 `zh-CN/*.yaml`），是人工整理的通用基线，不是 SAP 官方文档全文或客户配置快照。
- **未提供详细知识包**：PP、QM、PM、PS、EWM、TM、LE、HCM、BW、Ariba、TR、BC 等。WM 包只对经典 WM 与 EWM 的边界做提醒，不覆盖 EWM 详细配置/表/任务/波次。问题仅指未覆盖模块时，检索会返回 0 条且标注未覆盖，不得自由发挥作答。

## 执行

1. 将用户问题保留为完整、具体的自然语言（包含模块/业务对象/任务），不要添加未经确认的系统名/配置值。
2. 运行检索脚本（项目必须已由 `sap-setup` 初始化；脚本只写本地报告与运行证据）：

```bash
node .agents/skills/sap-consult/scripts/sap-consult.mjs --question "<用户问题>" --top 5
# 可选：--module MM,SD 限定已覆盖模块；--id <稳定ID> 指定输出目录/简报 ID；--root <dir> 指定项目根
# 一般不要主动加 --module，让相关跨模块条目一并参与检索；用户明确限定范围时才加
```

3. 读取 stdout JSON 与 `markdownPath` 指向的简报；按命中条目作答。

## 如何回答（重要）

- **有命中**（`hitCount > 0`）：用中文直接回答用户问题，先给简明结论/主线，再按需要列流程、关键对象/T-code/表、集成点和注意事项。每个关键结论后用知识条目 ID 标注依据，例如 `[MM-PROCESS-01]`、`[CROSS-P2P-01]`；简报路径附在结尾。不要把简报整篇复制成回复，也不要添加知识条目未支撑的具体配置路径、增强名称或字段值。
- **命中不足/零命中**（`hitCount = 0`，`warnings` 可能含 `NO_KNOWLEDGE_HIT`）：明确说“当前内置知识包未覆盖/未找到足够相关的条目”，列出 `outOfScopeMentions`（若有）与当前支持范围；可建议用户缩小问题或后续补充对应知识包。不要给猜测性答案、不要假称查询了 SAP 文档。
- **提到未覆盖领域但有已覆盖模块命中**：例如问“WM 与 EWM 如何选”，可以回答 WM 包中的选型边界并引用条目，但必须明确 EWM 详细能力/配置/表不在当前知识包范围；`outOfScopeMentions` 列出 EWM 时在回复中说明。
- **版本/环境**：SAP 版本（ECC/S/4HANA）、部署模式、激活的业务功能与实际配置会改变事务代码/表/配置路径；回答中要说明“通用基线，需在目标系统核实”，不能声称已验证客户配置。
- **不改系统**：不要给出可以直接执行的生产变更命令；涉及财务/税务/合规模糊处建议相应负责人确认。

## 产物与证据

- `sap-artifacts/consult/<ID>/<ID>-brief-zh-CN.html`（自包含中文简报）及同目录 `.md`、`.json`；JSON 含 `knowledgeHits` 完整命中详情与 `resultSummary`。
- `.sap-workbench/runs/<runId>/`：`run.json`、`evidence.jsonl`，记录问题、限定模块、命中条目 ID、knowledge digest（SHA-256）、是否未命中与输出路径。
- stdout JSON：`ok`, `consultationId`, `question`, `hitCount`, `matchedModules`, `outOfScopeMentions`, `topHits`（id/module/category/title/score）、`warnings`, `resultSummary`, `htmlPath`, `markdownPath`, `jsonPath`, `runId`。知识包摘要（`knowledgeDigest`）写入简报模型与证据，便于识别知识基线版本。

## 检索与限制

- 检索为确定性文本匹配/排序（标题、标签、摘要、要点、注意事项的 ASCII 词与中文二元组 + IDF 权重、标签命中、模块提及加权）；不理解语义改写，不调用外部搜索、大模型或 SAP。中文口语/同义词可能需要用户补充标准术语或知识条目补充。
- 模块过滤（`--module`）只返回该模块条目，不自动混入跨模块条目；问题跨模块时建议不加过滤。
- 命中分数只表示词面相关度，不代表权威程度或答案正确性；排序第一的条目也可能不完整。
- 未实现：自动知识更新/同步、SAP 实时配置查询、向量语义检索、其他语言知识包、详细 EWM/PP/QM/PM/PS/... 知识包、引用外部 SAP Help/Note。

## 失败处理

stderr JSON `{ok:false,error:{code,message}}`，常见错误码：`NOT_INITIALIZED`、`INVALID_ARGUMENTS`（缺 `--question`）、`INVALID_QUESTION`（少于 2 或超过 500 字符）、`INVALID_TOP`、`INVALID_ID`、`UNSUPPORTED_MODULE`（过滤了未交付模块）、`INVALID_KNOWLEDGE_INDEX`/`KNOWLEDGE_MISSING`/`INVALID_KNOWLEDGE_PACK`（知识包内部错误）。只需修正问题/参数后重试一次；不要修改知识包或绕过错误。

## 交付回复

中文、简洁、有引用 ID：先给结论，再给与问题相关的流程/对象/集成/注意事项，列明通用基线与核实边界；如未命中或部分未覆盖必须直说，并给出简报或检索状态。不要仅输出文件路径而不回答问题。
