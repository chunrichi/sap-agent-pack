# TM 事务代码参考

> 由参考仓库的 TM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCMTMS/MD_LOC | S4 | Maintain Locations |
| /SCMTMS/MD_RES | S4 | Maintain Resources |
| /SCMTMS/MD_CAR | S4 | Maintain Carrier |
| /SCMTMS/MD_LANE | S4 | Maintain Transportation Lane |
| /SCMTMS/MD_ZONE | S4 | Maintain Transportation Zone |
| VT01N | ECC | Create Shipment (LE-TRA) |
| VT02N | ECC | Change Shipment |
| VT03N | ECC | Display Shipment |

### Freight Order Processing (S/4HANA TM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCMTMS/FO_MAINT | S4 | Maintain Freight Order |
| /SCMTMS/FO_DISP | S4 | Display Freight Order |
| /SCMTMS/FU_MAINT | S4 | Maintain Freight Unit |
| /SCMTMS/FB_MAINT | S4 | Maintain Freight Booking |
| /SCMTMS/PLN_WKBK | S4 | Transportation Planning Workbench |

### Tendering (S/4HANA TM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCMTMS/TEND | S4 | Carrier Selection / Tendering |
| /SCMTMS/TEND_MON | S4 | Tendering Monitor |

### 费用计算
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCMTMS/FRG_AGR | S4 | Maintain Freight Agreement |
| /SCMTMS/FRG_CALC | S4 | Freight Cost Calculation |
| /SCMTMS/FRG_SETL | S4 | Freight Settlement |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | TM Customizing |
| /SCMTMS/CUST | S4 | TM Customizing Cockpit |
| OVR1 | ECC | Define Routes (LE) |
| OVR2 | ECC | Assign Routes |
| OVST | ECC | Define Shipping Types |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VT11 | ECC | Shipment List |
| /SCMTMS/FO_LIST | S4 | Freight Order List |
| /SCMTMS/COCKPIT | S4 | TM Cockpit |
| VT70 | ECC | Output from Shipments |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCMTMS/MON_FO | S4 | Freight Order Monitor |
| /SCMTMS/MON_TTE | S4 | Tracking and Tracing Monitor |
| /SCMTMS/MON_EVT | S4 | Event Monitor |
| VT22 | ECC | Shipment Stages |

