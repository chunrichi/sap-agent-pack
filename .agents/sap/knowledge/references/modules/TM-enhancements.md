# TM 运输管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：TM · 运输管理
- 共 38 行参考，5 个增强类别。
- 返回检索摘要：sap-consult（知识条目 TM-ENHANCEMENTS-01）。

## Overview（8 项）

| 类型 | 说明 |
|---|---|
| Customer Exits (CMOD) | Classic LE-TRA exits (V55*/V54*) |
| BAdIs | Both LE-TRA and SAP TM BAdIs |
| Enhancement Spots | /SCMTMS/ES_* for TM |
| BRF+ | Business Rule Framework — heavily used in TM |
| Condition Technique | Charge determination |
| PPF | Post Processing Framework (output) |
| VSR | Planning strategies with custom algorithms |
| BOPF | Business Object Processing Framework extensions |

## 经典客户出口（CMOD/SMOD）（11 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| V55K0001 | ECC | Shipment cost | Shipment cost processing |
| V55K0002 | ECC | Shipment cost | Additional shipment cost logic |
| V55K0003 | ECC | Shipment cost | Shipment cost validation |
| V55S0001 | ECC | Shipment | Shipment processing (VT01N) |
| V54B0001 | ECC | Shipment cost calculation | Custom calculation logic |
| V54U0001 | ECC | Shipment cost document | Document header enhancements |
| V54U0002 | ECC | Shipment cost document | Document item enhancements |
| V54U0003 | ECC | Shipment cost document | Pricing enhancements |
| V54U0004 | ECC | Shipment cost document | Settlement enhancements |
| V54U0005 | ECC | Shipment cost document | Account assignment |
| V54U0006 | ECC | Shipment cost document | Additional document logic |

## LE-TRA BAdI（经典）（3 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| LE_SHIPMENT | ECC | Shipment processing VT01N | Custom shipment logic |
| BADI_LE_SHP_01 | ECC | Shipment 1 | Additional shipment enhancements |
| BADI_LE_SHP_CHRG_CUSTOM | ECC | Shipment charges | Custom charge calculation |

## S/4HANA TM BAdI（14 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/BADI_FO_PROCESS | S4 | Freight order | Freight order processing |
| /SCMTMS/BADI_FO_CHARGE | S4 | Freight order charges | Charge logic on freight orders |
| /SCMTMS/BADI_CHRG_CALC | S4 | Charge calculation | Custom charge calculation |
| /SCMTMS/BADI_CARRIER_SEL | S4 | Carrier selection | Carrier selection logic |
| /SCMTMS/BADI_PLANNING | S4 | Planning | Planning process extensions |
| /SCMTMS/BADI_SETTLE | S4 | Settlement | Freight settlement logic |
| /SCMTMS/BADI_EVENT | S4 | Event processing | Event management enhancements |
| /SCMTMS/BADI_EWM_INT | S4 | EWM integration | TM-EWM integration |
| /SCMTMS/BADI_TOR_UI | S4 | UI customization | Transportation order UI |
| /SCMTMS/BADI_ITIN | S4 | Itinerary | Itinerary generation |
| /SCMTMS/BADI_ROUTING | S4 | Routing | Routing logic |
| /SCMTMS/BADI_SCHED | S4 | Scheduling | Scheduling logic |
| /SCMTMS/BADI_TENDER | S4 | Tendering | Freight tendering |
| /SCMTMS/BADI_CUST_DIST | S4 | Customer distance | Customer distance calculation |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCMTMS/ES_COMMON | S4 | Common TM enhancement spot | Container for common BAdIs |
| /SCMTMS/ES_PLANNING | S4 | Planning enhancement spot | Container for planning BAdIs |

