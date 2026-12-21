# CO BAPI / 函数模块参考

> 由参考仓库的 CO bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_COSTCENTER_GETLIST | ECC/S4 | Get Cost Center List | Retrieve cost centers for controlling area and period |
| BAPI_COSTCENTER_GETDETAIL1 | ECC/S4 | Get Cost Center Detail | Read cost center master data (CSKS) |
| BAPI_COSTCENTER_CREATEMULTIPLE | ECC/S4 | Create Cost Centers | Batch create cost centers |
| BAPI_COSTELEMENT_GETLIST | ECC | Get Cost Element List | Retrieve cost elements (CSKA/CSKB). S/4HANA: Cost elements managed as G/L accounts (SKA1/SKB1) |
| BAPI_COSTELEMENT_GETDETAIL | ECC | Get Cost Element Detail | Read cost element master (CSKA/CSKB). S/4HANA: Cost elements managed as G/L accounts (SKA1/SKB1) |
| BAPI_INTERNALORDER_GETLIST | ECC/S4 | Get Internal Order List | Retrieve internal orders by various criteria |
| BAPI_INTERNALORDER_GETDETAIL | ECC/S4 | Get Internal Order Detail | Read internal order master data (AUFK) |
| BAPI_INTERNALORDER_CREATE | ECC/S4 | Create Internal Order | Create new internal order with header data |
| BAPI_INTERNALORDER_CHANGE | ECC/S4 | Change Internal Order | Modify internal order fields, update status |
| BAPI_ACC_ACTIVITY_ALLOC_POST | ECC/S4 | Post Activity Allocation | Post sender/receiver activity allocation |

### Cost Planning BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_COSTCENTER_ACTTYPE_PLAN_GET | ECC/S4 | Get Activity Price Plan | Read planned activity prices for cost centers |
| BAPI_COSTCENTER_ACTTYPPRICE_ADD | ECC/S4 | Add Activity Price | Post planned activity type prices |
| BAPIACCO_COSTCENTER_PLAN_POST | ECC/S4 | Post Cost Center Plan | Post planning values for cost centers |

### Product Costing BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PRODORDCONF_CREATE_HDR | ECC/S4 | Create Production Order Confirmation | Confirm production order with actual quantities/activities |
| BAPI_PRODORD_GET_DETAIL | ECC/S4 | Get Production Order Detail | Read production order with cost information |
| BAPI_COSTESTIMATE_GETLIST | ECC/S4 | Get Cost Estimate List | Read cost estimates for material/plant |

### CO-PA BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_COPAACTUALS_POSTCOSTDATA | ECC/S4 | Post CO-PA Actual Data | Post actual cost data to profitability analysis |
| BAPI_COPAPLANNINGDATA_POST | ECC/S4 | Post CO-PA Planning Data | Post planning data to operating concern |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| CO_OM_COSTING_SHEET_SELECT | ECC/S4 | Select Costing Sheet | Determine applicable costing sheet for overhead |
| K_CCA_DOCUMENT_READ | ECC/S4 | Read CO Document | Read CO line items from COBK/COEP |
| CKML_GET_ACTUAL_PRICE | ECC/S4 | Get Actual Price (ML) | Read actual price from material ledger CKMLPP |
| CO_GET_COST_CENTER | ECC/S4 | Get Cost Center | Read cost center attributes by cost center number |
| RKC_VALIDATE_COST_CENTER | ECC/S4 | Validate Cost Center | Check if cost center is valid for given date |
| BAPI_ACTIVITY_TYPE_GETLIST | ECC/S4 | Get Activity Type List | Retrieve activity types for controlling area |

