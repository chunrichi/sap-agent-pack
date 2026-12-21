# Ariba 流程与工作流参考

> 由参考仓库的 Ariba workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Purchase Order Transfer from SAP to Ariba Network

#### 步骤
1. PO created in SAP (ME21N or BAPI_PO_CREATE1) with Ariba-enabled vendor (LFA1-ANID populated)
2. Output condition triggers ORDERS05 IDoc generation (message type ORDERS, basic type ORDERS05)
3. IDoc dispatched to Ariba middleware (SAP PI/PO or CIG): converted to cXML PurchaseOrderRequest
4. Ariba Network delivers cXML to supplier; supplier confirms via OrderConfirmation cXML
5. Confirmation returns to SAP as ORDERSP IDoc: triggers PO confirmation update in EKKO/EKPO
6. Implement enhancement: BAdI ME_PROCESS_PO_CUST to add custom fields to PO IDoc before dispatch
7. Monitor IDoc flow: WE02/WE05 for IDoc status; SXMB_MONI for PI/PO message status

#### 相关配置
- IDoc Message Types: V_ARIBA_IDT
- Partner Profiles: WE20
- Ports: WE21

### 工作流 2：Ariba e-Invoice Processing in SAP (LIV Integration)

#### 步骤
1. Supplier submits invoice via Ariba Network; cXML InvoiceRequest received at Ariba side
2. Ariba validates invoice against PO (3-way match: PO, GR, invoice)
3. Approved invoice dispatched to SAP as INVOIC02 IDoc via CIG/PI middleware
4. Inbound IDoc processing: IDOC_INPUT_INVOIC calls BAPI_INCOMINGINVOICE_CREATE
5. Implement enhancement: user exit EXIT_SAPLMRM_IVC for custom invoice validation
6. Apply tolerance check against V_ARIBA_TOL: block if price/qty variance exceeds limit
7. Matched invoices auto-posted (FI document created); exceptions routed to MRBR for manual release
8. Payment executed via F110 (automatic payment run); remittance advice sent back to Ariba

#### 相关配置
- Invoice Transfer: V_ARIBA_EINV
- Three-Way Match: V_ARIBA_3WM
- Tolerance Settings: V_ARIBA_TOL

### 工作流 3：Supplier Onboarding Automation (Ariba SLP → SAP Vendor)

#### 步骤
1. New supplier registered and qualified in Ariba SLP (Supplier Lifecycle and Performance)
2. Qualification approval triggers outbound message: supplier master data sent to SAP
3. Receive supplier data via IDoc or web service; map Ariba supplier fields to SAP LFA1/LFB1/LFM1
4. Implement custom FM/class for vendor creation: call BAPI_VENDOR_CREATE with mapped data
5. Assign vendor to purchasing organization: call BAPI_VENDOR_CHANGE to add LFM1 record
6. Map Ariba Network ID (ANID) to SAP vendor in custom Z-table for future PO routing
7. Trigger confirmation back to Ariba: send vendor number as external reference
8. Monitor vendor sync via SLG1 (application log) with custom log object

#### 相关配置
- Supplier Master Data Sync: V_ARIBA_VEN
- Vendor Account Groups: V_T077K_ARB
- Ariba Network ID Mapping: V_ARIBA_ANID
