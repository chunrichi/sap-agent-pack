# 通用知识：BAPI / 函数模块

> 由参考仓库 common 资料整理（MIT 来源；去韩文对照、保留英文技术描述）。仅供离线参考，未逐项实机核实；事务代码/表/配置/BAPI 以目标版本为准。

SAP BAPI/FM .
Generic BAPIs/FMs used across all SAP modules.

### IDOC Processing
| BAPI/FM | System | Description |
|---|---|---|
| IDOC_INBOUND_SYNCHRONOUS | ECC/S4 | Synchronous inbound IDoc processing |
| IDOC_INBOUND_ASYNCHRONOUS | ECC/S4 | Asynchronous inbound IDoc |
| IDOC_INBOUND_WRITE_TO_DB | ECC/S4 | Save IDoc to DB |
| IDOC_OUTPUT_CALL_TRIGGER | ECC/S4 | Trigger outbound IDoc |
| MASTER_IDOC_DISTRIBUTE | ECC/S4 | Distribute master data IDoc |
| EDI_DOCUMENT_OPEN_FOR_PROCESS | ECC/S4 | Open IDoc for processing |
| IDOC_STATUS_WRITE_TO_DATABASE | ECC/S4 | Write IDoc status |
| BAPI_IDOC_INPUT1 | ECC/S4 | Generic BAPI for inbound IDoc |
| ALE_MODEL_INFO_GET | ECC/S4 | Get ALE distribution model |

### Number Range
| BAPI/FM | System | Description |
|---|---|---|
| NUMBER_GET_NEXT | ECC/S4 | Get next number from range |
| NUMBER_GET_INFO | ECC/S4 | Get number range info |
| NUMBER_RANGE_UPDATE | ECC/S4 | Update number range |
| NUMBER_RANGE_INTERVAL_LIST | ECC/S4 | List intervals |
| NUMBER_CHECK | ECC/S4 | Check number is valid in range |

### User / Authorization
| BAPI/FM | System | Description |
|---|---|---|
| BAPI_USER_CREATE1 | ECC/S4 | Create SAP user |
| BAPI_USER_CHANGE | ECC/S4 | Change user |
| BAPI_USER_GETLIST | ECC/S4 | List users |
| BAPI_USER_GET_DETAIL | ECC/S4 | Get user details |
| BAPI_USER_LOCK/UNLOCK | ECC/S4 | Lock/unlock user |
| AUTHORITY_CHECK | ECC/S4 | ABAP authority check (statement) |
| AUTH_CHECK_TCODE | ECC/S4 | Check TCode authorization |
| AUTHORITY_CHECK_DATASET | ECC/S4 | Check file access auth |
| SUSR_USER_READ | ECC/S4 | Read user data |

### Currency / Exchange Rate
| BAPI/FM | System | Description |
|---|---|---|
| BAPI_EXCHANGERATE_GETDETAIL | ECC/S4 | Read exchange rate |
| BAPI_EXCHANGERATE_SAVEREPLICA | ECC/S4 | Save rate replica |
| BAPI_EXCHANGERATE_GETLISTRATES | ECC/S4 | List rates |
| BAPI_CURRENCY_CONV_TO_EXTERNAL | ECC/S4 | Convert to display format |
| BAPI_CURRENCY_CONV_TO_INTERNAL | ECC/S4 | Convert to internal format |
| CONVERT_TO_LOCAL_CURRENCY | ECC/S4 | Local currency conversion |
| CONVERT_TO_FOREIGN_CURRENCY | ECC/S4 | Foreign currency conversion |
| READ_EXCHANGE_RATE | ECC/S4 | Read TCURR |

### Country / Language / Units
| BAPI/FM | System | Description |
|---|---|---|
| BAPI_COUNTRY_GETLIST | ECC/S4 | List countries (T005) |
| BAPI_COUNTRY_GETDETAIL | ECC/S4 | Country details |
| BAPI_LANGUAGE_GETLIST | ECC/S4 | List languages |
| BAPI_UNIT_OF_MEASURE_GETLIST | ECC/S4 | List UoM |
| UNIT_CONVERSION_SIMPLE | ECC/S4 | Convert between UoM |
| UNIT_CONVERSION_WITH_FACTOR | ECC/S4 | With conversion factor |

### Calendar
| BAPI/FM | System | Description |
|---|---|---|
| FACTORYDATE_CONVERT_TO_DATE | ECC/S4 | Convert factory date |
| DATE_CONVERT_TO_FACTORYDATE | ECC/S4 | Convert to factory date |
| DATE_COMPUTE_DAY | ECC/S4 | Compute day of week |
| DATE_CHECK_PLAUSIBILITY | ECC/S4 | Validate date |
| FACTORYDATE_GET_NEXT | ECC/S4 | Next factory day |
| HOLIDAY_CHECK_AND_GET_INFO | ECC/S4 | Check if date is holiday |
| BAPI_BUPA_BIRTHDATE_CHANGE | ECC/S4 | (example calendar-related) |

### Transaction Control
| BAPI/FM | System | Description |
|---|---|---|
| BAPI_TRANSACTION_COMMIT | ECC/S4 | Commit SAP LUW (CRITICAL for all BAPIs) |
| BAPI_TRANSACTION_ROLLBACK | ECC/S4 | Rollback work |
| ENQUEUE_* | ECC/S4 | Enqueue objects before modification |
| DEQUEUE_* | ECC/S4 | Release locks |

### Generic Data Access
| BAPI/FM | System | Description |
|---|---|---|
| RFC_READ_TABLE | ECC/S4 | Generic table read via RFC (USE WITH CAUTION — performance) |
| RFC_GET_TABLE_ENTRIES | ECC/S4 | Get table entries |
| DDIF_FIELDINFO_GET | ECC/S4 | Get DDIC field info |
| DDIF_TABL_GET | ECC/S4 | Get table metadata |
| RS_COMPLEX_OBJECT_BUILD | ECC/S4 | Build complex objects |

### Output / Messages
| BAPI/FM | System | Description |
|---|---|---|
| MESSAGE_TEXT_BUILD | ECC/S4 | Build message from ID/Number |
| BAL_LOG_CREATE | ECC/S4 | Application log create |
| BAL_LOG_MSG_ADD | ECC/S4 | Add message to log |
| BAL_DB_SAVE | ECC/S4 | Save app log to DB |
| BAL_DSP_LOG_DISPLAY | ECC/S4 | Display log |

### Workflow
| BAPI/FM | System | Description |
|---|---|---|
| SAP_WAPI_CREATE_EVENT | ECC/S4 | Trigger workflow event |
| SAP_WAPI_WORKITEM_COMPLETE | ECC/S4 | Complete workitem |
| SAP_WAPI_START_WORKFLOW | ECC/S4 | Start workflow |

### S/4HANA Specific
| BAPI/FM/Class | System | Description |
|---|---|---|
| CL_ABAP_CONTEXT_INFO=>GET_USER_TECHNICAL_NAME | S4 | Cloud-compatible user get |
| /UI2/CL_JSON | S4 | JSON parsing |
| CL_HTTP_CLIENT | ECC/S4 | HTTP client |

