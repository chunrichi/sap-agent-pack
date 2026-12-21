# 通用知识：事务代码

> 由参考仓库 common 资料整理（MIT 来源；去韩文对照、保留英文技术描述）。仅供离线参考，未逐项实机核实；事务代码/表/配置/BAPI 以目标版本为准。

SAP .
Transaction codes used across all SAP modules.

### ABAP Workbench / Development
| TCode | System | Description |
|---|---|---|
| SE80 | ECC/S4 | Object Navigator |
| SE11 | ECC/S4 | ABAP Dictionary |
| SE16 | ECC/S4 | Data Browser |
| SE16N | ECC/S4 | Data Browser (general) |
| SE38 | ECC/S4 | ABAP Editor |
| SE37 | ECC/S4 | Function Builder |
| SE24 | ECC/S4 | Class Builder |
| SE93 | ECC/S4 | Transaction Maintenance |
| SE91 | ECC/S4 | Message Maintenance |
| SE41 | ECC/S4 | Menu Painter |
| SE51 | ECC/S4 | Screen Painter |
| SE84 | ECC/S4 | Repository Information System |
| SE18 | ECC/S4 | Business Add-In Definition |
| SE19 | ECC/S4 | Business Add-In Implementation |
| SMOD | ECC/S4 | SAP Enhancement Definition |
| CMOD | ECC/S4 | Customer Enhancement Implementation |
| SAT | ECC/S4 | ABAP Runtime Analysis (replaces SE30) |
| ADT | S4 | ABAP Development Tools in Eclipse |

### User / Authorization
| TCode | System | Description |
|---|---|---|
| SU01 | ECC/S4 | User Maintenance |
| SU10 | ECC/S4 | Mass User Maintenance |
| SU53 | ECC/S4 | Authorization Trace |
| PFCG | ECC/S4 | Role Maintenance |
| SUIM | ECC/S4 | User Information System |

### Table / Data
| TCode | System | Description |
|---|---|---|
| SM30 | ECC/S4 | Table Maintenance |
| SM31 | ECC/S4 | Table Maintenance (Old) |
| SCMP | ECC/S4 | Table Compare |
| SE54 | ECC/S4 | Generate Table Maintenance Dialog |

### Transport / Lifecycle
| TCode | System | Description |
|---|---|---|
| STMS | ECC/S4 | Transport Management System |
| SE09 | ECC/S4 | Transport Organizer |
| SE10 | ECC/S4 | Transport Organizer |
| SCC1 | ECC/S4 | Copy client |
| SCC4 | ECC/S4 | Client Administration |

### System Monitoring
| TCode | System | Description |
|---|---|---|
| SM21 | ECC/S4 | System Log |
| ST22 | ECC/S4 | ABAP Dump Analysis |
| ST01 | ECC/S4 | System Trace |
| ST05 | ECC/S4 | Performance Trace (SQL/Enqueue/RFC) |
| ST12 | ECC/S4 | Combined Trace |
| STAD | ECC/S4 | Business Transaction Statistics |
| SM12 | ECC/S4 | Lock Entries |
| SM13 | ECC/S4 | Update Records |
| SM37 | ECC/S4 | Job Monitor |
| SM36 | ECC/S4 | Job Definition |
| SM50 | ECC/S4 | Work Process Overview |
| SM66 | ECC/S4 | Global Work Process Overview |
| SMLG | ECC/S4 | Logon Group |

### RFC / Integration
| TCode | System | Description |
|---|---|---|
| SM59 | ECC/S4 | RFC Destinations |
| SMQS | ECC/S4 | qRFC Monitor (Outbound) |
| SMQR | ECC/S4 | qRFC Monitor (Inbound) |
| SM58 | ECC/S4 | tRFC Monitor |

### IDoc / ALE
| TCode | System | Description |
|---|---|---|
| WE02 | ECC/S4 | IDoc List |
| WE05 | ECC/S4 | IDoc Overview |
| WE09 | ECC/S4 | Search for IDoc |
| WE19 | ECC/S4 | IDoc Test Tool |
| WE20 | ECC/S4 | Partner Profiles |
| WE21 | ECC/S4 | Ports in IDoc Processing |
| WE30 | ECC/S4 | IDoc Type Development |
| WE60 | ECC/S4 | IDoc Type Documentation |
| BD54 | ECC/S4 | Maintain Logical Systems |
| BD64 | ECC/S4 | Distribution Model |
| SALE | ECC/S4 | ALE Customizing |
| BD87 | ECC/S4 | ALE Message Monitor |

### General / Setup
| TCode | System | Description |
|---|---|---|
| SPRO | ECC/S4 | SAP Customizing IMG |
| SNRO | ECC/S4 | Number Range Object Maintenance |
| SCAL | ECC/S4 | Factory Calendar |
| CUNI | ECC/S4 | Units of Measure |
| OY01 | ECC/S4 | Country |
| OY03 | ECC/S4 | Currency |
| OB08 | ECC/S4 | Exchange Rates |
| I18N | ECC/S4 | Internationalization |
| SICF | ECC/S4 | HTTP Services |
| SPAD | ECC/S4 | Output Devices |
| SE43 | ECC/S4 | Area Menu |

### Workflow
| TCode | System | Description |
|---|---|---|
| SWDD | ECC/S4 | Workflow Builder |
| SWUD | ECC/S4 | Workflow Diagnosis |
| SWEL | ECC/S4 | Event Log |
| SWI1 | ECC/S4 | Work Item Selection |
| PFTC | ECC/S4 | Task Maintenance |

