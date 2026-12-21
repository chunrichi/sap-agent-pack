# FI 流程与工作流参考

> 由参考仓库的 FI workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Post FI Document via BAPI_ACC_DOCUMENT_POST

#### 步骤
1. Determine company code, posting date, fiscal year period using FI_PERIOD_DETERMINE
2. Populate DOCUMENTHEADER: company code, doc type (SA/KR/DR), posting date, reference
3. Populate ACCOUNTGL table for G/L line items: G/L account, amount, debit/credit indicator, cost center
4. Populate ACCOUNTRECEIVABLE or ACCOUNTPAYABLE for subledger items
5. Populate CURRENCYAMOUNT: currency, amount in document/local/group currency
6. Call BAPI_ACC_DOCUMENT_POST
7. Check RETURN for errors (TYPE = 'E'); commit on success
8. Store returned OBJECTKEY (= concatenated company code + document number + fiscal year)

#### 相关配置
- Document Types: V_T003
- Posting Keys: OB41
- Field Status Groups: V_T004F

### 工作流 2：Automatic Payment Run Enhancement (User Exit)

#### 步骤
1. Identify required user exit: EXIT_SAPFF110_001 (payment method selection) or BAdI FI_PAYMENT_PROGRAM
2. Implement BAdI FI_PAYMENT_PROGRAM method IF_FI_PAYMENT_PROGRAM~CHANGE_PAYMENT_DATA
3. In implementation: read payment proposal from REGUH/REGUP tables
4. Apply custom logic: modify bank details, split payments, change payment method
5. Activate implementation in SE19 (classic BAdI) or SPRO (new BAdI)
6. Test via F110: create payment run → payment proposal → display → execute

#### 相关配置
- Payment Methods: V_T042Z
- House Banks: V_T012
- Bank Accounts: V_T012K

### 工作流 3：Custom Dunning Letter (SAPscript/SmartForm)

#### 步骤
1. Review dunning procedure config in V_T047 and dunning levels in V_T047S
2. Identify dunning form assigned to level (MHNK-MFORMULAR)
3. Copy standard dunning program SAPF150D to Z-namespace
4. Copy/create SmartForm for dunning letter with company-specific layout
5. Add custom fields: read open items from BSID (AR open items) and BSID_VARI
6. Assign Z-form to dunning level in FBMP (dunning procedure maintenance)
7. Test via F150: create dunning run → print dunning notices

#### 相关配置
- Dunning Procedures: V_T047
- Dunning Levels: V_T047S
