# PS 项目系统 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：PS · 项目系统
- 共 46 行参考，4 个增强类别。
- 返回检索摘要：sap-consult（知识条目 PS-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（19 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| CNEX0001 | ECC/S4 | Project Definition save | Validations on CJ06/CJ20N save |
| CNEX0002 | ECC/S4 | Project Definition field defaults | Default fields on creation |
| CNEX0003 | ECC/S4 | WBS field values check | Validate PRPS fields |
| CNEX0004 | ECC/S4 | WBS authorization | Custom auth checks |
| CNEX0005 | ECC/S4 | WBS validation | Cross-field validation |
| CNEX0007 | ECC/S4 | WBS update | Logic at PRPS update |
| CNEX0008 | ECC/S4 | Network header save | AUFK/AFKO checks |
| CNEX0009 | ECC/S4 | Network activity save | AFVC validation |
| CNEX0010 | ECC/S4 | Network relationships | AFAB logic |
| CNEX0014 | ECC/S4 | Activity update (network) | Modify AFVC/AFVV on save |
| CNEX0017 | ECC/S4 | Milestone update | MLST logic |
| CNEX0018 | ECC/S4 | Milestone dates | Milestone trigger dates |
| CNEX0023 | ECC/S4 | Cost planning | Planning form validations |
| CNEX0024 | ECC/S4 | Project Builder integration | CJ20N enhancements |
| CNEX0026 | ECC/S4 | Project Definition — additional data | Custom tab logic |
| CNEX0027 | ECC/S4 | WBS — additional data tab | Custom subscreen logic |
| CJPNFUNC | ECC/S4 | Project number check | PSPID validation |
| CONFPS01 – CONFPS05 | ECC/S4 | Confirmation of network activity | Validation and update at confirmation |
| COBL0001 – COBL0002 | ECC/S4 | Account assignment (CO block) | Customize CO fields on PS postings |

## BAdI（16 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| WORKORDER_UPDATE | ECC/S4 | Order/network update | Intercept network save |
| WORKORDER_STATUS | ECC/S4 | Status changes | Status-driven logic on networks |
| WORKORDER_GOODSMVT | ECC/S4 | Goods movement on network | Customize GR/GI for network components |
| PS_MILESTONE_BILL | ECC/S4 | Milestone billing release | Control billing release logic |
| PS_CASH_MGMT | ECC/S4 | Project Cash Management | Cash management postings |
| BADI_SCOL_PROJ_COST | ECC/S4 | Project cost collection | Customize cost rollup to WBS |
| BADI_PS_EVAL | ECC/S4 | PS evaluation | Info system evaluation |
| CNIF_PS_TABLES | ECC/S4 | PS BAPI table enhancement | Add custom fields to BAPI structures |
| BADI_PROJ_PROF | ECC/S4 | Project profile derivation | Derive default profile |
| BADI_PS_NETPLAN | ECC/S4 | Network planning | Customize scheduling |
| BADI_PS_CLAIM | ECC/S4 | Claim Management | Claim processing |
| PROGRESS_CUST | ECC/S4 | Progress analysis | POC calculation |
| DIP_INPUT | ECC/S4 | DIP input | DP91 input customization |
| AD01_EXPERT | ECC/S4 | Resource-Related Billing | DP91 expert mode logic |
| SMOD_V50B0001 | ECC/S4 | Billing plan (milestone) | Milestone billing plan |
| BADI_CJWBS | ECC/S4 | CJ20N WBS screen enhancement | Additional WBS subscreen |

## Enhancement Spot（增强点）（4 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_SAPLCOZF | ECC/S4 | Order/network processing framework | Implicit & explicit enhancements |
| ES_SAPLCJWB | ECC/S4 | Project Builder framework | CJ20N subscreen hooks |
| ES_SAPLIHEX | ECC/S4 | Confirmation framework | Activity confirmation |
| ES_BUPA_PS | S4 | BP assignment to project (S/4) | Business Partner integration |

## 自定义字段 / Append 结构（7 项）

| Include | 表 | 说明 |
|---|---|---|
| CI_PROJ | PROJ | Project definition custom fields |
| CI_PRPS | PRPS | WBS element custom fields |
| CI_AUFK | AUFK | Network order header |
| CI_AFKO | AFKO | Network header |
| CI_AFVC | AFVC | Network activity |
| CI_MLST | MLST | Milestone |
| CI_RPSCO | RPSCO | Project info DB |

