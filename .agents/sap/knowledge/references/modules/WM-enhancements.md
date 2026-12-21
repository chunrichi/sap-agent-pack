# WM 仓库管理 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：WM · 仓库管理
- 共 45 行参考，6 个增强类别。
- 返回检索摘要：sap-consult（知识条目 WM-ENHANCEMENTS-01）。

## Overview（8 项）

| 类型 | 说明 |
|---|---|
| Customer Exits (CMOD/SMOD) | Classic SAP-delivered exits for LE-WM |
| BAdIs | Business Add-Ins for both LE-WM and EWM |
| Enhancement Spots | Modern implicit/explicit enhancement points |
| PPF | Post Processing Framework (EWM output/printing) |
| Condition Technique | Determinations in EWM |
| MFS | Material Flow System for automation |
| RF Framework | Radio Frequency UI customization |
| Custom Fields | Append structures (CI_*, /SCWM/INCL_EEW_*) |

## 经典客户出口（CMOD/SMOD）（10 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| MWMIDO06 | ECC | Transfer Order (TO) creation | Custom logic at TO creation time |
| MWM2S001 | ECC | Warehouse monitor | Enhance warehouse monitoring displays |
| MWMTO001 | ECC | TO processing | Modify TO during processing |
| MWMRF001-999 | ECC | RF framework | Radio Frequency screen and flow exits |
| LMIW0001 | ECC | Inventory | Physical inventory enhancements |
| LEMEC001 | ECC | Movement type | Movement type determination |
| LELC0001 | ECC | Lean WM | Lean warehouse management exits |
| LVS10001 | ECC | Storage unit | Storage unit management logic |
| MWMBI001 | ECC | Batch input for TO | Batch input processing for transfer orders |
| MWMD0001 | ECC | Warehouse doors | Door/staging area logic |

## LE-WM BAdI（经典）（7 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| LE_WM_TO_CONFIRMATION | ECC | TO confirmation | Custom logic at transfer order confirmation |
| WM_PUTAWAY_STRATEGY | ECC | Putaway | Custom putaway strategy logic |
| WM_PICKING_STRATEGY | ECC | Picking | Custom picking strategy logic |
| MB_MIGO_BADI | ECC | Goods movement WM integration | MIGO/WM integration |
| LE_WM_TR_CREATE | ECC | TR creation | Transfer Requirement creation logic |
| LE_SHP_DELIVERY_PROC | ECC | Delivery-WM integration | Delivery processing in WM |
| BADI_WM_STOCK_TRANSFER | ECC | Stock transfer | Stock transfer logic |

## EWM BAdI（S/4HANA）（14 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCWM/EX_CORE_CO | S4 | Core | Core EWM process enhancements |
| /SCWM/EX_CORE_CO_PRE_UP | S4 | Pre-update | Before database update |
| /SCWM/EX_CORE_CO_POST_UP | S4 | Post-update | After database update |
| /SCWM/EX_RF_BL_CUST | S4 | RF UI customization | Customize RF business logic |
| /SCWM/EX_RF_FLOW_CUSTOMIZE | S4 | RF flow | Customize RF screen flow |
| /SCWM/EX_DLV_DET_AUTO | S4 | Determination | Automatic delivery determinations |
| /SCWM/EX_WAVE | S4 | Wave management | Wave processing logic |
| /SCWM/EX_WAVE_CREATE_AUTO | S4 | Auto wave creation | Automatic wave creation rules |
| /SCWM/EX_MFS_MP_PICK_STRAT | S4 | MFS picking | Material Flow System picking strategy |
| /SCWM/EX_SLOT_OPT | S4 | Slotting | Slotting optimization |
| /SCWM/EX_BATCH_DET | S4 | Batch determination | Batch determination in EWM |
| /SCWM/EX_PUT_ALT | S4 | Putaway alternative | Alternative putaway logic |
| /SCWM/EX_PICK_ALT | S4 | Picking alternative | Alternative picking logic |
| /SCWM/EX_COUNT_RECOUNT | S4 | Recount physical inventory | Physical inventory recount logic |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCWM/ES_CORE | S4 | EWM core enhancement spot | Container for core EWM BAdIs |
| /SCWM/ES_RF | S4 | EWM RF enhancement spot | Container for RF framework BAdIs |

## 自定义字段 / Append 结构（4 项）

| 追加结构 / Include | 系统 | 目标表 |
|---|---|---|
| CI_LTAK | ECC | Transfer Order header (LTAK) |
| CI_LTAP | ECC | Transfer Order item (LTAP) |
| CI_LQUA | ECC | Quant (LQUA) |
| /SCWM/INCL_EEW_* | S4 | EWM extensibility includes |

