# SD 事务代码参考

> 由参考仓库的 SD tcodes.md 整理（MIT 来源；去韩文对照、保留英文技术说明与中文表头）。仅为离线参考，未逐项实机核实；事务代码、表、配置路径与 BAPI 可用性须在目标 SAP 版本 / 目标系统确认。

### 主数据
| 事务代码 | 系统 | 说明 |
|---|---|---|
| XD01 | ECC | Create Customer (Centrally) |
| XD02 | ECC | Change Customer (Centrally) |
| XD03 | ECC | Display Customer (Centrally) |
| VD01 | ECC | Create Customer (Sales Area) |
| VD02 | ECC | Change Customer (Sales Area) |
| VD03 | ECC | Display Customer (Sales Area) |
| BP | S4 | Maintain Business Partner |
| VD51 | ECC/S4 | Create Customer-Material Info Record |
| VD52 | ECC/S4 | Change Customer-Material Info Record |
| VK11 | ECC/S4 | Create Condition Record |
| VK12 | ECC/S4 | Change Condition Record |
| VK13 | ECC/S4 | Display Condition Record |

### Sales Order Processing
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VA01 | ECC/S4 | Create Sales Order |
| VA02 | ECC/S4 | Change Sales Order |
| VA03 | ECC/S4 | Display Sales Order |
| VA11 | ECC/S4 | Create Inquiry |
| VA21 | ECC/S4 | Create Quotation |
| VA41 | ECC/S4 | Create Contract |
| VA51 | ECC/S4 | Create Item Proposal |
| VOV8 | ECC/S4 | Define Sales Document Types |
| VOV4 | ECC/S4 | Assign Item Categories |
| VOV6 | ECC/S4 | Define Schedule Line Categories |

### Delivery
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VL01N | ECC/S4 | Create Outbound Delivery |
| VL02N | ECC/S4 | Change Outbound Delivery |
| VL03N | ECC/S4 | Display Outbound Delivery |
| VL10A | ECC/S4 | Create Delivery (Due List) |
| VL10B | ECC/S4 | Create Delivery for Purchase Order |
| VL06O | ECC/S4 | Outbound Delivery Monitor |
| VL60 | ECC/S4 | Delivery Reconciliation |

### 开票
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VF01 | ECC/S4 | Create Billing Document |
| VF02 | ECC/S4 | Change Billing Document |
| VF03 | ECC/S4 | Display Billing Document |
| VF04 | ECC/S4 | Maintain Billing Due List |
| VF11 | ECC/S4 | Cancel Billing Document |
| VFX3 | ECC/S4 | Release Billing Docs for Accounting |

### Configuration
| 事务代码 | 系统 | 说明 |
|---|---|---|
| SPRO | ECC/S4 | SAP Project Reference Object |
| OVX5 | ECC/S4 | Define Sales Organization |
| OVXG | ECC/S4 | Set up Sales Areas |
| OVA8 | ECC/S4 | Automatic Credit Control |
| OVZ2 | ECC/S4 | Availability Check with ATP |
| V/06 | ECC/S4 | Maintain Condition Types |
| V/07 | ECC/S4 | Maintain Access Sequences |
| V/08 | ECC/S4 | Maintain Pricing Procedures |
| OVKK | ECC/S4 | Pricing Procedure Determination |

### 报表
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VA05 | ECC/S4 | List of Sales Orders |
| VF05 | ECC/S4 | List of Billing Documents |
| VL06 | ECC/S4 | Delivery Monitor |
| V.02 | ECC/S4 | Incomplete Orders List |
| VKM1 | ECC/S4 | Blocked Sales Documents (Credit) |
| SD70 | ECC/S4 | SD Statistics Report |
| MCTA | ECC/S4 | SIS: Customer Analysis |
| MCTC | ECC/S4 | SIS: Product Analysis |

### Monitoring
| 事务代码 | 系统 | 说明 |
|---|---|---|
| VKM3 | ECC/S4 | Released Sales Orders |
| VKM5 | ECC/S4 | Blocked Deliveries (Credit) |
| V23 | ECC/S4 | Sales Documents Blocked for Billing |
| VF31 | ECC/S4 | Output from Billing |
| VL71 | ECC/S4 | Output from Deliveries |

