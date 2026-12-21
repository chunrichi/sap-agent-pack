# BW SPRO 配置参考

> 由参考仓库的 BW spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Source Systems | RSDS | Source System definition (SAP ERP, file, web services) |
| Define BW System Settings | RSADMIN | BW System Settings definition |
| Configure RFC Connections for BW |  | RFC Connection configuration for BW |
| Define Currency Translation Types | RSCURTRT | Currency Translation Type definition |
| Define Time-Dependent Hierarchies | RSHIEOBJ | Time-Dependent Hierarchy definition |

### InfoObject
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define InfoObject Catalog | RSDIOBC | InfoObject Catalog definition |
| Create Characteristic InfoObjects | RSDIOBC | Characteristic InfoObject creation (0CUSTOMER, 0MATERIAL...) |
| Create Key Figure InfoObjects | RSDIOBJ | Key Figure InfoObject creation |
| Define Attributes for Characteristics | RSDBCHATR | Characteristic Attribute definition |
| Configure Hierarchies for InfoObjects | RSHIEOBJ | InfoObject Hierarchy configuration |
| Define Compounding Characteristics | RSDIOBJCMP | Compounding Characteristic definition |
| Maintain Master Data Tables |  | Master Data Table maintenance (one /BIC/M* or /BI0/M* table per InfoObject) |

### InfoProvider
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Create InfoCube | RSDCUBE | InfoCube creation (star schema structure) |
| Create DataStore Object (DSO) | RSDODSO | DataStore Object creation (ODS layer) |
| Create Advanced DSO | RSDODSO | Advanced DSO creation (BW/4HANA) |
| Create Composite Provider | RSOHCPR | Composite Provider creation |
| Create InfoSet (Joins) | RSQISET | InfoSet creation (join multiple providers) |
| Create MultiProvider | RSDCUBEMULTI | MultiProvider creation |
| Create VirtualProvider |  | VirtualProvider creation (real-time access) |

### 数据流
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Create InfoSource | RSKSNEW | InfoSource creation (transformation source) |
| Define DataSources | ROOSOURCE | DataSource definition (extractor-based) |
| Create Transformation Rules | RSTRAN | Transformation Rule creation |
| Create Data Transfer Process (DTP) | RSBKDTP | Data Transfer Process creation |
| Define InfoPackage | RSPCCHAIN | InfoPackage definition (delta/full load) |
| Configure Open Hub Destination | RSBOHDEST | Open Hub Destination configuration |
| Define Process Chains | RSPCCHAIN | Process Chain definition |

### 报表
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Create Query (BEx Query Designer) | RSZCOMPDIR | Query creation (BEx Query Designer) |
| Define Workbooks | RSRWBINDEX | Workbook definition |
| Configure Web Templates | RSZWBTMPHEAD | Web Template configuration |
| Define Variables | RSZGLOBV | Variable definition (selection variables, formula variables) |
| Create Restricted Key Figures | RSZCEL | Restricted Key Figure creation |
| Create Calculated Key Figures | RSZCEL | Calculated Key Figure creation |
| Configure BW Authorizations | RSECUSERAUTH | BW Authorization configuration |

### 性能
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Aggregates | RSDDAGGRDIR | Aggregate definition |
| Configure BW Accelerator (BWA) |  | BW Accelerator configuration |
| Define Partitioning for InfoCubes | RSDDIME | InfoCube Partitioning definition |
| Configure Compression Settings | RSADMIN | Compression Settings configuration |
| Define Data Archiving |  | Data Archiving definition |

