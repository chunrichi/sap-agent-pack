# PM BAPI / 函数模块参考

> 由参考仓库的 PM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_ALM_ORDER_MAINTAIN | ECC/S4 | Create/Change PM Order | Universal PM order maintenance: create, change, add operations/components |
| BAPI_ALM_ORDER_GET_DETAIL | ECC/S4 | Get PM Order Detail | Read PM order header, operations, components, costs (AUFK, AFKO, AFVC, RESB) |
| BAPI_ALM_ORDER_CONFIRM_ADD | ECC/S4 | Add Order Confirmation | Post time confirmation for PM order operations |
| BAPI_ALM_NOTIF_CREATE | ECC/S4 | Create PM Notification | Create maintenance notification (M1/M2/S1 types) with items and causes |
| BAPI_ALM_NOTIF_SAVE | ECC/S4 | Save PM Notification | Save changes to notification (must call after BAPI_ALM_NOTIF_MODIFY) |
| BAPI_ALM_NOTIF_GET_DETAIL | ECC/S4 | Get Notification Detail | Read notification header, items, causes, activities (QMEL, QMFE, QMUR) |
| BAPI_EQUI_CREATE | ECC/S4 | Create Equipment | Create equipment master record (EQUI, ITOB) |
| BAPI_EQUI_CHANGE | ECC/S4 | Change Equipment | Modify equipment master data |
| BAPI_EQUI_GETDETAIL | ECC/S4 | Get Equipment Detail | Read equipment master including classification |
| BAPI_FUNCLOC_CREATE | ECC/S4 | Create Functional Location | Create FL master record (IFLOT, IFLOTX) |
| BAPI_FUNCLOC_CHANGE | ECC/S4 | Change Functional Location | Modify FL master data |
| BAPI_FUNCLOC_GETDETAIL | ECC/S4 | Get Functional Location Detail | Read FL master data and structure |

### 计量 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_MEASUREPOINT_CREATE | ECC/S4 | Create Measuring Point | Create measuring point on equipment or FL |
| BAPI_MEASUREDOCUMENT_CREATE | ECC/S4 | Create Measurement Document | Post measurement reading for counter/gauge |
| BAPI_MEASUREDOCUMENT_GETLIST | ECC/S4 | Get Measurement Document List | Retrieve measurement history for measuring point |

### 维护计划 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_MAINTPLAN_CREATE | ECC/S4 | Create Maintenance Plan | Create time-based or performance-based maintenance plan |
| BAPI_MAINTPLAN_GETDETAIL | ECC/S4 | Get Maintenance Plan Detail | Read maintenance plan (MPLAN, MPLA, MPOS) |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| RIIFLO20 | ECC/S4 | Functional Location: Mass Change | Batch update functional locations |
| PM_ORDER_READ | ECC/S4 | Read PM Order (Internal) | Low-level internal read of PM order data |
| BAPI_GOODSMVT_CREATE | ECC/S4 | Post Goods for PM Order | Goods issue (mvt 261) to PM order, GR (mvt 101) |
| CS_BOM_EXPL_MAT_V2 | ECC/S4 | BOM Explosion for PM Object | Explode equipment BOM for spare parts |
| BAPI_TRANSACTION_COMMIT | ECC/S4 | Commit PM Transaction | Required after all PM BAPIs to persist changes |

