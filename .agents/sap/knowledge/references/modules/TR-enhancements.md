# TR 财资与风险管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：TR · 财资与风险管理
- 共 38 行参考，6 个增强类别。
- 返回检索摘要：sap-consult（知识条目 TR-ENHANCEMENTS-01）。

## Overview（6 项）

| 类型 | 说明 |
|---|---|
| Customer Exits (CMOD) | Bank statement, treasury, loans, funds mgmt |
| BTE | Business Transaction Events (critical for TR/CM) |
| BAdIs | Financial transactions, cash mgmt, IHC, risk |
| Enhancement Spots | FSCM enhancement containers |
| EBS processing | Posting rules, interpretation algorithms |
| IHC | In-House Cash payment processing |

## 经典客户出口（CMOD/SMOD）（10 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| FEBOLD0001 | ECC | Bank statement old format | Legacy bank statement format exit |
| FEB00001 | ECC | Electronic bank statement | EBS processing exit 1 |
| FEB00002 | ECC | Electronic bank statement | EBS processing exit 2 |
| FEB00003 | ECC | Electronic bank statement | EBS processing exit 3 |
| TPMW_GENERIC | ECC | Treasury generic | Generic treasury workstation exit |
| TPMPROD01 | ECC | Treasury production | Treasury production data exit |
| JBDFIARL01 | ECC | Loans | Loans management exit 1 |
| JBDFIARL02 | ECC | Loans | Loans management exit 2 |
| FMFW00001 | ECC | Funds management | Funds management exit |
| FARC_TRA0001 | ECC | Archiving treasury | Treasury archiving exit |

## 业务交易事件（BTE）（4 项）

| 事件 | 系统 | 说明 | 用途 |
|---|---|---|---|
| 00001063 | ECC/S4 | Bank statement: posting rules | Custom posting logic on EBS |
| 00001820 | ECC/S4 | Treasury transaction posting | Treasury posting customization |
| 00001830 | ECC/S4 | Cash management update | CM update logic |
| 00001840 | ECC/S4 | Cash position refresh | Cash position logic |

## BAdI（13 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| FTR_BADI | ECC/S4 | Financial transactions | TR-TM transaction enhancements |
| FTR_TRANSACTION_CONTROL | ECC/S4 | Transaction control | Control transaction processing |
| FTR_VALUATION | ECC/S4 | Valuation logic | Custom valuation |
| FSCM_CMAN_MEMO | ECC/S4 | Cash management memo | Memo record logic |
| FDCB_SUBBST | ECC/S4 | Payment program substitution | Payment program field substitution |
| IHC_PAYMENT | ECC/S4 | In-house cash payment | IHC payment processing |
| IHC_PAYMENT_FORM | ECC/S4 | IHC payment format | IHC payment form customization |
| JBRX_ADDON | ECC/S4 | Market risk analyzer | Risk analyzer add-ons |
| JBR_BADI_PRODUCT_ENH | ECC/S4 | Product enhancement | Product definition enhancement |
| CNV_MDT_NUM_CHANGES | ECC/S4 | Number changes | Number range changes |
| BADI_FITR_RATE | ECC/S4 | Exchange rate | Custom FX rate logic |
| BAI2_BADI_LOCK | ECC/S4 | Bank statement lock | Lock logic for BAI2 statements |
| CNTR_CTPTY_LIMIT_CHECK | ECC/S4 | Counterparty limit | Counterparty limit check |

## Enhancement Spot（增强点）（1 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_FSCM_CMAN | ECC/S4 | FSCM Cash Management enhancement spot | Container for CM BAdIs |

## 自定义字段 / Append 结构（4 项）

| 追加结构 | 系统 | 目标表 | 用途 |
|---|---|---|---|
| CI_VTBFHA | ECC/S4 | VTBFHA | Financial transaction |
| CI_FDSR | ECC/S4 | FDSR | Cash management |
| CI_FPOS | ECC/S4 | FPOS | Planning items |
| CI_T012K | ECC/S4 | T012K | Bank accounts |

