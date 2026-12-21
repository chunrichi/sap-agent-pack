# Ariba Ariba 采购云 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：Ariba · Ariba 采购云
- 共 34 行参考，6 个增强类别。
- 返回检索摘要：sap-consult（知识条目 Ariba-ENHANCEMENTS-01）。

## Overview（6 项）

| 类型 | 说明 |
|---|---|
| IDoc Customer Exits | ORDERS05, INVOIC02, DESADV01 processing |
| IDoc BAdIs | Generic and process-specific mappers |
| Procurement BAdIs | ME_PROCESS_PO_CUST, MB_MIGO_BADI, etc. |
| Ariba Cloud Customization | Data Dictionary, approvals, reports, cXML |
| CIG | Cloud Integration Gateway |
| BTP Integration Suite | Groovy scripts, XSLT, custom adapters |

## IDoc 处理客户出口（5 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| EXIT_SAPLVED1_002 | ECC/S4 | ORDERS05 inbound (process code ORDE) | Inbound PO IDoc header |
| EXIT_SAPLVED1_004 | ECC/S4 | ORDERS05 inbound (process code ORDE) | Inbound PO IDoc item |
| EXIT_SAPLMRMH_001 | ECC/S4 | INVOIC02 inbound — invoice verification | Invoice header processing |
| EXIT_SAPLMRMH_002 | ECC/S4 | INVOIC02 inbound — invoice verification | Invoice item processing |
| EXIT_SAPLV55K_001 | ECC/S4 | DESADV01 outbound — shipment cost | Outbound delivery notification |

## IDoc BAdI（6 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| IDOC_DATA_MAPPER | ECC/S4 | Generic IDoc data mapper | Generic mapping logic |
| INBOUND_IDOC_ORDERS | ECC/S4 | Inbound PO IDoc | Ariba-sourced PO IDoc |
| MRM_HEADER_CHECK | ECC/S4 | Invoice receipt — for Ariba e-invoice | Header validation |
| MRM_ITEM_CUST | ECC/S4 | Invoice item — for Ariba e-invoice | Item processing |
| MRM_CUSTOM_FIELDS | ECC/S4 | Custom fields in invoice | Ariba field mapping |
| CCIH_MAPPER | ECC/S4 | CIG message mapper | CIG-SAP mapping |

## 采购 BAdI（Ariba Flow）（4 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ME_PROCESS_PO_CUST | ECC/S4 | PO created from Ariba requisition | Ariba-sourced PO processing |
| ME_PROCESS_REQ_CUST | ECC/S4 | Ariba-imported PR | Purchase requisition from Ariba |
| MB_MIGO_BADI | ECC/S4 | GR posted, transferred to Ariba | GR-to-Ariba flow |
| INVOICE_UPDATE | ECC/S4 | Invoice from Ariba e-invoice | Invoice posting from Ariba |

## Ariba Customization Types（9 项）

| 类型 | 系统 | 说明 | 用途 |
|---|---|---|---|
| Data Dictionary Extensions | Cloud | Custom fields on Ariba forms | Add buyer-specific fields |
| Approval Rules | Cloud | Condition-based approval chains | Workflow customization |
| Custom Reports | Cloud | Operational reporting customization | Buyer-specific analytics |
| cXML Customization | Cloud | cXML extensions for transactions | Transaction-level data |
| Guided Buying Tiles | Cloud | Custom tiles for procurement categories | User-friendly procurement UI |
| Supplier Forms | Cloud | Qualification / registration questionnaires | Supplier onboarding |
| Sourcing Templates | Cloud | Custom RFx templates with scoring | Strategic sourcing |
| CIG Integration Flows | BTP | SAP Cloud Integration Gateway mappings | Ariba-SAP integration |
| BTP Integration Suite | BTP | Custom integration flows | Advanced integration scenarios |

## 自定义字段 / Append 结构（4 项）

| 追加结构 | 系统 | 目标表 | 用途 |
|---|---|---|---|
| CI_EKPO | ECC/S4 | EKPO | PO item (from Ariba) |
| CI_EKKO | ECC/S4 | EKKO | PO header (from Ariba) |
| CI_RBKP | ECC/S4 | RBKP | Invoice header (Ariba e-invoice) |
| CI_RSEG | ECC/S4 | RSEG | Invoice item (Ariba e-invoice) |

