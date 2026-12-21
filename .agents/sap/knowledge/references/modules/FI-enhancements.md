# FI 财务会计 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：FI · 财务会计
- 共 57 行参考，7 个增强类别。
- 返回检索摘要：sap-consult（知识条目 FI-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（12 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| RFKORIEX | ECC/S4 | Correspondence | Correspondence types |
| F050S001 | ECC/S4 | FI IDoc outbound | IDoc data fill |
| F050S002 | ECC/S4 | FI IDoc inbound | Inbound IDoc processing |
| F050S003 | ECC/S4 | FI IDoc segment | Custom segments |
| F050S004 | ECC/S4 | FI IDoc status | Status processing |
| F050S005 | ECC/S4 | FI IDoc reference | Reference mapping |
| F050S006 | ECC/S4 | FI IDoc user fields | User-defined fields |
| F050S007 | ECC/S4 | FI IDoc clearing | Clearing processing |
| F180A001 | ECC/S4 | Report RFGOOB00 | Balance sheet reporting |
| SAPLFACI | ECC/S4 | Asset accounting | AA custom logic |
| SAPLF051 | ECC/S4 | FI documents | Document processing |
| FARC0002 | ECC/S4 | Archiving | FI archive extension |

## 业务交易事件（BTE）（14 项）

| 事件 | 系统 | 说明 |
|---|---|---|
| 00001025 | ECC/S4 | Document check after posting |
| 00001030 | ECC/S4 | Document posting (before update) |
| 00001050 | ECC/S4 | Document post (after update) |
| 00001120 | ECC/S4 | Document check before posting |
| 00001130 | ECC/S4 | Document reversal |
| 00001320 | ECC/S4 | Document: validation at item level |
| 00001650 | ECC/S4 | Dunning letter generation |
| 00001680 | ECC/S4 | Payment medium format |
| 00001810 | ECC/S4 | Payment: enhanced item info |
| 00001820 | ECC/S4 | Bank statement processing |
| 00001830 | ECC/S4 | Treasury: document posting |
| 00001863 | ECC/S4 | Payment method supplement |
| 00002210 | ECC/S4 | Payment proposal edit |
| 00002310 | ECC/S4 | Payment run additional info |

## BAdI（12 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| FI_HEADER_SUB_1100 | ECC/S4 | Document header subscreen | Custom header fields in FB01 |
| BADI_FDCB_SUBBST | ECC/S4 | Payment program | F110 enhancements |
| ACC_DOCUMENT | ECC/S4 | Document validation | Accounting doc validation |
| FI_RES_ITEM_CURRENCY | ECC/S4 | Residual item currency | Partial payment currency |
| FI_AUTHORITY_ITEM | ECC/S4 | Authorization at item level | Item-level auth check |
| FAGL_RWIN_COMP_CHECK | ECC/S4 | New GL component check | New GL validations |
| FAGL_090909_DERIVE | ECC/S4 | Segment derivation | Segment logic |
| FAA_DC_CUSTOMER | ECC/S4 | Asset accounting depreciation | Custom depreciation |
| FAA_EE_CUSTOMER | ECC/S4 | Asset custom fields | AA custom field handling |
| BADI_ACC_DOC | ECC/S4 | Accounting document | Accounting doc logic |
| AC_QUANTITY_GET | ECC/S4 | Quantity determination | FI quantity logic |
| FIEB_CHANGE_BS_DATA | ECC/S4 | Bank statement data change | EBS custom logic |

## Coding Block（FI 关键增强）（5 项）

| 对象 | 系统 | 说明 |
|---|---|---|
| Transaction OXK3 | ECC/S4 | Customer fields in Coding Block |
| Table COBL | ECC/S4 | Coding Block structure |
| Append CI_COBL | ECC/S4 | Custom fields in coding block |
| CI_COBL_EI_EXTEND | ECC/S4 | Coding Block external interfaces |
| Transaction FAGL_LEDGER_CUST_GL | ECC/S4 | New GL ledger assignment |

## 校验与替代（5 项）

| 事务代码 | 系统 | 说明 |
|---|---|---|
| GGB0 | ECC/S4 | FI Validation maintenance (3 levels: header, item, complete doc) |
| GGB1 | ECC/S4 | FI Substitution maintenance (3 levels) |
| OB28 | ECC/S4 | Assign validations to company code / callup point |
| OBBH | ECC/S4 | Assign substitutions to company code / callup point |
| GCX2 | ECC/S4 | User exits in validation/substitution (ABAP) |

## 自定义字段 / Append 结构（4 项）

| 追加结构 | 表 | 系统 | 说明 |
|---|---|---|---|
| CI_COBL | COBL | ECC/S4 | Coding Block custom fields |
| CI_BKPF | BKPF | ECC/S4 | FI document header |
| CI_BSEG | BSEG | ECC | FI document line item (ECC) |
| CI_ANLA | ANLA | ECC/S4 | Asset master |

## S/4HANA 扩展（CDS / RAP）（5 项）

| 产物 | 系统 | 说明 |
|---|---|---|
| ACDOCA extension via INCL_EEW_ACDOC | S4 | Universal Journal custom fields |
| I_JournalEntry | S4 | CDS view for journal entry |
| I_JournalEntryItem | S4 | CDS view for journal entry item |
| FINS_ACDOCA_CUSTOM_BADI | S4 | Universal Journal custom BAdI / Universal Journal BAdI |
| Key User Extensibility (Fiori) | S4 | Custom Fields and Logic app |

