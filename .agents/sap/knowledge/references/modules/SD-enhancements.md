# SD 销售与分销 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：SD · 销售与分销
- 共 71 行参考，10 个增强类别。
- 返回检索摘要：sap-consult（知识条目 SD-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（19 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| V45A0001 | ECC/S4 | Sales order: update data | Enhance VBAK/VBAP fields |
| V45A0002 | ECC/S4 | Predefine sold-to party | Determine sold-to |
| V45A0003 | ECC/S4 | Collective number | Custom order grouping |
| V45A0004 | ECC/S4 | Copy item number from reference | Item numbering rules |
| V45E0001 | ECC/S4 | Schedule lines: update | Schedule line logic |
| V45E0002 | ECC/S4 | Schedule lines: data transfer | Copy schedule data |
| V45P0001 | ECC/S4 | Purchase requisition from sales | Third-party order PR |
| V45S0001 | ECC/S4 | Variant configuration | Configurator integration |
| V46H0001 | ECC/S4 | Credit check | Custom credit check |
| V60A0001 | ECC/S4 | Billing: customer fields | Custom fields in billing |
| V60A0002 | ECC/S4 | Billing: update | Billing post-processing |
| V50PSTAT | ECC/S4 | Delivery status | Custom delivery status |
| V50Q0001 | ECC/S4 | Delivery monitor | VL10 modifications |
| SDAPO001 | ECC/S4 | APO integration | CIF integration |
| V02V0001 | ECC/S4 | Shipping: route determination | Route derivation |
| V02V0002 | ECC/S4 | Shipping: delivery grouping | Delivery split logic |
| V02V0003 | ECC/S4 | Shipping: material | Material shipping data |
| V02V0004 | ECC/S4 | Shipping: fields | Shipping field mods |
| V02V0005 | ECC/S4 | Shipping: procedure | Shipping unit processing |

## BAdI（17 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| BADI_SD_SALES | ECC/S4 | Sales document customer logic | Sales order modifications |
| BADI_SD_SALES_ITEM | ECC/S4 | Sales item customer logic | Item-level logic |
| BADI_SD_SALES_HEADER | ECC/S4 | Sales header customer logic | Header-level logic |
| SD_SALES_DOCUMENT_CHECK | ECC/S4 | Sales document checks | Document validation |
| SD_SALES_DOCUMENT_SAVE | ECC/S4 | Sales document save | Post-save logic |
| BADI_SD_V46H0001_CHECK | ECC/S4 | Credit check BAdI | Credit logic |
| SD_PARTNER_DETERMINATION | ECC/S4 | Partner determination | Partner role logic |
| PRICING_BADI | ECC/S4 | Pricing enhancement | Custom pricing |
| PRICING_HEAD | ECC/S4 | Header pricing | Header pricing override |
| PRICING_ITEM | ECC/S4 | Item pricing | Item pricing override |
| BADI_SD_BILLING_ITEM | ECC/S4 | Billing item | Billing item mods |
| BADI_SD_BILLING_HEAD | ECC/S4 | Billing header | Billing header mods |
| LE_SHP_DELIVERY_PROC | ECC/S4 | Delivery processing | Delivery create/change |
| BADI_LE_SHIPMENT | ECC/S4 | Shipment | Shipment doc logic |
| ATP_ADAPTER | ECC/S4 | Availability check | ATP custom logic |
| ADDR_BADI_SD_NAST | ECC/S4 | Output: address determination | NAST output address |
| VIEW_CUSTOMER_ENH | ECC/S4 | Customer master enhancement | Custom customer views |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_SAPLV45A | ECC/S4 | Sales order enhancement spot | Container for sales BAdIs |
| ES_SAPLV60A | ECC/S4 | Billing enhancement spot | Container for billing BAdIs |

## 销售订单（5 项）

| Include | 系统 | 关键表单例程 |
|---|---|---|
| MV45AFZZ | ECC/S4 | USEREXIT_SAVE_DOCUMENT_PREPARE, USEREXIT_SAVE_DOCUMENT, USEREXIT_CHECK_VBAK, USEREXIT_CHECK_VBAP, USEREXIT_MOVE_FIELD_TO_VBAK, USEREXIT_MOVE_FIELD_TO_VBAP |
| MV45AFZB | ECC/S4 | USEREXIT_CHECK_VBKD, USEREXIT_CHECK_XVBKD, USEREXIT_NUMBER_RANGE, USEREXIT_PRICING_PREPARE_TKOMP, USEREXIT_PRICING_PREPARE_TKOMK |
| MV45AFZD | ECC/S4 | Customer header fields |
| MV45AFZF | ECC/S4 | Additional data check |
| MV45AFZA | ECC/S4 | For incompletion |

## 开票（4 项）

| Include | 系统 | 关键表单例程 |
|---|---|---|
| RV60AFZZ | ECC/S4 | USEREXIT_ACCOUNT_PREP_KOMKCV, USEREXIT_ACCOUNT_PREP_KOMPCV, USEREXIT_NUMBER_RANGE_INV_DATE, USEREXIT_FILL_VBRK_VBRP |
| RV60AFZB | ECC/S4 | USEREXIT_PRICING_PREPARE_TKOMK, USEREXIT_PRICING_PREPARE_TKOMP |
| RV60AFZC | ECC/S4 | USEREXIT_FILL_VBRK_VBRP additional |
| RV60AFZD | ECC/S4 | USEREXIT_RELI_XACCIT for accounting |

## 计划行（3 项）

| Include | 系统 | 关键表单例程 |
|---|---|---|
| MV61AFZA | ECC/S4 | USEREXIT_MOVE_FIELD_TO_VBEP |
| MV61AFZB | ECC/S4 | USEREXIT_CHECK_VBEP |
| FV45EFZ1 | ECC/S4 | Scheduling |

## IDoc 处理（3 项）

| Include | 系统 | 说明 |
|---|---|---|
| LVEDAF0F | ECC/S4 | IDoc processing |
| MV50AFZ1 | ECC/S4 | Delivery processing |
| MV50AFZK | ECC/S4 | Delivery processing additional |

## VOFM 例程（6 项）

| 类别 | 系统 | 说明 |
|---|---|---|
| Copying requirements | ECC/S4 | Routines 001-999 for copy control |
| Data transfer (VBAK, VBAP, VBRK, VBRP) | ECC/S4 | Custom data transfer between documents |
| Requirements for billing | ECC/S4 | Billing split/collective criteria |
| Pricing formulas (condition values) | ECC/S4 | Custom price calculation |
| Pricing formulas (condition bases) | ECC/S4 | Custom condition base |
| Output requirements | ECC/S4 | Output determination |

## 自定义字段 / Append 结构（8 项）

| 追加结构 | 表 | 系统 | 说明 |
|---|---|---|---|
| CI_VBAK | VBAK | ECC/S4 | Sales header |
| CI_VBAP | VBAP | ECC/S4 | Sales item |
| CI_LIKP | LIKP | ECC/S4 | Delivery header |
| CI_LIPS | LIPS | ECC/S4 | Delivery item |
| CI_VBRK | VBRK | ECC/S4 | Billing header |
| CI_VBRP | VBRP | ECC/S4 | Billing item |
| CI_VBKD | VBKD | ECC/S4 | Business data |
| INCL_EEW_COMM_ITEM_ADD | (comm) | S4 | Communication structure for item (S/4HANA) |

## S/4HANA 扩展（CDS / RAP）（4 项）

| 产物 | 系统 | 说明 |
|---|---|---|
| I_SalesOrder | S4 | Sales order CDS view (extensible) |
| I_SalesOrderItem | S4 | Sales order item CDS view |
| I_SalesOrderScheduleLine | S4 | Schedule line CDS |
| I_BillingDocument | S4 | Billing document CDS |

