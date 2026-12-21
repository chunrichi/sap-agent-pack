# PP 事务代码参考

> 由参考仓库的 PP tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CR01 | ECC/S4 | Create Work Center |
| CR02 | ECC/S4 | Change Work Center |
| CR03 | ECC/S4 | Display Work Center |
| CA01 | ECC/S4 | Create Routing |
| CA02 | ECC/S4 | Change Routing |
| CA03 | ECC/S4 | Display Routing |
| CS01 | ECC/S4 | Create Bill of Materials |
| CS02 | ECC/S4 | Change Bill of Materials |
| CS03 | ECC/S4 | Display Bill of Materials |
| CS11 | ECC/S4 | Display BOM Level by Level |
| CS15 | ECC/S4 | Where-Used List for Material |

### Production Planning
| 事务代码 | 系统 | 说明 |
|---|---|---|
| MD01 | ECC/S4 | Run MRP (Total Planning) |
| MD02 | ECC/S4 | Run MRP (Single Item, Multi-Level) |
| MD03 | ECC/S4 | Run MRP (Single Item, Single Level) |
| MD04 | ECC/S4 | Stock/Requirements List |
| MD05 | ECC/S4 | MRP List |
| MD06 | ECC/S4 | MRP List (Collective) |
| MD07 | ECC/S4 | Current Stock/Requirements List |
| MD61 | ECC/S4 | Create Planned Independent Requirements |

### 生产订单
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CO01 | ECC/S4 | Create Production Order |
| CO02 | ECC/S4 | Change Production Order |
| CO03 | ECC/S4 | Display Production Order |
| CO11N | ECC/S4 | Production Order Confirmation (Single) |
| CO15 | ECC/S4 | Production Order Confirmation (Collective) |
| COHV | ECC/S4 | Mass Processing Production Orders |
| COOIS | ECC/S4 | Production Order Information System |
| CO41 | ECC/S4 | Collective Conversion of Planned Orders |

### 能力计划
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CM01 | ECC/S4 | Work Center Load |
| CM21 | ECC/S4 | Capacity Leveling (Individual) |
| CM25 | ECC/S4 | Capacity Planning Table |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OP43 | ECC/S4 | Setup Group Categories |
| OMD0 | ECC/S4 | Define MRP Controller |
| OPJN | ECC/S4 | Define Order Types (PP) |
| OPJ8 | ECC/S4 | Maintain Operation Control Key |
| OPK4 | ECC/S4 | Define Confirmation Parameters |
| OPL8 | ECC/S4 | Plant Parameters for Orders |
| OPUZ | ECC/S4 | Control Key for Routing Operations |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| COOIS | ECC/S4 | Production Order Info System |
| MB52 | ECC/S4 | Warehouse Stocks |
| CS12 | ECC/S4 | Multilevel BOM Explosion |
| MD45 | ECC/S4 | Planning Result Overview |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CO24 | ECC/S4 | Missing Parts Information System |
| MDVP | ECC/S4 | Pegged Requirements |
| CO27 | ECC/S4 | Picking List |
| COGI | ECC/S4 | Automatic Goods Movements Error Log |

