# CO 管理会计 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：CO · 管理会计
- 共 57 行参考，7 个增强类别。
- 返回检索摘要：sap-consult（知识条目 CO-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（25 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| COOMKS01 | ECC/S4 | Cost center master: field checks | KS01/KS02 validations |
| COOMKS02 | ECC/S4 | Cost center master: default values | Set defaults |
| COOMKS03 | ECC/S4 | Cost center master: custom fields | Additional fields |
| COOMKA01 | ECC | Cost element: field checks | KA01/KA02 — ECC only; in S/4HANA cost elements = G/L accounts |
| COOMKA02 | ECC | Cost element: custom fields | ECC only |
| COOPA_01 | ECC/S4 | CO-PA: derivation | Custom derivations |
| COOPA_02 | ECC/S4 | CO-PA: valuation | Valuation strategies |
| COOPA_03 | ECC/S4 | CO-PA: actual posting | Actual posting logic |
| COOPA_04 | ECC/S4 | CO-PA: planning | Planning logic |
| COOPA_05 | ECC/S4 | CO-PA: reporting | Report enhancement |
| COOPA_06 | ECC/S4 | CO-PA: top-down distribution | KE28 enhancement |
| COOPA_07 | ECC/S4 | CO-PA: misc | Miscellaneous |
| COPA0001 | ECC/S4 | CO-PA: derivation rule extension | Custom derivation |
| COPA0002 | ECC/S4 | CO-PA: valuation extension | Custom valuation |
| COPA0003 | ECC/S4 | CO-PA: actual data | Actual data processing |
| COPA0004 | ECC/S4 | CO-PA: planning data | Planning data processing |
| COPA0005 | ECC/S4 | CO-PA: currency | Currency translation |
| COPA0006 | ECC/S4 | CO-PA: characteristics | Custom characteristics |
| COPA0007 | ECC/S4 | CO-PA: billing transfer | SD→CO-PA transfer |
| KAZB0001 | ECC/S4 | Period-end closing | Period-end logic |
| KAZB0002 | ECC/S4 | Period-end: additional | Additional closing |
| COZFREMT | ECC/S4 | Transfer price | TP derivation |
| SAPLKAFB | ECC/S4 | Actual data transfer | Transfer logic |
| COPEP001 | ECC/S4 | Report Painter | Report enhancements |
| COPCP001 | ECC/S4 | Product costing | Cost estimate custom fields |

## BAdI（11 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| COPA_DERIVATION | ECC/S4 | CO-PA characteristic derivation | Custom derivation |
| CO_DERIVATION | ECC/S4 | CO derivation | General CO derivation |
| CO_SETTLEMENT | ECC/S4 | Settlement logic | Custom settlement |
| ACC_CO_ALLOC | ECC/S4 | Allocation logic | Custom allocation |
| COST_ESTIMATE | ECC/S4 | Product costing | CK11N/CK40N logic |
| COPA_PLANNING | ECC/S4 | CO-PA planning | KEPM logic |
| ORDER_INFOSYSTEM | ECC/S4 | Internal order reporting | KOB1 enhancements |
| BADI_KO01 | ECC/S4 | Internal order | KO01/KO02 logic |
| BADI_ORDER_ALLOC | ECC/S4 | Order allocation | Allocation logic |
| COPA_ACT_UPD_DOC_CURR | ECC/S4 | CO-PA actual posting currency | Actual posting currency |
| BADI_ACC_COPA | ECC/S4 | CO-PA from accounting | Accounting→CO-PA |

## 校验与替代（4 项）

| 事务代码 | 系统 | 说明 |
|---|---|---|
| OKC7 | ECC/S4 | CO validation/substitution maintenance |
| 3KEH | ECC/S4 | Default account assignment (profit center) |
| 1KE4 | ECC/S4 | Profit center substitution |
| GGB0 / GGB1 | ECC/S4 | With CO callup points |

## 产品成本增强（3 项）

| 对象 | 系统 | 说明 |
|---|---|---|
| User exit COPCP001 | ECC/S4 | Cost estimate custom fields |
| BAdI COST_ESTIMATE | ECC/S4 | Costing logic |
| Costing variant configuration | ECC/S4 | MP-variant | Costing variant customizing (OKKN) |

## CO-PA 专属增强（4 项）

| Transaction / Object | 系统 | 说明 |
|---|---|---|
| KEDR | ECC/S4 | Derivation rule table maintenance |
| KEDRU | ECC/S4 | User exit for CO-PA derivation |
| KEA0 | ECC/S4 | Operating concern — custom characteristics & value fields |
| COEP/ACDOCA linking | S4 | CO line items joined to ACDOCA |

## 自定义字段 / Append 结构（4 项）

| 追加结构 | 表 | 系统 | 说明 |
|---|---|---|---|
| CI_CSKSZ | CSKS | ECC/S4 | Cost center master |
| CI_CSKBZ | CSKB | ECC | Cost element (ECC only) |
| CI_AUFK | AUFK | ECC/S4 | Internal order |
| CE1xxxx / CE4xxxx | (CO-PA) | ECC/S4 | CO-PA line items |

## S/4HANA 扩展（CDS / RAP）（6 项）

| 产物 | 系统 | 说明 |
|---|---|---|
| ACDOCA replaces COEP | S4 | Universal Journal is CO line-item source |
| ACDOCA extensions via INCL_EEW_ACDOC | S4 | Custom fields span FI & CO |
| I_CostCenter | S4 | Cost center CDS (extensible) |
| I_InternalOrder | S4 | Internal order CDS |
| I_ProfitCenter | S4 | Profit center CDS |
| Account-based CO-PA (preferred in S/4HANA) | S4 | Uses ACDOCA directly |

