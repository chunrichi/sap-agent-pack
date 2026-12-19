---
name: cbo-relation-map
description: 基于客户业务对象关系快照生成中文只读 CBO 关系图报告：校验 nodes/edges 与每条关系的 stated/inferred 来源，计算排除 DDIC typing 后的业务 hub、连通分组、孤立点、邻接表与直接/间接影响面提示，并在自包含 HTML 中输出确定性内联 SVG 关系图（节点按类型着色、边带箭头、推断关系虚线、超过 30 节点绘制 Top hub 子图），同时输出 Markdown 与 JSON。用于“画客户业务对象关系图 / CBO 对象依赖关系 / 看哪些对象是关系 hub / 找孤立对象或连通分组 / 评估变更影响面”。当前 v0.5.0 只读消费显式 --snapshot 的 JSON 快照，不连接 SAP、不读取实时对象或源码、不修改对象，关系来源与影响面仅为快照口径。
---

# CBO 客户业务对象关系图（v0.5.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只分析显式传入的 JSON 关系快照并写本地报告与证据；不连接 SAP、不读取实时对象目录、不修改对象。

## 何时使用

- 已有客户业务对象之间的引用/依赖关系快照（DDIC typing、视图基表、程序读写、调用等），需要一张确定性的中文关系图与结构化分析。
- 需要区分快照明确声明的边（\`stated\`）与快照提供方标注为规则推断的边（\`inferred\`），计算业务 hub、连通分组、孤立点、邻接表与影响面提示。
- 生成可离线查看的 HTML（内联 SVG 关系图）、Markdown 与 JSON 报告供架构评审或盘点讨论。
- 不用于：实时查询 SAP 调用链、读取 ABAP 源码做语法/数据流分析、自动修改或重构对象、生成生产变更结论。

## 输入：关系快照（schemaVersion 1）

脚本只读取 \`--snapshot\` 指定的规范化 JSON（不自动读取绑定，也不连接 SAP）。**必须显式提供 \`meta.synthetic\` 布尔值**；合成样例在报告中显示合成声明。

- \`meta\`：\`id\`（2–64 位安全字符，默认报告 ID/目录名）、\`synthetic\`（显式 true/false）、\`capturedAt?\`、\`source?\`、\`system?\`（仅作展示）。
- \`nodes\`：非空数组，**最多 60 个节点**；每个节点：
  - \`name\`：必填，1–80 位字母、数字、下划线或斜杠，不含空白；不区分大小写唯一，并作为边端点引用键。
  - \`type\`：必填，取值与盘点技能相同：\`table | structure | view | data-element | domain | table-type | search-help | program | class | interface | function-module | cds-view | behavior-definition | service-definition | message-class\`。
  - \`package\`：必填，1–60 位字母、数字、\`$\`、下划线或斜杠。
  - \`description\`：必填非空字符串，最多 500 字符；\`module?\`：可选 1–16 位字母、数字、下划线或连字符。
- \`edges\`：可选数组（省略视为空数组），**最多 120 条边**；每条 \`{from, to, kind, provenance}\`：
  - \`from\` 为使用/依赖方节点名，\`to\` 为被使用/被依赖方节点名，二者必须是已存在节点且不能相同（自环拒绝）。
  - \`kind\` 必填，取值 \`typing | check-table | value-table | search-help | view-base | program-read | program-write | program-call | function-call | class-use | interface-impl | uses | includes | enhancement | message | table-foreign-key\`。
  - \`provenance\` 必填且只能是 \`stated\`（快照明确声明的直接关系）或 \`inferred\`（快照提供方标注为规则推断的关系）；不得省略或使用其他值。
  - 同一 \`from/to/kind\` 只允许一条边（即使 \`provenance\` 不同也视为重复）。

\`\`\`json
{"schemaVersion":1,"meta":{"id":"CBO-GRAPH-01","synthetic":true,"capturedAt":"2026-12-20T10:00:00+08:00","source":"合成样例：客户对象关系导出","system":{"sid":"DEV","client":"100"}},"nodes":[{"name":"ZMMR_PO_TRACK","type":"program","package":"ZMM","description":"采购订单跟踪报表"},{"name":"ZMMT_PO_HDR","type":"table","package":"ZMM","description":"采购订单抬头（合成样例）"},{"name":"ZMM_FM_PO_CHECK","type":"function-module","package":"ZMM","description":"采购订单检查函数"},{"name":"ZMM_DE_PO_TYPE","type":"data-element","package":"ZMM","description":"采购订单类型元素"},{"name":"ZMM_DOM_PO_TYPE","type":"domain","package":"ZMM","description":"采购订单类型域"},{"name":"ZMMT_PO_ORPHAN","type":"table","package":"$TMP","description":"无关系的孤立表"}],"edges":[{"from":"ZMMR_PO_TRACK","to":"ZMMT_PO_HDR","kind":"program-read","provenance":"stated"},{"from":"ZMMR_PO_TRACK","to":"ZMM_FM_PO_CHECK","kind":"function-call","provenance":"stated"},{"from":"ZMM_FM_PO_CHECK","to":"ZMMT_PO_HDR","kind":"program-read","provenance":"stated"},{"from":"ZMMT_PO_HDR","to":"ZMM_DE_PO_TYPE","kind":"typing","provenance":"stated"},{"from":"ZMM_DE_PO_TYPE","to":"ZMM_DOM_PO_TYPE","kind":"typing","provenance":"inferred"}]}
\`\`\`

## 执行

\`\`\`bash
node .agents/skills/cbo-relation-map/scripts/cbo-relation-map.mjs --snapshot <graph.json>
# 可选：--id <报告ID> 覆盖产物目录/文件名（默认 meta.id）；--root <dir> 指定已初始化项目根目录
\`\`\`

- 项目须先由 \`sap-setup init\` 初始化；脚本读取项目根的 \`.sap-workbench/project.yaml\` 以确定语言与产物目录。
- \`--snapshot\` 相对路径按项目根解析，也可给绝对路径；输入文件不被修改。参数、ID、快照校验全部在写产物与创建 run 之前完成，非法输入不写产物或运行证据。

## 确定性规则摘要

- **度数**：\`totalDegree = totalIn + totalOut\`；\`typingDegree\` 只统计 \`kind === 'typing'\` 的边（入+出）；\`businessDegree = totalDegree − typingDegree\`（其余 kind 均计入业务关系，包括 \`check-table/value-table/search-help\` 等 DDIC 引用）。\`businessIn/Out\` 为非 typing 入/出边数。
- **业务 hub**：仅取 \`businessDegree > 0\` 的节点，按 \`businessDegree\` 降序、\`totalDegree\` 降序、名称升序取前 10 个；纯 typing 节点不会进入业务 hub。**typing hub** 单列：按 \`typingDegree\` 降序、\`totalDegree\` 降序、名称升序取前 5 个。
- **连通分组**：将全部边视为无向边做连通分量（含单节点分组），按组大小降序、首个节点名称升序编号 \`C-01…\`；\`connectedGroups\` 为多节点分组数。
- **孤立点**：\`totalDegree = 0\` 的节点（没有任何入边或出边）。
- **邻接与影响面**：\`adjacency\` 按节点列出全部出边/入边；影响面仅对业务 hub 给出，沿非 typing 边计算——\`directDependents\` 为非 typing 入邻居数，\`transitiveDependents\` 为反向可达的其他节点数；\`directDependencies\` / \`transitiveDependencies\` 沿正向同理。提示级别：\`transitiveDependents ≥ 3 → high\`；否则 \`transitiveDependents ≥ 1\` 或 \`directDependencies ≥ 2 → medium\`；否则 \`low\`。这些都是快照口径的推断提示，不是生产影响结论。
- **SVG 绘制范围**：节点数 ≤ 30 时绘制全部节点；31–60 个节点时仅绘制按 \`businessDegree\` 降序、\`totalDegree\` 降序、名称升序选出的前 30 个 hub 子图，并给出 \`warnings: ["GRAPH_TRUNCATED"]\`。无论是否截断，HTML 边表、邻接表与 JSON 均保留全部节点与全部边；超过 60 节点或 120 边直接报 \`GRAPH_TOO_LARGE\`。
- **SVG 视觉**：确定性环形布局（超过 10 个可见节点时用内/外双环），节点按 \`type\` 着色并在圆内编号，编号与图例对应；边为贝塞尔箭头，实线表示 \`stated\`、虚线表示 \`inferred\`，颜色表示关系分组；纯内联 SVG，无外部资源、无脚本、无随机。
- 输出顺序、排名、分组与布局均为确定性；输入节点或边顺序不影响分析结果（报告 \`generatedAt\` 与 runId 除外）。

## 产物与证据

- \`sap-artifacts/cbo/<id>/<id>-cbo-relation-map-zh-CN.html\`（自包含离线中文报告，含内联 SVG 关系图）及同目录 \`.md\`、\`.json\`；\`<id>\` 默认 \`meta.id\`，可用 \`--id\` 覆盖（2–64 位字母、数字、点、下划线或连字符）。
- HTML 保留统一报告头部、关键指标、摘要、合成声明（仅 \`meta.synthetic: true\` 时显示）、只读声明、内联 SVG、图例、全部章节与快照 SHA-256 指纹；移动端可用（图形区域可横向滚动）。
- \`.sap-workbench/runs/<runId>/\`：\`run.json\` 与 \`evidence.jsonl\`，记录快照 ID/SHA-256/字节数/是否合成、分析计数、SVG 模式/可见节点边数、输出路径与警告；事件含 \`snapshot-read\`、\`relation-graph-analyzed\`、\`relation-graph-svg-rendered\`、\`cbo-report-rendered\`。
- stdout JSON 摘要：\`ok\`, \`skill\`, \`reportId\`, \`title\`, \`verdict\`, \`tone\`, \`snapshotSynthetic\`, \`resultSummary\`（\`counts\`, \`byType\`, \`byKind\`, \`byProvenance\`, \`topHubs\`, \`typingHubs\`, \`components\`, \`isolatedNodes\`, \`display\`）, \`counts\`, \`topHubs\`, \`graphPath\`, \`htmlPath\`, \`markdownPath\`, \`jsonPath\`, \`runId\`, \`warnings\`。\`graphPath\` 即包含内联 SVG 的 HTML 报告路径。
- JSON 报告额外包含完整 \`graph\` 分析（节点指标、impact、全部边、邻接、连通分组、display 范围等），供程序化处理。

## 失败处理（stderr JSON \`{ok:false,error:{code,message}}\`）

- 环境/参数：\`NOT_INITIALIZED\`、\`UNSUPPORTED_LANGUAGE\`、\`INVALID_ARGUMENTS\`、\`SNAPSHOT_REQUIRED\`、\`INVALID_ID\`、\`SNAPSHOT_NOT_FOUND\`、\`INVALID_ARTIFACTS_DIR\`。
- 快照结构：\`INVALID_SNAPSHOT_JSON\`、\`UNSUPPORTED_SNAPSHOT_VERSION\`、\`INVALID_SNAPSHOT_META\`（\`meta\`/\`meta.synthetic\`/\`meta.id\` 问题）、\`INVALID_SNAPSHOT\`、\`NO_NODES\`（节点缺失或空数组）、\`GRAPH_TOO_LARGE\`（节点 > 60 或边 > 120）。
- 节点：\`INVALID_NODE\`（名称/包/描述/module 非法或缺失）、\`DUPLICATE_NODE\`（节点名重复，不区分大小写）、\`INVALID_OBJECT_TYPE\`（类型不受支持）。
- 边：\`INVALID_EDGE\`（边结构非法，缺 from/to 等）、\`DANGLING_EDGE\`（端点不在 nodes 中）、\`SELF_LOOP\`（from 与 to 相同）、\`INVALID_EDGE_KIND\`（kind 不受支持）、\`INVALID_PROVENANCE\`（provenance 缺失或不是 stated/inferred）、\`DUPLICATE_EDGE\`（同一 from/to/kind 重复）。
- 只需按 message 修正参数或快照后重试一次；不要改脚本、伪造快照或绕过校验。校验失败时不会产生 \`sap-artifacts/cbo/\` 产物或 run 目录。

## 范围限制

- 未实现：连接 SAP 实时读取对象/调用链/源码、跨系统依赖、运行时影响分析、自动修改/重构对象、生成生产变更建议、非 zh-CN 交付语言。
- 邻接、连通分组、hub、孤立点与影响面完全取决于输入快照中的节点与边；快照未提供的动态调用、跨系统引用、表联接或业务入口不会被推断补全。\`inferred\` 边不是系统事实，使用前需结合源码、调用链与目标系统核实。
- 报告不是 SAP 官方依赖分析、架构评审签核或有生产影响的结论；合成快照仅用于功能验证。

## 交付回复

中文简洁汇报：节点/边数量、\`stated\`/\`inferred\` 分布、业务 hub 与 typing hub 要点、连通分组与孤立点、影响面提示、是否触发 top hub 子图截断（\`GRAPH_TRUNCATED\`）、报告路径与 runId；明确快照是否合成、未连接 SAP 且未修改对象，下一步由人工结合源码与调用链核实关键关系。
