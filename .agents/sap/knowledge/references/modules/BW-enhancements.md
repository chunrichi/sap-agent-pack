# BW 数据仓库 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：BW · 数据仓库
- 共 25 行参考，3 个增强类别。
- 返回检索摘要：sap-consult（知识条目 BW-ENHANCEMENTS-01）。

## Overview（7 项）

| 类型 | 说明 |
|---|---|
| Customer Exits (CMOD) | RSR00001 (variables), RSAP0001 (extractors) |
| BAdIs | Query, extractor, transformation, planning, authorization |
| Enhancement Spots | Modern enhancement containers |
| Transformation Routines | Start/End/Expert/Field routines (ABAP/AMDP) |
| AMDP | HANA-native procedures (BW/4HANA) |
| Custom DataSources | RSO2 generic, function module extractors |
| Process Chains | Custom process types |

## 经典客户出口（CMOD/SMOD）（9 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| RSR00001 | ECC/S4 | BW Reporting — CRITICAL customer exit for variables in queries (include ZXRSRU01) | I_STEP=1 default values, I_STEP=2 derivation, I_STEP=3 validation |
| RSAP0001 | ECC/S4 | Extractor enhancement via CMOD | Parent enhancement for extractor exits |
| EXIT_SAPLRSAP_001 | ECC/S4 | Transaction data | Enhance transaction data extractor |
| EXIT_SAPLRSAP_002 | ECC/S4 | Master data | Enhance master data attribute extractor |
| EXIT_SAPLRSAP_003 | ECC/S4 | Texts | Enhance text extractor |
| EXIT_SAPLRSAP_004 | ECC/S4 | Hierarchies | Enhance hierarchy extractor |
| RSU5_SAPI_BADI | ECC/S4 | Source system extractor (alternative) | Modern alternative to RSAP0001 |
| RSCNV_RZ10 | ECC/S4 | Transformation | Transformation conversion routines |
| RSPLAN_CUS | ECC/S4 | Planning | Planning customizing exits |

## BAdI（9 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| RSR_OLAP_BADI | ECC/S4 | Query runtime manipulation | Modify query results at runtime |
| RSAP_BIW_APPEND | ECC/S4 | Append fields to standard extractor | Field-level extractor enhancement |
| RSU5_SAPI_BADI | ECC/S4 | Source system API | Modern source system extractor |
| RSCNV_BADI | ECC/S4 | Transformation | Transformation-level logic |
| RSROUTINE_SUPPORT | ECC/S4 | Transformation routine support | Supports routine development |
| RSSB_AUTH_BIW_GENERATE | ECC/S4 | Analysis authorization | Custom auth generation |
| RSPLS_CR_BADI | ECC/S4 | Planning characteristic relationships | Custom characteristic relations |
| RSPLS_DS_BADI | ECC/S4 | Planning data slice | Custom data slice logic |
| RSPLS_BADI_DESIGN | ECC/S4 | Planning sequence design | Planning sequence customization |

