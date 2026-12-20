---
name: business-assist
description: 基于显式业务快照做只读的业务单据预检、影响分析与动作计划预览：销售订单交付预检（未交数量、库存候选、已建交货/已过账发货、信用/冻结标记、缺料或部分可用）、采购订单到货与发票状态（已收/未收、已开票/已校验、收货发票差异、逾期未交）、按单据或物料的影响链（订单→交货→开票→应收，或采购订单→收货→发票校验→应付），以及 requestedActions 动作预览与写入门禁（前置条件、权限、审批、依赖、回滚、验证读回、未验证项，一律未执行）。用于“查这张销售订单能不能交货 / 采购订单到货和发票状态 / 这张单据影响哪些库存和财务 / 生成业务动作计划 / 做业务预检”等请求。当前 v0.8.0 只读消费 --snapshot 本地 JSON 并输出自包含中文 HTML、Markdown、JSON 报告与证据；不连接 SAP、不查实时库存/信用、不执行过账/收货/发货/开票/清账/修改主数据或任何业务写入；传入 --execute 一律以 WRITE_CAPABILITY_UNAVAILABLE 拒绝。
---

# 业务单据只读预检与动作计划（v0.8.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读消费显式 `--snapshot` 的本地业务快照，写本地中文报告与证据；**不连接 SAP、不读取实时库存/信用/凭证、不执行任何业务写入**。

## 何时使用

- 需要按快照预检销售订单能否交付（未交数量、可交付量候选、已建交货/已过账发货、信用/冻结、缺料或部分可用线索）。
- 需要查看采购订单到货与发票状态（已收/未收、已开票/已校验、收货-发票差异、逾期未交）。
- 需要按单据 ID 或物料号查看关联业务链与库存/财务影响线索（订单→交货/发货→开票→应收；采购订单→收货→发票校验→应付）。
- 需要把 `requestedActions` 转成动作预览与写入门禁检查（前置条件、权限、审批、依赖、回滚要点、验证读回、未验证项）。
- 不用于：连接 SAP 或任何业务系统、实时 ATP/信用/库存查询、执行过账/收货/发货/开票/清账/解除冻结/修改主数据、审批、对账或正式审计结论。

## 前置与命令

- 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 与 `artifactsDir`）；不需要基线模型，也不依赖任何 SAP 能力绑定。
- 必须显式提供 `--snapshot <business.json>`（本地 JSON）与 `--intent <意图>`；需要单据的意图必须提供 `--doc`。
- **禁止**传入 `--execute`：任何位置出现 `--execute` 或 `--execute=...` 都以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，不读快照、不写产物、不建 run（本基线没有业务写入连接器/绑定与执行确认）。

```bash
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot <business.json> --intent order-delivery --doc SO-1000
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot <business.json> --intent purchase-fulfillment --doc PO-2000
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot <business.json> --intent document-impact --doc SO-1000   # 或物料号 M-100，或交货单/发票/采购订单 ID
node .agents/skills/business-assist/scripts/business-assist.mjs --snapshot <business.json> --intent action-plan
# 可选：--id <id> 覆盖产物/报告 id（默认 meta.id）；项目不在当前目录：--root <dir>
```

- 意图取值：`order-delivery`（销售订单交付预检，`--doc`=销售订单 ID）、`purchase-fulfillment`（采购订单到货与发票状态，`--doc`=采购订单 ID）、`document-impact`（影响预检，`--doc`=销售订单/采购订单/交货单/发票 ID 或物料号；单据 ID 优先于物料号）、`action-plan`（动作计划，不使用 `--doc`，要求在 `requestedActions` 中引用单据）。
- `--id` 与 `meta.id` 须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`；不提供 `--id` 时报告 id 取 `meta.id`；`--id` 不改变 `snapshot.id`。产物目录只由安全 id 组成，防止路径穿越。
- **多意图防覆盖**：不传 `--id` 时报告 ID 默认取 `meta.id`；同一快照生成多个意图时请为每个报告传不同 `--id`（例如 `--id SO-1000-delivery`、`--id BIZ-RETAIL-01-actions`）。若目标报告已有不同的 `intent`，CLI 会在写产物/建 run 前以 `REPORT_ID_CONFLICT` 拒绝并提示 `--id`；相同意图可重跑覆盖，同一快照重复生成其他意图不应静默覆盖旧报告。
- 成功：stdout 输出 JSON 摘要（`ok: true`、`reportId`、`tone`、`verdict`、`resultSummary`、三个产物路径、`runId` 等）；失败：stderr 输出 `{ ok:false, error:{ code, message } }`，已知输入/参数错误退出码 1，内部错误退出码 2。

## 输入快照完整 schema（`schemaVersion: 1`）

顶层必须为 JSON 对象，含 `schemaVersion: 1`、`meta`，以及以下可选数据集（至少提供其一）：`stocks`、`salesOrders`、`purchaseOrders`、`deliveries`、`invoices`、`requestedActions`。未提供的数组=未提供（产生数据缺口，不视为 0/空）；提供了空数组=已提供但无记录。**所有数量为非负有限数字（JSON number），单位/比较口径见规则。**

- **`meta`**：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头；作为默认产物 id）、`synthetic`（**必须显式 true 或 false**；true 时报告显示合成样例横幅）、`capturedAt?`（非空字符串）、`source?`（非空字符串）、`system?`（字符串或对象）、`asOf?`（有效 `YYYY-MM-DD`；采购逾期判断的截止日期，仅记录与比较日期）。
- **`stocks?[]`**：`{ material, plant, unrestricted, qualityInspection?, blocked?, reserved?, unit? }`。`unrestricted` 必填；其余数量可选（非负数字），省略表示“未提供”；`unit?` 非空字符串（≤16 字符）。同一 `material+plant` 可有多行，分析时求和；同一 `material+plant` 已提供的 `unit` 必须一致，且须与同 `material+plant` 的订单行 `unit` 一致（否则拒绝快照）。
- **`salesOrders?[]`**：`{ id, customer, status?, currency?, creditBlocked?, deliveryBlock?, note?, items: [{ item, material, plant, orderQty, unit, deliveredQty?, invoicedQty?, openQty?, note? }] }`。
  - `id` 为单据 ID（全局唯一，见下）；`customer` 非空；`status?` 仅展示；`currency?` 为 3 位字母币种代码；`creditBlocked?/deliveryBlock?` 为布尔值，省略=未提供（产生缺口）；`items` 为非空数组。
  - 行：`item` 为行号（文档内唯一，≤32 字符）、`material/plant/unit` 非空、`orderQty` 必填非负、`deliveredQty?`（已交数量，快照声明）、`invoicedQty?`（已开票数量，快照声明）、`openQty?`（未交数量，快照声明）；`note?` 仅展示。
- **`purchaseOrders?[]`**：`{ id, vendor, status?, currency?, note?, items: [{ item, material, plant, orderQty, unit, receivedQty?, invoicedQty?, deliveryDate?, note? }] }`。`receivedQty?`（已收数量）、`invoicedQty?`（已开票/已校验数量）、`deliveryDate?`（有效 `YYYY-MM-DD` 计划交货日期）均可省略=未提供。
- **`deliveries?[]`**：`{ id, orderId, status: `open`|`inTransit`|`goodsIssued`|`cancelled`, note?, items: [{ item, material, qty, goodsIssueStatus?, note? }] }`。`orderId` 必须引用已存在的销售订单；`items` 非空，`item` 文档内唯一；`qty` 非负；`goodsIssueStatus?` 为 `posted`|`notPosted`，省略时按交货单状态推导（`goodsIssued`→`posted`，其余→`notPosted`）；`material` 必须出现在关联订单的行项目中（按物料号匹配，忽略首尾空白与大小写）。交货单行的显示单位取关联订单中同物料行的单位。
- **`invoices?[]`**：`{ id, kind: `sales`|`purchase`, orderId, status: `posted`|`blocked`|`parked`|`open`, amount?, currency?, items?: [{ material, qty?, amount? }], note? }`。`kind`=`sales` 须引用销售订单，`kind`=`purchase` 须引用采购订单；`amount?` 非负数字（未提供不推算）；`currency?` 与关联订单币种同时提供时必须一致；`items?` 省略=未提供行项目（产生缺口）；提供时每个 `material` 须出现在关联订单行项目中且不可重复，`qty?/amount?` 非负。
- **`requestedActions?[]`**：`{ action, docId?, material?, plant?, qty?, unit?, note? }`。`action` 取值：`create-delivery`、`post-goods-issue`、`post-goods-receipt`、`post-invoice`、`clear-item`、`release-block`、`change-master-data`；`docId?` 若提供须引用已存在单据；`qty?` 非负；`docId+material+unit` 同时提供时单位须与单据中该物料行单位一致。

### 校验要点（不通过直接拒绝、不写产物、不建 run）

- 单据 ID 在 `salesOrders/purchaseOrders/deliveries/invoices` 之间**全局唯一**；同一单据内行号 `item` 不可重复；同一发票内 `items` 物料不可重复。
- 数量字段必须是非负有限数字（负数、字符串、NaN、Infinity 等拒绝）；单位/币种/日期/枚举（交货状态、行项目发货过账状态、发票 kind/status、action）类型与取值必须合法；引用不存在的订单/物料、引用不存在的 `docId`、单位不一致、币种不一致均拒绝快照（`INVALID_SNAPSHOT`）。
- `meta.synthetic` 非显式布尔、`meta.id` 非法、`meta.asOf` 非法日期、`meta.system` 类型错误、`capturedAt/source` 提供了非字符串 → `INVALID_SNAPSHOT_META`。

## 确定性规则与口径

以下结论**只来自输入快照与声明规则**；所有判断是预检线索，需在 SAP 中人工核实。

### 一、数量口径

- **未交数量（销售订单行）**：优先取声明的 `openQty`（`openSource=provided`）；否则若提供 `deliveredQty` 按 `max(0, orderQty − deliveredQty)` 计算（`calculated`）；两者都未提供 → `openQty=null`（`missing`），记缺口 `OPEN_QTY_NOT_PROVIDED`，**不得按订单数量视为未交**。仅提供 `openQty` 而未提供 `deliveredQty` → 记低级别缺口 `DELIVERED_QTY_NOT_PROVIDED`。`openQty` 与 `orderQty−deliveredQty` 均提供但不一致 → `OPEN_QTY_MISMATCH`（中风险），比较仍按声明的 `openQty`。`deliveredQty > orderQty` → `OVER_DELIVERED`（中风险，不产生负数未交）。`invoicedQty > deliveredQty`（两者都提供）→ `INVOICED_QTY_EXCEEDS_DELIVERED`（中风险）。
- **未收数量（采购订单行）**：仅当提供 `receivedQty` 时按 `max(0, orderQty − receivedQty)` 计算；未提供 → `null` 且记缺口 `RECEIVED_QTY_NOT_PROVIDED`（不视为已收或未收）。`receivedQty > orderQty` → `OVER_RECEIVED`（中风险）。
- **收货/发票数量差异**：仅当 `receivedQty` 与 `invoicedQty` 均提供：`invoicedQty > receivedQty` → `INVOICE_QTY_EXCEEDS_RECEIVED`（中风险，差 `diff`）；`invoicedQty < receivedQty` → `RECEIVED_NOT_INVOICED`（低风险，差 `diff`）；未提供 `invoicedQty` → 缺口 `INVOICED_QTY_NOT_PROVIDED`。
- **逾期未交**：仅当未收数量 `> 0` 时判断：未提供 `deliveryDate` → 缺口 `DELIVERY_DATE_NOT_PROVIDED`；未提供 `meta.asOf` → 缺口 `ASOF_NOT_PROVIDED`；`deliveryDate < meta.asOf` → `OVERDUE_UNRECEIVED`（中风险，`逾期天数 = asOf − deliveryDate` 按 UTC 日期差）。
- 所有计算数量按 6 位小数取整；展示去掉多余尾零。

### 二、库存与可交付量候选（销售交付 / 物料影响）

- 按 `material+plant`（忽略大小写与首尾空白）汇总 `stocks` 行：`unrestricted` 求和；`qualityInspection/blocked/reserved` 仅当该组**所有**行都提供时才求和，否则视为“未提供/不完整”（不按 0 填充）。
- **可交付量候选 `candidate = max(0, 非限制库存合计 − 已预留合计)`；已预留未完整提供时 `candidate = 非限制库存合计`（不扣减预留，作为上限）**，并记缺口 `RESERVED_NOT_PROVIDED`。
- 质检/冻结库存**不计入**候选；若其（已完整提供的）合计 > 0，记提示 `QUALITY_OR_BLOCKED_STOCK`（`info`）。已预留 > 非限制库存 → `RESERVED_EXCEEDS_UNRESTRICTED`（低风险），候选按 0 计。
- 物料+工厂没有任何库存行：记缺口 `STOCK_NOT_PROVIDED`，候选为“未提供”，**不得视为库存为 0，也不得据此判为无风险**；该项状态为 `unknown`。
- 对每个未交清（或未交数量未知）的销售订单行：将 `openQty` 与 `candidate` 比较：
  - `openQty ≤ candidate` → 行结论 `available`（候选可覆盖；若已预留未提供则为上限结论，并带缺口）；
  - `openQty > candidate > 0` → `partial`（部分可覆盖，缺口 `shortfall = openQty − candidate`，风险 `STOCK_INSUFFICIENT` 高级别）；
  - `candidate = 0` 且 `openQty > 0` → `insufficient`（候选不足，同上风险）；
  - `openQty` 无法计算 → `unknown`；`openQty ≤ 0` → `fulfilled`（已交清，不做库存/缺口判断）。
- `STOCK_INSUFFICIENT` 的风险级别为 `high`；其结论不是真实 ATP、批次、质检或信用可用性判断。

### 三、交货与订单冻结（order-delivery / document-impact）

- 关联交货：`deliveries.orderId == 订单.id`。`cancelled` 交货不计入待发货/已过账汇总（`document-impact` 中记提示 `DELIVERY_CANCELLED`）。非取消交货的行按 `effectiveGoodsIssueStatus` 判断：`posted` 视为已过账发货（不产生待发货开放项）；`notPosted` 的行汇总为待过账发货行（开放项 `delivery-pending-issue`），并对该交货单记 `DELIVERY_NOT_ISSUED`（中风险，含行数与待发货数量合计；单位在行单位唯一时展示）。
- 订单级 `creditBlocked=true` → `CREDIT_BLOCK`（高风险）；`deliveryBlock=true` → `DELIVERY_BLOCK`（高风险）；任一字段未提供 → 缺口 `ORDER_BLOCK_FLAGS_NOT_PROVIDED`；未提供不等于无冻结。
- 行“线索”列汇总该行命中的原因码标题（如 `STOCK_INSUFFICIENT`、`DELIVERY_NOT_ISSUED`、`CREDIT_BLOCK`、`DELIVERY_BLOCK`、`STOCK_NOT_PROVIDED` 等）与快照备注；仅为候选原因线索。

### 四、发票与影响链（document-impact / purchase-fulfillment）

- 关联发票：`invoices.orderId == 订单.id` 且 `kind` 与订单类型一致（`sales`↔销售订单，`purchase`↔采购订单）。
- `INVOICE_NOT_POSTED`（中风险）：关联发票状态为 `blocked`/`parked`/`open`（非 `posted`）；`posted` 仅表示快照中已过账，**不代表已收款/已付款或已清账**。
- `INVOICE_AMOUNT_NOT_PROVIDED`（缺口）：`amount` 未提供；金额展示仅在提供时显示 `数值 + 币种`（币种取发票或订单的 `currency`），未提供显示“金额未提供”，**不做推算、不做多币种合计**。
- `INVOICE_ITEMS_NOT_PROVIDED`（缺口）：`items` 未提供，无法把发票定位到物料行（仅按订单头关联）。
- `document-impact` 按 `--doc` 解析根：先按单据 ID 查销售订单/采购订单/交货单/发票，未命中再按物料号查（`stocks` 或订单/交货/发票行项目中出现）；都未找到 → `DOC_NOT_FOUND`。
  - 根=销售订单：分析该订单全部行、关联交货、关联销售发票（金额/状态/行项目缺口）。根=采购订单：分析该订单全部行、关联采购发票；并展示该订单涉及物料+工厂的库存快照（缺失则 `STOCK_NOT_PROVIDED`，整个 `stocks` 未提供则 `STOCKS_NOT_PROVIDED`），不推算收货后库存。根=交货单：解析其 `orderId` 指向的销售订单后按销售订单链分析，并额外提示已过账发货/已取消。根=发票：解析其 `orderId` 指向的订单后按对应订单链分析。根=物料：汇总涉及该物料（忽略大小写）的销售订单行/采购订单行/交货行/发票行与库存行，按物料+工厂汇总未交需求并与该工厂 `candidate` 比较（`STOCK_INSUFFICIENT` 等），列出关联单据。
- 库存/财务影响只列快照中的库存行、未交/未收数量、发票状态与金额线索；**快照不含清账/付款状态，不计算应收/应付未清金额，不推算期初期末或过账后库存**；已过账发货仅记提示 `GOODS_ISSUED_TIMING`（库存截面时点未知）。
- 未提供关联单据：`deliveries`/`invoices`/`stocks`/`salesOrders`/`purchaseOrders` 数组缺失按分析所需分别记缺口 `DELIVERIES_NOT_PROVIDED`/`INVOICES_NOT_PROVIDED`/`STOCKS_NOT_PROVIDED`/`SALES_ORDERS_NOT_PROVIDED`/`PURCHASE_ORDERS_NOT_PROVIDED`；数据集已提供但订单无关联交货/发票时记提示 `NO_LINKED_DELIVERIES`/`NO_LINKED_INVOICES`（`info`，可能尚未创建）。

### 五、开放项、缺口、风险与结论（tone）

- `findings[]` 每项含 `id`（`BA-001`…）、`code`、`category`（`risk`/`gap`/`info`）、`severity`（`high`/`medium`/`low`）、`title`、`detail`、`evidence`（来源 ID/行/计算式）与 `subject`（单据/行/物料/工厂）。同一规则+同一对象只记一次。
- `resultSummary.findings = { risk, gap, info, high, medium, low }`，其中 `high/medium/low` **只统计 `risk` 类**。另含 `riskCount`、`gapCount`、`infoCount`、`highRiskCount`、`openItemCount`、`documentCount`、`documentTypes`（销售订单/采购订单/交货单/发票数）、`findingCount`、`actions { total, notExecuted, approvalRequired }`、`reasonCodes`、`lines`（按意图的行结论计数）与 `intent/intentLabel/docId/subjectType/subjectLabel`。
- `openItems[]`：未交/未收/待过账/未过账等需跟进线索，每项含 `kind`、`docId`、`item?`、`material?`、`plant?`、`qty?`、`unit?`、`amount?`、`currency?`、`status?`、`detail`。`openItemCount` 即 KPI“开放项”。
- **tone**：存在 `risk` 且 `severity=high` → `red`；否则存在任一 `risk` 或 `gap` → `amber`；仅 `info` 或没有任何 finding（且非 `action-plan`）→ `green`；`action-plan` 恒为 `amber`（存在未执行、待审批动作预览），`reasonCodes` 含 `ACTIONS_NOT_EXECUTED`。`green` 仅表示“按当前快照规则未命中”，不代表真实可交付、信用可用、无风险或已清账。

### 六、动作计划与写入门禁（requestedActions / action-plan）

- `action-plan` 意图要求快照提供**非空** `requestedActions`，否则 `REQUESTED_ACTIONS_REQUIRED`（不写产物、不建 run）；其它意图若提供 `requestedActions`，仅纳入与本查询相关的动作预览（`docId` 在关联单据集合中，或 `material` 匹配查询物料/行物料），无相关动作则为空列表；未提供 `requestedActions` 时动作预览为空，不报错。
- 每个动作输出 `id`（`ACT-001`…）、`action`、`label`、`objective`、`docId`、`docType`、`docTypeLabel`、`material?`、`plant?`、`qty?`、`unit?`、`note?`、`executionStatus: "notExecuted"`、`approvalRequired: true`、`approvalStatus: "pending"`、`writeCapability: "unavailable"`，以及 `approvals`、`prerequisites`（静态前置条件）、`permissions`（所需权限）、`dependencies`（依赖）、`rollback`（回滚要点）、`readbacks`（验证读回）、`unverified`（未验证项）、`dataChecks`（按快照生成的数据核对）与 `note`。
- 动作与单据类型的对应（不匹配 → `ACTION_DOC_TYPE_MISMATCH` 中风险；缺少所需 `docId` → `ACTION_DOC_NOT_PROVIDED` 缺口）：`create-delivery`→销售订单；`post-goods-issue`→交货单；`post-goods-receipt`→采购订单；`post-invoice`→销售订单/采购订单/发票；`clear-item`→发票；`release-block`→销售订单；`change-master-data`不限定单据（提供时仅展示快照状态）。
- `ACTION_ALREADY_POSTED`（中风险）：`post-goods-issue` 的交货单在快照中 `status=goodsIssued`；`post-invoice` 的发票 `status=posted`；`post-goods-receipt` 的采购订单所有行 `receivedQty ≥ orderQty`（且均已提供）。
- 所有动作一律 `executionStatus: "notExecuted"`、需人工审批（`approvalStatus: "pending"`）、`writeCapability: "unavailable"`；`actionPlan = { status: "preview-only", executed: false, writeCapability: "unavailable", approvalRequired: true, approvalStatus: "pending", gate: { allowExecution: false, writeConnector: "unavailable", writeBinding: "unavailable", executionConfirmation: "absent", refusalCode: "WRITE_CAPABILITY_UNAVAILABLE", statement, refusalMessage }, actions }`。
- **写入门禁**：本基线没有业务写入连接器/绑定与执行确认；不自动执行任何动作。传入 `--execute`（或 `--execute=...`）→ 退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE`，不写产物、不建 run。动作预览不构成审批、授权或执行确认。

## 产物与证据

- 产物路径：`sap-artifacts/business/<id>/<id>-business-assist-zh-CN.{html,md,json}`（`artifactsDir` 可在项目配置中改为其他项目内相对目录），其中 `<id>` 为报告 id（`--id` 或 `meta.id`）。
- **HTML**：自包含简体中文离线报告（通用只读报告壳，无外链脚本/样式），含 KPI（分析意图、查询主体、涉及单据、开放项、数据缺口、风险线索）、结论/证据表、行项目/库存/关联单据/开放项表、缺数据/未确认项、建议下一步、动作计划预览与门禁声明、边界说明；合成快照（`meta.synthetic=true`）显示合成样例横幅；动态文本均 HTML 转义、移动端可用（宽表横向滚动）。
- **Markdown**：同内容的 Markdown 版（含表格与合成提示）。
- **JSON**：含 `kind: "business-assist"`、`id`、`title`、`subtitle`、`verdict`、`tone`、`language`、`generatedAt`、`summary`、`kpis`、`sections`、`notices`、`snapshot`（`id/synthetic/capturedAt/source/system/asOf/sha256`）、`query { intent, intentLabel, docId, subjectType, subjectLabel, subjectTypeLabel }`、`intent`、`docId`、`resultSummary`、`findings`、`openItems`、`nextSteps`、`actionPlan`、`documents`、`stockImpacts`、`items`、`chainRoot`，以及按分析存在的 `order`/`purchaseOrder`/`material`。Section id：`conclusions`、`lines`（有行项目时）、`stocks`（有库存影响行时）、`documents`、`openItems`、`gaps`、`nextSteps`、`actions`、`actionGate`。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`。事件：`snapshot-read`（`observed`：快照 `sha256`、合成标记、字节数）、`business-assist-analyzed`（`inferred`：意图、主体、tone、单据/开放项/发现/风险/缺口/高级风险/动作计数）、`report-rendered`（`observed`：报告 ID、tone、verdict、计数、`executed: false`）；`inputs` 含 `snapshotId/snapshotSha256/snapshotSynthetic/intent/docId/reportId`，`outputs` 为 3 个产物路径，`warnings` 为缺口码集合。不修改输入快照。
- **stdout JSON 摘要**：`ok`、`skill: "business-assist"`、`reportId`、`snapshotId`、`title`、`intent`、`intentLabel`、`docId`、`subjectType`、`verdict`、`tone`、`snapshotSynthetic`、`snapshotSha256`、`resultSummary`、`findingCodes`、`actionPlan { status, executed, approvalRequired, total }`、`nextSteps`、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。

## 失败处理与错误码

stderr JSON `{ ok:false, error:{ code, message } }`，退出码 1（内部错误 2）。常见错误码：

- 参数：`INVALID_ARGUMENTS`（未知参数/多余位置参数/`action-plan` 传 `--doc`）、`INVALID_ID`（`--id` 非法）、`SNAPSHOT_REQUIRED`、`INTENT_REQUIRED`、`UNKNOWN_INTENT`（意图未识别）、`DOC_REQUIRED`（缺少 `--doc`）、`REPORT_ID_CONFLICT`（同一报告 ID 已用于不同意图；用 `--id` 区分）、`WRITE_CAPABILITY_UNAVAILABLE`（传入 `--execute` 一律拒绝）。
- 项目与快照：`NOT_INITIALIZED`（先运行 `sap-setup init`）、`UNSUPPORTED_LANGUAGE`、`INVALID_PROJECT_CONFIG`/`INVALID_ARTIFACTS_DIR`（工作区模块返回）、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`（结构/数量/枚举/引用/重复单据 ID/单位或币种不一致等）、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`。
- 查询：`DOC_NOT_FOUND`（未知单据/物料，或 `--doc` 不是该意图要求的单据类型）、`REQUESTED_ACTIONS_REQUIRED`（`action-plan` 缺少非空 `requestedActions`）。
- 参数错误、非法输入或 `--execute` 拒绝时**不写产物、不创建报告目录、不新增运行证据**；按 stderr message 修正命令/快照后重试一次，不要修改脚本或伪造快照。

## 范围限制（明确未实现与边界）

- **未实现**：连接 SAP 或任何实时系统、读取实时库存/ATP/信用/批次/质检/凭证流/应收应付余额/清账状态、业务写入连接器/绑定与执行确认、自动执行过账/收货/发货/开票/清账/解除冻结/修改主数据或任何业务动作、审批、对账/清账计算、金额多币种汇总、期初期末或过账后库存推算、非 zh-CN 语言。
- 规则是确定性快照预检；可交付量候选、缺料/部分可用、信用/冻结、收货/发票差异、逾期与影响面均为**线索**，不是真实 ATP、信用、可用库存或已结清结论，不替代 SAP 凭证流核对、主数据核对或人工审批。
- 金额仅在快照提供时展示，未提供显示“未提供”，不做推算；已过账发票不代表已收款/付款/清账；开放项不代表 SAP 实际未清项。
- 交付回复用中文：先给 intent、查询主体、tone/verdict 与 KPI（单据、开放项、缺口、风险、动作预览数），再列主要风险/缺口（规则码与要点）、合成标记、产物路径与 runId；明确未连接 SAP、未修改输入快照、未执行任何业务动作。
