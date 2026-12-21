# QM 事务代码参考

> 由参考仓库的 QM tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QP01 | ECC/S4 | Create Inspection Plan |
| QP02 | ECC/S4 | Change Inspection Plan |
| QP03 | ECC/S4 | Display Inspection Plan |
| QS21 | ECC/S4 | Create Master Inspection Characteristic |
| QS22 | ECC/S4 | Change Master Inspection Characteristic |
| QS41 | ECC/S4 | Create Inspection Method |
| QS51 | ECC/S4 | Create Sampling Procedure |
| QS61 | ECC/S4 | Create Dynamic Modification Rule |
| QI01 | ECC/S4 | Create Q-Info Record |
| QI02 | ECC/S4 | Change Q-Info Record |

### Inspection Lot Processing
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QA01 | ECC/S4 | Create Inspection Lot |
| QA02 | ECC/S4 | Change Inspection Lot |
| QA03 | ECC/S4 | Display Inspection Lot |
| QA32 | ECC/S4 | Change Inspection Lot (List) |
| QA33 | ECC/S4 | Display Inspection Lot (List) |
| QE01 | ECC/S4 | Enter Results for Inspection Lot |
| QE11 | ECC/S4 | Record Results for Characteristic |
| QE51N | ECC/S4 | Enter Results (Worklist) |
| QA11 | ECC/S4 | Record Usage Decision |
| QA40 | ECC/S4 | Collective Usage Decision |

### 质量通知
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QM01 | ECC/S4 | Create Quality Notification |
| QM02 | ECC/S4 | Change Quality Notification |
| QM03 | ECC/S4 | Display Quality Notification |
| QM10 | ECC/S4 | Change QM Notification (List) |
| QM50 | ECC/S4 | Time Line Display of Notifications |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QISR | ECC/S4 | Internet Service Request for QM |
| QCCE | ECC/S4 | QM Control Chart |
| OQI1 | ECC/S4 | Define Inspection Types |
| OQB1 | ECC/S4 | Define Sampling Procedures |
| OQL1 | ECC/S4 | Define Usage Decision Catalogs |
| SPRO | ECC/S4 | QM Customizing |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QGA1 | ECC/S4 | Quality Score Report |
| MCXD | ECC/S4 | QM: Inspection Result Analysis |
| QM16 | ECC/S4 | Notifications without Completion |
| QA07 | ECC/S4 | Inspection Lot Deadline Monitoring |
| QK01 | ECC/S4 | Vendor Evaluation (QM) |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| QA00 | ECC/S4 | QM Worklist |
| MCXV | ECC/S4 | QM: Defect Analysis |
| MCXX | ECC/S4 | QM: Lot Overview |
| QM19 | ECC/S4 | Notification List with Status |

