# MM 物料管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：MM · 物料管理
- 共 48 行参考，6 个增强类别。
- 返回检索摘要：sap-consult（知识条目 MM-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（17 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| MM06E005 | ECC/S4 | Customer fields in purchasing document | Add custom fields to PO/PR header & item |
| MM06E001 | ECC/S4 | Import data in purchasing document | Enhance import/foreign trade data |
| MM06E003 | ECC/S4 | Fields at transfer to purchase document | Transfer custom fields during document generation |
| MM06E007 | ECC/S4 | Change document for customer fields | Log changes on custom fields |
| MBCF0002 | ECC/S4 | Goods movement customer fields | Custom fields on MIGO/MB01 |
| MBCF0005 | ECC/S4 | Material document number assignment | Influence material document numbering |
| MRMH0001 | ECC/S4 | MM-Invoice verification | MIRO custom logic |
| MRMN0001 | ECC/S4 | LIV Message determination | Invoice message output |
| MGV00001 | ECC/S4 | Material master: Custom fields | Add fields to MM01/MM02 |
| MGA00001 | ECC/S4 | Material master ALE distribution | IDoc extension for material |
| M06B0001 | ECC/S4 | Purchase requisition: role determination | Release strategy approver |
| M06B0002 | ECC/S4 | Purchase requisition: change release data | Modify release indicator |
| M06B0003 | ECC/S4 | Purchase requisition: number range | Custom PR numbering |
| M06B0004 | ECC/S4 | Purchase requisition: check release strategy | Validate release conditions |
| M06B0005 | ECC/S4 | Purchase requisition: field selection | Dynamic field screen control |
| M06E0004 | ECC/S4 | PO release strategy: field selection | Release approver determination |
| M06E0005 | ECC/S4 | PO release strategy: check | Validate PO release strategy |

## BAdI（18 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ME_PROCESS_PO_CUST | ECC/S4 | Customer processing of PO | PO create/change logic, validations |
| ME_PROCESS_REQ_CUST | ECC/S4 | Customer processing of PR | PR create/change logic |
| ME_PROCESS_OUT_CUST | ECC/S4 | Customer processing of outline agreement | Contract/scheduling agreement logic |
| ME_GUI_PO_CUST | ECC/S4 | PO GUI customer subscreen | Add custom tabs to ME21N |
| ME_REQ_POSTED | ECC/S4 | After PR posting | Post-processing after PR save |
| ME_REL_CHECK | ECC/S4 | Release strategy check | Validate release conditions |
| MB_MIGO_BADI | ECC/S4 | MIGO customer subscreen | Add tabs to MIGO |
| MB_DOCUMENT_BADI | ECC/S4 | Material document update | Update logic for material doc |
| MB_MIGO_ITEM_BADI | ECC/S4 | MIGO item-level processing | Item-level logic in MIGO |
| INVOICE_UPDATE | ECC/S4 | Invoice verification update | MIRO update tasks |
| MRM_BLOCKREASONS | ECC/S4 | Invoice block reasons | Custom payment block logic |
| MATERIAL_MAINTAIN_BADI | ECC/S4 | Material master maintenance | MM01/MM02 processing |
| BADI_MATN1 | ECC/S4 | Material number conversion | Customer-specific material ID |
| MM_EDI_DESADV_IN | ECC/S4 | Inbound delivery IDoc | ASN inbound processing |
| ARC_MM_EKKO_CHECK | ECC/S4 | Archiving check for EKKO | PO archive checks |
| ARC_MM_EKKO_WRITE | ECC/S4 | Archiving write for EKKO | PO archive write |
| BADI_MB_CIN_MM07MFB7_QTY | ECC/S4 | GR/IR quantity tolerance | Tolerance check override |
| BADI_SMOD_V50B0001 | ECC/S4 | Delivery enhancement | Inbound delivery custom logic |

## Enhancement Spot（增强点）（1 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_BADI_ME_PROCESS_PO_CUST | ECC/S4 | Enhancement Spot for PO processing | Container for PO BAdIs |

## Configuration-driven Enhancements（3 项）

| 事务代码 | 系统 | 说明 |
|---|---|---|
| OBYC | ECC/S4 | Automatic account determination |
| OMJJ | ECC/S4 | Movement type configuration |
| OMR6 | ECC/S4 | Tolerance limits (invoice verification) |

## 自定义字段 / Append 结构（5 项）

| 追加结构 | 表 | 系统 | 说明 |
|---|---|---|---|
| CI_EKKODB | EKKO | ECC/S4 | PO header custom fields |
| CI_EKPODB | EKPO | ECC/S4 | PO item custom fields |
| CI_EBANDB | EBAN | ECC/S4 | Purchase requisition custom fields |
| CI_COBL | COBL | ECC/S4 | Account assignment custom fields |
| CI_MARA | MARA | ECC/S4 | Material master custom fields |

## S/4HANA 扩展（CDS / RAP）（4 项）

| 产物 | 系统 | 说明 |
|---|---|---|
| I_PurchaseOrder | S4 | Extensible CDS view for PO |
| I_PurchaseOrderItem | S4 | Extensible CDS view for PO item |
| I_PurchaseRequisition | S4 | Extensible CDS view for PR |
| I_Material | S4 | Extensible CDS view for material |

