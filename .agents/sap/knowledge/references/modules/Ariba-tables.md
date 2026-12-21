# Ariba 关键表参考

> 由参考仓库的 Ariba tables.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> Note: Ariba primarily stores data in the cloud. The tables below are SAP-side tables relevant to Ariba integration (PO, invoice, supplier, IDoc, messaging).
> : Ariba . Ariba (PO, , , IDoc, ) SAP .

### 主数据
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| LFA1 | ECC | Vendor master for Ariba supplier | Ariba |
| BUT000 | S4 | Business Partner (Ariba supplier on S/4HANA) | (S/4HANA Ariba ) |

### 交易数据

#### SAP Side Integration (PO, Invoice, IDoc)
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| EKKO | ECC/S4 | PO Header (from Ariba) | PO (Ariba) |
| EKPO | ECC/S4 | PO Items (from Ariba) | PO (Ariba) |
| EBAN | ECC/S4 | PR (from Ariba) | PR(Ariba) |
| RBKP | ECC/S4 | Invoice Header (from Ariba e-invoice) | (Ariba e-invoice) |
| RSEG | ECC/S4 | Invoice Items (from Ariba e-invoice) | (Ariba e-invoice) |
| EDIDC | ECC/S4 | IDoc Control | IDoc |
| EDIDS | ECC/S4 | IDoc Status | IDoc |
| EDIDD | ECC/S4 | IDoc Data (segments) | IDoc () |
| NAST | ECC/S4 | Output messages (for Ariba cXML) | (Ariba cXML) |
| TRFCQOUT | ECC/S4 | Queued RFC Output (for CIG) | RFC (CIG) |

#### CIG / BTP Integration
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| SWEQADM | ECC/S4 | Event queue for async processing |  |
| SXMSMSTORE | ECC/S4 | PI/PO message store | PI/PO |

### 配置表
Ariba-specific configuration is maintained in the Ariba cloud admin UI and in SAP CIG configuration. Refer to configs/Ariba/spro.md for SPRO-side integration settings.
Ariba Ariba UI SAP CIG . SPRO configs/Ariba/spro.md .

### S/4HANA Specific

### S/4HANA
- BUT000 — Business Partner replaces LFA1 for vendor/supplier on S/4HANA. Ariba supplier data syncs to BP in S/4HANA.
- BUT000 — S/4HANA LFA1 . Ariba S/4HANA BP .

### Ariba Cloud Data (API-only Access)

### Ariba (API )
Requisition, PO, Invoice, Supplier data residing in Ariba Cloud are not directly accessible via ABAP tables. Access via Ariba APIs
Ariba , PO, , ABAP . Ariba API
- Sourcing API / Contracts API / Procurement API
- cXML (OrderRequest, InvoiceDetailRequest, ShipNoticeRequest)
