# MM 流程与工作流参考

> 由参考仓库的 MM workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Create Purchase Order via BAPI

#### 步骤
1. Gather vendor (LFA1/LFM1), material (MARA/MARC), and purchasing org data
2. Populate POHEADER (doc type NB, purchasing org, purchasing group, company code)
3. Populate POITEM table: material, plant, quantity, delivery date, price unit
4. Populate POACCOUNT for account assignment (if cost center / project based)
5. Populate POSCHEDULE for delivery schedule lines
6. Call BAPI_PO_CREATE1 with all populated tables
7. Check RETURN table for errors (TYPE = 'E')
8. BAPI_TRANSACTION_COMMIT on success, BAPI_TRANSACTION_ROLLBACK on error
9. Store PURCHASEORDER number from POHEADER_EXP

#### 相关配置
- PO Document Types: V_T161
- Item Categories: V_T163
- Account Assignment Categories: V_T163K

### 工作流 2：Post Goods Receipt with BAPI_GOODSMVT_CREATE

#### 步骤
1. Determine reference document (PO number EBELN, PO item EBELP) from EKKO/EKPO
2. Populate GOODSMVT_HEADER: posting date, document date, reference
3. Populate GOODSMVT_ITEM: movement type (101 for GR against PO), plant, storage location, quantity
4. Set GM_CODE = '01' for GR for purchase order
5. Call BAPI_GOODSMVT_CREATE
6. Parse RETURN for errors; on success read MATERIALDOCUMENT and MATDOCUMENTYEAR
7. Commit transaction; verify stock update in MARD (storage location stock) and MKPF/MSEG (material document)

#### 相关配置
- Movement Types: V_156 / OMJJ
- Storage Locations: V_T001L

### 工作流 3：Extend Material Master to New Plant

#### 步骤
1. Read existing material views from MARA (general), MARC (plant), MARD (storage loc)
2. Prepare CLIENTDATA (basic data), PLANTDATA (MRP, purchasing, storage), STORAGELOCATIONDATA
3. Call BAPI_MATERIAL_SAVEDATA with HEADDATA specifying material and views to extend
4. Set HEADDATA-IND_SECTOR, HEADDATA-MATL_TYPE for new views
5. Check RETURN table; commit on success
6. Verify extension in MM03 or by reading MARC for new plant entry

#### 相关配置
- Material Types: V_T134 / OMS2
- Plant Configuration: V_T001W
