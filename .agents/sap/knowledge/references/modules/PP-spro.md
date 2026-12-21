# PP SPRO 配置参考

> 由参考仓库的 PP spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Plant | V_T001W | Plant definition (shared with MM) |
| Define MRP Controller | V_T024D | MRP Controller definition |
| Define Production Scheduler | V_T024F | Production Scheduler definition |
| Assign MRP Controller to Plant | T024D | Assign MRP Controller to Plant |

### 主数据
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Work Center Categories | V_TC24 | Work Center Category definition |
| Define Work Center Formulas | V_TC26 | Work Center Formula definition (capacity calculation) |
| Define Routing Types | V_TC22 | Routing Type definition |
| Define Control Keys for Operations | V_TC25 | Operation Control Key definition |
| Define Standard Values | V_TC29 | Standard Value definition |
| Define BOM Item Categories | T418 | BOM Item Category definition |
| Define BOM Usage | T416 | BOM Usage definition (Production, Engineering...) |
| Configure BOM Status | T415S | BOM Status configuration |
| Define BOM Alternative Determination | T415A | BOM Alternative Determination configuration |

### MRP 配置
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define MRP Types | T438A | MRP Type definition (PD, VB, VM...) |
| Define Lot Sizing Procedures | T439A | Lot Sizing Procedure definition |
| Define Special Procurement Types | T460A | Special Procurement Type definition |
| Configure MRP Parameters per Plant | T438M | MRP Parameters per Plant configuration |
| Define Safety Stock / Reorder Point |  | Safety Stock / Reorder Point configuration |
| Configure Planning Time Fence |  | Planning Time Fence configuration |
| Define Scheduling Parameters |  | Scheduling Parameter definition |
| Configure Availability Check for PP | TMVF | Availability Check configuration for PP |

### 生产订单
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Order Types (PP) | V_T003O_PP | PP Order Type definition (PP01, PP02...) |
| Define Order Type Parameters | T399X | Order Type Parameter definition |
| Define Confirmation Parameters | TCORU | Confirmation Parameter definition |
| Define Goods Movement Defaults |  | Goods Movement default definition |
| Configure Backflushing | V_TCO10 | Backflushing configuration |
| Define Production Scheduling Profile | TCO43 | Production Scheduling Profile definition |
| Configure Shop Floor Information System | TCOAD | Shop Floor Information System configuration |

### 能力计划
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Capacity Categories | V_TC23 | Capacity Category definition |
| Define Shift Sequences | V_TC27 | Shift Sequence definition |
| Define Factory Calendar | TFACD | Factory Calendar definition |
| Configure Capacity Leveling | V_TC28 | Capacity Leveling configuration |

### 重复制造
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Repetitive Manufacturing Profile | T437S | Repetitive Manufacturing Profile definition |
| Configure Backflush Control |  | Backflush Control configuration |
| Define Line Hierarchy |  | Line Hierarchy definition |

