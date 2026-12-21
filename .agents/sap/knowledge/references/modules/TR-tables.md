# TR 关键表参考

> 由参考仓库的 TR tables.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据

#### Bank
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| T012 | ECC/S4 | House Banks |  |
| T012K | ECC/S4 | Bank Accounts (classic) | () |
| T028B | ECC/S4 | House Bank Accounts |  |
| TIBAN | ECC/S4 | IBAN Data | IBAN |
| BNKA | ECC/S4 | Bank Master |  |
| FCLM_BAM_AMD | S4 | Bank Account Master (S/4HANA BAM) | (S/4HANA BAM) |
| FCLM_BAM_SIG | S4 | BAM Signatories | BAM |

#### Loan Master
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| VDARL | ECC/S4 | Loan Master |  |
| VDKOPF | ECC/S4 | Loan Data |  |

### 交易数据

#### Financial Transaction
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| VTBFHA | ECC/S4 | Financial Transaction Header |  |
| VTBFHAPO | ECC/S4 | Cash Flows |  |
| VTBBEWO | ECC/S4 | Valuation Data |  |
| VTBFHAZU | ECC/S4 | Transaction Status |  |
| VTBNACHL | ECC/S4 | Payment Request |  |

#### 现金管理
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| FDSR | ECC | Cash Management Memo Records — S/4HANA: replaced by FQM_FLOW | — S/4HANA: FQM_FLOW |
| FDES | ECC | Planning Data — S/4HANA: FQM_FLOW | — S/4HANA: FQM_FLOW |
| FDSB | ECC | Cash Management Source Data |  |
| FQM_FLOW | S4 | One Exposure flow (S/4HANA Cash Management) | One Exposure (S/4HANA ) |
| FQMA | S4 | Cash Management data storage |  |

#### In-House Cash
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| IHC_DB_HEAD | ECC/S4 | IHC Header | IHC |
| IHC_DB_ITEM | ECC/S4 | IHC Items | IHC |
| IHC_ACC | ECC/S4 | IHC Accounts | IHC |

### 配置表
| 表 | 系统 | 说明 |  |
|---|---|---|---|
| T036 | ECC/S4 | Planning Groups |  |
| EWUFI_CMAN | ECC/S4 | Cash Management Settings |  |
| T058A | ECC/S4 | Planning Levels |  |

### S/4HANA Specific

### S/4HANA
- FQM_FLOW, FQMA — One Exposure (replaces FDSR/FDES in S/4HANA Cash Management).
- FCLM_BAM_AMD, FCLM_BAM_SIG — Bank Account Management (BAM) in S/4HANA (replaces classic T012K-based setup).
- FQM_FLOW, FQMA — One Exposure(S/4HANA FDSR/FDES ).
- FCLM_BAM_AMD, FCLM_BAM_SIG — S/4HANA (BAM)( T012K ).
