# HCM BAPI / 函数模块参考

> 由参考仓库的 HCM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> S/4HANA Cloud SAP SuccessFactors HCM . S/4HANA On-Premise HCM .
> In S/4HANA Cloud, SAP SuccessFactors replaces HCM. Most HCM functions remain available in S/4HANA On-Premise.

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_EMPLOYEE_GETDATA | ECC/S4 | Get Employee Data | Read employee infotype data for given personnel number and infotype |
| BAPI_EMPLOYEE_ENQUEUE | ECC/S4 | Lock Employee Record | Enqueue employee before making changes |
| BAPI_EMPLOYEE_DEQUEUE | ECC/S4 | Unlock Employee Record | Dequeue employee after changes |
| BAPI_PERSDATA_CREATE | ECC/S4 | Create Personnel Data | Create new infotype record for employee |
| BAPI_PERSDATA_CHANGE | ECC/S4 | Change Personnel Data | Modify existing infotype record |
| BAPI_PERSDATA_DELETE | ECC/S4 | Delete Personnel Data | Delimit or delete infotype record |
| BAPI_PERSDATA_GETDETAIL | ECC/S4 | Get Personnel Data Detail | Read specific infotype record (IT0001, IT0002, IT0007...) |
| BAPI_EMPLOYMENT_GETLIST | ECC/S4 | Get Employment List | Retrieve list of employees by various criteria |
| BAPI_HRORGUNIT_GETLIST | ECC/S4 | Get Org Unit List | List organizational units from OM |
| BAPI_HRORGUNIT_GETDETAIL | ECC/S4 | Get Org Unit Detail | Read org unit attributes (HRP1000, HRP1001) |
| BAPI_ORGUNITREL_GETLIST | ECC/S4 | Get Org Unit Relationships | Read org unit relationship data |

### 组织管理
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_POSITION_GETDETAIL | ECC/S4 | Get Position Detail | Read position data from OM (HRP1000, HRP1001) |
| BAPI_POSITION_GETLIST | ECC/S4 | Get Position List | List positions in organizational structure |
| BAPI_ORGOBJECT_CREATE | ECC/S4 | Create OM Object | Create org unit, position, job in OM |
| BAPI_ORGOBJECT_CHANGE | ECC/S4 | Change OM Object | Modify OM object attributes |

### 时间管理
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_ABSENCE_CREATE | ECC/S4 | Create Absence Record | Create absence infotype IT2001 record |
| BAPI_ABSENCE_GETLIST | ECC/S4 | Get Absence List | Read absence records for employee |
| BAPI_TIMESHEETADM_APPROVE | ECC/S4 | Approve Time Sheet | Approve CATS time sheet entries |
| BAPI_TIMESHEETADM_REJECT | ECC/S4 | Reject Time Sheet | Reject CATS time sheet entries |
| RPTQTA00 | ECC/S4 | Quota Generation | Generate leave quotas for employees (program, not FM) |

### 薪资核算
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| PYXX_READ_PAYROLL_RESULT | ECC/S4 | Read Payroll Result | Read payroll cluster data (RT, CRT, BT tables) from PCL2 |
| HR_DISPLAY_PAYRESULT | ECC/S4 | Display Payroll Result | Display formatted payroll result cluster |
| CU_READ_RGDIR | ECC/S4 | Read Payroll Directory | Read payroll run directory (RGDIR) for employee |
| BAPI_PAYROLL_SIMULATION | ECC/S4 | Simulate Payroll | Run payroll simulation for employee |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| HR_READ_INFOTYPE | ECC/S4 | Read HR Infotype | Generic internal FM to read any infotype for personnel number |
| RP_READ_ALL_TIME_ITY | ECC/S4 | Read All Time Infotypes | Read all time-relevant infotypes for employee |
| BAPI_HRPAYROLL_GETLIST | ECC/S4 | Get Payroll Area List | List payroll areas from T549A |
| RH_READ_OBJECT | ECC/S4 | Read OM Object | Read any OM object by object type and ID |

