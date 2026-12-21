# MM 事务代码参考

> 由参考仓库的 MM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| MM01 | ECC/S4 | Create Material |
| MM02 | ECC/S4 | Change Material |
| MM03 | ECC/S4 | Display Material |
| MM60 | ECC/S4 | Material Master List |
| XK01 | ECC | Create Vendor (Centrally) |
| XK02 | ECC | Change Vendor (Centrally) |
| XK03 | ECC | Display Vendor (Centrally) |
| BP | S4 | Maintain Business Partner |
| ME11 | ECC/S4 | Create Purchasing Info Record |
| ME12 | ECC/S4 | Change Purchasing Info Record |
| ME01 | ECC/S4 | Maintain Source List |

### Purchasing
| 事务代码 | 系统 | 说明 |
|---|---|---|
| ME21N | ECC/S4 | Create Purchase Order |
| ME22N | ECC/S4 | Change Purchase Order |
| ME23N | ECC/S4 | Display Purchase Order |
| ME51N | ECC/S4 | Create Purchase Requisition |
| ME52N | ECC/S4 | Change Purchase Requisition |
| ME41 | ECC/S4 | Create Request for Quotation |
| ME47 | ECC/S4 | Maintain Quotation |
| ME31K | ECC/S4 | Create Contract |
| ME31L | ECC/S4 | Create Scheduling Agreement |
| MIGO | ECC/S4 | Goods Movement |
| MB01 | ECC | Post Goods Receipt for PO |
| MB1A | ECC | Goods Withdrawal |
| MB1B | ECC | Transfer Posting |

### Invoice Verification
| 事务代码 | 系统 | 说明 |
|---|---|---|
| MIRO | ECC/S4 | Enter Incoming Invoice |
| MIR7 | ECC/S4 | Park Incoming Invoice |
| MIRA | ECC/S4 | Fast Invoice Entry |
| MR8M | ECC/S4 | Cancel Invoice Document |
| MRBR | ECC/S4 | Release Blocked Invoices |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OMSY | ECC/S4 | Maintain Company Code/Plant Data |
| OMS2 | ECC/S4 | Maintain Material Types |
| OMR6 | ECC/S4 | Invoice Tolerance Limits |
| OMWB | ECC/S4 | Automatic Account Assignment |
| OMJJ | ECC/S4 | Customize Movement Types |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| MB52 | ECC/S4 | Warehouse Stocks of Material |
| MB51 | ECC/S4 | Material Document List |
| ME2M | ECC/S4 | Purchase Orders by Material |
| ME2L | ECC/S4 | Purchase Orders by Vendor |
| ME2N | ECC/S4 | Purchase Orders by PO Number |
| MMBE | ECC/S4 | Stock Overview |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| ME2O | ECC/S4 | SC Stock Monitoring |
| MB24 | ECC/S4 | Reservation Overview |
| ME57 | ECC/S4 | Assign and Process Requisitions |
| MBGR | ECC/S4 | Display Material Document by Mvt Reason |

