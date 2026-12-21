# BW 事务代码参考

> 由参考仓库的 BW tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### Modeling / InfoObjects
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSA1 | ECC/S4 | Data Warehousing Workbench |
| RSD1 | ECC/S4 | Maintain InfoObjects |
| RSDIOBC | ECC/S4 | InfoObject Catalog |
| RSDMPRO | ECC | Maintain MultiProvider |
| RSODSO | ECC/S4 | Maintain DataStore Object |
| RSDCUBE | ECC | Maintain InfoCube |
| RSPLAN | ECC | BW Planning Functions |

### 数据流
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSA3 | ECC/S4 | Extractor Checker |
| RSA5 | ECC/S4 | Install DataSources from Business Content |
| RSA6 | ECC/S4 | Maintain DataSources (Enhance) |
| ROOSOURCE | ECC/S4 | DataSource Maintenance |
| RSPC | ECC/S4 | Process Chain Maintenance |
| RSPCM | ECC/S4 | Process Chain Monitor |
| SM37 | ECC/S4 | Job Overview (BW background jobs) |

### Data Loading / Management
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSA7 | ECC/S4 | BW Delta Queue Monitor |
| RSRQ | ECC/S4 | BW Request Administration |
| RSMRT | ECC/S4 | BW Monitoring |
| RSMO | ECC/S4 | Data Load Monitor |
| RSRV | ECC/S4 | Analysis and Repair of BW Objects |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSRT | ECC/S4 | Query Monitor |
| RSRT2 | ECC/S4 | Query Properties |
| RSZV | ECC/S4 | Variables Maintenance |
| RSZDELETE | ECC/S4 | Delete Query Elements |
| LISTSCHEME | ECC | BEx Workbook |

### 性能
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSDDV | ECC | Aggregate Maintenance |
| RSDDAGGR | ECC | Aggregate Monitor |
| RSRWBSPTEMPL | ECC | BW Web Template Workbench |
| RSSTATMAN | ECC/S4 | Statistics Data Management |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | BW Customizing |
| SM59 | ECC/S4 | RFC Destinations |
| RSADMIN | ECC/S4 | BW System Administration |
| RSCRM | ECC/S4 | Currency Translation |
| RSSM | ECC/S4 | Authorization Objects for Reporting |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| RSMON | ECC/S4 | BW Administrator Workbench Monitor |
| SM21 | ECC/S4 | System Log |
| ST22 | ECC/S4 | ABAP Dump Analysis |
| RSPCM | ECC/S4 | Process Chain Monitor |
| RSBATCH | ECC/S4 | BW Batch Management |

