# WM 关键表参考

> 由参考仓库的 WM tables.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> Deprecation Note: LE-WM tables are ECC-only. S/4HANA uses EWM tables (/SCWM/*).
> : LE-WM ECC . S/4HANA EWM (/SCWM/*) .

### 主数据

#### LE-WM (ECC)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| LAGP | ECC | Storage Bins |  |
| T300 | ECC | Warehouse Numbers |  |
| T301 | ECC | Storage Types |  |
| T302 | ECC | Storage Sections |  |
| T303 | ECC | Storage Bin Types |  |

### 交易数据

#### LE-WM (ECC)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| LQUA | ECC | Quants (Stock per Bin) | ( ) |
| LTAK | ECC | Transfer Order Header |  |
| LTAP | ECC | Transfer Order Items |  |
| LTBK | ECC | Transfer Requirement Header |  |
| LTBP | ECC | Transfer Requirement Items |  |
| LEIN | ECC | Storage Unit Header |  |
| LINK | ECC | Storage Unit Items |  |
| LINP | ECC | Inventory Document Items |  |
| LINV | ECC | Inventory Data |  |

### 配置表

#### LE-WM (ECC)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| T331 | ECC | Putaway Strategies |  |
| T333 | ECC | Picking Strategies |  |
| T340D | ECC | Movement Type Mapping (MM→WM) | (MM→WM) |

### S/4HANA Specific (EWM)

### S/4HANA (EWM)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| /SCWM/AQUA | S4 | EWM Quants | EWM |
| /SCWM/LAGP | S4 | EWM Storage Bins | EWM |
| /SCWM/TUNIT | S4 | Storage Units |  |
| /SCWM/ORDIM_O | S4 | Warehouse Task Open | () |
| /SCWM/ORDIM_C | S4 | Warehouse Task Confirmed | () |
| /SCWM/WHO | S4 | Warehouse Order |  |
| /SCWM/T301 | S4 | EWM Storage Types | EWM |
| /SCWM/T300_WH | S4 | EWM Warehouse Number | EWM |
| /SCDL/DB_PROCI_O | S4 | EWM Inbound Process | EWM |
| /SCDL/DB_PROCI_I | S4 | Delivery Item |  |
| /SCWM/WAVE | S4 | Wave Management |  |

