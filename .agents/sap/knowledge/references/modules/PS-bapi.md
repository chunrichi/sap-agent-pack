# PS BAPI / 函数模块参考

> 由参考仓库的 PS bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 项目定义
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PROJECTDEF_CREATE | ECC/S4 | Create Project Definition | Create header record in PROJ |
| BAPI_PROJECTDEF_UPDATE | ECC/S4 | Update Project Definition | Change project attributes |
| BAPI_PROJECTDEF_GETDETAIL | ECC/S4 | Get Project Definition Detail | Read PROJ record |
| BAPI_PROJECT_GETINFO | ECC/S4 | Get Project Info (multi-level) | Read project + WBS + network hierarchy |
| BAPI_PROJECT_MAINTAIN | ECC/S4 | Maintain Project Structure | Full CRUD on project def, WBS, milestones |
| BAPI_BUS2001_CREATE | ECC/S4 | Create Project (BO) | Object-oriented project creation |
| BAPI_BUS2001_CHANGE | ECC/S4 | Change Project (BO) | Change via BO wrapper |
| BAPI_BUS2001_DELETE | ECC/S4 | Delete Project (BO) | Deletion flag |
| BAPI_BUS2054_CREATE_MULTI | ECC/S4 | Create WBS Elements (multiple) | Bulk WBS creation under project |
| BAPI_BUS2054_CHANGE_MULTI | ECC/S4 | Change WBS Elements | Bulk WBS change |
| BAPI_BUS2054_GETDATA | ECC/S4 | Read WBS Detail | Read PRPS fields |
| BAPI_BUS2054_DELETE_MULTI | ECC/S4 | Delete WBS | Set deletion flag |

### 网络
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_NETWORK_MAINTAIN | ECC/S4 | Create/Change Network | Full network maintenance (header, activities, relationships) |
| BAPI_NETWORK_GETLIST | ECC/S4 | List Networks | Filter by project, plant, dates |
| BAPI_NETWORK_GETDETAIL | ECC/S4 | Network Detail | Read header/activities/components |
| BAPI_NETWORK_COMP_ADD | ECC/S4 | Add Network Components | Assign materials to activities |
| BAPI_NETWORK_COMP_CHANGE | ECC/S4 | Change Components | Modify component data |
| BAPI_BUS2002_ACT_CREATE_MULTI | ECC/S4 | Create Activities | Add activities under network |
| BAPI_BUS2002_ACT_CHANGE_MULTI | ECC/S4 | Change Activities | Modify AFVC/AFVV |
| BAPI_ACTIVITY_ALLOC_POST | ECC/S4 | Post Activity Allocation | CO allocation to WBS/network |

### 流程与提交 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PS_INITIALIZATION | ECC/S4 | Initialize PS Buffers | Must be called before project maintain BAPIs |
| BAPI_PS_PRECOMMIT | ECC/S4 | Pre-Commit Validation | Validates buffer consistency before COMMIT |
| BAPI_PS_POSTCOMMIT | ECC/S4 | Post-Commit Processing | Post-processing hook |
| BAPI_TRANSACTION_COMMIT | ECC/S4 | Commit Transaction | Persist PS changes (wait=X recommended) |
| BAPI_TRANSACTION_ROLLBACK | ECC/S4 | Rollback Transaction | Discard uncommitted buffer |

### 里程碑、计划与开票
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_BUS2040_CREATE | ECC/S4 | Create Milestone | Insert into MLST |
| BAPI_BUS2040_CHANGE | ECC/S4 | Change Milestone | Update MLST fields |
| BAPI_PROJECT_SIMULATION_CREATE | ECC/S4 | Create Project Simulation | Version management |
| BAPI_PROJECT_SIMULATION_TRANSFER | ECC/S4 | Transfer Simulation to Operational | Transfer simulated project |
| BAPI_NETWORKCONF_CREATE_MULTI | ECC/S4 | Confirm Network Activities | Confirmation BAPI |
| BAPI_COSTACTPLN_POSTPRIMCOST | ECC/S4 | Post Primary Cost Planning | Cost element planning per WBS |
| CJ_MILESTONE_BILLING | ECC/S4 | Milestone Billing Release | Trigger billing plan release |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| CJDB_PROJ_GET | ECC/S4 | Read Project Database | Wrapper to read PROJ+PRPS |
| CNIF_PS_OBJECT_READ | ECC/S4 | Read PS Object | Generic project object reader |
| CN_AC_LIST_SELECTION | ECC/S4 | Activity Selection | Used by info system |
| K_WBS_ELEMENT_GET | ECC/S4 | Read WBS Element | Read PRPS by POSID |
| BAPI_BUS2054_PARTNER_ASSIGN | ECC/S4 | Assign Partners (BP) | Assign BP to WBS (S/4) |

