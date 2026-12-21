# PM 工厂维护 — 增强与扩展参考

> 本页由参考仓库的模块增强清单整理（MIT 来源，已去除韩文对照并统一为中文表头）；说明列保留英文原文，便于按 BAdI / Exit 名称检索。
> 仅为离线参考：BAdI/Exit 的可用性、接口签名、Enhancement Spot、Append 结构与系统适用性必须以目标 SAP 版本在 SE18/SE19、SMOD/CMOD、SE11/SE24 中核实；不代表系统已启用或项目已采用。

- 模块：PM · 工厂维护
- 共 36 行参考，4 个增强类别。
- 返回检索摘要：sap-consult（知识条目 PM-ENHANCEMENTS-01）。

## 经典客户出口（CMOD/SMOD）（10 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| IWO10001 – IWO10033 | ECC/S4 | Maintenance order | Order processing |
| IWOC0001 – IWOC0004 | ECC/S4 | Notification | Notification processing |
| ICA10001 | ECC/S4 | Structure list | Structure list display |
| IMRC0001 – IMRC0007 | ECC/S4 | Measurement document | Measurement processing |
| ITOB0001 | ECC/S4 | Technical object | Tech object processing |
| IEQM0001 – IEQM0004 | ECC/S4 | Equipment | Equipment master |
| IEQM_SERNO_CHECK | ECC/S4 | Serial number | Serial number checks |
| ISAX0001 – ISAX0005 | ECC/S4 | Service notification | Service notification |
| IWP1 | ECC/S4 | Maintenance plan | Maintenance plan |
| QQMA0001 – QQMA0030 | ECC/S4 | Notification (shared with QM) | Notification enhancements |

## BAdI（16 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| WORKORDER_UPDATE | ECC/S4 | Maintenance order (shared with PP) | Order create/change |
| WORKORDER_STATUS | ECC/S4 | Status changes | Status-driven logic |
| WORKORDER_GOODSMVT | ECC/S4 | Order goods movements | GR/GI on orders |
| NOTIF_EVENT_HANDLER | ECC/S4 | Notification (shared with QM) | Notification events |
| NOTIF_AUTH_CHECK_BADI | ECC/S4 | Authorization | Notification authorization |
| EQUIPMENT_MODIFY | ECC/S4 | Equipment master | Equipment change |
| EQUIPMENT_UPDATE | ECC/S4 | Equipment update | Equipment update logic |
| FUNCL_MODIFY | ECC/S4 | Functional location | FL change |
| FUNCL_UPDATE | ECC/S4 | FL update | FL update logic |
| PM_SCHED_MPLAN | ECC/S4 | Maintenance plan scheduling | Plan scheduling |
| MAINTENANCE_PLAN_BADI | ECC/S4 | Maintenance plan | Plan customization |
| PARTNER_DETERMINATION_PM | ECC/S4 | Partner determination | Partner logic |
| CO_CONF_UPDATE | ECC/S4 | Confirmation | Confirmation update |
| STATUS_CHECK | ECC/S4 | Status management | Status validation |
| BADI_EAM_OBJECT_NETWORK | ECC/S4 | Object network | Object relationships |
| BADI_EAM_PM_COMPL | ECC/S4 | Completion confirmation | Completion logic |

## Enhancement Spot（增强点）（2 项）

| 名称 | 系统 | 说明 | 用途 |
|---|---|---|---|
| ES_EAM_NOTIF | ECC/S4 | EAM notification framework | Notification enhancements |
| ES_EAM_ORDER | ECC/S4 | EAM order framework | Order enhancements |

## 自定义字段 / Append 结构（8 项）

| Include | 表 | 说明 |
|---|---|---|
| CI_AUFK | AUFK | Order master header |
| CI_AFIH | AFIH | Maintenance order header |
| CI_AFVC | AFVC | Order operation |
| CI_QMEL | QMEL | Notification header |
| CI_QMIH | QMIH | Maintenance notification |
| CI_EQUI | EQUI | Equipment master |
| CI_ITOB | ITOB | Technical object |
| CI_IFLOT | IFLOT | Functional location |

