# 领域知识目录（模块增强参考与检索）

本目录是 `sap-consult` 的内置知识包。设计目标是**把短而可检索的知识条目与按需读取的详细参考资料分开**，避免把长资料直接塞进模型上下文。

## 层的分工

- `modules/index.yaml`：模块索引、名称/别名、知识包路径和 `outOfScopeModules`。
- `modules/zh-CN/<CODE>.yaml`：**短检索条目**（稳定 ID、类别、标签、摘要、要点、caveat）。`sap-consult` 的 Node 脚本加载并评分，默认只把 1–8 条（默认 5）命中写入简报。
- `references/modules/<CODE>-enhancements.md`：**按需长参考**（完整增强表格、BAdI/用户出口/Enhancement Spot 名称与说明），只在用户要求完整增强清单时读对应一个文件。

不要把整个 `knowledge/` 目录或全部 YAML 直接交给模型读取；运行 `sap-consult` 即可。完整分层与 token 说明见 `.agents/skills/sap-consult/references/knowledge-guide.md`。

## 当前覆盖（v0.8.0）

| 模块 | 覆盖 | 条目 |
|---|---|---|
| MM / SD / FI / CO / WM | 六类基础 + 增强入口 | 每模块 7 条（概览、流程、主数据与表、配置、集成、陷阱、增强入口） |
| PP / QM / PM / PS / TM / HCM / BW / Ariba / TR | **仅增强参考** | 每模块 1 条 `*-ENHANCEMENTS-01` + 完整增强参考文件 |
| CROSS | 跨模块流程 + 通用增强 | 4 条流程/主数据 + `CROSS-ENHANCEMENTS-01` |
| EWM / LE / BC | 未提供专属知识包 | 检索返回 `OUT_OF_SCOPE_ONLY`；WM 条目仅提醒 WM/EWM 边界 |

共 **49 条知识条目**（5×7 + 9×1 + 5 = 49），`modules` 共 15 个代码（含 CROSS）。

- 增强参考来自参考仓库（MIT）各模块 enhancement 清单：已去韩文对照、统一中文表头、保留英文技术说明；**未逐项实机核实**，不是 SAP 官方文档或项目现状。
- 名称、接口签名、可用性与适用版本必须在目标系统 SE18/SE19、SMOD/CMOD、SE11/SE24 核实。
- PP/QM/PM/PS/TM/HCM/BW/Ariba/TR 目前**只有增强入口参考**，不能当作流程、配置框架或表字段的完整答案；回答时必须说明这一覆盖边界。
- 原始来源与 MIT 许可见 `THIRD-PARTY-NOTICES.md`；参考目录说明见 `references/modules/README.md`。

## 新增知识

1. 在对应 `modules/zh-CN/<CODE>.yaml` 的 `entries` 中加短条目（稳定 ID、`category`、`title`、`tags`、`summary`、`bullets`、`caveats`、`relatedModules`）。`category` 取值：overview/process/master-data/config/integration/pitfall/enhancement（语言包 `authoring/lang/zh-CN/consult.json` 的 `consult.categories` 也要有对应标签）。
2. 若增加完整长参考：放在 `references/modules/`，并在条目的要点里给出准确路径（按需读取）。
3. 新增模块还需更新 `modules/index.yaml` 的 `modules` 列表和模块包元数据；从未支持领域移出 `outOfScopeModules`。
4. 运行 `node --test tests/consult.test.mjs`（覆盖完整性/检索/边界）与 `npm test`。不要直接把全文堆进 `SKILL.md`。

知识规则与中文文案位于 `toolkit/lib/consult*.mjs` 与 `authoring/lang/zh-CN/consult.json`。
