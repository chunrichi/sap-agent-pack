# TR 事务代码参考

> 由参考仓库的 TR tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FI12 | ECC/S4 | Change Bank Accounts |
| FI13 | ECC/S4 | Display House Banks |
| BP | ECC/S4 | Maintain Business Partners |
| TM01 | ECC/S4 | Create Financial Transaction |
| TM02 | ECC/S4 | Change Financial Transaction |

### 现金管理
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FF7A | ECC/S4 | Cash Position |
| FF7B | ECC/S4 | Liquidity Forecast |
| FF.5 | ECC/S4 | Cash Concentration |
| FEBAN | ECC/S4 | Electronic Bank Statement |
| FF67 | ECC/S4 | Manual Bank Statement |
| FF68 | ECC/S4 | Manual Check Deposit |
| FEB_BSPROC | ECC/S4 | Process Electronic Bank Statements |

### Treasury Instruments
| 事务代码 | 系统 | 说明 |
|---|---|---|
| TBB1 | ECC/S4 | Post Financial Transaction |
| TBB5 | ECC/S4 | Rollover Financial Transaction |
| TBBA | ECC/S4 | Reverse Financial Transaction |
| TBC0 | ECC/S4 | Display Transaction |
| TBRZ | ECC/S4 | Interest Accrual/Deferral |
| TBLB | ECC/S4 | Post Correspondence for TR |

### 贷款管理
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FN01 | ECC/S4 | Create Loan |
| FN02 | ECC/S4 | Change Loan |
| FN03 | ECC/S4 | Display Loan |
| FN50 | ECC/S4 | Post Disbursement |
| FNS1 | ECC/S4 | Loan Repayment |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | Treasury Customizing |
| OT55 | ECC/S4 | Define Planning Levels |
| OT51 | ECC/S4 | Assign G/L to Planning Levels |
| OT29 | ECC/S4 | Define Transaction Types (TRM) |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FF.6 | ECC/S4 | Payment Advice Notes |
| FDES | ECC/S4 | Cash Flow |
| TXB3 | ECC/S4 | Exposure Analysis |
| FF70 | ECC/S4 | Bank Account Balance |
| S_PLN_06000113 | ECC/S4 | Cash Management Summary |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FDFD | ECC/S4 | Cash and Liquidity Management |
| TM60 | ECC/S4 | Position Management |
| TMAP | ECC/S4 | Market Risk Analyzer |
| FWVP | ECC/S4 | Forward Exchange Contracts Monitor |

