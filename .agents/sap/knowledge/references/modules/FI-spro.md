# FI SPRO 配置参考

> 由参考仓库的 FI spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Company | V_T880 | Company definition (top-level legal entity) |
| Define Company Code | V_T001 | Company Code definition |
| Assign Company Code to Company | T001 | Assign Company Code to Company |
| Define Business Area | V_TGSB | Business Area definition |
| Define Credit Control Area | V_T014 | Credit Control Area definition |
| Assign Company Code to Credit Control Area | T001 | Assign Company Code to Credit Control Area |
| Define Functional Area | V_TFKB | Functional Area definition |

### General Ledger
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Chart of Accounts | V_T004 | Chart of Accounts definition |
| Assign Chart of Accounts to Company Code | T001 | Assign Chart of Accounts to Company Code |
| Define Account Groups (G/L) | V_T077S | G/L Account Groups definition |
| Define Retained Earnings Account | T030X | Retained Earnings Account definition |
| Create G/L Accounts in Chart of Accounts | SKA1 | Create G/L Accounts in Chart of Accounts |
| Define Fiscal Year Variant | T009 | Fiscal Year Variant definition |
| Assign Fiscal Year Variant to Company Code | T001 | Assign Fiscal Year Variant to Company Code |
| Define Posting Period Variant | V_T010O | Posting Period Variant definition |
| Open and Close Posting Periods | V_T001B | Open and Close Posting Periods |
| Define Field Status Groups | V_T004F | Field Status Groups definition |
| Define Field Status Variants | V_T004V | Field Status Variants definition |

### Accounts Payable (AP)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Account Groups for Vendors | V_T077K | Vendor Account Groups definition |
| Define Number Ranges for Vendor Accounts | T077K | Number Ranges for Vendor Accounts |
| Define Document Types (AP) | V_T003 | AP Document Types definition (KR, KZ, KG...) |
| Define Tolerance Groups for Employees | V_T043T | Tolerance Groups for Employees definition |
| Configure Automatic Payment Program | V_T042 | Automatic Payment Program configuration |
| Define Payment Methods | T042Z | Payment Methods definition |
| Define House Banks | V_T012 | House Banks definition |
| Define Bank Accounts |  | Bank Accounts definition |

### Accounts Receivable (AR)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Account Groups for Customers | V_T077D | Customer Account Groups definition |
| Define Number Ranges for Customer Accounts | T077D | Number Ranges for Customer Accounts |
| Define Document Types (AR) | T003 | AR Document Types definition (DR, DZ, DG...) |
| Define Interest Calculation Types | V_T056 | Interest Calculation Types definition |
| Configure Dunning Procedure | T047 | Dunning Procedure configuration |
| Define Dunning Levels | T047S | Dunning Levels definition |

### Asset Accounting (AA)
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Copy Reference Chart of Depreciation | T096 | Copy Reference Chart of Depreciation |
| Assign Chart of Depreciation to Company Code | T093C | Assign Chart of Depreciation to Company Code |
| Define Asset Classes | ANKT | Asset Classes definition |
| Define Depreciation Areas | T090 | Depreciation Areas definition |
| Define Depreciation Keys | V_T090NA | Depreciation Keys definition |
| Set Maximum Amount for Low-Value Assets |  | Maximum Amount for Low-Value Assets |

### Tax Configuration
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Tax Procedure | T683 | Tax Procedure definition |
| Define Tax Codes | V_T007A | Tax Codes definition |
| Assign Tax Codes for Non-Taxable Transactions | V_T007B | Tax Codes for Non-Taxable Transactions |
| Define Tax Accounts | T030 | Tax Accounts definition |

### 值表
Customizing tables only (Class = DD02L-CONTFLAG C / G, checked on an ECC 7.40 system 2026-11-16). Text table key = SPRAS + key field.
| Value | System | 表 / 视图 | Key field | Filter | Text table | Text field | Text filter | Class | Used by | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|
| FI_REVERSAL_REASON | ECC, S4 | T041C | STGRD |  | T041CT | TXT40 |  | C / C | FI.DOC.REVERSE.reason | Reversal reasons |
| FI_PAYMENT_BLOCK | ECC, S4 | T008 | ZAHLS |  | T008T | TEXTL |  | C / C | FI.ITEM.SET_PAYMENT_BLOCK.block_key | Payment block keys |
| FI_DOCUMENT_TYPE | ECC, S4 | T003 | BLART |  | T003T | LTEXT |  | C / C | FI.GL.POST.doc_type | Accounting document types |

