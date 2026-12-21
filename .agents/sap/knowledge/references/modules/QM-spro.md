# QM SPRO 配置参考

> 由参考仓库的 QM spro.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 企业结构
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Plant for QM | V_T001W | Plant definition for QM |
| Activate QM for Materials |  | Activate QM per material |
| Define QM Control in Plant |  | QM Control in Plant definition |

### 主数据
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Inspection Types | TQ30 | Inspection Type definition (01=GR from PO, 04=GR from production, 06=Delivery...) |
| Define Sampling Procedures | QDSV | Sampling Procedure definition |
| Define Sampling Schemes | V_T710 | Sampling Scheme definition (AQL levels) |
| Define Dynamic Modification Rules | QDDR | Dynamic Modification Rule definition |
| Define Sampling Instructions |  | Sampling Instruction definition |
| Define Inspection Methods | QMTB | Inspection Method definition |
| Define Inspection Catalogs | TQ15 | Inspection Catalog definition |
| Define Defect Classes | V_T705A | Defect Class definition |
| Define Code Groups for Defects | V_T705B | Code Group definition for defects |

### 检验计划
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Control Keys for Characteristics | V_T706K | Characteristic Control Key definition |
| Define Master Inspection Characteristics | QPAM | Master Inspection Characteristic definition |
| Configure Inspection Plan Usage | V_T704 | Inspection Plan Usage configuration |
| Define Inspection Plan Status | T412 | Inspection Plan Status definition |
| Configure Characteristic Attributes | CABN | Characteristic Attribute configuration |
| Define Tolerances / Specifications |  | Tolerance / Specification definition |

### 质量检验
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Usage Decision Catalog | QPGR | Usage Decision Catalog definition |
| Define Follow-Up Actions |  | Follow-Up Action definition |
| Configure Stock Posting Rules |  | Stock Posting Rule configuration |
| Define QM Order Types | T003O | QM Order Type definition |
| Configure Defect Recording | T705C | Defect Recording configuration |
| Define Sample Drawing Procedure | QPRVK | Sample Drawing Procedure definition |

### 质量通知
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define QM Notification Types | TQ80 | QM Notification Type definition (Q1=Customer complaint, Q2=Supplier complaint, Q3=Internal) |
| Configure Catalog Profile for QM |  | Catalog Profile configuration for QM |
| Define 8D Report Settings |  | 8D Report Settings definition |
| Configure Partner Functions for QM | V_TPAR_QM | Partner Function configuration for QM |

### 证书
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Certificate Types | V_T705E | Certificate Type definition |
| Configure Q-Info Record | QINF | Q-Info Record configuration |
| Define Vendor Evaluation Criteria | V_T147 | Vendor Evaluation Criteria definition |
| Configure QM Procurement Key | V_T147K | QM Procurement Key configuration |

### 稳定性研究
| 配置项 | 表 / 视图 | 说明 |
|---|---|---|
| Define Storage Conditions |  | Storage Condition definition |
| Define Study Types |  | Stability Study Type definition |

