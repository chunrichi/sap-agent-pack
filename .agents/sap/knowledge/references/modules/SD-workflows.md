# SD 流程与工作流参考

> 由参考仓库的 SD workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Create Sales Order via BAPI

#### 步骤
1. Determine Sales Area (Sales Org / Distribution Channel / Division) from customer master (KNA1, KNVV)
2. Read material and pricing data using BAPI_MATERIAL_GET_DETAIL
3. Simulate order first with BAPI_SALESORDER_SIMULATE to validate pricing and ATP
4. Populate BAPISDHEAD1 (header), BAPISDITEM (items), BAPISDSCHEDULE (schedule lines), BAPIPARTNR (partners)
5. Call BAPI_SALESORDER_CREATEFROMDAT2 with populated tables
6. Check RETURN table: filter TYPE = 'E' for errors, TYPE = 'S' for success with SALESDOCUMENT
7. Call BAPI_TRANSACTION_COMMIT if no errors; BAPI_TRANSACTION_ROLLBACK on error
8. Log the created VBELN (sales document number) to VBAK

#### 相关配置
- Sales Document Types: VOV8 / V_TVAK
- Item Categories: VOV4 / V_TVAPT
- Pricing Procedure: V/08

### 工作流 2：Implement Custom Pricing Condition (User Exit)

#### 步骤
1. Identify target pricing procedure via V/08 transaction and V_T683V view
2. Create new condition type in V_T685 with appropriate calculation type
3. Create access sequence in V_T682 pointing to required condition tables
4. Implement pricing user exit: USEREXIT_PRICING_PREPARE_TKOMV in include MV45AFZZ (for orders) or RV60AFZZ (for billing)
5. Alternatively use BAdI SD_CND_ACCESS for modern implementations
6. In user exit, populate TKOMV structure with calculated condition amount
7. Activate condition type in pricing procedure with requirement/alternative calculation routine if needed
8. Test via VA01 (create sales order) and verify condition appears in pricing analysis (condition tab → Analysis)

#### 相关配置
- Condition Types: V_T685
- Pricing Procedures: V_T683
- Access Sequences: V_T682

### 工作流 3：Enhance Sales Order Output (SmartForm/PDF)

#### 步骤
1. Identify output type in V_TNAPR (e.g., BA00 for order confirmation)
2. Review existing output program and form in NACE transaction
3. Create enhancement spot or copy standard SmartForm (SF_EXAMPLE_01 pattern) to Z-namespace
4. Add custom fields: extend communication structure using append structure to KOMKBV1/KOMPBV1
5. Implement USEREXIT_FILL_VBCO3 in MV45AFZZ to populate custom fields
6. Assign new SmartForm to output type via NACE → Processing routines
7. Test output via VA02 → Output → Issue output to

#### 相关配置
- Output Types: V_TNAPR
- Output Condition Tables: V_TNACS
- Partner Output Assignment: V_TNAPN
