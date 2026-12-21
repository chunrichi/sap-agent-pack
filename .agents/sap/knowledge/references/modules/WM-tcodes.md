# WM 事务代码参考

> 由参考仓库的 WM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> ⚠ LE-WM S/4HANA . S/4HANA EWM (Extended Warehouse Management) .
> ⚠ LE-WM is deprecated in S/4HANA. Use EWM (Extended Warehouse Management) instead.

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| LS01N | ECC | Create Storage Bin |
| LS02N | ECC | Change Storage Bin |
| LS03N | ECC | Display Storage Bin |
| LS04 | ECC | Set Storage Bin Lock |
| LS05 | ECC | Block/Unblock Storage Type |
| LN01 | ECC | Create Warehouse Number |
| LX02 | ECC | Storage Bin List |

### Transfer Orders (ECC LE-WM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| LT01 | ECC | Create Transfer Order for Inventory Diff |
| LT0A | ECC | Create Transfer Order from TR |
| LT1A | ECC | Confirm Transfer Order Item |
| LT12 | ECC | Confirm Transfer Order |
| LT21 | ECC | Display Transfer Order |
| LT22 | ECC | Change Transfer Order |
| LT4A | ECC | Cancel Transfer Order |
| LT25 | ECC | Print Transfer Order |
| MIGO | ECC/S4 | Goods Movement (triggers auto-TO) |

### Transfer Requirements (ECC LE-WM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| LB01 | ECC | Create Transfer Requirement |
| LB02 | ECC | Change Transfer Requirement |
| LB03 | ECC | Display Transfer Requirement |
| LB10 | ECC | TR for Storage Type |
| LB11 | ECC | TR Items |

### Inventory (ECC LE-WM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| MI01 | ECC/S4 | Create Physical Inventory Document |
| MI04 | ECC/S4 | Enter Inventory Count |
| MI07 | ECC/S4 | Post Inventory Differences |
| LI01 | ECC | Create WM Inventory Document |
| LI02 | ECC | Change WM Inventory Document |
| LI04 | ECC | Enter WM Inventory Count |
| LI20 | ECC | Post WM Inventory Differences |
| LX26 | ECC | Start Annual Inventory |

### Configuration (ECC LE-WM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | WM Customizing |
| LM00 | ECC | Lean WM Configuration |
| OMLT | ECC | Define Storage Type |
| OMBO | ECC | Define Movement Types for WM |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| LS26 | ECC | Stock Overview per Storage Bin |
| LX03 | ECC | Bin Status Report |
| LX04 | ECC | Capacity Load Utilization |
| MB52 | ECC/S4 | Warehouse Stocks of Material |
| LQ010 | ECC | Quants in Storage Type |

### Monitoring (ECC LE-WM)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| LT41 | ECC | Confirm TO in Foreground |
| LX05 | ECC | Log of TO without Confirmation |
| LX08 | ECC | Negative Stocks |
| LL01 | ECC | Warehouse Activity Monitor |

### EWM Transaction Codes (S/4HANA)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| /SCWM/MON | S4 | EWM Warehouse Monitor |
| /SCWM/PRDI | S4 | EWM Inbound Delivery |
| /SCWM/PRDO | S4 | EWM Outbound Delivery |
| /SCWM/ADGI | S4 | Post Goods Issue (EWM) |
| /SCWM/ADGR | S4 | Post Goods Receipt (EWM) |
| /SCWM/PACK | S4 | Packing (EWM) |
| /SCWM/PI_PROCESS | S4 | Physical Inventory (EWM) |

