# TM 关键表参考

> 由参考仓库的 TM tables.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| /SCMTMS/D_LOC | S4 | Location Master |  |
| /SCMTMS/D_LANE | S4 | Transportation Lane |  |
| /SCMTMS/D_ZONE | S4 | Transportation Zone |  |
| /SCMTMS/D_CARRR | S4 | Carrier Master |  |
| /SCMTMS/D_FAGR | S4 | Freight Agreement |  |
| TVRO | ECC | Routes |  |

### 交易数据

#### S/4HANA TM
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| /SCMTMS/D_TORROT | S4 | Freight Order Data |  |
| /SCMTMS/D_TORREQ | S4 | Transportation Request |  |
| /SCMTMS/D_TORFU | S4 | Freight Unit |  |
| /SCMTMS/D_TORFB | S4 | Freight Booking |  |
| /SCMTMS/D_TCOND | S4 | Transportation Charges |  |
| /SCMTMS/D_SETTL | S4 | Settlement Data |  |
| /SCMTMS/D_CHDOCF | S4 | Charge Document |  |
| /SCMTMS/D_EVENT | S4 | Events |  |

#### LE-TRA Classic (ECC)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| VTTK | ECC | Shipment Header |  |
| VTTP | ECC | Shipment Item |  |
| VTTS | ECC | Shipment Stages |  |
| VTSP | ECC | Shipment Stage Positions |  |
| VFKP | ECC | Shipment Cost Header |  |
| VFKN | ECC | Shipment Cost Item |  |

### 配置表
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| TVRO | ECC | Routes (classic LE-TRA) | ( LE-TRA) |

### S/4HANA Specific

### S/4HANA
All /SCMTMS/* tables listed above are S/4HANA TM specific (embedded or standalone TM).
/SCMTMS/* S/4HANA TM ( TM).
