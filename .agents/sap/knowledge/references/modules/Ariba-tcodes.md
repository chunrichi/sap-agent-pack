# Ariba 事务代码参考

> 由参考仓库的 Ariba tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SM59 | ECC/S4 | RFC Destinations |
| SOAMANAGER | ECC/S4 | SOA Manager (Web Service Config) |
| WE20 | ECC/S4 | Partner Profiles (IDoc) |
| WE21 | ECC/S4 | Ports in IDoc Processing |
| BD54 | ECC/S4 | Maintain Logical Systems |
| XK01 | ECC | Create Vendor (for Ariba Supplier) |
| XK02 | ECC | Change Vendor Master |
| BP | S4 | Maintain Business Partner |

### Procurement (SAP MM side of Ariba integration)
| 事务代码 | 系统 | 说明 |
|---|---|---|
| ME21N | ECC/S4 | Create Purchase Order (from Ariba approved req) |
| ME22N | ECC/S4 | Change Purchase Order |
| ME51N | ECC/S4 | Create Purchase Requisition |
| MIGO | ECC/S4 | Post Goods Receipt (transfers to Ariba) |
| MIRO | ECC/S4 | Enter Incoming Invoice (from Ariba e-invoice) |
| ME2M | ECC/S4 | Purchase Orders by Material |

### Contract Management
| 事务代码 | 系统 | 说明 |
|---|---|---|
| ME31K | ECC/S4 | Create Contract (imported from Ariba) |
| ME32K | ECC/S4 | Change Contract |
| ME33K | ECC/S4 | Display Contract |
| ME38 | ECC/S4 | Maintain Scheduling Agreement |

### IDoc
| 事务代码 | 系统 | 说明 |
|---|---|---|
| WE02 | ECC/S4 | IDoc List |
| WE05 | ECC/S4 | IDoc Overview |
| WE09 | ECC/S4 | Search for IDoc |
| BD87 | ECC/S4 | Status Monitor for ALE Messages |
| MONI | ECC/S4 | ALE/IDoc Monitor |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | Ariba Integration Customizing |
| SALE | ECC/S4 | ALE Customizing |
| BD64 | ECC/S4 | Maintain Distribution Model |
| SWI5 | ECC/S4 | Workitem Selection |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| ME2L | ECC/S4 | POs by Vendor |
| ME2N | ECC/S4 | POs by PO Number |
| FBL1N | ECC/S4 | Vendor Line Items (for Ariba invoices) |
| MIR5 | ECC/S4 | Display List of Invoice Documents |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SLG1 | ECC/S4 | Application Log |
| SM58 | ECC/S4 | Transactional RFC Monitor |
| SXMB_MONI | ECC/S4 | PI/PO Message Monitor |
| AL11 | ECC/S4 | SAP Directories (for Ariba file exchange) |
| SM21 | ECC/S4 | System Log |

