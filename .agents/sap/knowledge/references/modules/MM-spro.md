# MM SPRO 配置参考

> 由参考仓库的 MM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Define Plant | ECC/S4 | V_T001W | Plant definition |
| Define Storage Location | ECC/S4 | V_T001L | Storage Location definition |
| Define Purchasing Organization | ECC/S4 | V_T024E | Purchasing Organization definition |
| Assign Purchasing Organization to Company Code | ECC/S4 | T024E | Assign Purchasing Organization to Company Code |
| Assign Purchasing Organization to Plant | ECC/S4 | T024W | Assign Purchasing Organization to Plant |
| Define Purchasing Group | ECC/S4 | T024 | Purchasing Group definition |
| Assign Plant to Company Code | ECC/S4 | V_T001K | Assign Plant to Company Code |

### 主数据
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Define Material Types | ECC/S4 | T134 | Material Type definition (ROH, HALB, FERT, HAWA...) |
| Define Number Ranges for Material Types | ECC/S4 | T134 | Number Ranges for Material Types |
| Define Industry Sectors | ECC/S4 | T137 | Industry Sectors definition |
| Define Material Groups | ECC/S4 | V_T023 | Material Groups definition |
| Define Units of Measure | ECC/S4 | T006 | Units of Measure definition |
| Define Vendor Account Groups | ECC | V_T077K | Vendor Account Groups definition |
| Define Number Ranges for Vendors | ECC | T077K | Number Ranges for Vendors |
| Define Info Record Types | ECC/S4 | EINE | Info Record Types definition |
| Define Source List | ECC/S4 | EORD | Source List definition |

### Basic Functions / Valuation
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Define Valuation Areas | ECC/S4 | V_T001K | Valuation Areas definition |
| Define Valuation Classes | ECC/S4 | T025 | Valuation Classes definition |
| Define Account Category Reference | ECC/S4 | T025K | Account Category Reference definition |
| Configure Account Determination | ECC/S4 | T030 | Automatic Account Determination (GBB, BSX...) |
| Define Price Control | ECC/S4 | V_T001W_PC | Price Control definition (S=Standard, V=Moving Average) |
| Split Valuation Configuration | ECC/S4 | T149D | Split Valuation Configuration |

### Purchasing Configuration
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Define Document Types for PO | ECC/S4 | V_T161 | PO Document Types definition (NB, FO, UB...) |
| Define Number Ranges for PO | ECC/S4 | T161 | Number Ranges for PO |
| Define Item Categories for PO | ECC/S4 | V_T163 | PO Item Categories definition (K, L, D, B...) |
| Define Account Assignment Categories | ECC/S4 | V_T163K | Account Assignment Categories definition (K=Cost Center, P=Project...) |
| Set Tolerance Limits for PO | ECC/S4 | T169G | Tolerance Limits for PO |
| Define Release Groups | ECC/S4 | T16FG | Release groups (PO / PR) |
| Define Release Codes | ECC/S4 | T16FC | Release codes |
| Define Release Indicators | ECC/S4 | T16FB | Release indicators of purchasing documents |
| Define Release Strategies | ECC/S4 | T16FS | Release strategies and their release code sequence |
| Define Release Prerequisites | ECC/S4 | T16FV | Release prerequisites between codes |
| Define Release Statuses | ECC/S4 | T16FK | Release statuses |
| Release Group Texts | ECC/S4 | T16FH | Descriptions of release groups |
| Release Code Texts | ECC/S4 | T16FD | Descriptions of release codes |
| Release Strategy Texts | ECC/S4 | T16FT | Descriptions of release strategies |
| Release Indicator Texts | ECC/S4 | T16FE | Descriptions of release indicators |
| Configure Conditions for Purchasing | ECC/S4 | T685 | Conditions for Purchasing |
| Define Price Determination Schema | ECC/S4 | T683 | Price Determination Schema definition |

The conditions that pick a release strategy (value, purchasing group, plant …) are classification data (class type 032), not in these tables — check them in CL24N.

### Inventory Management
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Define Movement Types | ECC/S4 | T156 | Movement Types definition (101, 201, 261, 301...) |
| Define Special Stock Types | ECC/S4 | T148 | Special Stock Types definition |
| Configure Goods Receipt Tolerances | ECC/S4 |  | Goods Receipt Tolerances |
| Define Reasons for Goods Movements | ECC/S4 | T157H | Reasons for Goods Movements definition |
| Set Missing Parts Checking | ECC/S4 |  | Missing Parts Checking |

### Invoice Verification (LIV)
| 配置项 | System | 表 / 视图 | 说明 |
|---|---|---|---|
| Configure Tolerance Limits (LIV) | ECC/S4 | T169G | Invoice Verification Tolerance Limits |
| Define Blocking Reasons (LIV) | ECC/S4 | T169L | Invoice Blocking Reasons definition |
| Configure Automatic Settlement | ECC/S4 |  | Automatic Settlement configuration |
| Define Tax Codes for Purchasing | ECC/S4 | V_T059Z | Tax Codes for Purchasing definition |

