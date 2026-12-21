# TM BAPI / 函数模块参考

> 由参考仓库的 TM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/CL_FO_BAPI=>CREATE | S4 | Create Freight Order | OO-style BAPI: create freight order with header, items, stages |
| /SCMTMS/CL_FO_BAPI=>CHANGE | S4 | Change Freight Order | Modify freight order fields, assign carrier, update dates |
| /SCMTMS/CL_FO_BAPI=>GET_LIST | S4 | Get Freight Order List | Retrieve list of freight orders by selection criteria |
| /SCMTMS/CL_FO_BAPI=>GET_DETAIL | S4 | Get Freight Order Detail | Read complete freight order data |
| /SCMTMS/CL_FU_BAPI=>CREATE | S4 | Create Freight Unit | Create freight unit from delivery or manually |
| /SCMTMS/CL_FU_BAPI=>GET_LIST | S4 | Get Freight Unit List | List freight units by various criteria |

### 装运 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_SHIPMENT_CREATE | ECC | Create Shipment (LE-TRA) | Create LE-Transportation shipment document (VTTK). S/4HANA: Use /SCMTMS/ Freight Order APIs |
| BAPI_SHIPMENT_CHANGE | ECC | Change Shipment | Modify shipment header, stages, legs. S/4HANA: Use /SCMTMS/ APIs |
| BAPI_SHIPMENT_GETDETAIL | ECC | Get Shipment Detail | Read shipment data from VTTK, VTTS, VTSP. S/4HANA: Use /SCMTMS/ APIs |

### 地点
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/CL_LOC_BAPI=>CREATE | S4 | Create Location | Create TM location master record |
| /SCMTMS/CL_LOC_BAPI=>GET_DETAIL | S4 | Get Location Detail | Read TM location attributes |
| /SCMTMS/CL_LANE_BAPI=>GET_LIST | S4 | Get Lane List | List transportation lanes between locations |

### 费用计算
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/CL_FCC_BAPI=>CALCULATE | S4 | Calculate Freight Charges | Calculate freight charges for freight order or booking |
| /SCMTMS/CL_FCC_BAPI=>GET_RESULT | S4 | Get Calculation Result | Read calculated freight charge amounts |

### 事件
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/CL_TTE_BAPI=>POST_EVENT | S4 | Post Tracking Event | Post location/status event for freight order (GPS update) |
| /SCMTMS/CL_TTE_BAPI=>GET_EVENTS | S4 | Get Tracking Events | Read event history for shipment/freight order |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/CL_TEND_BAPI=>EXECUTE | S4 | Execute Tendering | Start carrier tendering process for freight order |
| /SCMTMS/CL_TEND_BAPI=>ACCEPT | S4 | Accept Tender | Accept carrier tender response |
| BAPI_TRANSACTION_COMMIT | ECC/S4 | Commit TM Transaction | Commit all TM BAPI changes |

