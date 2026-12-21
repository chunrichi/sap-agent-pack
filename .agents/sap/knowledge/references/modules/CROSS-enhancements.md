# CROSS 跨模块通用 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：CROSS · 跨模块通用
- 共 48 行参考，12 个增强类别。
- 返回检索摘要：sap-consult（知识条目 CROSS-ENHANCEMENTS-01）。

## 权限检查（4 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| SUSR0001 | ECC/S4 | User Exit: Check password |
| SUSR0002 | ECC/S4 | User exit at user maintenance |
| BADI_CCM_AUTHORITY | ECC/S4 | Custom authorization checks |
| AUTHORITY_CHECK | ECC/S4 | ABAP statement (can be enhanced via wrapper) |

## 编号范围（3 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| NUMBER_RANGE_NR_DATE | ECC/S4 | Number Range BAdI |
| SAPLSNR3 customer exit | ECC/S4 |  |
| BAdI EXIT_SAPLSNR3_001 | ECC/S4 | SAPLSNR3 BAdI |

## IDoc 处理（6 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| IDOC_DATA_MAPPER | ECC/S4 | Generic IDoc data mapper BAdI |
| EDI_IDOC_INPUT | ECC/S4 | Inbound IDoc exit |
| BD_BADI_IDOC_DATA_MAPPER | ECC/S4 | IDoc mapper |
| Change view for inbound: WE57 | ECC/S4 | IDoc |
| Outbound exit per message type | ECC/S4 |  |
| ZXEDIZZZ | ECC | CMOD-based IDoc user exit (legacy) |

## 变更文档（5 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| CHANGEDOCUMENT_OPEN | ECC/S4 | Open change doc |
| CHANGEDOCUMENT_SINGLE_CASE | ECC/S4 | Single case |
| CHANGEDOCUMENT_CLOSE | ECC/S4 | Close |
| Object-specific CHANGEDOCUMENT_* | ECC/S4 | FM |
| SCDO | ECC/S4 | Transaction for change document objects |

## 应用日志（3 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| BAL_LOG_CREATE | ECC/S4 | FM — Create log |
| BAL_LOG_MSG_ADD | ECC/S4 | Add message |
| BAL_CALLBACK_SETUP | ECC/S4 | BAdI — callback setup |

## 工作流（4 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| SAP_WAPI_CREATE_EVENT | ECC/S4 | Trigger event |
| SWO1 | ECC/S4 | Business objects maintenance |
| WF_BADI_BACKGROUND | ECC/S4 | Background processing BAdI |
| WORKITEM_CHANGE | ECC/S4 | Work item change BAdI |

## 批输入（4 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| BDC_OPEN_GROUP | ECC/S4 | Open BDC session |
| BDC_INSERT | ECC/S4 | Insert BDC data |
| BDC_CLOSE_GROUP | ECC/S4 | Close BDC session |
| Custom BDC session handling | ECC/S4 | BDC |

## Output Determination (NACE generic)（3 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| EXIT_SAPLV61B_001 | ECC/S4 | Customer exit (output determination data) |
| OUTPUT_DETERMINATION | ECC/S4 | BAdI for output determination |
| VOFM routines | ECC/S4 | Common for SD; also used in MM/FI |

## CDS / RAP Common Extensions (S/4HANA)（4 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| CDS View Extension | S4 | @AbapCatalog.extensibility |
| Meta-extension annotations | S4 | @Metadata.ignorePropagatedAnnotations |
| Behavior Definition extensions | S4 | RAP behavior extensions |
| Core Data Services annotations | S4 | CDS |

## Global Class Enhancements (Method Additions)（3 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| Enhancement Implementations (SE19) | ECC/S4 | For global classes |
| Method Extensions | ECC/S4 | Pre/post/overwrite methods |
| Implicit Enhancements | ECC/S4 | ENHANCEMENT-POINT |

## Archive Enhancements（5 项）

| 增强 | 系统 | 说明 |
|---|---|---|
| ARCHIVE_OPEN_* | ECC/S4 | Archive open FMs |
| ARCHIVE_WRITE_* | ECC/S4 | Archive write FMs |
| ARCHIVE_SAVE | ECC/S4 | Save archive |
| Archive Object-specific programs | ECC/S4 |  |
| BAdI ARCHIVE_RELOAD | ECC/S4 | BAdI |

## Enhancement Spot（增强点）（4 项）

| Enhancement Spot | 系统 | 说明 |
|---|---|---|
| ES_SAPUSER | ECC/S4 | User exits |
| ES_SAPLSNR3 | ECC/S4 | Number ranges |
| ES_SAPLEINA | ECC/S4 | General purchasing |
| ES_SAPLKKBL | ECC/S4 | Document display |

