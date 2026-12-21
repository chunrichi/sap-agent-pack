# PS 事务代码参考

> 由参考仓库的 PS tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 项目定义
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CJ01 | ECC/S4 | Create Work Breakdown Structure |
| CJ02 | ECC/S4 | Change WBS |
| CJ03 | ECC/S4 | Display WBS |
| CJ06 | ECC/S4 | Create Project Definition |
| CJ07 | ECC/S4 | Change Project Definition |
| CJ08 | ECC/S4 | Display Project Definition |
| CJ20N | ECC/S4 | Project Builder (integrated maintenance) |
| CJ2B | ECC/S4 | Change Project Planning Board |
| CJ2C | ECC/S4 | Display Project Planning Board |

### 网络
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CN21 | ECC/S4 | Create Network |
| CN22 | ECC/S4 | Change Network |
| CN23 | ECC/S4 | Display Network |
| CN24N | ECC/S4 | Overall Network Scheduling |
| CN27 | ECC/S4 | Collective Confirmation of Networks |
| CN25 | ECC/S4 | Confirm Network Activity |
| CNE1 | ECC/S4 | Progress Determination |
| CNMT | ECC/S4 | Milestone Maintenance |

### 计划与预算
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CJ40 | ECC/S4 | Change Cost Planning |
| CJ41 | ECC/S4 | Display Cost Planning |
| CJ42 | ECC/S4 | Change Revenue Planning |
| CJR2 | ECC/S4 | Change Cost Element Planning |
| CJ9BS | ECC/S4 | Plan Copy Networks |
| CJ30 | ECC/S4 | Change Original Budget |
| CJ31 | ECC/S4 | Display Original Budget |
| CJ32 | ECC/S4 | Change Supplement |
| CJ34 | ECC/S4 | Budget Transfer |
| CJ37 | ECC/S4 | Budget Release |
| CJBV | ECC/S4 | Activate Availability Control |

### Execution & Costs
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CJ88 | ECC/S4 | Settle Projects Individually |
| CJ8G | ECC/S4 | Settlement (Collective) |
| CJ8A | ECC/S4 | Periodic Settlement |
| KO88 | ECC/S4 | Actual Settlement (Internal Order) |
| CJIC | ECC/S4 | Transfer Prices for Projects |
| KB21N | ECC/S4 | Enter Activity Allocation |

### 开票
| 事务代码 | 系统 | 说明 |
|---|---|---|
| DP81 | ECC/S4 | Sales Pricing for Projects |
| DP91 | ECC/S4 | Resource-Related Billing Request |
| DP93 | ECC/S4 | Resource-Related Billing (Interco.) |
| VF01 | ECC/S4 | Create Billing Document (Milestone) |
| CNMILE | ECC/S4 | Milestone Billing Overview |

### Information System & Reporting
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CN41 | ECC/S4 | Structure Overview (Project) |
| CN43N | ECC/S4 | Structure Overview (New) |
| CN41N | ECC/S4 | Project Structure Overview (new layout) |
| CNS41 | ECC/S4 | Structure Overview (summarized) |
| CJI3 | ECC/S4 | Project Actual Cost Line Items |
| CJI4 | ECC/S4 | Project Plan Cost Line Items |
| CJI5 | ECC/S4 | Project Commitment Line Items |
| S_ALR_87013532 | ECC/S4 | Plan/Actual/Variance Report |
| S_ALR_87013558 | ECC/S4 | Budget/Actual/Commitment |
| CNE5 | ECC/S4 | Progress Analysis |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OPSA | ECC/S4 | Project Profile |
| OPSC | ECC/S4 | Network Type Parameters |
| OPUU | ECC/S4 | Network Profile |
| OPS9 | ECC/S4 | Budget Profile |
| OPSB | ECC/S4 | Planning Profile |
| OKO7 | ECC/S4 | Settlement Profile |
| OPT6 | ECC/S4 | Milestone Usage |
| ODP1 | ECC/S4 | DIP Profile |

