# HCM 事务代码参考

> 由参考仓库的 HCM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> S/4HANA Cloud SAP SuccessFactors HCM . S/4HANA On-Premise HCM .
> In S/4HANA Cloud, SAP SuccessFactors replaces HCM. Most HCM functions remain available in S/4HANA On-Premise.

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PA40 | ECC/S4 | Personnel Actions |
| PA30 | ECC/S4 | Maintain HR Master Data |
| PA20 | ECC/S4 | Display HR Master Data |
| PA10 | ECC/S4 | Personnel File |
| PPABT | ECC/S4 | Display Hiring Action |
| PP01 | ECC/S4 | Maintain Object (OM) |
| PP03 | ECC/S4 | Maintain Infotype for Object |

### 组织管理
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PPOCE | ECC/S4 | Create Organizational Structure |
| PPOME | ECC/S4 | Change Organizational Structure |
| PPOSE | ECC/S4 | Display Organizational Structure |
| S_AHR_61016494 | ECC/S4 | Organization and Staffing |
| PPOMW | ECC/S4 | Workflow Organizational Structure |

### 时间管理
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PA61 | ECC/S4 | Maintain Time Data |
| PA62 | ECC/S4 | List Entry for Time Data |
| PA63 | ECC/S4 | Maintain Quota |
| PT60 | ECC/S4 | Time Evaluation |
| PT63 | ECC/S4 | Time Account Overview |
| PTMW | ECC/S4 | Time Manager's Workplace |
| CAT2 | ECC/S4 | Enter Cross-Application Time Sheet |
| CAT3 | ECC/S4 | Display Time Sheet |

### 薪资核算
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PC00_M99_CALC | ECC/S4 | Payroll Driver (International) |
| PU01 | ECC/S4 | Delete Payroll Results |
| PC00_M99_CIPE | ECC/S4 | Post Payroll Results to FI |
| PC00_M99_CLSTR | ECC/S4 | Payroll Cluster Display |
| PU03 | ECC/S4 | Change Payroll Status |

### Recruitment
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PB10 | ECC/S4 | Applicant Initial Data Entry |
| PB20 | ECC/S4 | Maintain Applicant Master Data |
| PB30 | ECC/S4 | Display Applicant Master Data |
| PB40 | ECC/S4 | Applicant Actions |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | HCM Customizing |
| OOPA | ECC/S4 | Define Personnel Actions |
| OH11 | ECC/S4 | Define Wage Types |
| PE01 | ECC/S4 | Payroll Schema |
| PE02 | ECC/S4 | Calculation Rule |
| PE04 | ECC/S4 | Define Functions and Operations |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| S_PH0_48000450 | ECC/S4 | Headcount and Personnel Actions |
| S_AHR_61015512 | ECC/S4 | Personnel Actions Report |
| S_PH9_46000223 | ECC/S4 | Time Accounts |
| S_AHR_61015986 | ECC/S4 | Remuneration Statement |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| PU19 | ECC/S4 | Tax Reporter |
| PUOC_99 | ECC/S4 | Off-Cycle Workbench |
| PC_PAYRESULT | ECC/S4 | Display Payroll Results |
| PT_BAL00 | ECC/S4 | Time Balance Overview |

