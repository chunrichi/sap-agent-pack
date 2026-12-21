# 领域知识目录（模块增强参考与检索）

本目录是 `sap-consult` 的内置知识包。设计目标是**把短而可检索的知识条目与按需读取的详细参考资料分开**，避免把长资料直接塞进模型上下文。

## 层的分工

- `modules/index.yaml`：18 个模块代码（17 个模块 + CROSS）的索引、别名、知识包路径。
- `modules/zh-CN/<CODE>.yaml`：**短检索条目**（稳定 ID、类别、标签、摘要、要点、caveat）。`sap-consult` 的 Node 脚本加载并评分，默认只把 1–8 条（默认 5）命中写入简报。
- `references/modules/<CODE>-{workflows,tcodes,tables,spro,bapi,enhancements}.md`：**按需长参考**（14 个模块 × 6 类 = 84 份 + README）。
- `references/{common,country,industry,relations}/`：通用、国家/地区、行业、跨模块关系参考（按需读取）。
- `abap/`：ABAP 命名规范参考；`policies/`：数据/只读/证据边界政策摘要。

不要把整个 `knowledge/` 目录或全部 YAML 直接交给模型读取；运行 `sap-consult` 即可。完整分层与 token 说明见 `.agents/skills/sap-consult/references/knowledge-guide.md`。

## 当前覆盖（v0.8.0 补齐后）

**共 127 条知识条目、18 个模块代码**（17 个模块 + CROSS）：

| 模块 | 条目 | 内容 |
|---|---|---|
| MM / SD / FI / CO / WM | 各 7 | 六类基础（概览、流程、主数据与表、配置、集成、陷阱）+ `*-ENHANCEMENTS-01` |
| PP / QM / PM / PS / TM / HCM / BW / Ariba / TR | 各 7 | 六类基础 + `*-ENHANCEMENTS-01` |
| EWM / LE / BC | 各 6 | 六类基础（无 enhancement 条目；EWM/LE 的参考仓库没有增强文档） |
| CROSS | 11 | 4 条跨模块流程 + 通用增强 + 通用参考/关系/国家/行业/ABAP/政策索引（共 6 条） |

所有 17 个模块均具备六类基础；14 个模块（MM 到 TR）有增强参考。`outOfScopeModules` 现在为空。

各模块详细参考：
- `references/modules/<CODE>-{workflows,tcodes,tables,spro,bapi,enhancements}.md`（14 个模块有 enhancement；EWM/LE/BC 没有 enhancement 参考文档，使用六类基础条目）。
- 通用：`references/common/{tcodes,tables,spro,bapi,naming-conventions,naming-conventions-objects}.md`。
- 国家/地区：`references/country/`（16 个文件，含 eu-common）；行业：`references/industry/`（14 个行业）。
- 跨模块关系：`references/relations/`（5 个领域 JSON）；ABAP：`abap/naming-conventions*.md`；政策：`policies/README.md`。

## 来源、边界与新增

- 资料来自参考仓库（MIT，见 `THIRD-PARTY-NOTICES.md`）：去除了韩文对照、统一中文表头，说明性技术文本保留英文；未逐项实机核实。
- 名称、接口签名、可用性与适用版本必须在目标系统 SE18/SE19、SMOD/CMOD、SE11/SE24 等核实；国家/行业/通用资料不构成税务、法律或客户配置结论。
- EWM/LE/BC 六类条目是通用整理；参考仓库只有它们的 `actions.json`，没有通用知识文档，因此没有从参考仓库迁入的增强参考。
- 新增知识：在对应 `modules/zh-CN/<CODE>.yaml` 的 `entries` 中加短条目（稳定 ID、`category`、`title`、`tags`、`summary`、`bullets`、`caveats`、`relatedModules`）。`category` 取值：overview/process/master-data/config/integration/pitfall/enhancement（语言包 `authoring/lang/zh-CN/consult.json` 的 `consult.categories` 也要有对应标签）。
- 新增完整长参考：放在 `references/modules/` 或相应参考目录，并在条目的要点里给出准确路径（按需读取）。
- 运行 `node --test tests/consult.test.mjs`（覆盖完整性/检索/边界）与 `npm test`。不要把全文堆进 `SKILL.md`。

知识规则与中文文案位于 `toolkit/lib/consult*.mjs` 与 `authoring/lang/zh-CN/consult.json`。
