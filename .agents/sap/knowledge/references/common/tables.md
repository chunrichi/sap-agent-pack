# 通用知识：关键表

> 由参考仓库 common 资料整理（MIT 来源；去韩文对照、保留英文技术描述）。仅供离线参考，未逐项实机核实；事务代码/表/配置/BAPI 以目标版本为准。

SAP .
Key tables referenced across all SAP modules.

### Data Dictionary (DD* series)
| Table | System | Description |
|---|---|---|
| DD02L | ECC/S4 | Tables metadata (all DB tables) |
| DD02T | ECC/S4 | Table short texts (multilingual) |
| DD03L | ECC/S4 | Table fields |
| DD03T | ECC/S4 | Field texts |
| DD04L | ECC/S4 | Data elements |
| DD04T | ECC/S4 | Data element texts |
| DD01L | ECC/S4 | Domains |
| DD01T | ECC/S4 | Domain texts |
| DD07L | ECC/S4 | Domain fixed values |
| DD07T | ECC/S4 | Domain value texts |
| DD08L | ECC/S4 | Foreign key definitions |
| DD12L | ECC/S4 | Secondary indexes |
| DD20L | ECC/S4 | Matchcode objects |
| DD25L | ECC/S4 | Views |
| DD27S | ECC/S4 | View fields |
| DD28S | ECC/S4 | View join conditions |
| DD40L | ECC/S4 | Table types |
| DDLS | S4 | CDS view definitions (S/4HANA specific) |

### Client / Company / Country
| Table | System | Description |
|---|---|---|
| T000 | ECC/S4 | Clients |
| T001 | ECC/S4 | Company Codes |
| T005 | ECC/S4 | Countries |
| T005S | ECC/S4 | Country Regions |
| T005T | ECC/S4 | Country Texts |
| T002 | ECC/S4 | Language Keys |
| T002T | ECC/S4 | Language Texts |

### Currency
| Table | System | Description |
|---|---|---|
| TCURC | ECC/S4 | Currency Codes |
| TCURT | ECC/S4 | Currency Code Names |
| TCURR | ECC/S4 | Exchange Rates (DAILY RATES) |
| TCURV | ECC/S4 | Exchange Rate Types |
| TCURX | ECC/S4 | Currency Decimal Places |
| TCURF | ECC/S4 | Exchange Rate Factor |

### Unit of Measure
| Table | System | Description |
|---|---|---|
| T006 | ECC/S4 | Units of Measure |
| T006A | ECC/S4 | Language-Dependent UoM Texts |
| T006D | ECC/S4 | UoM Dimensions |

### Calendar
| Table | System | Description |
|---|---|---|
| TFACS | ECC/S4 | Factory Calendar (Monthly Data) |
| THOC | ECC/S4 | Holiday Calendar Definitions |
| THOCT | ECC/S4 | Holiday Calendar Texts |
| THOL | ECC/S4 | Holiday Definitions |
| THOLT | ECC/S4 | Holiday Descriptions |

### Number Range
| Table | System | Description |
|---|---|---|
| NRIV | ECC/S4 | Number Range Intervals (CRITICAL — all doc numbering) |
| TNRO | ECC/S4 | Number range object definitions |
| TNROT | ECC/S4 | Number range object texts |

### Repository / Programs
| Table | System | Description |
|---|---|---|
| TSTC | ECC/S4 | Transaction Codes |
| TSTCT | ECC/S4 | Transaction Code Texts |
| TFDIR | ECC/S4 | Function Modules |
| TRDIR | ECC/S4 | Programs (ABAP programs) |
| TADIR | ECC/S4 | Repository Objects (all Z/Y objects) |
| TDEVC | ECC/S4 | Packages (Development Classes) |
| REPOSRC | ECC/S4 | Program Source Code |
| DOKIL | ECC/S4 | Documentation Index |
| DOKTL | ECC/S4 | Documentation Texts |

### IDoc / ALE
| Table | System | Description |
|---|---|---|
| EDIDC | ECC/S4 | IDoc Control Record |
| EDIDD | ECC/S4 | IDoc Data Segments |
| EDIDS | ECC/S4 | IDoc Status Record |
| EDP12 | ECC/S4 | Partner Profile Outbound |
| EDP13 | ECC/S4 | Partner Profile Inbound |
| EDPAR | ECC/S4 | Partner Profile |
| EDMSG | ECC/S4 | Message Types |
| EDIMSG | ECC/S4 | IDoc Messages |
| TBD05 | ECC/S4 | Filter object types |

### User / Authorization
| Table | System | Description |
|---|---|---|
| USR01 | ECC/S4 | User Master (runtime data) |
| USR02 | ECC/S4 | User Logon Data |
| USR04 | ECC/S4 | User Authorizations |
| USR21 | ECC/S4 | User → Address Mapping |
| ADRP | ECC/S4 | Persons |
| ADRC | ECC/S4 | Addresses |
| AGR_DEFINE | ECC/S4 | Role Definition |
| AGR_USERS | ECC/S4 | Role-User Assignment |
| AGR_TCODES | ECC/S4 | Role-TCode Assignment |

### Output / Messages
| Table | System | Description |
|---|---|---|
| NAST | ECC/S4 | Output Control Table (condition records) |
| TNAPR | ECC/S4 | Output Processing Programs |

### Change Documents (Audit)
| Table | System | Description |
|---|---|---|
| CDHDR | ECC/S4 | Change Document Header |
| CDPOS | ECC/S4 | Change Document Items (old/new values) |

### Application Log
| Table | System | Description |
|---|---|---|
| BALHDR | ECC/S4 | App Log Header |
| BALM | ECC/S4 | App Log Messages |

### Workflow
| Table | System | Description |
|---|---|---|
| SWWWIHEAD | ECC/S4 | Work Item Header |
| SWPNODELOG | ECC/S4 | Workflow Log |
| SWEL | ECC/S4 | Event Log |

### Batch Input
| Table | System | Description |
|---|---|---|
| APQI | ECC/S4 | Batch Input Session Directory |
| APQD | ECC/S4 | Batch Input Data |

### Archiving
| Table | System | Description |
|---|---|---|
| ARCH_IDX | ECC/S4 | Archive Index |
| ARCH_USR | ECC/S4 | Archive User |

### S/4HANA Specific
| Table | System | Description |
|---|---|---|
| ACDOCA | S4 | Universal Journal — shared across FI/CO/AA |
| I_* CDS views | S4 | Interface CDS views (virtual data model) |
| DDLS | S4 | CDS definition repository |

