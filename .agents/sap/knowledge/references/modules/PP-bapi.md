# PP BAPI / 函数模块参考

> 由参考仓库的 PP bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PRODORD_CREATE | ECC/S4 | Create Production Order | Create production order from material and routing |
| BAPI_PRODORD_CHANGE | ECC/S4 | Change Production Order | Modify production order dates, quantities, status |
| BAPI_PRODORD_GET_DETAIL | ECC/S4 | Get Production Order Detail | Read order header, operations, components (AUFK, AFKO, AFPO) |
| BAPI_PRODORD_GETLIST | ECC/S4 | Get Production Order List | List production orders by plant, material, date range |
| BAPI_PRODORDCONF_CREATE_HDR | ECC/S4 | Create Confirmation (Header) | Confirm production order at header level with quantities |
| BAPI_PRODORDCONF_CREATE_TT | ECC/S4 | Create Confirmation (Time Ticket) | Confirm individual operations with time and quantities |
| BAPI_PRODORDCONF_CANCEL | ECC/S4 | Cancel Confirmation | Cancel a posted production order confirmation |
| BAPI_GOODSMVT_CREATE | ECC/S4 | Post Goods for Production | Goods issue to production order (mvt 261), GR from production (mvt 101) |
| BAPI_MATERIAL_AVAILABILITY | ECC/S4 | Check Material Availability | Check ATP for components before releasing order |

### BOM 与工艺路线
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_BOM_GETDETAIL | ECC/S4 | Get BOM Detail | Read BOM header and items (MAST, STKO, STPO) |
| BAPI_ROUTING_GET_DETAIL | ECC/S4 | Get Routing Detail | Read routing operations and sequences (PLKO, PLPO) |
| BAPI_WORKCENTER_GET_DETAIL | ECC/S4 | Get Work Center Detail | Read work center capacity and scheduling data (CRHD, CRCA) |

### MRP BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_REQUIREMENTS_CREATE | ECC/S4 | Create Planned Independent Requirements | Create PIR for demand planning (PBHI/PBIM) |
| BAPI_REQUIREMENTS_CHANGE | ECC/S4 | Change Planned Independent Requirements | Modify existing PIR |
| BAPI_PLANNEDORDER_CREATE | ECC/S4 | Create Planned Order | Create planned order manually |
| BAPI_PLANNEDORDER_CHANGE | ECC/S4 | Change Planned Order | Modify planned order quantities/dates |
| BAPI_PLANNEDORDER_GET_DETAIL | ECC/S4 | Get Planned Order Detail | Read planned order from PLAF |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| CO_BO_PRODUCTION_ORDER_READ | ECC/S4 | Read Production Order | Internal FM: comprehensive production order read |
| CS_BOM_EXPL_MAT_V2 | ECC/S4 | BOM Explosion | Explode BOM multi-level for given material/plant/usage |
| MD_MRP_PARAMETERS_MATERIAL | ECC/S4 | Read MRP Parameters | Read MRP-relevant material fields from MARC |
| BAPI_CAPACITY_REQUIREMENTS | ECC/S4 | Get Capacity Requirements | Read capacity requirements for work centers |
| CF_MATERIAL_PROPERTIES_GET | ECC/S4 | Get Material Properties for PP | Read PP-relevant material master fields |

