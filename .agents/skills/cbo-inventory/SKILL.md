---
name: cbo-inventory
description: 基于客户业务对象包盘点快照生成中文只读 CBO 盘点报告：对表、结构、视图、数据元素、域、表类型、程序、类、接口、函数模块等对象按类型与包计数，计算引用入度/复用排行与 Top 可复用对象，列出未引用/孤岛候选以及重复描述、近似名称线索，输出自包含 HTML、Markdown 与 JSON 报告和证据。用于“盘点客户业务对象 / CBO 对象清单统计 / 哪些 DDIC 对象被复用 / 找未使用对象或孤岛对象 / 查重复描述或相似对象名线索”。当前 v0.5.0 只读消费显式 --snapshot 的 JSON 快照，不连接 SAP、不读取实时对象目录、不修改或删除对象、不替代人工去重决策。
---

# CBO 客户业务对象盘点（v0.5.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)。本技能只分析显式传入的 JSON 盘点快照并写本地报告与证据；不连接 SAP、不读取实时对象目录、不修改对象。

## 何时使用

- 已有一份客户业务对象包盘点快照，需要按类型/包统计对象数量、查看引用入度排行与可复用对象。
- 想快速定位“未被引用”“完全没有连线”的对象候选，或重复描述、近似名称等需要人工核实的问题线索。
- 生成可离线查看、带快照指纹与合成声明的中文 HTML/Markdown/JSON 报告供评审留档。
- 不用于：实时查询 SAP 对象目录、读取 ABAP 源码或运行时数据、自动判断对象能否删除/合并/重命名、自动去重、修改或激活 SAP 对象。

## 输入：盘点快照（schemaVersion 1）

脚本只读取 \`--snapshot\` 指定的规范化 JSON 快照（不自动读取绑定，也不连接 SAP）。宿主/顾问从只读导出整理为下方结构，来源写入 \`meta.source\`。**所有快照必须显式提供 \`meta.synthetic\` 布尔值**；合成样例会在报告顶部显示醒目合成声明。

- \`meta\`：\`id\`（2–64 位安全字符，用于默认报告 ID/产物目录）、\`synthetic\`（显式 true/false）、\`capturedAt?\`、\`source?\`、\`system?\`（字符串或对象，只作展示）。
- \`objects\`：非空数组，最多 2000 个对象；每个对象：
  - \`name\`：必填，1–80 位字母、数字、下划线或斜杠，不含空白；不区分大小写唯一。
  - \`type\`：必填，取值 \`table | structure | view | data-element | domain | table-type | search-help | program | class | interface | function-module | cds-view | behavior-definition | service-definition | message-class\`（大小写不敏感，输出规范化为小写）。
  - \`package\`：必填，1–60 位字母、数字、\`$\`、下划线或斜杠（如 \`ZMM\`、\`$TMP\`、\`/NAMESPACE/OBJ\`）。
  - \`description\`：必填非空字符串，最多 500 字符。
  - \`module?\`：可选，1–16 位字母、数字、下划线或连字符（如 \`MM\`）。
- \`references?\`：可选数组，最多 10000 条；每条 \`{from, to, kind?}\`，\`from\` 为使用/依赖方对象名，\`to\` 为被使用/被依赖方对象名，二者必须存在于 \`objects\` 且不能相同；名称不区分大小写解析到规范名。\`kind\` 省略时默认为 \`uses\`；可用值与关系图技能相同（见下）。同一 \`from/to/kind\` 不得重复。
  - 可用 \`kind\`：\`typing, check-table, value-table, search-help, view-base, program-read, program-write, program-call, function-call, class-use, interface-impl, uses, includes, enhancement, message, table-foreign-key\`。

\`\`\`json
{"schemaVersion":1,"meta":{"id":"CBO-2026-12","synthetic":true,"capturedAt":"2026-12-20T10:00:00+08:00","source":"合成样例：客户对象包盘点导出","system":{"sid":"DEV","client":"100"}},"objects":[{"name":"ZMMT_PO_HDR","type":"table","package":"ZMM","description":"采购订单抬头（合成样例）","module":"MM"},{"name":"ZMMT_PO_ITEM","type":"table","package":"ZMM","description":"采购订单抬头（合成样例）","module":"MM"},{"name":"ZMMR_PO_TRACK","type":"program","package":"ZMM","description":"采购订单跟踪报表","module":"MM"},{"name":"ZMM_DE_PO_TYPE","type":"data-element","package":"ZMM","description":"采购订单类型元素"},{"name":"ZMM_DOM_PO_TYPE","type":"domain","package":"ZMM","description":"采购订单类型域"},{"name":"ZMMT_PO_ORPHAN","type":"table","package":"$TMP","description":"无引用且无出边的表"}],"references":[{"from":"ZMMR_PO_TRACK","to":"ZMMT_PO_HDR","kind":"program-read"},{"from":"ZMMR_PO_TRACK","to":"ZMMT_PO_ITEM","kind":"program-read"},{"from":"ZMMT_PO_HDR","to":"ZMM_DE_PO_TYPE","kind":"typing"},{"from":"ZMM_DE_PO_TYPE","to":"ZMM_DOM_PO_TYPE","kind":"typing"}]}
\`\`\`

## 执行

\`\`\`bash
node .agents/skills/cbo-inventory/scripts/cbo-inventory.mjs --snapshot <inventory.json>
# 可选：--id <报告ID> 覆盖产物目录/文件名（默认 meta.id）；--root <dir> 指定已初始化项目根目录
\`\`\`

- 项目必须已由 \`sap-setup init\` 初始化；脚本从项目根的 \`.sap-workbench/project.yaml\` 读取语言与产物目录。
- \`--snapshot\` 相对路径按项目根解析，也可给绝对路径；不会修改输入文件。参数、ID、快照校验全部在写产物与创建 run 之前完成，非法输入不写任何产物或运行证据。

## 确定性规则摘要

- **观察值计数**：对象数、引用数、按 \`type\` 分布、按 \`package\` 分布；入度 = 作为 \`to\` 被引用的次数，出度 = 作为 \`from\` 引用他人的次数。
- **复用频率 / 入度排行**：按 \`inDegree\` 降序、名称升序排列；报告展示前 10 个，JSON 中 \`inventory.reuseRanking\` 保留完整排行。
- **Top 可复用对象**：仅取可复用类型（\`table, structure, view, data-element, domain, table-type, search-help, function-module, class, interface, cds-view, message-class\`）中 \`inDegree > 0\` 的对象，按入度降序、名称升序取前 10 个；\`program, behavior-definition, service-definition\` 等入口/消费型对象不进入该榜单。
- **未引用候选**：可复用类型中 \`inDegree = 0\` 的对象。**孤岛候选**：\`inDegree = 0\` 且 \`outDegree = 0\` 的对象（不限于可复用类型）。二者都是推断提示：快照可能不完整，动态调用、快照外对象或业务入口未纳入时不应据此认定对象无价值。
- **重复描述线索**：对 \`description\` 做首尾去空白、连续空白折叠与小写归一后完全相同的对象分组（组内对象数 ≥ 2）。
- **近似名称线索**：名称不区分大小写比较。编辑距离接近：较短名称长度 ≥ 6、长度差 ≤ 2、编辑距离 ≤ 2 且相似度 \`(最长长度 − 距离) / 最长长度 ≥ 0.8\`；名称包含：较短名称长度 ≥ 8 且长度差 ≤ 8 时一方以另一方开头。按相似度降序、距离升序、名称升序取前 50 对（\`counts.nearNamePairsTotal\` 为命中的总对数）。线索只提示人工核实，不自动判定重复或建议改名。
- 所有输出顺序、排名与分组均为确定性；输入对象或引用顺序不影响分析结果（报告 \`generatedAt\` 与 runId 除外）。

## 产物与证据

- \`sap-artifacts/cbo/<id>/<id>-cbo-inventory-zh-CN.html\`（自包含离线中文报告）及同目录 \`.md\`、\`.json\`；\`<id>\` 默认取 \`meta.id\`，可用 \`--id\` 覆盖（2–64 位字母、数字、点、下划线或连字符）。
- HTML 保留报告头部、关键指标、摘要、合成声明（仅 \`meta.synthetic: true\` 时显示）、只读声明、各章节与快照 SHA-256 指纹；移动端可用且不加载外部资源或脚本。
- \`.sap-workbench/runs/<runId>/\`：\`run.json\` 与 \`evidence.jsonl\`，记录快照 ID/SHA-256/字节数/是否合成、分析计数、输出路径与提示；事件含 \`snapshot-read\`、\`inventory-analyzed\`、\`cbo-report-rendered\`。
- stdout JSON 摘要：\`ok\`, \`skill\`, \`reportId\`, \`title\`, \`verdict\`, \`tone\`, \`snapshotSynthetic\`, \`resultSummary\`（\`counts\`, \`byType\`, \`byPackage\`, \`topReusable\`, \`reuseRanking\`, \`unusedCandidates\`, \`isolatedCandidates\`, \`duplicateDescriptions\`, \`nearNamePairs\`）, \`counts\`, \`topReusable\`, \`htmlPath\`, \`markdownPath\`, \`jsonPath\`, \`runId\`, \`warnings\`。
- JSON 报告额外包含完整 \`inventory\` 分析（全部对象指标、全部引用、完整排行、候选与线索），便于后续程序化处理。

## 失败处理（stderr JSON \`{ok:false,error:{code,message}}\`）

- 环境/参数：\`NOT_INITIALIZED\`（未初始化项目）、\`UNSUPPORTED_LANGUAGE\`、\`INVALID_ARGUMENTS\`（未知参数/多余位置参数）、\`SNAPSHOT_REQUIRED\`（缺少 \`--snapshot\`）、\`INVALID_ID\`（\`--id\` 非法）、\`SNAPSHOT_NOT_FOUND\`、\`INVALID_ARTIFACTS_DIR\`（项目产物目录配置非法）。
- 快照结构：\`INVALID_SNAPSHOT_JSON\`、\`UNSUPPORTED_SNAPSHOT_VERSION\`（仅 \`schemaVersion: 1\`）、\`INVALID_SNAPSHOT_META\`（缺 \`meta\`、\`meta.synthetic\` 非显式布尔或 \`meta.id\` 非法）、\`INVALID_SNAPSHOT\`（顶层/字段结构错误）、\`NO_OBJECTS\`（对象缺失或空数组）、\`INVENTORY_TOO_LARGE\`（对象/引用超过上限）。
- 对象与引用：\`INVALID_OBJECT\`（名称/包/描述/module 非法或缺失）、\`DUPLICATE_OBJECT\`（对象名重复，不区分大小写）、\`INVALID_OBJECT_TYPE\`（类型不在允许集合）、\`INVALID_REFERENCE\`（引用结构非法）、\`UNKNOWN_REFERENCE\`（引用未知对象）、\`SELF_LOOP\`（引用指向自身）、\`DUPLICATE_REFERENCE\`（同一 from/to/kind 重复）、\`INVALID_EDGE_KIND\`（kind 不受支持）。
- 只需按 message 修正参数或快照后重试一次；不要改脚本、伪造快照或绕过校验。校验失败时不会产生 \`sap-artifacts/cbo/\` 产物或 run 目录。

## 范围限制

- 未实现：连接 SAP 实时读取对象目录/包内容/源码、跨系统调用链还原、基于业务入口的可达性分析、自动去重/删除/合并/重命名建议、写回 SAP、非 zh-CN 交付语言。
- 入度/出度、未引用/孤岛候选与重复/近似线索只反映输入快照；不能据此直接判断对象可删除、可合并或“绝对未使用”。所有候选与线索都需人工结合业务用途、调用入口、动态引用与快照覆盖范围核实。
- 报告不是 SAP 官方盘点结论、数据治理审批或变更依据；合成快照仅用于功能验证。

## 交付回复

中文简洁汇报：对象/引用/类型/包数量、Top 可复用对象（入度）、未引用与孤岛候选数量及重点对象、重复/近似线索、报告路径与 runId；明确快照是否合成、候选与线索为推断提示、未连接 SAP 且未修改对象，下一步由人工结合调用入口与业务用途核实。
