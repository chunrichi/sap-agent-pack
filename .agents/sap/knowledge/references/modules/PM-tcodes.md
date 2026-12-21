# PM 事务代码参考

> 由参考仓库的 PM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IL01 | ECC/S4 | Create Functional Location |
| IL02 | ECC/S4 | Change Functional Location |
| IL03 | ECC/S4 | Display Functional Location |
| IE01 | ECC/S4 | Create Equipment |
| IE02 | ECC/S4 | Change Equipment |
| IE03 | ECC/S4 | Display Equipment |
| IM01 | ECC/S4 | Create Measuring Point |
| IK01 | ECC/S4 | Create Measurement Document |
| IP01 | ECC/S4 | Create Maintenance Plan |
| IP02 | ECC/S4 | Change Maintenance Plan |

### Notifications
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IW21 | ECC/S4 | Create PM Notification |
| IW22 | ECC/S4 | Change PM Notification |
| IW23 | ECC/S4 | Display PM Notification |
| IW28 | ECC/S4 | Change PM Notification (List) |
| IW29 | ECC/S4 | Display PM Notification (List) |

### Work Orders
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IW31 | ECC/S4 | Create PM Order |
| IW32 | ECC/S4 | Change PM Order |
| IW33 | ECC/S4 | Display PM Order |
| IW38 | ECC/S4 | Change PM Orders (List) |
| IW41 | ECC/S4 | Enter PM Order Confirmation |
| IW42 | ECC/S4 | Overall Completion Confirmation |
| IWBK | ECC/S4 | Post Goods for PM Order |

### 预防性维护
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IP10 | ECC/S4 | Maintain Maintenance Call |
| IP30 | ECC/S4 | Maintenance Plan Scheduling Monitor |
| IP31 | ECC/S4 | Maintenance Plan Scheduling (Deadline) |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OIOF | ECC/S4 | Define Functional Location Categories |
| OIB2 | ECC/S4 | Define Equipment Categories |
| OIH2 | ECC/S4 | Define Order Types for PM |
| OIYL | ECC/S4 | Define Notification Types |
| OIM0 | ECC/S4 | Define Maintenance Strategies |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IW39 | ECC/S4 | Display PM Orders (List) |
| IW69 | ECC/S4 | Display PM Notifications (List) |
| MCJB | ECC/S4 | PM: Order Selection |
| S_ALR_87012894 | ECC/S4 | Equipment List |
| MCIZ | ECC/S4 | PM: Breakdown Analysis |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| IW37N | ECC/S4 | Outstanding PM Orders |
| IP24 | ECC/S4 | Maintenance Plan List |
| IW65 | ECC/S4 | PM Notification Overview |
| PMSM | ECC/S4 | PM Summary Report |

