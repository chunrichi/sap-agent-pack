# SD BAPI / 函数模块参考

> 由参考仓库的 SD bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_SALESORDER_CREATEFROMDAT2 | ECC/S4 | Create Sales Order | Standard sales order creation with header, items, schedule lines, partners |
| BAPI_SALESORDER_CHANGE | ECC/S4 | Change Sales Order | Modify existing sales order fields, add/delete items |
| BAPI_SALESORDER_GETLIST | ECC/S4 | Get Sales Order List | Retrieve list of sales orders by customer, material, date |
| BAPI_SALESORDER_GETSTATUS | ECC/S4 | Get Sales Order Status | Retrieve overall and item-level delivery/billing status |
| BAPI_DELIVERYPROCESSING_EXEC | ECC/S4 | Process Outbound Delivery | Create and process outbound deliveries from sales orders |
| BAPI_OUTB_DELIVERY_CHANGE | ECC/S4 | Change Outbound Delivery | Modify outbound delivery header and items |
| BAPI_OUTB_DELIVERY_CONFIRM_DEC | ECC/S4 | Confirm Transfer Order | Confirm goods issue for outbound delivery |
| BAPI_BILLINGDOC_CREATEMULTIPLE | ECC/S4 | Create Billing Documents | Create billing documents from delivery or order |
| BAPI_BILLINGDOC_GETDETAIL | ECC/S4 | Get Billing Document Detail | Read billing document header and item details |
| BAPI_CUSTOMER_GETLIST | ECC | Get Customer List | Retrieve customer list (KNA1). S/4HANA: Use BP APIs |
| BAPI_CUSTOMER_GETDETAIL2 | ECC | Get Customer Detail | Read customer master (KNA1/KNVV). S/4HANA: Use BP APIs |
| BAPI_CUSTOMER_CREATEFROMDATA1 | ECC | Create Customer | Create customer master (KNA1). S/4HANA: Use BAPI_BUPA_CREATE_FROM_DATA |

### Quotation & Contract BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_QUOTATION_CREATEFROMDATA2 | ECC/S4 | Create Quotation | Create sales quotation from data |
| BAPI_CONTRACT_CREATEFROMDATA | ECC/S4 | Create Contract | Create outline agreement (contract) |
| BAPI_INQUIRY_CREATEFROMDATA2 | ECC/S4 | Create Inquiry | Create customer inquiry document |

### Pricing BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PRICES_CONDITIONS | ECC/S4 | Read Pricing Conditions | Read condition records for pricing analysis |
| SD_SALESDOCUMENT_PRICING_GET | ECC/S4 | Get Pricing Data | Internal FM: read pricing procedure results |
| RV_PRICE_PRINT_HEAD | ECC/S4 | Print Price List Header | Used in pricing reports |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| SD_VBAK_READ_WITH_VBELN | ECC/S4 | Read Sales Order Header | Internal FM: direct VBAK read with key |
| RV_DELIVERY_PRINT_VIEW | ECC/S4 | Delivery Print | Generate delivery output |
| BILLING_DOCUMENT_READ | ECC/S4 | Read Billing Document | Internal FM: read VBRK/VBRP data |
| SD_DOCUMENT_CHANGE_IN_PLACE | ECC/S4 | Change SD Document In-Place | Low-level SD document change handler |
| CREDIT_EXPOSURE_CALCULATE | ECC/S4 | Calculate Credit Exposure | Compute customer credit exposure |
| AVAILABILITY_CHECK | ECC/S4 | Availability Check | Perform ATP availability check for material |
| BAPI_MATERIAL_GET_DETAIL | ECC/S4 | Get Material Detail | Read material master for SD-relevant fields |
| BAPI_SALESORDER_SIMULATE | ECC/S4 | Simulate Sales Order | Simulate order creation for pricing/ATP without saving |

