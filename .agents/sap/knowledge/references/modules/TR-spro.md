# TR SPRO 配置参考

> 由参考仓库的 TR spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Company Code for TR | V_T001 | Company Code definition for TR |
| Define House Banks | V_T012 | House Bank definition |
| Define Bank Accounts |  | Bank Account definition |
| Assign Bank Accounts to G/L Accounts | T012B | Assign Bank Accounts to G/L Accounts |
| Define Business Areas for TR | TGSB | Business Area definition for TR |

### 现金管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Planning Levels | V_T036 | Planning Level definition |
| Define Planning Groups | T035 | Planning Group definition |
| Assign G/L Accounts to Planning Levels |  | Assign G/L Accounts to Planning Levels |
| Define Cash Concentration Groups |  | Cash Concentration Group definition |
| Configure Electronic Bank Statement | T028B | Electronic Bank Statement configuration |
| Define Account Symbols |  | Account Symbol definition |
| Map Account Symbols to G/L Accounts |  | Map Account Symbols to G/L Accounts |
| Define Transaction Types (EBS) | T028D | Electronic Bank Statement Transaction Type definition |
| Configure Manual Bank Statement | T030 | Manual Bank Statement configuration |

### 财资与风险管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Transaction Types (TRM) | TZPAB | TRM Transaction Type definition |
| Define Product Types | TVTFT | Financial Product Type definition |
| Define Portfolio |  | Portfolio definition |
| Define Risk Types |  | Risk Type definition |
| Configure Market Risk Analyzer |  | Market Risk Analyzer configuration |
| Define Condition Types (TRM) |  | TRM Condition Type definition |
| Define Business Partner for TR |  | Business Partner definition for TR |
| Define Counterparty Limits |  | Counterparty Limit definition |

### 贷款管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Loan Types |  | Loan Type definition |
| Define Condition Types for Loans |  | Loan Condition Type definition |
| Define Interest Calculation Methods |  | Interest Calculation Method definition |
| Define Collateral Types |  | Collateral Type definition |
| Configure Repayment Methods |  | Repayment Method configuration |

### 支付管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Payment Methods for TR | T042Z | Payment Method definition for TR |
| Configure SWIFT Message Types | V_T042S | SWIFT Message Type configuration |
| Define Netting Procedures | V_T042N | Netting Procedure definition |
| Configure Payment Medium Formats | V_T042M | Payment Medium Format configuration |

