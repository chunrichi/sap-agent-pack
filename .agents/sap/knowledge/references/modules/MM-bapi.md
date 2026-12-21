# MM BAPI / 函数模块参考

> 由参考仓库的 MM bapi.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 核心 BAPI
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_PO_CREATE1 | ECC/S4 | Create Purchase Order | Create PO with header (POHEADER), items (POITEM), account assignment (POACCOUNT), schedule lines (POSCHEDULE) |
| BAPI_PO_CHANGE | ECC/S4 | Change Purchase Order | Modify existing PO fields, update quantities/dates |
| BAPI_PO_GETDETAIL1 | ECC/S4 | Get PO Detail | Read PO header, items, schedule lines, account assignment |
| BAPI_PR_CREATE | ECC/S4 | Create Purchase Requisition | Create PR with PRHEADER and PRITEM structures |
| BAPI_PR_CHANGE | ECC/S4 | Change Purchase Requisition | Modify existing PR |
| BAPI_GOODSMVT_CREATE | ECC/S4 | Create Goods Movement | Post goods receipt (mvt 101), goods issue (mvt 201), transfer posting (mvt 301) |
| BAPI_GOODSMVT_CANCEL | ECC/S4 | Cancel Goods Movement | Reverse/cancel a goods movement document |
| BAPI_MATERIAL_SAVEDATA | ECC/S4 | Create/Change Material Master | Create or extend material master with various org-level views |
| BAPI_MATERIAL_GET_DETAIL | ECC/S4 | Get Material Detail | Read material master data for specified views |
| BAPI_MATERIAL_GETLIST | ECC/S4 | Get Material List | Retrieve list of materials by search criteria |

### Vendor BAPIs (ECC Only)
> S/4HANA Business Partner API ( )
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_VENDOR_CREATE | ECC | Create Vendor | Create vendor master record (general + company code + purchasing). S/4HANA: Use BP APIs |
| BAPI_VENDOR_CHANGE | ECC | Change Vendor | Modify vendor master data. S/4HANA: Use BP APIs |
| BAPI_VENDOR_GETDETAIL | ECC | Get Vendor Detail | Read vendor master including purchasing data. S/4HANA: Use BP APIs |

### Business Partner BAPIs (S/4HANA)
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| VMD_EI_API=>MAINTAIN_BAPI | S4 | Maintain Vendor via BP | Create/change vendor as Business Partner with CVI (Customer-Vendor Integration) |
| CVI_EI_INBOUND_MAIN | S4 | CVI Inbound Processing | Mass create/update Business Partners with vendor/customer roles |
| BAPI_BUPA_CREATE_FROM_DATA | S4 | Create Business Partner | Create BP master record (general data + roles) |
| BAPI_BUPA_CHANGE_FROM_DATA | S4 | Change Business Partner | Modify BP master data |

### Invoice BAPIs
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| BAPI_INCOMINGINVOICE_CREATE | ECC/S4 | Create Incoming Invoice | Post vendor invoice (MIRO equivalent) |
| BAPI_INCOMINGINVOICE_CANCEL | ECC/S4 | Cancel Incoming Invoice | Cancel/reverse posted invoice |
| BAPI_INCOMINGINVOICE_GETDETAIL | ECC/S4 | Get Invoice Detail | Read invoice header and item details |

### 工具 FM
| BAPI / FM | 系统 | 说明 | 用途 |
|---|---|---|---|
| MB_CREATE_GOODS_MOVEMENT | ECC/S4 | Create Goods Movement (Internal) | Low-level goods movement posting used by MIGO |
| MATERIAL_READ | ECC/S4 | Read Material (Internal) | Fast internal read of material master tables (MARA, MARC, MARD) |
| ME_CHECK_PO_INTERFACE | ECC/S4 | Check PO Interface | Validate PO data before creation |
| BAPI_REQUISITION_GETINFO | ECC/S4 | Get Requisition Info | Read PR details including release status |
| BAPI_STOCKACCOUNTVALUATION | ECC/S4 | Stock Account Valuation | Calculate stock value for accounting |
| MD_REORDER_POINT_PLANNING | ECC/S4 | Reorder Point Planning | Trigger MRP reorder point logic for material |

