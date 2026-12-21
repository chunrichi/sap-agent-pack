# TR BAPI / 函数模块参考

> 由参考仓库的 TR bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_BANKACCOUNT_GETLIST | ECC/S4 | Get Bank Account List | List bank accounts for company code from T012K |
| BAPI_BANKDETAIL_GETLIST | ECC/S4 | Get Bank Detail List | Read bank master data from BNKA |
| BAPI_PAYMENT_GETLIST | ECC/S4 | Get Payment List | Retrieve payment items from PAYR |
| BAPI_ACC_GL_POSTING_POST | ECC/S4 | Post Bank Statement G/L Entries | Post manual bank statement entries |
| BAPI_FINTRANS_CREATE | ECC/S4 | Create Financial Transaction | Create TRM financial transaction (money market, FX, derivatives) |
| BAPI_FINTRANS_CHANGE | ECC/S4 | Change Financial Transaction | Modify existing TRM transaction |
| BAPI_FINTRANS_GETDETAIL | ECC/S4 | Get Financial Transaction Detail | Read TRM transaction from VDBI/VDBJHD |

### 现金管理
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| CASHMANAGEMENT_UPDATE | ECC/S4 | Update Cash Management | Update cash management position after FI postings |
| TR_CM_PLANNING_LEVEL_GET | ECC/S4 | Get Planning Level | Read cash planning level assignments |
| FIEB_CHANGE_BSTATEMENT | ECC/S4 | Change Bank Statement | Process/change electronic bank statement items |
| BAPI_CAMT_STATEMENT_CREATE | ECC/S4 | Create Bank Statement (CAMT) | Import CAMT.053 format bank statements |

### 电子银行对账单 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| FEBC_IMPORT_BANK_STATEMENT | ECC/S4 | Import Bank Statement | Import external bank statement file |
| OFX_IMPORT_STATEMENT | ECC/S4 | Import OFX Statement | Import OFX format bank statement |
| FEBC_POST_BANK_STATEMENT | ECC/S4 | Post Bank Statement | Process and post imported bank statement |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_EXCHANGERATE_GETDETAIL | ECC/S4 | Get Exchange Rate | Read exchange rate from TCURR for TR calculations |
| BAPI_EXCHANGERATE_SAVEREPLICA | ECC/S4 | Save Exchange Rate | Update exchange rate table TCURR |
| FTR_POSITION_GET | ECC/S4 | Get TR Position | Read open position for treasury instrument |
| BAPI_LOAN_GETDETAIL | ECC/S4 | Get Loan Detail | Read loan master and conditions from VDARL |
| TR_COUNTERPARTY_LIMIT_CHECK | ECC/S4 | Check Counterparty Limit | Validate transaction against counterparty credit limit |

