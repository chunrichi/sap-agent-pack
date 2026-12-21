# QM BAPI / 函数模块参考

> 由参考仓库的 QM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_INSPLOT_CREATE | ECC/S4 | Create Inspection Lot | Create manual inspection lot for material/plant |
| BAPI_INSPLOT_GETDETAIL | ECC/S4 | Get Inspection Lot Detail | Read inspection lot header and characteristics (QALS, QAVE) |
| BAPI_INSPLOT_GETLIST | ECC/S4 | Get Inspection Lot List | List inspection lots by material, plant, date, status |
| BAPI_QUALNOT_CREATE | ECC/S4 | Create Quality Notification | Create QM notification (Q1/Q2/Q3 types) with items, causes, tasks |
| BAPI_QUALNOT_SAVE | ECC/S4 | Save Quality Notification | Persist changes to quality notification |
| BAPI_QUALNOT_GETDETAIL | ECC/S4 | Get Notification Detail | Read quality notification header, items, causes (QMEL, QMFE, QMUR) |
| BAPI_QUALNOT_CHANGE | ECC/S4 | Change Quality Notification | Modify notification fields, add/change items |
| BAPI_INSPOPER_RECRESULTS | ECC/S4 | Record Inspection Results | Post characteristic results for inspection operation |
| BAPI_INSPLOT_USAGE_DECISION | ECC/S4 | Record Usage Decision | Post usage decision for inspection lot with stock posting |

### 检验计划 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_INSPPLAN_CREATE | ECC/S4 | Create Inspection Plan | Create inspection plan with header and characteristics |
| BAPI_INSPPLAN_CHANGE | ECC/S4 | Change Inspection Plan | Modify existing inspection plan |
| BAPI_INSPPLAN_GETDETAIL | ECC/S4 | Get Inspection Plan Detail | Read inspection plan from PLKO/PLPO with QM characteristics |

### 采样 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_SAMPLE_CREATE | ECC/S4 | Create Sample | Create physical sample for inspection lot |
| BAPI_SAMPLE_GETLIST | ECC/S4 | Get Sample List | List samples for inspection lot |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| QA_SET_INSPECTIONLOT_STATUS | ECC/S4 | Set Inspection Lot Status | Internally set status on inspection lot (release, restrict, etc.) |
| QM_MOVE_STOCK_TO_UNRESTRICTED | ECC/S4 | Move QM Stock to Unrestricted | Transfer inspection lot stock to unrestricted after UD |
| BAPI_QINFORECORD_CREATE | ECC/S4 | Create Q-Info Record | Create QM procurement info record for vendor-material |
| BAPI_QINFORECORD_CHANGE | ECC/S4 | Change Q-Info Record | Modify Q-Info record inspection settings |
| QI_QMEL_HEADER_READ | ECC/S4 | Read Notification Header | Internal FM: read QMEL (notification header) |
| BAPI_VENDOREVALUATION_GETOVERAL | ECC/S4 | Get Vendor Evaluation | Read vendor QM evaluation scores |

