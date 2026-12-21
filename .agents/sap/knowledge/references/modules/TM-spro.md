# TM SPRO 配置参考

> 由参考仓库的 TM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Organizational Units for TM |  | TM Organizational Unit definition |
| Define Transportation Planning Point | TTDS | Transportation Planning Point definition |
| Assign Transportation Planning Point to Company Code | TTDS | Assign Transportation Planning Point to Company Code |
| Define Shipping Types | T173 | Shipping Type definition |
| Define Means of Transport |  | Means of Transport definition |
| Define Service Agents / Carriers |  | Service Agent / Carrier definition |

### 主数据
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Transportation Zones | V_TZONE | Transportation Zone definition |
| Define Routes | TVRO | Route definition |
| Define Route Stages | TVRAB | Route Stage definition |
| Define Legs |  | Leg definition |
| Define Location Types |  | Location Type definition |
| Define Resources (Vehicles/Equipment) |  | Resource (Vehicles/Equipment) definition |
| Define Carrier Profiles |  | Carrier Profile definition |
| Define Transportation Lane |  | Transportation Lane definition |
| Configure Freight Unit Types | /SCMTMS/C_TORTY | Freight Unit Type configuration |

### 货运订单管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Freight Order Types | /SCMTMS/C_TORTY | Freight Order Type definition |
| Define Freight Booking Types | /SCMTMS/C_TORTY | Freight Booking Type definition |
| Define Delivery-Based Freight Unit Building Rules | /SCMTMS/C_FUBDEF | Delivery-Based Freight Unit Building Rule definition |
| Configure Tendering Settings | /SCMTMS/C_TENDPS | Tendering Settings configuration |
| Define Incompatibility Groups |  | Incompatibility Group definition |
| Configure Dangerous Goods Check | /SCMTMS/C_DG_PRF | Dangerous Goods Check configuration |

### 计划与优化
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure VSR Optimizer Settings | /SCMTMS/C_OP_STA | VSR Optimizer Settings configuration |
| Define Planning Profile |  | Planning Profile definition |
| Define Selection Profile |  | Selection Profile definition |
| Configure Scheduling Settings |  | Scheduling Settings configuration |
| Define Constraint Profiles | /SCMTMS/C_PLN_CS | Constraint Profile definition |
| Configure Load Planning |  | Load Planning configuration |

### 费用计算
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Freight Agreement Types | /SCMTMS/C_FATYPE | Freight Agreement Type definition |
| Define Rate Tables | /SCMTMS/C_RATETY | Rate Table definition |
| Define Calculation Sheets |  | Calculation Sheet definition |
| Configure Tariff Zones |  | Tariff Zone configuration |
| Define Surcharge Types | /SCMTMS/C_TCET | Surcharge Type definition |
| Configure Settlement Documents | /SCMTMS/C_SFIR_T | Settlement Document configuration |

### 事件管理集成
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure TM-EM Integration |  | TM-EM Integration configuration |
| Define Tracking and Tracing Events | /SCMTMS/C_EV_TY | Tracking and Tracing Event definition |
| Configure Expected Events | /SCMTMS/C_TOREVT | Expected Events configuration |

