# HCM SPRO 配置参考

> 由参考仓库的 HCM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Personnel Area | V_T500P | Personnel Area definition |
| Define Personnel Subarea | V_T001P | Personnel Subarea definition |
| Define Employee Group | T501 | Employee Group definition |
| Define Employee Subgroup | T503 | Employee Subgroup definition |
| Assign Employee Subgroup to Employee Group | T503K | Assign Employee Subgroup to Employee Group |
| Define Company Code for HCM | T500L | Company Code definition for HCM |
| Assign Personnel Area to Company Code | T500P | Assign Personnel Area to Company Code |

### 人事管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Info Types | T777D | Info Type definition |
| Define Number Ranges for Personnel Numbers | NRIV | Personnel Number Range definition |
| Define Actions | T529A | Personnel Action definition (hiring, transfer, termination...) |
| Define Reasons for Actions | V_T530 | Action Reason definition |
| Configure Personnel Action Types | T529T | Personnel Action Type configuration |
| Define Job / Position Definitions | T513 | Job / Position definition |
| Define Pay Scale Structure | V_T510 | Pay Scale Structure definition |
| Define Pay Scale Types | V_T510A | Pay Scale Type definition |
| Define Pay Scale Areas | V_T510B | Pay Scale Area definition |

### 组织管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Object Types | V_T778O | Object Type definition (O=Org Unit, S=Position, C=Job...) |
| Define Relationship Types | T778A | Relationship Type definition |
| Define Plan Versions | T778G | Plan Version definition |
| Configure Evaluation Paths | T77AW | Evaluation Path configuration |
| Define Feature for OM Integration |  | Feature definition for OM Integration |

### 时间管理
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Work Schedule Rules | V_T508A | Work Schedule Rule definition |
| Define Break Schedules | V_T550P | Break Schedule definition |
| Define Daily Work Schedules | V_T550A | Daily Work Schedule definition |
| Define Period Work Schedules | V_T551A | Period Work Schedule definition |
| Define Public Holiday Classes | T513M | Public Holiday Class definition |
| Define Factory Calendar | TFACD | Factory Calendar definition |
| Configure Absence Types | V_T554S | Absence Type configuration |
| Configure Attendance Types | V_T554L | Attendance Type configuration |
| Define Time Evaluation Schema | T52C5 | Time Evaluation Schema definition |

### 薪资核算
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Payroll Area | V_T549A | Payroll Area definition |
| Define Control Record for Payroll | V_T549S | Payroll Control Record definition |
| Define Wage Types | T512W | Wage Type definition |
| Define Processing Classes | V_T512E | Processing Class definition |
| Define Evaluation Classes | V_T512F | Evaluation Class definition |
| Configure Payroll Schema | T52C0 | Payroll Schema configuration |
| Define Payroll Posting to FI | V_T52EK | Payroll Posting to FI configuration |
| Configure Tax Calculation |  | Tax Calculation configuration (country-specific) |

