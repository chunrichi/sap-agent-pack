# HCM 人力资本管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：HCM · 人力资本管理
- 共 49 行参考，6 个增强类别。
- 返回检索摘要：sap-consult（知识条目 HCM-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（16 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| PBAS0001 – PBAS0002 | ECC/S4 | Personnel administration | PA master data |
| PBASRP01 | ECC/S4 | Personnel reports | Reports |
| PSPAR001 | ECC/S4 | Personnel action parameters | Action parameters |
| PSST0001 | ECC/S4 | Structure maintenance | Structure maintenance |
| PAOC_GBN_01 – PAOC_GBN_04 | ECC/S4 | Global business object | Global BO |
| HRBAS00INFTY | ECC/S4 | Infotype operations | Infotype ops |
| HRPAD00INFTYDB | ECC/S4 | Infotype database | Infotype DB |
| HRPAD00AUTH_CHECK | ECC/S4 | Authorization | Auth check |
| HRPAD00_REL | ECC/S4 | Relationship | OM relationships |
| PPBAS0001 | ECC/S4 | Organizational management | OM |
| QPPOR001 | ECC/S4 | Position | Position processing |
| HRREFR_01 – HRREFR_05 | ECC/S4 | Reference personnel number | Reference PERNR |
| PTIM_SCH1 | ECC/S4 | Time management schema | Time schema |
| HRPY00EE | ECC/S4 | Payroll | Payroll core |
| HRPAYUS_KIND_OF_EARNING | ECC | US payroll | US earnings |
| PAYXX | ECC/S4 | Country-specific payroll | Country payroll |

## BAdI（15 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| HRPAD00INFTY | ECC/S4 | Infotype processing | Infotype logic |
| HRPAD00INFTYMENU | ECC/S4 | Infotype menu | Menu customization |
| HRPAD00_BADI_EMPLOYEE | ECC/S4 | Employee processing | Employee logic |
| HRCPY00_PAYROLL | ECC/S4 | Payroll country-specific | Country payroll |
| HRPTIM00_TIMEEVAL | ECC/S4 | Time evaluation | Time evaluation |
| HRHAP00_DOC_FAV | ECC/S4 | Document - Appraisal | Appraisal doc |
| HRHAP00_DOC_CREATE | ECC/S4 | Appraisal doc creation | Create appraisal |
| HRESS00_GENERAL | ECC/S4 | ESS customization | ESS general |
| HRESS_PER_BIRTH_DATE | ECC/S4 | Birth date display | ESS birthday |
| HRWPC_ABS_REQ | ECC/S4 | Absence request | Absence requests |
| HRMSS00 | ECC/S4 | MSS customization | MSS |
| RHINTE00 | ECC/S4 | OM-PA integration | OM/PA integration |
| HRBEN00ENGINE | ECC/S4 | Benefits | Benefits engine |
| HRPAYUS_CUS_EOY | ECC | US year-end | US EOY |
| HRBAS00_BUPA | ECC/S4 | BP-PA integration | BP integration |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_HRPAD00INFTY | ECC/S4 | Infotype enhancement framework | Infotype ES |
| ES_HRESS00 | ECC/S4 | ESS enhancement framework | ESS ES |

## HR 特性（PE03）（9 项）

| 特性 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ACTIO | ECC/S4 | Default action | Default action at hire |
| PINCH | ECC/S4 | Organizational assignment | IT0001 defaults |
| SCHKZ | ECC/S4 | Work schedule | Work schedule rule |
| ABKRS | ECC/S4 | Payroll area | Payroll area default |
| IGMOD | ECC/S4 | Infotype modifier | Infotype variant |
| LGMST | ECC/S4 | Basic pay wage types | IT0008 wage types |
| NUMKR | ECC/S4 | Number range for personnel | PERNR number range |
| QUOMO | ECC/S4 | Time account | Quota generation |
| TMSTA | ECC/S4 | Time status | Time management status |

## 薪资核算定制（4 项）

| 工具 | 系统 | 说明 | 用途 |
|---|---|---|---|
| PE01 | ECC/S4 | Schema | Payroll schema |
| PE02 | ECC/S4 | Personnel calculation rule (PCR) | Custom payroll rules |
| PE04 | ECC/S4 | Functions / Operations | Custom functions & operations (ABAP-based) |
| PE51 | ECC/S4 | Form editor | Payroll form editor |

## 自定义字段 / Append 结构（3 项）

| Include | 表 / 信息类型 | 说明 |
|---|---|---|
| CI_P0001 | PA0001 | Infotype 0001 (Org. Assignment) extension |
| CI_PAnnnn | PAnnnn | Custom infotype fields |
| CI_HRP1000 | HRP1000 | OM object |

