# SD SPRO 配置参考

> 由参考仓库的 SD spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Sales Organization | V_TVKO | Sales Organization definition (Sales Org → Company Code mapping) |
| Define Distribution Channel | V_TVTW | Distribution Channel definition |
| Define Division | V_TSPA | Division definition |
| Assign Sales Organization to Company Code | TVKO | Assign Sales Organization to Company Code |
| Assign Distribution Channel to Sales Organization | TVKOV | Assign Distribution Channel to Sales Organization |
| Assign Division to Sales Organization | TVKOS | Assign Division to Sales Organization |
| Set up Sales Area | TVTA | Sales Area setup (Sales Org + Dist. Channel + Division) |
| Assign Sales Office to Sales Area | TVKBZ | Assign Sales Office to Sales Area |
| Define Sales Group | V_TVKGR | Sales Group definition |

### 主数据
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Account Groups for Customers | V_T077D | Customer Account Groups definition |
| Define Number Ranges for Customers | T077D / TONR | Number Ranges for Customers |
| Assign Number Ranges to Customer Account Groups | V_T077D | Assign Number Ranges to Customer Account Groups |
| Define Customer-Material Info Record | KNMT | Customer-Material Info Record definition |
| Define Partner Functions | V_TPAR | Partner Functions definition (SP, SH, BP, PY) |
| Define Partner Determination Procedures | TPAER | Partner Determination Procedures definition |
| Set Material Types for Sales |  | Material Types for Sales |
| Define Item Categories for Sales Documents | TVAP | Item Categories for Sales Documents definition |

### Basic Functions
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Blocking Reasons | V_TVV1 | Sales Blocking Reasons definition |
| Define Incompletion Procedures | TVUV | Incompletion Procedures definition |
| Assign Incompletion Procedures to Sales Document Types | V_TVAK_VUV | Assign Incompletion Procedures to Sales Document Types |
| Define Text Types for Sales Documents | V_TTXID | Text Types for Sales Documents definition |
| Configure Output Determination | V_TNAPR | Output Determination configuration (Output Condition Tables) |
| Define Credit Management Control | V_T691F | Credit Management Control |
| Define Risk Categories | T691C | Credit Risk Categories definition |
| Configure Availability Check | TMVF | Availability Check configuration |
| Define Checking Groups | V_TMVFU | Checking Groups definition |

### Transaction/Document Config
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Sales Document Types | V_TVAK | Sales Document Types definition (OR, QT, CR, DR...) |
| Define Number Ranges for Sales Documents | NRIV | Number Ranges for Sales Documents |
| Define Item Categories for Sales Documents | TVAPT | Item Categories for Sales Documents (TAN, TAD, TANN...) |
| Assign Item Categories | T184 | Item Category Assignment rules |
| Define Schedule Line Categories | V_TVEP | Schedule Line Categories definition (CP, CN...) |
| Assign Schedule Line Categories | V_TVEPZ | Assign Schedule Line Categories |
| Define Delivery Document Types | V_TVSB | Delivery Document Types definition (LF, LR...) |
| Define Billing Document Types | V_TVFK | Billing Document Types definition (F2, G2, L2...) |
| Define Order Reasons | TVAU | Order Reasons definition |
| Define Rejection Reasons | V_TVAG | Rejection Reasons definition |

### Pricing/Conditions
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Condition Types | V_T685 | Condition Types definition (PR00, K004, K005...) |
| Define Pricing Procedures | V_T683 | Pricing Procedures definition |
| Assign Pricing Procedures | V_T683V | Assign Pricing Procedures |
| Define Condition Tables | V_T685A | Condition Tables definition |
| Maintain Access Sequences | V_T682 | Maintain Access Sequences |
| Define Customer Pricing Procedure | TVKD | Customer Pricing Procedure definition |
| Define Document Pricing Procedure | V_TVAK_PR | Document Pricing Procedure definition |
| Define Statistical Condition Types | V_T685S | Statistical Condition Types definition |

### Shipping Configuration
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Shipping Points | V_TVST | Shipping Points definition |
| Assign Shipping Points | V_TVSTZ | Assign Shipping Points |
| Define Routes | TVRO | Routes definition |
| Define Route Determination | TROLZ | Route Determination configuration |
| Define Loading Groups | V_TVLA | Loading Groups definition |
| Define Delivery Priorities | V_TVLP | Delivery Priorities definition |
| Configure Packing | TVPT | Packing configuration |
| Define Goods Issue (GI) Tolerances | V_TMVFP | Goods Issue (GI) Tolerances definition |

### Output/Printing
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Maintain Output Types for Sales | T685 | Maintain Output Types for Sales |
| Define Condition Tables for Output | T681 | Condition Tables for Output definition |
| Assign Output Types to Partners | V_TNAPN | Assign Output Types to Partners |
| Configure Billing Output |  | Billing Output configuration |
| Maintain Print Parameters |  | Maintain Print Parameters |

### 值表
Customizing tables only (Class = DD02L-CONTFLAG C / G, checked on an ECC 7.40 system 2026-11-16). Text table key = SPRAS + key field.
| Value | System | 表 / 视图 | Key field | Filter | Text table | Text field | Text filter | Class | Used by | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|
| SD_DELIVERY_BLOCK | ECC, S4 | TVLS | LIFSP |  | TVLST | VTEXT |  | C / C | SD.SO.SET_DELIVERY_BLOCK.reason | Delivery block reasons (VBAK-LIFSK) |
| SD_BILLING_BLOCK | ECC, S4 | TVFS | FAKSP |  | TVFST | VTEXT |  | C / C | SD.SO.SET_BILLING_BLOCK.reason | Billing block reasons (VBAK-FAKSK) |
| SD_REJECTION_REASON | ECC, S4 | TVAG | ABGRU |  | TVAGT | BEZEI |  | C / C | SD.SO.REJECT_ITEM.reason | Reasons for rejection (VBAP-ABGRU) |
| SD_PRICING_CONDITION | ECC, S4 | T685 | KSCHL | KVEWE = 'A' AND KAPPL = 'V' | T685T | VTEXT | KVEWE = 'A' AND KAPPL = 'V' | C / C | SD.SO.CHANGE_PRICE.cond_type | Pricing condition types of sales (usage A, application V) |
| LE_SHIPMENT_TYPE | ECC | TVTK | SHTYP |  | TVTKT | BEZEI |  | G / G | LE.SHP.CREATE.shtyp | Shipment types |

