# QM 质量管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：QM · 质量管理
- 共 33 行参考，4 个增强类别。
- 返回检索摘要：sap-consult（知识条目 QM-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（14 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| QAAT0001 | ECC/S4 | Inspection characteristic | Characteristic processing |
| QAPP0001 | ECC/S4 | Sample-drawing | Sample drawing logic |
| QBCK0001 | ECC/S4 | Control chart | Control chart enhancements |
| QC010001 | ECC/S4 | Quality certificate | Certificate output |
| QEEM0001 | ECC/S4 | Inspection results | Results recording logic |
| QISR0001 – QISR0007 | ECC/S4 | Internet service request | ISR customization |
| QLCO0001 | ECC/S4 | Inspection lot completion | Completion checks |
| QPAP0001 | ECC/S4 | Inspection plan | Inspection plan processing |
| QPL10001 | ECC/S4 | Inspection lot creation | Lot creation hook |
| QPL20001 | ECC/S4 | Source inspection | Source inspection logic |
| QQMA0001 – QQMA0030 | ECC/S4 | Quality notification | Notification enhancements |
| QSS10001 | ECC/S4 | Status | Status management |
| QBAT0001 | ECC/S4 | Batch | Batch-related checks |
| QEVA0003 | ECC/S4 | Usage decision | UD processing |

## BAdI（11 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| INSPECTIONLOT_UPDATE | ECC/S4 | Inspection lot | Lot create/change |
| INSPECTIONLOT_STATUS | ECC/S4 | Status | Status changes |
| INSPECTIONLOT_STOCKPOSTING | ECC/S4 | Stock posting after UD | Custom stock posting |
| INSPRES_RECORD | ECC/S4 | Results recording | Results processing |
| INSPUSAGEDEC_UPDATE | ECC/S4 | Usage decision | UD update logic |
| NOTIF_EVENT_HANDLER | ECC/S4 | Notification (shared with PM) | Notification events |
| QCM_CERTIFICATE | ECC/S4 | Quality certificate | Certificate logic |
| QPM_GET_CONFIG_MD | ECC/S4 | Master data | Config master data |
| QBM_MATERIAL_PHYSSAMPLE | ECC/S4 | Physical sample | Physical sample logic |
| QAP_INSPECTION_PLAN | ECC/S4 | Inspection plan | Plan customization |
| QEVA_PRINT_USAGE | ECC/S4 | Usage decision print | UD printout |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_QAUR | ECC/S4 | Usage decision framework | UD enhancements |
| ES_QPAP | ECC/S4 | Inspection plan framework | Plan enhancements |

## 自定义字段 / Append 结构（6 项）

| Include | 表 | 说明 |
|---|---|---|
| CI_QALS | QALS | Inspection lot |
| CI_QAMV | QAMV | Inspection characteristic |
| CI_QAMR | QAMR | Inspection results |
| CI_QMEL | QMEL | Quality notification header |
| CI_QMFE | QMFE | Notification defect item |
| CI_QINF | QINF | Inspection setup |

