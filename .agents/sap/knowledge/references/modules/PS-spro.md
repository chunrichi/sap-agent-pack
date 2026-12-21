# PS SPRO 配置参考

> 由参考仓库的 PS spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Controlling Area | TKA01 | Controlling Area for project costing |
| Define Company Code | V_T001 | Company Code assignment |
| Assign Controlling Area to Company Code | V_TKA02 | CO Area to CoCd assignment |
| Define Business Area | V_TGSB | Business Area (optional for WBS) |
| Define Plant for PS | V_T001W | Plant (shared with MM/PP) |

### 项目定义
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Create Project Profile (OPSA) | V_TCJ41 | Project Profile — defaults for project def |
| Define Status Profile (OK02) | TJ20 | User Status Profile |
| Define Project Types | V_TCJ1 | Project Type classification |
| Define Priorities |  | Project priority |
| Number Range for Project Definition (CJ81) | NRIV | Project Def number range |
| Number Range for WBS Element | NRIV | WBS internal number |

### 网络
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Network Types (OPSC) | T003O | Network order type (e.g., PS01, PS02) |
| Define Network Profile (OPUU) | V_TCNT | Network Profile — default parameters |
| Define Control Keys for Networks (OPSU) | T430 | Operation Control Key (PS01, PS02, PS04) |
| Define Parameters for Network Type | T399X | Plant parameters for network type |
| Number Range for Network | NRIV | Network order number range |
| Activity Types for Networks | V_TKA03 | Activity Type linkage (CO) |

### 计划与预算
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Create Planning Profile (OPSB) |  | Cost Planning Profile |
| Planner Profile for Cost Planning (KP34) |  | Planner profile |
| Create Budget Profile (OPS9) |  | Budget Profile — time frame, tolerances |
| Define Tolerance Limits (OPS8) | V_TKKB1 | Budget availability control tolerances |
| Activate Project Cash Management (OT14) | V_T001F | Cash management in PS |
| Define Investment Profile (OITA) | TAPRF | Investment Profile (AuC) |

### 里程碑与日期
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Milestone Usage (OPT6) |  | Milestone Usage (e.g., billing, percent-complete) |
| Standard Milestones |  | Standard milestone templates |
| Define Date Rules |  | Date rules for activities |

### 结算
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Settlement Profile (OKO7) | TKB1A | Settlement Profile (default: SDI, 20, etc.) |
| Define Allocation Structure (OKO6) |  | Allocation Structure for settlement |
| Define PA Transfer Structure (KEI1) |  | PA Transfer (CO-PA) |
| Define Source Structure (OKEU) |  | Source Structure for settlement |
| Default Settlement Rules |  | Strategies for rule derivation |

### 开票
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| DIP Profile (ODP1) |  | Dynamic Item Processor profile (DP81/DP91) |
| Sales Pricing Source (ODP2) |  | Source assignments for billing |
| Milestone Billing Plan Type (OVBO) | V_TVFK | Billing plan type |
| Assign Billing Plan to Sales Doc | TFPLA | Plan assignment |

### 进度
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Progress Version (OPTV) |  | Progress Version |
| Define Measurement Methods (OPS6) |  | POC measurement method |
| Info System Profile (CNS41) | TCNT | Structure report profile |

### S/4HANA 特性
- Project Control Fiori apps (F2730, F3368) replace CJ20N for many scenarios.
- Hierarchical Projects (S/4HANA 1909+) — simplified structure without networks for EPPM/PPM.
- ACDOCA replaces COEP/COSP/COSS for line items; customizing remains; reports use CDS views I_Project*.
