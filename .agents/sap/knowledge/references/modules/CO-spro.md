# CO SPRO 配置参考

> 由参考仓库的 CO spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Controlling Area | TKA01 | Controlling Area definition |
| Assign Company Code to Controlling Area | V_TKA02 | Assign Company Code to Controlling Area |
| Define Number Ranges for Controlling Documents | NRIV | Number Ranges for Controlling Documents |
| Maintain Versions | TKA09 | Maintain Versions (Plan/Actual) |
| Define Fiscal Year Variant for CO | TKA01 | Fiscal Year Variant for CO definition |

### Cost Element Accounting
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Primary Cost Element Categories | CSKA | Primary Cost Element Categories definition |
| Define Secondary Cost Element Categories |  | Secondary Cost Element Categories definition |
| Create Cost Elements Automatically |  | Create Cost Elements Automatically |
| Define Cost Element Groups | SETHEADER | Cost Element Groups definition |
| Define Default Account Assignments | V_TKA3A | Default Account Assignments definition |

### Cost Center Accounting (CCA)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Cost Center Types | CSKT | Cost Center Types definition |
| Define Cost Center Standard Hierarchy | V_TKA07 | Cost Center Standard Hierarchy definition |
| Create Cost Centers | CSKS | Create Cost Centers |
| Define Activity Types | CSLT | Activity Types definition |
| Define Statistical Key Figures | TKA03 | Statistical Key Figures definition |
| Configure Plan/Actual Settlement |  | Plan/Actual Settlement configuration |
| Define Assessment Cycles | T811C | Assessment Cycles definition |
| Define Distribution Cycles | T811C | Distribution Cycles definition |

### Internal Orders
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Order Types | V_T003O | Order Types definition |
| Define Number Ranges for Orders | NRIV | Number Ranges for Orders |
| Define Status Profile for Orders | V_TJ30 | Status Profile for Orders definition |
| Define Settlement Profiles | TKB1A | Settlement Profiles definition |
| Define Planning Profiles | TKA50 | Planning Profiles definition |
| Configure Budget Management | TBP1C | Budget Management configuration |
| Define Order Groups | SETHEADER | Order Groups definition |

### Product Costing (CO-PC)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Costing Types | TCK01 | Costing Types definition |
| Define Valuation Variants | TCK05 | Valuation Variants definition |
| Define Costing Variants | TCK03 | Costing Variants definition |
| Define Overhead Groups | TCK14 | Overhead Groups definition |
| Define Overhead Keys | TKZSL | Overhead Keys definition |
| Configure Costing Sheet | T683 | Costing Sheet configuration |
| Define Results Analysis Keys | TKKAA | Results Analysis Keys definition |

### Profitability Analysis (CO-PA)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Operating Concern | TKEB | Operating Concern definition |
| Assign Operating Concern to Controlling Area | TKA01 | Assign Operating Concern to Controlling Area |
| Define Characteristics | TKEF | Characteristics definition |
| Define Value Fields | TKEF | Value Fields definition |
| Define PA Transfer Structure | TKEVS | PA Transfer Structure definition |
| Configure Profitability Report |  | Profitability Report configuration |

