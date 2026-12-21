# PP 生产计划 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：PP · 生产计划
- 共 40 行参考，4 个增强类别。
- 返回检索摘要：sap-consult（知识条目 PP-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（14 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| PPCO0001 – PPCO0023 | ECC/S4 | Production order processing exits | Order create/change/release logic |
| CONFPP01 – CONFPP06 | ECC/S4 | Production order confirmation | Validation & update at confirmation |
| CONFPS01 – CONFPS05 | ECC/S4 | Project confirmation | PS confirmation enhancements |
| COBL0001 – COBL0002 | ECC/S4 | Account assignment | Customize CO account assignment fields |
| PCSD0001 – PCSD0008 | ECC/S4 | BOM (Bill of Materials) | BOM create/change/explode logic |
| PLM_AUDIT | ECC/S4 | Audit management | PLM audit enhancements |
| MDKP0001 | ECC/S4 | MRP result | Modify MRP run result |
| MDPQ0001 | ECC/S4 | MRP list | Customize MRP list (MD04/MD05) |
| M61X0001 | ECC/S4 | MRP material selection | EXIT_SAPMM61X_001: exclude materials from the planning run by a user exit key (MD01/MDBT) |
| MRP00001 – MRP00003 | ECC/S4 | MRP planning run | Extend planning run |
| PLAS0001 | ECC/S4 | Task list | Routing / task list logic |
| PPPIPI01 – PPPIPI09 | ECC/S4 | Process industry | Process order enhancements |
| STATTEXT | ECC/S4 | Status text | Customize status display |
| LMEXF001 | ECC/S4 | Factory calendar | Calendar customization |

## BAdI（17 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| WORKORDER_UPDATE | ECC/S4 | Production order changes | Intercept order create/change |
| WORKORDER_STATUS | ECC/S4 | Status changes | Status-driven logic |
| WORKORDER_GOODSMVT | ECC/S4 | Order goods movements | Customize GR/GI on orders |
| MD_CHANGE_MRP_DATA | ECC/S4 | MRP result modification | Adjust planning output |
| MD_ADD_ELEMENTS | ECC/S4 | Add custom MRP elements | Inject custom elements to MD04 |
| MD_MRP_LIST | ECC/S4 | MRP list modification | MD05 list enhancements |
| MD_DISPOSITION | ECC/S4 | Planning run | Control planning behavior |
| MD_PLDORD_SELECT | ECC/S4 | Planned order selection | Customize planned order filter |
| CO_CONF_UPDATE | ECC/S4 | Confirmation | Extend confirmation update |
| BACKFLUSH_BADI | ECC/S4 | Backflush | Backflush logic |
| ROUTING_MAINTAIN | ECC/S4 | Routing | Routing maintenance |
| CS_BOM_EXPLOSION | ECC/S4 | BOM explosion | Customize BOM explosion |
| BADI_BOM_CHANGE | ECC/S4 | BOM change | BOM change logic |
| ATP_ADAPTER | ECC/S4 | Availability check | ATP customization |
| CO_ACCOUNT_ASSIGN | ECC/S4 | Order account assignment | Account assignment logic |
| CO_PRODORD_UPDATE | ECC/S4 | Production order header | Header update logic |
| BADI_MATERIAL_CHECK | ECC/S4 | Material validation | Validate material in PP |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_SAPLCOZF | ECC/S4 | Order processing framework | Implicit & explicit enhancements for order logic |
| ES_SAPLCOBP | ECC/S4 | Order BAPI framework | BAPI-level enhancements |

## 自定义字段 / Append 结构（7 项）

| Include | 表 | 说明 |
|---|---|---|
| CI_AUFK | AUFK | Order master header |
| CI_AFKO | AFKO | Order header (PP) |
| CI_AFPO | AFPO | Order item |
| CI_AFVC | AFVC | Order operation |
| CI_STKO | STKO | BOM header |
| CI_STPO | STPO | BOM item |
| CI_MDKP | MDKP | MRP header |

