# WM 流程与工作流参考

> 由参考仓库的 WM workflows.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 工作流 1：Automated Goods Receipt and Putaway (TO Creation)

#### 步骤
1. Goods receipt posted in MM (MIGO/BAPI_GOODSMVT_CREATE with mvt 101) triggers WM transfer requirement
2. Read generated TR: BAPI_WHSE_TR_GETDETAIL using LTBK number from MKPF
3. Determine putaway strategy from V_T334 (open storage, fixed bin, etc.)
4. Create TO from TR: BAPI_WHSE_TO_CREATE_TOREQ with source storage type = GR area (902), destination determined by strategy
5. Print TO for warehouse worker: use TO print program
6. After physical putaway: confirm TO: BAPI_WHSE_TO_CONFIRM with actual bin and quantity
7. Verify stock updated in LS26 (bin stock) and MMBE (plant stock)

#### 相关配置
- Putaway Strategies: V_T334
- Movement Types (WM): V_T333 / OMBO
- Storage Types: OMLT / V_T301

### 工作流 2：RF-Based Picking Enhancement

#### 步骤
1. Delivery created in SD (VL01N): generates WM transfer order automatically
2. Implement custom RF transaction using LM00 framework or BSP application
3. Read open TOs for picker: BAPI_WHSE_TO_GETLIST filtered by storage type (picking area) and open status
4. Display TO items on RF device: show source bin, material, quantity
5. Scan bin barcode: validate against LGPLA (bin master); check LQUA for stock
6. Confirm TO item by item: BAPI_WHSE_TO_CONFIRM with scanned quantities
7. Handle short picks: create TO for partial quantity, flag rest as short pick exception
8. Final confirmation triggers goods issue in IM (MM) and delivery update in SD

#### 相关配置
- Picking Strategies: V_T335
- Confirmation Requirements: V_T333K
- Picking Areas: V_T304

### 工作流 3：Bin-to-Bin Transfer with Custom Strategy

#### 步骤
1. Identify replenishment need: read fixed picking bins (V_T311 fixed bin) with low stock in LQUA
2. Determine source bulk storage bin: apply FIFO strategy (read oldest quant from LQUA-EINDT)
3. Create ad-hoc TO: BAPI_WHSE_TO_CREATE_STOCK specifying source bin, destination fixed bin, material, quantity
4. Print or send TO to RF device for execution
5. Worker confirms: BAPI_WHSE_TO_CONFIRM
6. Implement as background job: schedule Z-replenishment report hourly during shift

#### 相关配置
- Stock Removal Strategy: V_T336
- Bin Search Strategy: V_T311
- Storage Bin Types: V_T303
