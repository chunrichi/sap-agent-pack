# Ariba SPRO 配置参考

> 由参考仓库的 Ariba spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Integration Scenarios for Ariba |  | Ariba Integration Scenario definition |
| Configure Ariba Network Connection | ARBFND_C_ENDPNT | Ariba Network Connection configuration |
| Define Ariba System ID | ARBFND_C_DCXML_S | Ariba System ID definition |
| Configure RFC Destinations for Ariba |  | RFC Destination configuration for Ariba |
| Define Logical Ports for Ariba Web Services |  | Logical Port definition for Ariba Web Services |
| Map SAP Company Code to Ariba Realm | ARBERP_C_CCANID | Map SAP Company Code to Ariba Realm |

### 采购集成
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure Punch-Out Catalog Integration |  | Punch-Out Catalog Integration configuration |
| Define Requisition Transfer to Ariba |  | Requisition Transfer to Ariba definition |
| Configure PO Transfer from SAP to Ariba | ARBERP_C_POCUST | PO Transfer configuration from SAP to Ariba |
| Define Confirmation/Invoice Transfer | ARBERP_C_MSGCUST | Confirmation/Invoice Transfer definition |
| Configure Goods Receipt Transfer |  | Goods Receipt Transfer configuration |
| Define Approval Workflow Integration |  | Approval Workflow Integration definition |

### 寻源集成
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure RFx Transfer to Ariba |  | RFx Transfer to Ariba configuration |
| Define Contract Transfer (Ariba→SAP) |  | Contract Transfer definition (Ariba→SAP) |
| Configure Supplier Qualification Data |  | Supplier Qualification Data configuration |
| Define Commodity Code Mapping |  | Commodity Code Mapping definition |

### 供应商管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure Supplier Master Data Sync |  | Supplier Master Data Sync configuration |
| Define Vendor Account Group for Ariba Suppliers |  | Vendor Account Group definition for Ariba Suppliers |
| Configure Ariba Network Vendor ID Mapping | ARBERP_C_VENANID | Ariba Network Vendor ID Mapping configuration |
| Define Supplier Evaluation Transfer |  | Supplier Evaluation Transfer definition |

### 发票管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure Invoice Transfer from Ariba | ARBERP_C_LIVCUST | Electronic Invoice Transfer configuration from Ariba |
| Define Three-Way Match Settings |  | Three-Way Match Settings definition |
| Configure Invoice Approval Routing |  | Invoice Approval Routing configuration |
| Define Tolerance Settings for e-Invoicing |  | Tolerance Settings definition for e-Invoicing |
| Configure Payment Terms Mapping |  | Payment Terms Mapping configuration |

### IDoc
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define IDoc Message Types for Ariba |  | IDoc Message Type definition for Ariba |
| Configure Partner Profiles for Ariba | EDPP1 | Partner Profile configuration for Ariba |
| Define Port for Ariba IDoc Exchange | EDIPORT | Port definition for Ariba IDoc Exchange |
| Configure cXML Mapping Rules | ARBFND_C_MSGCUST | cXML Mapping Rule configuration |

