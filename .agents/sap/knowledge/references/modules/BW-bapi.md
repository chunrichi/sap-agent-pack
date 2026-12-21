# BW BAPI / 函数模块参考

> 由参考仓库的 BW bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_IOBJ_GETLIST | ECC/S4 | Get InfoObject List | List all InfoObjects of specified type (characteristic, key figure) |
| BAPI_IOBJ_GETDETAIL | ECC/S4 | Get InfoObject Detail | Read InfoObject properties and attributes |
| BAPI_CUBE_GETLIST | ECC | Get InfoCube List | List InfoCubes. BW/4HANA: InfoCubes deprecated, use ADSO |
| BAPI_CUBE_GETDETAIL | ECC | Get InfoCube Detail | Read InfoCube structure. BW/4HANA: Use ADSO |
| BAPI_ODSO_GETLIST | ECC/S4 | Get DSO List | List DataStore Objects |
| BAPI_ODSO_GETDETAIL | ECC/S4 | Get DSO Detail | Read DSO field structure |
| BAPI_QUERY_GETLIST | ECC/S4 | Get Query List | List BEx queries for InfoProvider |
| BAPI_QUERY_GETDETAIL | ECC/S4 | Get Query Detail | Read query definition, characteristics, key figures |

### 数据加载 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| RSDMD_MASTERDATA_WRITE | ECC/S4 | Write Master Data | Load characteristic master data (attributes, texts, hierarchies) into BW |
| RSDMD_MASTERDATA_READ | ECC/S4 | Read Master Data | Read BW master data for a characteristic |
| RSIODS_WRITE_TO_ODSO | ECC/S4 | Write to DSO | Write records to DataStore Object |
| RSIODS_READ_FROM_ODSO | ECC/S4 | Read from DSO | Read data records from DSO active table |
| RSB_API_IPAK_GET_LIST | ECC/S4 | Get InfoPackage List | List InfoPackages for DataSource |
| RSB_API_IPAK_EXECUTE | ECC/S4 | Execute InfoPackage | Trigger data load for InfoPackage (full or delta) |
| RSPC_API_CHAIN_START | ECC/S4 | Start Process Chain | Programmatically start BW process chain |
| RSPC_API_CHAIN_GET_STATE | ECC/S4 | Get Process Chain State | Read current execution status of process chain |

### 查询
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BICS_PROV_OPEN | ECC/S4 | Open BW Provider (BICS) | Open InfoProvider for data reading via BICS interface |
| BICS_PROV_GET_RESULT_SET | ECC/S4 | Get Query Result Set | Execute query and retrieve result data from BICS |
| BICS_PROV_CLOSE | ECC/S4 | Close BW Provider | Close BICS provider after reading |
| RSBOLAP_READ_DATA | ECC | Read OLAP Data | Older API. BW/4HANA: Use BICS interface |

### 抽取器
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| RSA3_DATASOURCE_TEST | ECC/S4 | Test DataSource Extraction | Simulate data extraction from source system (RSA3 equivalent) |
| RODPS_REPL_ODATA_SRV_CALL | ECC/S4 | Call ODP OData Service | Trigger ODP (Operational Data Provisioning) delta extraction |
| BAPI_MASTERDATA_SEND | ECC/S4 | Send Master Data to BW | Push master data from ERP to BW via ALE/IDoc |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| RSDRI_INFOPROV_READ | ECC/S4 | Read InfoProvider Data | Direct data read from any BW InfoProvider (cube, DSO, CompositeProvider) |
| RSSEM_BPS_WRITE_DATA | ECC | Write BPS Planning Data | BPS deprecated. BW/4HANA: Use BPC or SAC Planning |
| RSZR_GET_OBJECTS | ECC/S4 | Get Query Objects | Read query metadata objects from RSZCOMPDIR |

