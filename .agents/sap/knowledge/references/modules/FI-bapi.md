# FI BAPI / 函数模块参考

> 由参考仓库的 FI bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_ACC_DOCUMENT_POST | ECC/S4 | Post Accounting Document | Universal FI document posting: G/L, AR, AP entries via ACCOUNTGL, ACCOUNTRECEIVABLE, ACCOUNTPAYABLE, CURRENCYAMOUNT tables |
| BAPI_ACC_DOCUMENT_CHECK | ECC/S4 | Check Accounting Document | Validate document before posting (same structure as POST) |
| BAPI_ACC_DOCUMENT_REV_POST | ECC/S4 | Reverse Accounting Document | Reverse a posted accounting document |
| BAPI_COMPANYCODE_GETLIST | ECC/S4 | Get Company Code List | Retrieve list of all company codes |
| BAPI_COMPANYCODE_GETDETAIL | ECC/S4 | Get Company Code Detail | Read company code master data (T001) |
| BAPI_GL_GETGLACCBALANCE | ECC/S4 | Get G/L Account Balance | Read G/L account balance for period/fiscal year |
| BAPI_GL_GETGLACCCURRENTBALANCE | ECC/S4 | Get Current G/L Balance | Read current balance including open items |
| BAPI_GL_GETLINEITEMS | ECC | Get G/L Line Items | Retrieve G/L account line items (BSEG-based). S/4HANA: Use CDS views on ACDOCA |
| BAPI_CUSTOMER_GETDETAIL2 | ECC | Get Customer FI Detail | Read customer master (KNA1, KNB1). S/4HANA: Use BP APIs (BUT000-based) |
| BAPI_VENDOR_GETDETAIL | ECC | Get Vendor FI Detail | Read vendor master (LFA1, LFB1). S/4HANA: Use BP APIs (BUT000-based) |

### AP/AR BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_AR_ACC_GETOPENITEMS | ECC/S4 | Get AR Open Items | Read open receivable items for customer |
| BAPI_AP_ACC_GETOPENITEMS | ECC/S4 | Get AP Open Items | Read open payable items for vendor |
| BAPI_INCOMING_PAYMENT_POST | ECC/S4 | Post Incoming Payment | Post customer payment with clearing |
| BAPI_OUTGOING_PAYMENT_POST | ECC/S4 | Post Outgoing Payment | Post vendor payment with clearing |

### Asset Accounting BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_FIXEDASSET_OVRTAKE_CREATE | ECC/S4 | Create Asset (Take Over) | Create fixed asset master with initial values |
| BAPI_FIXEDASSET_CHANGE | ECC/S4 | Change Asset Master | Modify fixed asset master data |
| BAPI_FIXEDASSET_GETDETAIL | ECC/S4 | Get Asset Detail | Read asset master data (ANLA, ANLB) |
| BAPI_ACC_GL_POSTING_POST | ECC/S4 | Post GL Posting for Asset | Post acquisition, retirement, transfer for assets |

### S/4HANA Finance APIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| FINS_ACDOCA_READ | S4 | Read Universal Journal | Read from ACDOCA (replaces BSEG/BSAS/BSIS line item tables) |
| BAPI_BUPA_CREATE_FROM_DATA | S4 | Create Business Partner | Create customer/vendor as BP with CVI roles |
| BAPI_BUPA_CHANGE_FROM_DATA | S4 | Change Business Partner | Modify BP master data |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| FI_DOCUMENT_CHANGE | ECC/S4 | Change FI Document | Change permitted fields on posted FI document |
| AC_DOCUMENT_CREATE | ECC/S4 | Create Accounting Document | Internal low-level document creation (used by BAPIs) |
| CALCULATE_TAX_FROM_NET_AMOUNT | ECC/S4 | Calculate Tax from Net | Calculate tax amount from net amount and tax code |
| CALCULATE_TAX_FROM_GROSSAMOUNT | ECC/S4 | Calculate Tax from Gross | Calculate tax from gross amount and tax code |
| FI_PERIOD_DETERMINE | ECC/S4 | Determine Posting Period | Determine fiscal year and posting period from date |
| BAPI_EXCHANGERATE_GETDETAIL | ECC/S4 | Get Exchange Rate | Read exchange rate for currency pair and date |

