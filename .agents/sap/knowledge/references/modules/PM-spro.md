# PM SPRO 配置参考

> 由参考仓库的 PM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Maintenance Plant | V_T001W | Maintenance Plant definition |
| Define Maintenance Planning Plant | T399I | Maintenance Planning Plant definition |
| Assign Maintenance Planning Plant to Maintenance Plant | T001W | Assign Maintenance Planning Plant to Maintenance Plant |
| Define Business Area for PM | TGSB | Business Area definition for PM |

### 技术对象
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Functional Location Categories | V_T370C | Functional Location Category definition |
| Define Structure Indicators for FL | V_T370K | Structure Indicator definition for Functional Location |
| Configure Functional Location Hierarchy | V_T370S | Functional Location Hierarchy configuration |
| Define Equipment Categories | T370T | Equipment Category definition |
| Define Object Types | T370O | Object Type definition |
| Define ABC Indicators | T370A | ABC Indicator definition |
| Configure Measuring Points | T370P | Measuring Point configuration |
| Define Characteristics for Technical Objects | CABN | Characteristic definition for Technical Objects |

### 维护处理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Order Types (PM) | T003O | PM Order Type definition (PM01, PM02, PM03...) |
| Define Maintenance Activity Types | V_T353I | Maintenance Activity Type definition |
| Define Priority Types | V_T356 | Priority Type definition |
| Define Notification Types | V_T351 | Notification Type definition (M1, M2, S1...) |
| Define Catalog Profiles | V_T352B | Catalog Profile definition |
| Configure Catalogs and Code Groups | QPGR | Catalog and Code Group configuration |
| Define Permits | V_T357G | Permit definition |
| Configure Settlement Profile for PM | TKB1A | Settlement Profile configuration for PM |

### 预防性维护
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Maintenance Strategies | T351 | Maintenance Strategy definition |
| Define Maintenance Packages | T351P | Maintenance Package definition |
| Configure Scheduling Indicators |  | Scheduling Indicator configuration |
| Define Cycle Sets |  | Cycle Set definition |
| Configure Call Object Parameters |  | Call Object Parameter configuration |

### 工作中心
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Work Center Categories for PM | TC30 | Work Center Category definition for PM |
| Define Qualification Types | V_T628 | Qualification Type definition |
| Define Personnel Work Centers |  | Personnel Work Center definition |
| Configure Capacities for PM | TC26 | Capacity configuration for PM |

### CO 集成
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Maintenance Cost Centers |  | Maintenance Cost Center definition |
| Configure WBS Element Integration |  | WBS Element Integration configuration |
| Define Activity Types for PM |  | Activity Type definition for PM |

### 值表
Customizing tables only (Class = DD02L-CONTFLAG C / G, checked on an ECC 7.40 system 2026-11-16). Text table key = SPRAS + key field.
| Value | System | 表 / 视图 | Key field | Filter | Text table | Text field | Text filter | Class | Used by | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|
| PM_NOTIFICATION_TYPE | ECC, S4 | TQ80 | QMART | QMTYP = '01' | TQ80_T | QMARTX |  | C / C | PM.NOTIF.CREATE.qmart | Maintenance notification types (category 01) |
| PM_ORDER_TYPE | ECC, S4 | T003O | AUART | AUTYP = '30' | T003P | TXT |  | C / C | PM.ORD.CREATE.auart | Maintenance order types (category 30) |

