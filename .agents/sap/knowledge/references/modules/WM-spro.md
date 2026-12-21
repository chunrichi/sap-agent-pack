# WM SPRO 配置参考

> 由参考仓库的 WM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Warehouse Number | V_T300 | Warehouse Number definition |
| Define Storage Types | V_T301 | Storage Type definition |
| Define Storage Sections | V_T302 | Storage Section definition |
| Define Storage Bin Types | V_T303 | Storage Bin Type definition |
| Assign Warehouse Number to Plant/Storage Location | V_T320 | Assign Warehouse Number to Plant/Storage Location |
| Define Picking Areas | V_T304 | Picking Area definition |
| Define Door Numbers | V_T305 | Door Number definition |
| Define Staging Areas | V_T306 | Staging Area definition |

### 主数据
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Storage Bin Structure | V_T307 | Storage Bin Structure definition |
| Configure Bin Status | V_T308 | Bin Status configuration |
| Define Quant Restrictions | V_T309 | Quant Restrictions definition |
| Define Storage Type Search | V_T310 | Storage Type Search definition |
| Configure Bin Search Strategy | V_T311 | Bin Search Strategy configuration |
| Define Storage Unit Types | T307 | Storage Unit Type definition |
| Define Hazardous Material Indicators | V_T312 | Hazardous Material Indicator definition |

### Transfer Order Management
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Movement Types for WM | V_T333 | WM Movement Type definition (101, 201, 311...) |
| Define Control Parameters for TO Creation | V_T333C | TO Creation Control Parameter definition |
| Configure Transfer Order Item Control |  | Transfer Order Item Control configuration |
| Define Number Ranges for Transfer Orders | NRIV | Transfer Order Number Range definition |
| Configure Confirmation Requirements |  | Confirmation Requirements configuration |
| Define Printer Determination for TO | T329D | TO Printer Determination definition |

### Putaway/Picking Strategies
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Putaway Strategies | T331 | Putaway Strategy definition (Open storage, Fixed bin, Next empty bin...) |
| Define Picking Strategies | V_T335 | Picking Strategy definition (FIFO, FEFO, Fixed bin...) |
| Configure Stock Removal Strategy | V_T336 | Stock Removal Strategy configuration |
| Define Bulk Storage Indicators | T338 | Bulk Storage Indicator definition |
| Configure Addition to Existing Stock | V_T338 | Addition to Existing Stock configuration |

### Interfaces
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Configure WM-IM Interface | V_T340 | WM-IM Interface configuration |
| Define Posting Change Notices | V_T341 | Posting Change Notice definition |
| Configure Integration with PP (KANBAN) | V_T342 | PP Integration configuration (KANBAN) |
| Define Interface to QM | V_T343 | QM Interface definition |

### Lean Warehouse Management
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Activate Lean WM |  | Lean WM activation |
| Define Lean WM Movement Types |  | Lean WM Movement Type definition |
| Configure Automatic TO Creation | T344 | Automatic TO Creation configuration |

