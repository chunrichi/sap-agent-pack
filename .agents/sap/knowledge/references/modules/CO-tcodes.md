# CO 事务代码参考

> 由参考仓库的 CO tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| KS01 | ECC/S4 | Create Cost Center |
| KS02 | ECC/S4 | Change Cost Center |
| KS03 | ECC/S4 | Display Cost Center |
| KA01 | ECC | Create Cost Element |
| KA02 | ECC | Change Cost Element |
| KL01 | ECC/S4 | Create Activity Type |
| KL02 | ECC/S4 | Change Activity Type |
| KO01 | ECC/S4 | Create Internal Order |
| KO02 | ECC/S4 | Change Internal Order |
| KO03 | ECC/S4 | Display Internal Order |
| KCH1 | ECC/S4 | Create Cost Center Group |

### Planning
| 事务代码 | 系统 | 说明 |
|---|---|---|
| KP06 | ECC/S4 | Enter Cost Center Planning |
| KP26 | ECC/S4 | Enter Activity Type Planning |
| KP46 | ECC/S4 | Enter Statistical Key Figure Planning |
| KPF6 | ECC/S4 | Copy Planning |
| KO12 | ECC/S4 | Enter Internal Order Planning |

### Actual Postings
| 事务代码 | 系统 | 说明 |
|---|---|---|
| KB11N | ECC/S4 | Enter Manual Reposting of Costs |
| KB21N | ECC/S4 | Enter Activity Allocation |
| KB31N | ECC/S4 | Enter Statistical Key Figures |
| KSU5 | ECC/S4 | Execute Assessment Cycle |
| KSV5 | ECC/S4 | Execute Distribution Cycle |

### Product Costing
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CK11N | ECC/S4 | Create Product Cost Estimate |
| CK24 | ECC/S4 | Price Update (Mark/Release) |
| CKMLCP | ECC/S4 | Cockpit for Material Ledger Closing |
| KKF6N | ECC/S4 | Create Product Cost Collector |
| CO88 | ECC/S4 | Actual Settlement: Production Orders |

### Profitability Analysis
| 事务代码 | 系统 | 说明 |
|---|---|---|
| KE21N | ECC/S4 | Enter CO-PA Line Items |
| KE30 | ECC/S4 | Execute Profitability Report |
| KE24 | ECC/S4 | Display Line Items (CO-PA) |
| KEU5 | ECC/S4 | Execute CO-PA Assessment |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| OKKP | ECC/S4 | Maintain Controlling Area |
| OKKS | ECC/S4 | Set Controlling Area |
| OKB9 | ECC/S4 | Define Default Account Assignment |
| OKC9 | ECC/S4 | Define Order Types |
| OKEON | ECC/S4 | Define Cost Center Standard Hierarchy |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| S_ALR_87013611 | ECC/S4 | Cost Centers: Actual/Plan/Variance |
| S_ALR_87012993 | ECC/S4 | Internal Orders: Actual/Plan/Variance |
| KSB1 | ECC/S4 | Cost Center Actual Line Items |
| KOB1 | ECC/S4 | Internal Order Actual Line Items |
| S_ALR_87013336 | ECC/S4 | Cost Element Report |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| CJIA | ECC/S4 | Project: Actual/Plan/Commitment |
| KO8G | ECC/S4 | Collective Settlement: Internal Orders |
| KSCG | ECC/S4 | Template Allocation |

