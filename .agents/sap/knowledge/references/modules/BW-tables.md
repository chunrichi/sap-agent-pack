# BW 关键表参考

> 由参考仓库的 BW tables.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据

#### Metadata Directory
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| RSDIOBJ | ECC/S4 | InfoObject Directory | InfoObject |
| RSDCUBE | ECC | InfoProvider Directory (InfoCube) — deprecated in BW/4HANA | InfoProvider (InfoCube) — BW/4HANA |
| RSDODSO | ECC/S4 | DSO/ADSO Directory | DSO/ADSO |
| RSDADSO | S4 | BW/4HANA ADSO Directory | BW/4HANA ADSO |
| RSTRAN | ECC/S4 | Transformation Directory |  |
| RSDTP | ECC/S4 | DTP Directory | DTP |
| RSDS | ECC/S4 | DataSource Directory | DataSource |
| RSPCCHAIN | ECC/S4 | Process Chain Directory |  |
| RSRREPDIR | ECC/S4 | Query Directory |  |
| RSZCOMPDIR | ECC/S4 | Query Components |  |

### 交易数据

#### Monitoring
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| RSPCPROCESSLOG | ECC/S4 | Process Chain Log |  |
| RSMONICDP | ECC/S4 | Monitor: InfoProvider Data | : InfoProvider |
| RSSELDONE | ECC/S4 | Request Status |  |
| RSREQDONE | ECC/S4 | Request Status Completed | () |
| RSSTATMANPART | ECC/S4 | Statistics: Query Performance |  |

#### Data Tables (Generated)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| /BIC/A{dso}00 | ECC/S4 | ADSO Active Table | ADSO |
| /BIC/F{cube}, /BIC/E{cube} | ECC | Fact tables (InfoCube) | (InfoCube) |
| /BIC/S{iobj} | ECC/S4 | SID Table | SID |
| /BIC/P{iobj} | ECC/S4 | Master data |  |
| /BIC/T{iobj} | ECC/S4 | Texts |  |
| /BIC/H{iobj} | ECC/S4 | Hierarchy |  |

#### Extraction
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| RODCHA | ECC/S4 | Characteristic DataSources | DataSource |
| ROIDOCPRMS | ECC/S4 | Data transfer control parameters |  |
| RSA7TAB | ECC/S4 | Delta queue entries |  |

### 配置表
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| RSADMINA | ECC/S4 | BW Admin Settings | BW |

### S/4HANA Specific (BW/4HANA)

### S/4HANA (BW/4HANA)
- RSDADSO — BW/4HANA ADSO directory.
- InfoCube-related tables (RSDCUBE, /BIC/F*, /BIC/E*) are deprecated in BW/4HANA; use ADSO instead.
- InfoCube (RSDCUBE, /BIC/F*, /BIC/E*) BW/4HANA ; ADSO .
