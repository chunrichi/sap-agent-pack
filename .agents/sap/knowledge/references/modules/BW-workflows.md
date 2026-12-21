# BW 流程与工作流参考

> 由参考仓库的 BW workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Custom DataSource Creation and Delta Load Setup

#### 步骤
1. Identify source data in ERP: determine source tables (e.g., VBAK for SD orders, BSEG for FI line items)
2. Create Generic DataSource in RSA6: use table/view or function module extraction method
3. For delta capability: implement FM-based extraction using delta pointer (ROIS delta queue or timestamp)
4. Create extraction FM: select changed records since last delta based on AEDАТ/AEZEIT or change document
5. In RSA1: replicate DataSource from source system; create InfoSource and transformation
6. Create DSO as staging layer: define key fields and data fields matching DataSource structure
7. Create DTP: set extraction mode (delta/full), define filter conditions
8. Create InfoPackage: schedule delta load via process chain
9. Create process chain in RSPC: sequence = InfoPackage → DTP to DSO → DTP to InfoCube → rollup aggregates

#### 相关配置
- DataSources: ROOSOURCE / RSA6
- Process Chains: RSPC
- InfoPackages: RSA1

### 工作流 2：Custom BEx Query with Calculated and Restricted Key Figures

#### 步骤
1. Open BEx Query Designer (or RSA1 → Queries node) for target InfoProvider (InfoCube/CompositeProvider)
2. Create Restricted Key Figure: drag measure (e.g., Revenue 0NET_VAL_S) + restrict by characteristic (e.g., 0CALMONTH = current month variable)
3. Create Calculated Key Figure: define formula e.g., (Current Month Revenue - Prior Month Revenue) / Prior Month Revenue * 100 for growth %
4. Define Selection Variables: replacement path variable for prior month, user input variable for sales org
5. Create exception (traffic light): define thresholds for growth % (green > 5%, yellow 0-5%, red < 0%)
6. Add conditions: top/bottom N customers by revenue
7. Test query: RSRT (Query Monitor) → execute with test data
8. Publish: assign to role for Business Explorer portal or activate for Fiori Analytical app

#### 相关配置
- Variables: RSZV
- Query Monitor: RSRT
- BW Authorizations: RSECADMIN

### 工作流 3：Enhance Standard BW Extractor (Enhancement Spot / Customer Exit)

#### 步骤
1. Identify standard SAP DataSource to enhance (e.g., 2LIS_11_VAHDR for SD order header)
2. Find enhancement spot: transaction CMOD → project for DataSource exits (e.g., RSAP0001)
3. Implement EXIT_SAPLRSAP_001 (header) or EXIT_SAPLRSAP_002 (item) user exit
4. In exit: add custom fields to ZFIELDS append structure of extraction structure (e.g., ZZ_CUSTOM_FIELD)
5. Add field to DataSource field list in RSA6: add ZZ_CUSTOM_FIELD with type, description, delta-relevant flag
6. Map field in BW transformation: add field to DSO/InfoCube structure; create transformation rule
7. Test via RSA3: verify custom field populated in extraction preview
8. Replicate DataSource in RSA1; adjust transformation; reload historical data (full init)

#### 相关配置
- DataSource Maintenance: RSA6
- InfoObject for Custom Field: RSD1
- Transformation Rules: RSA1 → Transformations
