# Ariba BAPI / 函数模块参考

> 由参考仓库的 Ariba bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心集成 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PO_CREATE1 | ECC/S4 | Create PO from Ariba Approved Requisition | Standard PO creation triggered by Ariba approved shopping cart via IDoc ORDERS05 |
| BAPI_PO_CHANGE | ECC/S4 | Change PO (sync back to Ariba) | Update PO fields; changes sent to Ariba via IDoc ORDCHG |
| BAPI_INCOMINGINVOICE_CREATE | ECC/S4 | Create Invoice from Ariba e-Invoice | Post vendor invoice received from Ariba Network (cXML invoice → IDoc → MIRO) |
| BAPI_GOODSMVT_CREATE | ECC/S4 | Post GR from Ariba-triggered Confirmation | Post goods receipt movement 101 after Ariba order confirmation |
| BAPI_VENDOR_CREATE | ECC | Create Vendor from Ariba SLP | Create SAP vendor master. S/4HANA: Use BAPI_BUPA_CREATE_FROM_DATA |
| BAPI_VENDOR_CHANGE | ECC | Change Vendor Master from Ariba | Sync vendor data changes. S/4HANA: Use BAPI_BUPA_CHANGE_FROM_DATA |
| BAPI_CONTRACT_CREATEFROMDATA | ECC/S4 | Create Contract from Ariba Sourcing Award | Create SAP outline agreement from Ariba sourcing award |

### IDoc
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| IDOC_INPUT_ORDERS | ECC/S4 | Process Inbound Order IDoc | Handle ORDERS05 IDoc from Ariba for PO creation |
| IDOC_OUTPUT_ORDCHG | ECC/S4 | Generate Outbound Order Change IDoc | Send PO changes from SAP to Ariba Network |
| IDOC_INPUT_INVOIC | ECC/S4 | Process Inbound Invoice IDoc | Handle INVOIC02 IDoc from Ariba for invoice posting |
| IDOC_OUTPUT_DESADV | ECC/S4 | Generate Despatch Advice IDoc | Send ASN/delivery confirmation to Ariba Network |
| IDOC_INPUT_SHPMNT | ECC/S4 | Process Inbound Shipment IDoc | Handle shipment/tracking data from Ariba logistics |

### Catalog / Punch-Out FMs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BBP_PD_PO_CREATE | ECC/S4 | Create SRM/Ariba Purchase Order | Create PO in SRM/SAP from punch-out catalog order |
| BBP_CATALOG_TRANSFER | ECC/S4 | Transfer Catalog Items | Transfer punch-out catalog items to shopping cart |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| EDI_DOCUMENT_OPEN_FOR_PROCESS | ECC/S4 | Open IDoc for Processing | Used in Ariba IDoc reprocessing scenarios |
| IDOC_STATUS_WRITE_TO_DATABASE | ECC/S4 | Write IDoc Status | Update IDoc status during Ariba message processing |
| ARIBA_PO_OUTBOUND_SEND | ECC/S4 | Send PO to Ariba Network | Custom FM (Z or SAP standard) to trigger cXML PO dispatch |
| BAPI_EXCHANGERATE_GETDETAIL | ECC/S4 | Get Exchange Rate for Ariba Invoice | Get exchange rate for currency conversion in cross-currency invoices |
| BAPI_TRANSACTION_COMMIT | ECC/S4 | Commit Ariba Integration Transaction | Required after all BAPI-based Ariba integration processing |

