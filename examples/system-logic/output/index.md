# 采购协同系统 · 全系统逻辑反演（合成演示）

> **部分覆盖，需补证后复核** · 报告 `SL-DEMO-P2P-01` · 快照 `SL-DEMO-P2P-01` · 生成 2026-12-20T17:30:34.942Z · system-logic v0.8.0
>
> **来源：** 合成演示快照：用于展示 SAP Agent Pack 报告结构与阅读效果，不代表任何真实系统、客户或 SAP 官方结论
>
> **系统：** S/4HANA 合成示例系统 · **采集：** 2027-02-01T09:00:00+08:00 · **版本：** demo-1 · **synthetic=true**

> **合成样例**：本报告由合成快照生成，不代表真实系统。

**结论摘要：** 快照（合成样例）包含 24 个节点、35 条关系、5 个入口；已解析入口 4/5，其中有出边可追踪 4 个；入口可达自定义对象 19/23（82.6%），直接证据边 34/35（97.1%）。结论：部分覆盖，需补证后复核；存在 3 项 warning、0 项 blocker 数据缺口。覆盖指标仅代表证据范围，不代表系统质量、业务正确性或上线资格。

## 30 秒看懂

**关键数字**

| 维度 | 数值 | 说明 |
| --- | --- | --- |
| 节点 | 24 | 自定义 23 / 其他 1 |
| 关系 | 35 | 逻辑依赖 22 / 数据 13 |
| 入口 | 5 | 已解析 4 / 可追踪 4 / 未解析 1 |
| 循环 | 1 对象 / 1 包 | 强连通分量 SCC，不是缺陷数 |
| 数据缺口 | 7 | warning 3 / blocker 0 / info 4 |
| 共享核心 | 12 | 被多个入口共同可达；读写语义已知 76.9% |

### 覆盖仪表

| 覆盖指标 | 进度 | 数值 | 分子 / 分母 |
| --- | --- | --- | --- |
| 全节点有边覆盖 | `█████████░` 91.7% | 91.7% | 22 / 24 |
| 自定义节点有边覆盖 | `█████████░` 91.3% | 91.3% | 21 / 23 |
| 直接证据边 | `██████████` 97.1% | 97.1% | 34 / 35 |
| 入口解析率 | `████████░░` 80% | 80% | 4 / 5 |
| 入口有出边率 | `████████░░` 80% | 80% | 4 / 5 |
| 入口可达自定义 | `████████░░` 82.6% | 82.6% | 19 / 23 |
| 数据操作语义已知 | `████████░░` 76.9% | 76.9% | 10 / 13 |

## 关键发现

1. **跨包耦合：ZP2P_ORDER → ZP2P_DATA** — 跨包依赖共 9 对 / 24 条边；最大对象 SCC 3 个对象，最大包循环 2 个包（ZP2P_ORDER、ZP2P_UTIL）。
2. **入口链路：TCODE:ZP2P_ORD · 链长 7 步** — 可追踪入口 4 个；入口可达自定义对象 82.6%（19/23）；1 个入口未解析，需补证。
3. **数据重力 &amp; 共享核心：ZP2P_CONFIG** — 5 个数据存储有访问边；共享核心 12 个，ZCL_P2P_LOG 被 4 个入口可达；读写语义已知 76.9%（10/13），accesses 不当成读或写。

## 阅读路线

| 想先回答什么 | 看哪一节 | 重点产物 |
| --- | --- | --- |
| 系统由哪些对象与包构成 | 02 全系统对象与包 | 节点类型/来源表、包规模 |
| 哪些包耦合/分层最显著 | 03 跨包依赖与架构分层 | 拓扑图、Mermaid、跨包对、分层图 |
| 入口能追到哪些数据/共享核心 | 04 入口链路与代表链、05 数据重力与共享核心 | 漏斗、最长代表链、数据排行 |
| 有哪些循环/枢纽需要核实 | 06 循环与架构信号 | 对象 SCC、包循环、孤立对象 |
| 能信到什么程度、还缺什么 | 01 证据覆盖与口径、07 来源、限制与缺口 | 覆盖仪表、warning/info 缺口、来源 |
| 如何复跑与消费 | 08 复跑与证据边界 | 命令、产物清单、边界 |

## 01 证据覆盖与口径

覆盖指标只表示快照证据范围与可追溯性，不是系统质量、业务正确性或上线准确率分数。

### 覆盖指标

| 覆盖指标 | 进度 | 数值 | 分子 / 分母 |
| --- | --- | --- | --- |
| 全节点有边覆盖 | `█████████░` 91.7% | 91.7% | 22 / 24 |
| 自定义节点有边覆盖 | `█████████░` 91.3% | 91.3% | 21 / 23 |
| 直接证据边 | `██████████` 97.1% | 97.1% | 34 / 35 |
| 入口解析率 | `████████░░` 80% | 80% | 4 / 5 |
| 入口有出边率 | `████████░░` 80% | 80% | 4 / 5 |
| 入口可达自定义 | `████████░░` 82.6% | 82.6% | 19 / 23 |
| 数据操作语义已知 | `████████░░` 76.9% | 76.9% | 10 / 13 |

### 优先补证（warning / blocker）

- **warning · UNRESOLVED_ENTRIES** — 合成示例：1 个入口未解析到对象，不能据此判断其无逻辑。（快照输入）
- **warning · WHERE_USED_TRUNCATED** — 合成示例：部分 where-used 查询达到返回上限，引用计数可能偏低。（快照输入）
- **warning · UNRESOLVED_ENTRIES** — 有 1 / 5 个入口未解析到节点（入口程序为空或不在快照内）；这些入口未纳入链路。（规则推导）

另有 4 项 info 级口径限制，见第 07 节。

<details>
<summary>统计口径、来源与快照说明</summary>

合成演示：8 个自定义包、24 个节点与 5 个入口，覆盖调用、接口实现、读写与访问关系；包含一个人工核实用的对象循环与一个未解析入口。

**范围：** 合成演示范围：自定义 Z* 包中的程序、类、接口、函数组、表、结构与视图；不含标准对象运行时调用。

**来源：** 合成演示快照：用于展示 SAP Agent Pack 报告结构与阅读效果，不代表任何真实系统、客户或 SAP 官方结论

覆盖指标只描述快照证据范围与可追溯性，不是系统质量/业务正确性/上线准确率分数。

</details>

## 02 全系统对象与包

节点 24（自定义 23 / 标准 1 / 外部 0）；关系 35；自定义包 5 个。

### 节点类型与来源

| 类型 | 含义 | 节点数 |
| --- | --- | --- |
| CLAS | 类 | 9 |
| TABL | 数据库表 | 5 |
| PROG | 程序 | 4 |
| INTF | 接口 | 2 |
| STRU | 结构 | 2 |
| FUGR | 函数组 | 1 |
| VIEW | 视图 | 1 |

<details>
<summary>来源口径与范围排除项</summary>

| origin | 含义 | 节点数 |
| --- | --- | --- |
| custom | 自定义范围 | 23 |
| standard | 标准/外部系统对象 | 1 |

包含类型：CLAS、INTF、PROG、FUGR、TABL、STRU、VIEW

明确排除：运行时动态调用；标准对象完整依赖；未扫描的自定义业务对象

</details>

### 自定义包规模 Top 5

| 包 | 对象 | 内部关系 | 跨包出 | 跨包入 | 外部出 | 内聚度 |
| --- | --- | --- | --- | --- | --- | --- |
| ZP2P_DATA | 7 | 1 | 0 | 16 | 0 | 100% |
| ZP2P_UTIL | 6 | 4 | 6 | 3 | 0 | 40% |
| ZP2P_ORDER | 4 | 3 | 7 | 4 | 0 | 30% |
| ZP2P_WEB | 4 | 1 | 5 | 0 | 0 | 16.7% |
| ZP2P_RECEIPT | 2 | 1 | 6 | 1 | 1 | 14.3% |

<details>
<summary>完整包统计表（Top 12）</summary>

| 包 | 对象数 | 内部关系 | 跨包出 | 跨包入 | 外部出 | 内聚度 |
| --- | --- | --- | --- | --- | --- | --- |
| ZP2P_DATA | 7 | 1 | 0 | 16 | 0 | 100% |
| ZP2P_UTIL | 6 | 4 | 6 | 3 | 0 | 40% |
| ZP2P_ORDER | 4 | 3 | 7 | 4 | 0 | 30% |
| ZP2P_WEB | 4 | 1 | 5 | 0 | 0 | 16.7% |
| ZP2P_RECEIPT | 2 | 1 | 6 | 1 | 1 | 14.3% |

</details>

## 03 跨包依赖与架构分层

跨包依赖 9 对 / 24 条跨包边；计算层级 7 层（L0–L6）。

![包级逻辑拓扑](diagrams/system-topology.svg)

### 跨包依赖流程（Top 8 对）

```mermaid
flowchart LR
  P0["ZP2P_ORDER"]
  P1["ZP2P_DATA"]
  P0 -->|"5 条"| P1
  P2["ZP2P_RECEIPT"]
  P2 -->|"5 条"| P1
  P3["ZP2P_UTIL"]
  P3 -->|"5 条"| P1
  P4["ZP2P_WEB"]
  P4 -->|"3 条"| P0
  P0 -->|"2 条"| P3
  P2 -->|"1 条"| P3
  P3 -->|"1 条"| P0
  P4 -->|"1 条"| P1
```

| 从包（依赖方/访问方） | 到包（被依赖/数据） | 关系数 | 关系类型 |
| --- | --- | --- | --- |
| ZP2P_ORDER | ZP2P_DATA | 5 | 读取 2、访问（读写未分） 1、静态引用/使用 1、写入 1 |
| ZP2P_RECEIPT | ZP2P_DATA | 5 | 静态引用/使用 2、写入 2、读取 1 |
| ZP2P_UTIL | ZP2P_DATA | 5 | 访问（读写未分） 2、写入 2、读取 1 |
| ZP2P_WEB | ZP2P_ORDER | 3 | 调用 3 |
| ZP2P_ORDER | ZP2P_UTIL | 2 | 调用 2 |
| ZP2P_RECEIPT | ZP2P_UTIL | 1 | 调用 1 |
| ZP2P_UTIL | ZP2P_ORDER | 1 | 静态引用/使用 1 |
| ZP2P_WEB | ZP2P_DATA | 1 | 静态引用/使用 1 |

<details>
<summary>展开其余 1 对跨包依赖</summary>

| 从包 | 到包 | 关系数 | 关系类型 |
| --- | --- | --- | --- |
| ZP2P_WEB | ZP2P_RECEIPT | 1 | 调用 1 |

</details>

<details>
<summary>包依赖矩阵（前 5 包；行=源包，列=目标包）</summary>

| 从包 \ 到包 | ZP2P_DATA | ZP2P_UTIL | ZP2P_ORDER | ZP2P_WEB | ZP2P_RECEIPT |
| --- | --- | --- | --- | --- | --- |
| ZP2P_DATA | 0 | 0 | 0 | 0 | 0 |
| ZP2P_UTIL | 5 | 0 | 1 | 0 | 0 |
| ZP2P_ORDER | 5 | 2 | 0 | 0 | 0 |
| ZP2P_WEB | 1 | 0 | 3 | 0 | 1 |
| ZP2P_RECEIPT | 5 | 1 | 0 | 0 | 0 |

</details>

### 计算分层

![对象计算分层](diagrams/logic-layers.svg)

| 层级 | 自定义对象数 | 代表对象（按度数） |
| --- | --- | --- |
| L0 | 7 | ZP2P_CONFIG · 数据库表 · ZP2P_DATA；ZP2P_ORDER_S · 结构 · ZP2P_DATA；ZP2P_RECEIPT_LOG · 数据库表 · ZP2P_DATA |
| L1 | 2 | ZP2P_ORDER_LOG · 数据库表 · ZP2P_DATA；ZCL_P2P_RECEIPT_CALC · 类 · ZP2P_RECEIPT |
| L2 | 3 | ZCL_P2P_ORDER_CALC · 类 · ZP2P_ORDER；ZCL_P2P_COMMON · 类 · ZP2P_UTIL；ZCL_P2P_ORDER_VALIDATOR · 类 · ZP2P_ORDER |
| L3 | 2 | ZCL_P2P_LOG · 类 · ZP2P_UTIL；ZCL_P2P_LEGACY_SYNC · 类 · ZP2P_UTIL |
| L4 | 3 | ZCL_P2P_ORDER_API · 类 · ZP2P_ORDER；ZCL_P2P_RECEIPT_SERVICE · 类 · ZP2P_RECEIPT；ZP2P_MIGRATION · 程序 · ZP2P_UTIL |
| L5 | 3 | ZP2P_REPORT · 程序 · ZP2P_WEB；ZP2P_BATCH · 程序 · ZP2P_WEB；ZP2P_SERVICE · 函数组 · ZP2P_WEB |
| L6 | 1 | ZP2P_ENTRY · 程序 · ZP2P_WEB |

已分配自定义对象 21 个；未分配 2 个节点。层级由快照关系图推导，不是 SAP 官方分层或运行时深度。

<details>
<summary>对象枢纽（总度数 Top 12）</summary>

| 对象 | 类型 | 包 | 入度 | 出度 | 总度数 | 入口可达 |
| --- | --- | --- | --- | --- | --- | --- |
| ZCL_P2P_ORDER_API | 类 | ZP2P_ORDER | 3 | 4 | 7 | 3 |
| ZCL_P2P_LOG | 类 | ZP2P_UTIL | 2 | 4 | 6 | 4 |
| ZCL_P2P_ORDER_CALC | 类 | ZP2P_ORDER | 2 | 4 | 6 | 4 |
| ZCL_P2P_RECEIPT_SERVICE | 类 | ZP2P_RECEIPT | 1 | 5 | 6 | 1 |
| ZCL_P2P_COMMON | 类 | ZP2P_UTIL | 3 | 2 | 5 | 4 |
| ZP2P_ORDER_LOG | 数据库表 | ZP2P_DATA | 4 | 1 | 5 | 4 |
| ZCL_P2P_RECEIPT_CALC | 类 | ZP2P_RECEIPT | 1 | 3 | 4 | 1 |
| ZP2P_CONFIG | 数据库表 | ZP2P_DATA | 4 | 0 | 4 | 4 |
| ZP2P_ORDER_S | 结构 | ZP2P_DATA | 4 | 0 | 4 | 4 |
| ZCL_P2P_LEGACY_SYNC | 类 | ZP2P_UTIL | 1 | 2 | 3 | 0 |
| ZCL_P2P_ORDER_VALIDATOR | 类 | ZP2P_ORDER | 1 | 2 | 3 | 4 |
| ZP2P_RECEIPT_LOG | 数据库表 | ZP2P_DATA | 3 | 0 | 3 | 4 |

</details>

## 04 入口链路与代表链

**入口漏斗**：全部 5 → 已解析 4（80%）→ 有出边链 4（80%）；入口可达自定义对象 19 / 23（82.6%）。

```text
入口 5    ████████████████████████ 100%
已解析 4  ███████████████████░░░░░ 80%
有链 4    ███████████████████░░░░░ 80%
```

![入口代表链](diagrams/entry-flow.svg)

### 最长代表链 · TCODE:ZP2P_ORD（7 步）

```mermaid
flowchart LR
  N0["ZP2P_ENTRY · 程序 · ZP2P_WEB"]
  N1["ZP2P_REPORT · 程序 · ZP2P_WEB"]
  N0 -->|"调用"| N1
  N2["ZCL_P2P_ORDER_API · 类 · ZP2P_ORDER"]
  N1 -->|"调用"| N2
  N3["ZCL_P2P_LOG · 类 · ZP2P_UTIL"]
  N2 -->|"调用"| N3
  N4["ZCL_P2P_ORDER_CALC · 类 · ZP2P_ORDER"]
  N3 -->|"静态引用/使用"| N4
  N5["ZP2P_ORDER_LOG · 数据库表 · ZP2P_DATA"]
  N4 -->|"访问（读写未分）"| N5
  N6["ZP2P_ORDER_S · 结构 · ZP2P_DATA"]
  N5 -->|"静态引用/使用"| N6
```

链为快照关系的代表性最长路径，不代表唯一/完整执行路径或运行时调用实测。

### 可追踪入口（4 个）

| 入口 | 链长 | 数据存储 | 可达节点 | 代表端点 |
| --- | --- | --- | --- | --- |
| TCODE:ZP2P_ORD | 7 | 3 | 12 | ZP2P_ENTRY → ZP2P_REPORT → ZCL_P2P_ORDER_API → … |
| JOB:ZP2P_BATCH | 6 | 5 | 14 | ZP2P_BATCH → ZCL_P2P_RECEIPT_SERVICE → ZCL_P2P_LOG → … |
| FUGR:ZP2P_SERVICE | 6 | 3 | 11 | ZP2P_SERVICE → ZCL_P2P_ORDER_API → ZCL_P2P_LOG → … |
| TCODE:ZP2P_REP | 6 | 3 | 11 | ZP2P_REPORT → ZCL_P2P_ORDER_API → ZCL_P2P_LOG → … |

**未解析入口（1）：** TCODE:ZP2P_OLD（合成示例：入口对象不在本次扫描范围（未解析））

<details>
<summary>全部入口清单（5 项）与未解析/无出边说明</summary>

| 入口 | 类型 | 状态 | 目标节点 | 可达自定义 | 数据存储 | 链长 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| JOB:ZP2P_BATCH | 后台作业 | 可追踪 | ZP2P_BATCH | 13 | 5 | 6 | 夜间收货对账批处理 |
| FUGR:ZP2P_SERVICE | 服务 | 可追踪 | ZP2P_SERVICE | 11 | 3 | 6 | 采购协同服务函数组 |
| TCODE:ZP2P_OLD | 事务码 | 未解析 | — | 0 | 0 | 0 | 合成示例：入口对象不在本次扫描范围（未解析） |
| TCODE:ZP2P_ORD | 事务码 | 可追踪 | ZP2P_ENTRY | 12 | 3 | 7 | 采购协同报表入口事务 |
| TCODE:ZP2P_REP | 报表 | 可追踪 | ZP2P_REPORT | 11 | 3 | 6 | 采购订单汇总报表 |

**未解析 / 无出边（1）**：TCODE:ZP2P_OLD（合成示例：入口对象不在本次扫描范围（未解析））

</details>

## 05 数据重力与共享核心

**数据存储被访问 5 个 · 数据边 13 · 共享核心 12 个 · 读写语义已知 76.9%**。只有 accesses 时不区分读/写，不能推断写操作或读占比。

![数据重力](diagrams/data-gravity.svg)

### 数据存储（Top 5）

| 数据存储 | 类型 | 包 | 写 | 读 | 访问未分 | 合计 | 调用方 | 入口覆盖 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ZP2P_CONFIG | 数据库表 | ZP2P_DATA | 0 | 4 | 0 | 4 | 4 | 4 |
| ZP2P_ORDER_LOG | 数据库表 | ZP2P_DATA | 2 | 0 | 2 | 4 | 4 | 4 |
| ZP2P_RECEIPT_LOG | 数据库表 | ZP2P_DATA | 2 | 0 | 1 | 3 | 3 | 4 |
| EKKO | 数据库表 | SAP_STD | 0 | 1 | 0 | 1 | 1 | 1 |
| ZP2P_QUEUE | 数据库表 | ZP2P_DATA | 1 | 0 | 0 | 1 | 1 | 1 |

### 共享核心（≥2 入口可达）

| 共享节点 | 类型 | 包 | 可达入口数 | 入口示例 |
| --- | --- | --- | --- | --- |
| ZCL_P2P_LOG | 类 | ZP2P_UTIL | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZCL_P2P_ORDER_CALC | 类 | ZP2P_ORDER | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZCL_P2P_COMMON | 类 | ZP2P_UTIL | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZP2P_ORDER_LOG | 数据库表 | ZP2P_DATA | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZP2P_CONFIG | 数据库表 | ZP2P_DATA | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZP2P_ORDER_S | 结构 | ZP2P_DATA | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZCL_P2P_ORDER_VALIDATOR | 类 | ZP2P_ORDER | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZP2P_RECEIPT_LOG | 数据库表 | ZP2P_DATA | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZIF_P2P_LOG | 接口 | ZP2P_UTIL | 4 | ENTRY:ZP2P_BATCH、ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |
| ZCL_P2P_ORDER_API | 类 | ZP2P_ORDER | 3 | ENTRY:ZP2P_FUGR、ENTRY:ZP2P_ORD、ENTRY:ZP2P_REP |

<details>
<summary>展开其余共享核心节点</summary>

| 共享节点 | 类型 | 包 | 入口数 |
| --- | --- | --- | --- |
| ZIF_P2P_ORDER | 接口 | ZP2P_ORDER | 3 |
| ZP2P_REPORT | 程序 | ZP2P_WEB | 2 |

</details>

### 写入目标与入口未覆盖对象

| 表/视图 | 包 | 写入 | 读取 | 入口覆盖 |
| --- | --- | --- | --- | --- |
| ZP2P_ORDER_LOG | ZP2P_DATA | 2 | 0 | 4 |
| ZP2P_RECEIPT_LOG | ZP2P_DATA | 2 | 0 | 4 |
| ZP2P_QUEUE | ZP2P_DATA | 1 | 0 | 1 |

共 **4 / 23** 个自定义对象未出现在任何已解析入口的可达闭包。未出现在任何已解析入口可达闭包中的自定义对象；可能是库/后台被调/服务/未扫描关系，不能直接判定未使用。

<details>
<summary>入口未覆盖对象示例（4 个）</summary>

| 对象 | 类型 | 包 |
| --- | --- | --- |
| ZCL_P2P_LEGACY_SYNC | 类 | ZP2P_UTIL |
| ZP2P_OLD_UTIL | 类 | ZP2P_UTIL |
| ZP2P_MIGRATION | 程序 | ZP2P_UTIL |
| ZP2P_ORDER_V | 视图 | ZP2P_DATA |

</details>

## 06 循环与架构信号

对象循环 1 个 SCC、包循环 1 个；孤立节点 2（自定义 2）。循环/高耦合是核实线索，不等于缺陷。

### 对象依赖循环

| 类型 | 大小 | 对象（截断展示） | 包 | 跨包 |
| --- | --- | --- | --- | --- |
| 对象 SCC | 3 | ZCL_P2P_COMMON、ZCL_P2P_ORDER_CALC、ZCL_P2P_ORDER_VALIDATOR | ZP2P_ORDER、ZP2P_UTIL | 是 |

### 包循环

- **包循环 2 个包**：ZP2P_ORDER、ZP2P_UTIL

**架构信号：** 跨包依赖 9 对，最强 ZP2P_ORDER → ZP2P_DATA（5 条）；对象枢纽 ZCL_P2P_ORDER_API（总度数 7）；数据存储被访问 5 个，操作语义已知率 76.9%。

<details>
<summary>孤立对象（2 个；自定义 2）</summary>

孤立只表示快照内没有关系边，不等于未使用。

| 对象 | 类型 | 包 |
| --- | --- | --- |
| ZP2P_OLD_UTIL | 类 | ZP2P_UTIL |
| ZP2P_ORDER_V | 视图 | ZP2P_DATA |

</details>

## 07 来源、限制与缺口

warning 3 项 · blocker 0 项 · info 4 项 · 证据来源 2 项。

### 需处理的 warning / blocker 缺口

- **warning · UNRESOLVED_ENTRIES** — 合成示例：1 个入口未解析到对象，不能据此判断其无逻辑。（快照输入）
- **warning · WHERE_USED_TRUNCATED** — 合成示例：部分 where-used 查询达到返回上限，引用计数可能偏低。（快照输入）
- **warning · UNRESOLVED_ENTRIES** — 有 1 / 5 个入口未解析到节点（入口程序为空或不在快照内）；这些入口未纳入链路。（规则推导）

<details>
<summary>info 级口径限制（4 项）</summary>

- **info · DATA_READ_WRITE_NOT_DISTINGUISHED** — 合成示例：部分数据访问来自 where-used，仅能标为 accesses，未区分读/写。（快照输入）
- **info · STATIC_WHERE_USED_NOT_RUNTIME** — 合成示例：关系来自静态源码/where-used 引用，不等于运行时调用或性能数据。（快照输入）
- **info · ISOLATED_OBJECTS** — 有 2 个自定义对象在快照中没有任何关系边（含自环）；可能是独立 DDIC 对象或尚未采集的关系，不等于未使用。（规则推导）
- **info · ENTRY_REACHABILITY_PARTIAL** — 已解析入口可达 19 / 23 个自定义对象；其余对象未进入入口可达闭包（可能由动态调用、后台/服务或其他未扫描入口进入）。（规则推导）

</details>

<details>
<summary>证据来源（2 项）</summary>

| ID | 标题 | 类型 | 状态 | 路径 | 摘要 |
| --- | --- | --- | --- | --- | --- |
| src-arch | 合成架构导出 | snapshot | provided | demo/architecture.json | 合成对象、调用与接口实现关系（direct） |
| src-where-used | 合成 where-used 导出 | snapshot | provided | demo/where-used.json | 合成引用与表访问关系；部分查询被截断 |

</details>

<details>
<summary>关系类型、置信度与 evidenceRef 分布</summary>

**关系类型**

| kind | 含义 | 边数 |
| --- | --- | --- |
| calls | 调用 | 13 |
| uses | 静态引用/使用 | 7 |
| reads | 读取 | 5 |
| writes | 写入 | 5 |
| accesses | 访问（读写未分） | 3 |
| implements | 实现接口 | 2 |

**置信度**

| confidence | 含义 | 边数 |
| --- | --- | --- |
| direct | 直接证据 | 34 |
| indirect | 间接/推导证据 | 1 |

**evidenceRef Top 2**

| evidenceRef | 边数 |
| --- | --- |
| src-arch | 20 |
| src-where-used | 15 |

</details>

## 08 复跑与证据边界

```bash
node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot <system-scan.json>
# 可选：--id <报告ID> --root <项目根>
```

- **事实（Observed）**：节点、边、入口与 sources 来自显式快照；每条边保留 kind、confidence、evidence 与引用。
- **推导（Derived）**：跨包聚合、SCC 循环、分层、可达闭包、共享核心、数据重力与代表链由边确定性计算；是核实线索，不是缺陷判定。
- **缺口（Gaps）**：未解析入口、无出边、截断、读写未分、未扫描类型、静态引用非运行时等全部披露。

**边界**：本报告不是 SAP 运行时调用跟踪，也不判断业务正确性、性能/安全/合规或上线资格；静态关系可能漏掉动态调用、接口多态、配置驱动与服务/作业/后台/消息入口，标准对象与未扫描包需继续补证。

---
报告生成：2026-12-20T17:30:34.942Z · system-logic v0.8.0 · 报告 `SL-DEMO-P2P-01` · 快照指纹：`73eaa1ba0bacf8b4ace5e30af6c546065cbbc3431a4077ab4aa13331297d9108`

