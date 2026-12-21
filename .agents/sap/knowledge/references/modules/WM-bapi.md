# WM BAPI / 函数模块参考

> 由参考仓库的 WM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

> ⚠ LE-WM S/4HANA . S/4HANA EWM (Extended Warehouse Management) .
> ⚠ LE-WM is deprecated in S/4HANA. Use EWM (Extended Warehouse Management) instead.

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_WHSE_TO_CREATE_STOCK | ECC | Create Transfer Order for Stock | Create TO for ad-hoc warehouse movement |
| BAPI_WHSE_TO_CREATE_TOREQ | ECC | Create TO from Transfer Requirement | Convert TR to TO for outbound or inbound processing |
| BAPI_WHSE_TO_CONFIRM | ECC | Confirm Transfer Order | Confirm picked/putaway TO to update stock in warehouse |
| BAPI_WHSE_TO_CANCEL | ECC | Cancel Transfer Order | Cancel an open/unconfirmed transfer order |
| BAPI_WHSE_TO_GETDETAIL | ECC | Get Transfer Order Detail | Read TO header and items from LTBK/LTBP |
| BAPI_WHSE_TO_GETLIST | ECC | Get Transfer Order List | List transfer orders by warehouse, date, status |
| BAPI_WHSE_TR_CREATE | ECC | Create Transfer Requirement | Create transfer requirement LTAK/LTAP |
| BAPI_WHSE_TR_GETDETAIL | ECC | Get Transfer Requirement Detail | Read TR from LTAK/LTAP |
| BAPI_WHSE_STORAGEBIN_GETLIST | ECC | Get Storage Bin List | List storage bins by warehouse/storage type |
| BAPI_WHSE_STORAGEBIN_GETDETAIL | ECC | Get Storage Bin Detail | Read bin data from LGPLA |

### Inventory BAPIs (ECC LE-WM)
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_WMINVDOC_CREATE | ECC | Create WM Inventory Document | Create inventory document for physical count |
| BAPI_WMINVDOC_POSTCOUNT | ECC | Post Inventory Count | Post counted quantities against inventory document |
| BAPI_WMINVDOC_POSTDIFFERENCES | ECC | Post Inventory Differences | Post inventory differences after count |

### Quant / Stock BAPIs (ECC LE-WM)
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_WHSE_QUANT_GETLIST | ECC | Get Quant List | Read warehouse stock quants from LGPLA/LQUA |
| BAPI_WHSE_QUANT_GETDETAIL | ECC | Get Quant Detail | Read detailed quant information (LQUA) |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| L_TO_CREATE_TR | ECC | Create TO from TR (Internal) | Internal FM for TR-to-TO conversion |
| L_TO_CONFIRM_ONE_TE | ECC | Confirm Single TO Item | Confirm individual TO item (LT12 equivalent) |
| WAREHOUSE_NUMBER_GET | ECC | Get Warehouse Number | Determine warehouse number for plant/storage location |
| L_STOCK_OVERVIEW_READ | ECC | Read WM Stock Overview | Read WM-level stock by material/warehouse |
| L_BIN_LOCATE | ECC | Locate Storage Bin | Find optimal bin based on putaway strategy |
| WM_MOVE_STOCK | ECC | Move WM Stock | Low-level internal stock movement in warehouse |

### EWM BAPIs (S/4HANA)
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| /SCWM/API_WAREHOUSE_ORDER_CR | S4 | Create Warehouse Order | Create EWM warehouse order |
| /SCWM/API_WAREHOUSE_TASK_CR | S4 | Create Warehouse Task | Create EWM warehouse task (replaces TO) |
| /SCWM/API_STOCK_GETLIST | S4 | Get EWM Stock List | Read stock from EWM storage bins |
| /SCWM/TO_READ_SINGLE | S4 | Read Warehouse Task | Read individual EWM warehouse task |

