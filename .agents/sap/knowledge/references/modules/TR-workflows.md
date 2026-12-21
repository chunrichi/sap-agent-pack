# TR 流程与工作流参考

> 由参考仓库的 TR workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Electronic Bank Statement Processing Enhancement

#### 步骤
1. Review existing EBS format configuration in SPRO → TR → Cash Management → EBS
2. Identify bank statement format (MT940, CAMT.053, BAI2) used by house bank
3. Implement custom interpretation algorithm: create Z-copy of standard FM FEBC_INTERPRET_STATEMENT
4. Map external transaction codes to internal planning levels (V_T036K) and posting rules
5. Implement BAdI BANK_STATEMENT_POST for custom posting logic on unmatched items
6. Test: import test file via FEBAN (EBS posting), verify G/L postings and cash position in FF7A

#### 相关配置
- Planning Levels: OT55 / V_T036
- Account Symbols: V_T036I
- Transaction Types (EBS): V_T036K

### 工作流 2：Cash Position Report Enhancement

#### 步骤
1. Analyze standard cash position structure: planning levels in FF7A read from FLQITEM/FLQDB
2. Implement custom data source: FM reading uncommitted/expected cash flows from custom Z-tables
3. Enhance planning level hierarchy by adding custom sub-levels in V_T036G
4. Implement BAdI CASH_PLANNING_ITEM for injecting custom items into liquidity forecast
5. Populate FLQITEM structure with custom planning group, amount, currency, value date
6. Test: run FF7B and verify custom items appear in liquidity forecast drilldown

#### 相关配置
- Planning Groups: V_T036G
- Cash Concentration: V_T036C

### 工作流 3：Treasury Deal Confirmation via IDoc/BAPIs

#### 步骤
1. Create financial transaction: BAPI_FINTRANS_CREATE with product type (money market/FX), amount, counterparty, dates
2. Check counterparty limit: TR_COUNTERPARTY_LIMIT_CHECK before deal creation
3. Commit; generate confirmation: read deal data and create correspondence via TRM correspondence FM
4. Send confirmation to counterparty: use BCS (Business Communication Services) or output via SAPScript/SmartForm
5. Post settlement: BAPI_FINTRANS_CHANGE to update settlement status; TBB1 for accounting entries
6. Reconcile: match with EBS entries using FEBAN

#### 相关配置
- Transaction Types: OT29 / V_TZF0
- Product Types: V_TVTFT
- Counterparty Limits: V_TZPG
