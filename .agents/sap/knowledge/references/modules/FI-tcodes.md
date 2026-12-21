# FI 事务代码参考

> 由参考仓库的 FI tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FS00 | ECC/S4 | G/L Account Master (Chart of Accounts) |
| FK01 | ECC | Create Vendor (Accounting) |
| FK02 | ECC | Change Vendor (Accounting) |
| FD01 | ECC | Create Customer (Accounting) |
| FD02 | ECC | Change Customer (Accounting) |
| BP | S4 | Maintain Business Partner |
| AS01 | ECC/S4 | Create Asset Master |
| AS02 | ECC/S4 | Change Asset Master |
| AS03 | ECC/S4 | Display Asset Master |

### Document Entry (General Ledger)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FB50 | ECC/S4 | Enter G/L Account Document |
| F-02 | ECC/S4 | Enter G/L Account Posting |
| F-03 | ECC/S4 | Clear G/L Account |
| FBCJ | ECC/S4 | Cash Journal |
| F-65 | ECC/S4 | Park G/L Account Document |

### Accounts Payable
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FB60 | ECC/S4 | Enter Vendor Invoice |
| FB65 | ECC/S4 | Enter Vendor Credit Memo |
| F-53 | ECC/S4 | Post Vendor Payment |
| F-44 | ECC/S4 | Clear Vendor |
| F110 | ECC/S4 | Automatic Payment Run |
| MRBR | ECC/S4 | Release Blocked Invoices |

### Accounts Receivable
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FB70 | ECC/S4 | Enter Customer Invoice |
| FB75 | ECC/S4 | Enter Customer Credit Memo |
| F-28 | ECC/S4 | Post Incoming Payment |
| F-32 | ECC/S4 | Clear Customer |
| F150 | ECC/S4 | Dunning Run |

### Period Closing
| 事务代码 | 系统 | 说明 |
|---|---|---|
| F.16 | ECC/S4 | G/L: Balance Carried Forward |
| F.05 | ECC/S4 | Foreign Currency Valuation |
| F101 | ECC/S4 | Recurring Entries |
| AJRW | ECC/S4 | Asset Fiscal Year Change |
| AJAB | ECC/S4 | Year-End Closing for Assets |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OB41 | ECC/S4 | Define Posting Keys |
| OB53 | ECC/S4 | Define Retained Earnings Account |
| OBB8 | ECC/S4 | Define Terms of Payment |
| FBKP | ECC/S4 | Maintain Accounting Config |
| OB52 | ECC/S4 | Open and Close Periods |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| FS10N | ECC/S4 | G/L Account Balance |
| FAGLL03H | S4 | G/L Account Line Items (New) |
| FBL1N | ECC/S4 | Vendor Line Items |
| FBL3N | ECC/S4 | G/L Account Line Items |
| FBL5N | ECC/S4 | Customer Line Items |
| S_ALR_87012284 | ECC/S4 | G/L Account Balances |
| F.01 | ECC/S4 | Financial Statements |
| S_ALR_87012178 | ECC/S4 | Vendor Balance List |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SM35 | ECC/S4 | Batch Input Monitor |
| F.19 | ECC/S4 | GR/IR Clearing Account Regrouping |
| FBV0 | ECC/S4 | Post Parked Documents |
| FBRA | ECC/S4 | Reset Cleared Items |

