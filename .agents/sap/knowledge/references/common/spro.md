# 通用知识：SPRO 配置

> 由参考仓库 common 资料整理（MIT 来源；去韩文对照、保留英文技术描述）。仅供离线参考，未逐项实机核实；事务代码/表/配置/BAPI 以目标版本为准。

SAP SPRO .
SPRO customizing shared across all SAP modules.

### Enterprise Structure (Cross-Module)
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Client | ECC/S4 | T000 | Client definition | SCC4 |
| Define Country | ECC/S4 | T005 | Country definition | OY01 |
| Define Language | ECC/S4 | T002 | Language definition | - |
| Define Company | ECC/S4 | T880 | Company (trading partner) | - |
| Define Company Code | ECC/S4 | T001 | Company Code | OX02 |
| Assign Company Code to Company | ECC/S4 | T001 | Assignment | - |
| Define Business Area | ECC/S4 | TGSB | Business Area | - |
| Define Functional Area | ECC/S4 | TFKB | Functional Area | - |
| Define Segment | ECC/S4 | FAGL_SEGM | Segment | - |

### Currency / Exchange Rate
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Currency Codes | ECC/S4 | TCURC | Currency Codes | OY03 |
| Define Currency Translation Factors | ECC/S4 | TCURF | Translation Factors | - |
| Maintain Exchange Rates | ECC/S4 | TCURR | Exchange Rates | OB08 |
| Define Exchange Rate Types | ECC/S4 | TCURV | Rate Types | - |
| Define Decimal Places | ECC/S4 | TCURX | Decimal Places | - |

### Calendar
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Maintain Factory Calendar | ECC/S4 | TFACS | Factory Calendar | SCAL |
| Maintain Public Holidays | ECC/S4 | THOL | Public Holidays | SCAL |
| Maintain Holiday Calendar | ECC/S4 | THOC | Holiday Calendar | SCAL |
| Assign Factory Calendar to Plant | ECC/S4 | T001W | Plant-Calendar Assignment | - |

### Units of Measure
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Check Units of Measure | ECC/S4 | T006 | Units of Measure | CUNI |
| Dimensions | ECC/S4 | T006D | UoM Dimensions | - |

### Number Range (Cross-Module)
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Maintain Number Range Objects | ECC/S4 | TNRO | Number Range Object Def | SNRO |
| Number Range Intervals | ECC/S4 | NRIV | Intervals (per object) | - |

### Fiscal Year
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Fiscal Year Variant | ECC/S4 | T009 | Fiscal Year Variant | OB29 |
| Assign Fiscal Year Variant to CoCd | ECC/S4 | T001 | Assignment to Company Code | - |

### Logical System / ALE Cross-System
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Logical System | ECC/S4 | TBDLS | Logical System | BD54 |
| Assign Logical System to Client | ECC/S4 | T000 | Client-Logical System Link | SCC4 |
| Maintain Distribution Model | ECC/S4 | TBD62 | Distribution Model | BD64 |
| RFC Destination Configuration | ECC/S4 | - | RFC Destinations (RFCDES — closed to table reads on every profile) | SM59 |

### Output / Message Control
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Maintain Output Determination | ECC/S4 | NAST | Output Configuration | NACE |
| Condition Maintenance | ECC/S4 | KONH/KONP | Condition records | - |

### Address Management
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Address Check | ECC/S4 | - | Address Validation | - |
| Define Communication Types | ECC/S4 | T77S0 | Communication types | - |

### Authorization
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Define Authorization Object | ECC/S4 | TOBJ | Authorization Object Def | SU21 |
| Maintain Profiles (generated via PFCG) | ECC/S4 | - | Role-based profiles | PFCG |

### Client Administration
| Config | System | Table | Description | TCode |
|---|---|---|---|---|
| Client Settings (SCC4) | ECC/S4 | T000 | Role, changes allowed | SCC4 |
| Default Client for Logon | ECC/S4 | - | Profile parameter login/system_client | - |
| Copy Client (SCC1) | ECC/S4 | - | Client copy | SCC1 |

