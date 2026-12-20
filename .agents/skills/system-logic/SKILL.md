---
name: system-logic
description: 基于显式全系统证据图快照离线反演整体系统逻辑：校验节点、跨对象关系、入口、来源与缺口，确定性计算跨包依赖矩阵与循环、对象强连通循环、依赖分层、入口到数据/共享核心的完整可达链、数据重力、枢纽与覆盖指标，输出 8 个文件（自包含中文 HTML、Markdown、可机读 JSON、manifest、4 张 SVG）与运行证据。用于“梳理整个系统的逻辑 / 全系统调用与数据链路 / 跨包依赖与循环 / 端到端入口链路 / 不是只看一个模块或功能”的请求；不连接 SAP、不抓源码/运行时、不把静态引用推断成调用，也不替代业务/质量/上线评审。
---

# 全系统逻辑反演 system-logic（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式传入的 `--snapshot <system-scan.json>`，写本地报告与证据；**不连接 SAP、不联网、不抓源码/运行时、不修改快照或 SAP 对象**。

## 何时使用 / 不用于

- 用于：从一份覆盖全系统的**显式证据图**（节点、关系、入口、来源、缺口）回答整体逻辑问题：入口如何到达数据与共享核心、哪些包彼此依赖/成环、对象强连通循环、依赖分层、数据重力、最高枢纽、哪些入口/对象未被覆盖。
- 用于：替代“按单个模块/单个功能”的局部整理：同一张全系统图上统一口径分析，所有结果可追溯到节点/边与来源。
- 不用于：单对象源码规格（用 `abap-to-spec`/`abap-review`）、运行时调用链实时跟踪、业务流程发现、配置/角色权限评审、系统质量/性能/安全或上线签核。它只处理快照中的图证据。
- 不用于：从名称猜关系；没有边就没有边，未读取/未扫描/失败必须作为 `gaps` 或空覆盖披露。

## 前置与输入

1. 项目已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 的语言与 `artifactsDir`）；当前交付语言仅 `zh-CN`。项目不在当前目录用 `--root <dir>`。
2. 必须显式提供 `--snapshot <system-scan.json>`（本地只读 JSON 快照，schemaVersion 1）。本技能不负责采集/连接 SAP；采集由宿主/团队用只读导出完成并在 `meta.source`、`sources`、`gaps` 记录。
3. 输入只读不改写；结构/枚举/重复/引用/上限校验、分析和全部渲染在创建 run 与写任何产物之前完成，失败不写产物、不建 run。
4. 不写凭据、密钥、个人敏感信息或无关业务数据；报告只含快照中的对象名/包/描述/证据摘要。

### 快照 schema（schemaVersion 1）

- `meta`（必填）：`id`（2–64 位安全 ID，决定默认报告目录）、`synthetic`（显式布尔 true/false）、`source`（必填，≤1200，说明证据如何采集）、`title`、`caption`、`capturedAt`、`asOf`、`system`（≤240）、`version`、`description`（≤2400）可选。
- `scope`（可选）：`description`（≤1200）、`includedTypes`、`excluded`（各最多 40 项字符串，每项 ≤160）。
- `sources`（可选，最多 1000）：`{id,title,kind?,path?,summary?,status?}`；`status` 为 `provided|missing|unverified`（默认 provided）；`id` 唯一，供 `edge.evidenceRef` 引用。
- `nodes`（必填，非空，最多 20000）：`{id?,name,type,package?,origin?,tadirType?,module?,layer?,description?,sourceRef?,tags?}`。
  - `id` 缺省等于 `name`；节点 ID 唯一，格式 `[A-Za-z0-9_$./:@-]{1,180}`；`name` 必填、≤120 且不可含控制字符（允许 SAP 对象名中的空格）。同名不同对象请显式给不同 `id`（如 `type:name`）。
  - `type` 必填：`PROG|CLAS|INTF|FUGR|FUNC|TABL|STRU|VIEW|DDLS|SRVB|SRVD|BDEF|ENHO|TRAN|MSAG|TTYP|DTEL|DOMA|SXCI|DEVC|OTHER`。`tadirType` 可保留原始 SAP 对象类型（如 `IWMO`、`SUSH`）以便 `OTHER` 可追溯。
  - `origin`：`custom|standard|external|unknown`（默认 `custom`）；`package` 可选（≤80，`[A-Za-z0-9_$./-]`）。`description` ≤600 不会作为事实自动生成，由采集方提供。
- `edges`（可选，最多 120000）：`{from,to,kind,confidence?,evidence,evidenceRef?,locator?,occurrences?}`。
  - `from`/`to` 必须引用存在节点；同一 `from+to+kind` 不得重复（多次出现请聚合到 `occurrences`；同一对可保留不同 kind）。
  - 方向统一为 **关系源（消费者/依赖方/访问方）→ 目标（被调用/被引用/被访问/数据）**。`kind`：`calls`（调用）、`uses`（静态引用/使用）、`reads`、`writes`、`accesses`（读写未分的访问）、`implements`、`inherits`、`service-binding`、`exposes`、`other`（保留但不参与拓扑）。
  - 事实数据只能使用有证据的 kind：where-used 反向查询通常只能支持 `uses`/`accesses`，**不要**把它改写成 `calls` 或 `reads/writes`。`other` 不参与拓扑/可达/分层，只计入原始总数。
  - `confidence`：`direct|indirect|derived`（默认 direct）；`evidence` 必填（≤500）；`evidenceRef` 如提供必须是 `sources[].id`；`occurrences` 为 1–1000000 整数。
- `entries`（可选，最多 3000）：`{id,name,kind,node?,description?,evidence?,route?,unresolvedReason?}`。`kind`：`transaction|report|program|service|job|interface|other`。
  - `node` 与 `unresolvedReason` 二选一：指向已存在节点则可被解析；未解析必须写原因（缺省自动补“未关联入口对象”），**不得**用不存在节点或省略来解释为无逻辑。
- `gaps`（可选，最多 500）：`{code,message,severity?}`；`code` 大写标识 `[A-Z][A-Z0-9_]{1,63}`，`severity` 为 `info|warning|blocker`（默认 warning）。采集限制、失败、截断、范围外、静态语义等都要在此写明。

### 全系统证据如何取得（宿主/团队采集约定）

本技能报告脚本离线；采集不是本脚本的动作。推荐只读采集并把原始日志留存于项目/工作区（本仓库实机流程见 `tmp/stage10-live/`）：

1. 用隔离工作区的 `abap` CLI 只读获取对象目录（如 `TADIR` 的 DEVCLASS/OBJECT/OBJ_NAME）、入口（`TSTC`/`TSTCT`）、来源日志；不调用 create/push/delete/activate/transport/publish 等写命令。
2. 对自定义可索引对象按支持类型执行 `abap where-used <name> --type <CLAS|INTF|PROG|FUGR|TABL> --limit 500`，把返回的 `references` 反向解析为源对象→被引用目标：过滤包引用 `DEVC/*`、目标自身成员/自引用、空类型；类方法用 `parentUri` 归并到所属类，函数模块归并到函数组；把 `gradeDirect` 映射 direct，否则 indirect；记录 `totalCount/truncated` 及查询错误。不要声称已覆盖不支持的目标类型、动态调用或运行时。
3. 把查询成功/失败/截断、支持/未扫描类型、入口范围（例如仅自定义 T-code）、静态引用语义、读写未分等写入 `gaps`；把原始查询文件/路径写入 `sources`；保留对象原始类型到 `tadirType`。
4. 推荐扩展采集（后续补证）：源码级 reads/writes/calls（`abap pull`/`abap analyze` 或 `abap-to-spec`）、服务/接口注册与消费者、后台/服务/消息/IDoc/作业入口、标准对象依赖、运行时 trace/使用统计。补入时分别标注 confidence、evidence 与新的 gaps。

## 执行

~~~bash
node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot <system-scan.json>
node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot <system-scan.json> --id <ID> --root <dir>
~~~

- `--snapshot` 必填；相对路径按项目根解析。`--id` 覆盖报告/目录 ID（默认 `meta.id`）。`--root` 指定已初始化项目根。
- 任何参数/ID/JSON/结构/引用/上限/渲染错误都返回非零退出码与 stderr JSON `{ok:false,error:{code,message}}`；不写产物、不建 run。

## 确定性分析口径（同样的快照边 → 同样的结论）

1. **图与过滤**：`other` 边不参与拓扑、可达、分层、矩阵、循环；自环不计入入/出度与入口遍历，但独立保留为自引/循环提示。入度 = 其他对象指向该节点；出度 = 该节点指向其他对象；总度数 = 入度+出度。
2. **入口全链路**：从每个已解析入口节点沿所有非 other 边做有向 BFS 得到可达闭包；统计可达对象/数据存储（`TABL/VIEW/DDLS`）、最近数据存储与访问类型（来自 `reads/writes/accesses` 入边）。未解析入口不遍历；无出边入口标 `no-outgoing`（不视为空实现）。
3. **代表链**：对所有节点按非 other 非自环边求 SCC 并凝聚成 DAG（强连通循环合并为一步）；在凝聚 DAG 上做最长路径 DP，长度按节点数，同长优先收尾于数据存储 SCC，再按稳定 SCC 序号；链最多展示 12 个节点并标 `chainTruncated`，`chainLength` 保留完整层数。代表链是最长静态路径的确定性代表，**不是**唯一/全部/运行时路径。
4. **共享核心**：统计至少被 2 个已解析入口的可达闭包同时覆盖的节点（含入口自身与数据存储），按可达入口数降序、度数、名称排序。
5. **跨包依赖**：只统计 origin=custom 的源→自定义目标且包不同的非 other 边，按源包→目标包聚合计数与 kind；同时统计包内边、外部出边；包级 SCC 对跨包对图计算（大小>1 为包循环）；内聚度 = 包内边 /（包内边 + 跨包出边），无分母为 null。矩阵取按对象数前 8 与按跨包度前 8 的并集（≤12 包），`truncatedPackages` 标出未展开包。
6. **对象循环**：对依赖类边 `calls/uses/implements/inherits/service-binding/exposes` 做 SCC；大小>1 或依赖类自环（单节点）记循环。**不把数据边**计入对象循环。循环是架构核实信号，不等于缺陷。
7. **计算分层**：对非 other 非自环边（逻辑+数据）做 SCC 与凝聚 DAG；无出边的汇 SCC（数据存储/被依赖端）层 0，其前驱层=后继最大层+1；自定义对象分配层；无任何非 other 边的节点计 `unassigned`。最多展示 30 层并标 `truncated`。层级是图推导，不是 SAP 官方分层或运行时深度。
8. **数据重力**：按数据边 `reads/writes/accesses` 聚合到目标类型为 `TABL/VIEW/DDLS` 的节点：reads、writes、accesses、operations、不同调用方数、入口覆盖（可达入口数）；top 15 + 写入目标 top 10。`accesses` 表示读写未分，不可当作读或写。
9. **枢纽/孤立/未覆盖**：对象枢纽按总度数前 12；孤立 = 非 other 入度+出度+自环均为 0；入口未覆盖 = 自定义对象不在任何已解析入口可达闭包中（不等于未使用）。
10. **覆盖指标与 verdict**：仅表示证据覆盖，不是质量/正确性分数。覆盖项：全节点/自定义节点有边率、直接证据边占比、入口解析率、入口有出边率、入口可达自定义对象率、数据操作语义已知率。`verdict`：`red` 若存在 blocker 或 0 条边 或（有入口但全部未解析）；`amber` 若存在 warning / 未解析入口 / 无出边入口 / 数据操作语义未知 / 入口可达自定义 <50%；否则 `green`。始终输出结论文本与缺口。
11. **规则推导 gap 代码**：`NO_ENTRIES`、`UNRESOLVED_ENTRIES`、`ENTRY_NO_OUTGOING`、`NO_DEPENDENCY_EDGES`、`NO_DATA_EDGES`、`DATA_OPERATION_UNKNOWN`、`ISOLATED_OBJECTS`、`ENTRY_REACHABILITY_PARTIAL`、`OTHER_RELATIONS_IGNORED`、`SELF_REFERENCES`、`ENTRY_CHAIN_TRUNCATED`、`CYCLE_LIST_TRUNCATED`、`NO_CUSTOM_NODES`。输入 `gaps` 原样保留并标记 `origin=input`，引擎叠加 `origin=engine`。
12. **范围说明**：以上只使用快照中的边/入口；动态调用、接口多态、配置驱动、运行时分支、标准对象内部关系、未采集的入口类型不会自动出现。

## 产物与证据（固定 8 个产物文件 + 运行证据）

- 目录：`<artifactsDir>/logic/<reportId>/`（默认 `sap-artifacts/logic/<id>/`）：
  - `index.html`：自包含离线中文报告（粘性目录、覆盖结论/KPI、跨包矩阵、入口链、数据重力、循环/枢纽、来源与全部缺口、移动端与打印样式；无脚本/外链）。
  - `index.md`：同口径 Markdown。
  - `system-logic.json`：完整机器可读分析（节点/边/入口/来源/缺口、counts、coverage、verdict、nodeMetrics、packages、layers、objectCycles、hubs、entryResults、shared、data、provenance）。
  - `manifest.json`：文件清单/字节/SHA-256、快照摘要、verdict、counts、gaps 代码与边界声明。
  - `diagrams/system-topology.svg`、`entry-flow.svg`、`logic-layers.svg`、`data-gravity.svg`：4 张确定性 SVG（拓扑最多 8 包/14 边；入口最多 5 条链/每条显示 6 步；分层最多 30 层；数据重力 Top 8）。
- 运行证据：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`，包含 snapshot-read、system-logic-analyzed（inferred）、system-logic-rendered、run-finished。
- stdout JSON：`ok`、`skill`、`version`、`reportId`、`snapshotId`、`title`、`tone`、`verdict`、`snapshotSynthetic`、`snapshotHash`、`resultSummary`、`warnings`（唯一 gap code）、`portalPath`、`markdownPath`、`jsonPath`、`manifestPath`、`diagrams`、`outputCount`、`outputs`、`runId`。
- 所有来自快照的文本在 HTML/属性/SVG/Markdown 中统一转义；合成 `meta.synthetic:true` 在 HTML/Markdown/stdout 显示合成声明；不将合成样例称为真实系统。
- 上限：快照 ≤64 MiB；节点 ≤20000、边 ≤120000、入口 ≤3000、来源 ≤1000、输入 gaps ≤500。超限拒绝且不写产物。

## 常见错误码（均为非零退出，stderr `{ok:false,error:{code,message}}`）

- 参数：`INVALID_ARGUMENTS`、`INVALID_ID`、`SNAPSHOT_REQUIRED`、`SNAPSHOT_NOT_FOUND`、`SNAPSHOT_TOO_LARGE`、`INVALID_SNAPSHOT_JSON`、`NOT_INITIALIZED`、`UNSUPPORTED_LANGUAGE`。
- 快照：`UNSUPPORTED_SCHEMA_VERSION`、`INVALID_SNAPSHOT`、`INVALID_META`、`MISSING_META_ID`、`INVALID_META_ID`、`INVALID_SYNTHETIC`、`MISSING_META_SOURCE`、`INVALID_SOURCES`/`INVALID_SOURCE`、`DUPLICATE_SOURCE`、`INVALID_SCOPE`、`MISSING_NODES`、`INVALID_NODE`、`MISSING_NODE_NAME`、`INVALID_NODE_NAME`、`INVALID_NODE_ID`、`DUPLICATE_NODE`、`MISSING_NODE_TYPE`、`INVALID_NODE_TYPE`、`INVALID_NODE_ORIGIN`、`INVALID_PACKAGE`、`INVALID_NODE_TADIR_TYPE`、`INVALID_NODE_TAGS`。
- 关系/入口/缺口：`INVALID_EDGES`、`UNKNOWN_EDGE_NODE`、`INVALID_EDGE_KIND`、`DUPLICATE_EDGE`、`INVALID_CONFIDENCE`、`MISSING_EDGE_EVIDENCE`、`UNKNOWN_SOURCE_REF`、`INVALID_OCCURRENCES`、`INVALID_ENTRIES`、`INVALID_ENTRY_ID`、`DUPLICATE_ENTRY`、`INVALID_ENTRY_KIND`、`UNKNOWN_ENTRY_NODE`、`INVALID_ENTRY`、`INVALID_GAPS`/`INVALID_GAP`、`INVALID_GAP_CODE`、`INVALID_GAP_SEVERITY`、`TOO_MANY_*`。

## 边界与诚实性

- 本技能不会补造缺失关系或把 `accesses`/`uses` 升级成 `calls`/`reads`/`writes`；静态证据与运行时调用、业务正确性、性能、安全、合规、上线之间不能等同。
- 覆盖/verdict 只由显式输入与规则推导，不连接任何 SAP 工具、不读取实时系统/源码/配置/日志；不保证“全量”超出快照范围。要提升准确度请补边/入口/来源并更新 `gaps` 后重跑。
- 不修改 `.agents/` 以外的运行配置、SAP 对象、传输、业务数据或业务单据；不审批/不签核。
