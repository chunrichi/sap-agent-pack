---
name: role-matrix
description: 基于团队角色、用户分配与授权对象的设计快照做只读评审：生成角色 × T-code 权限矩阵（F/C/D）、用户分配与授权对象清单，按 T-code 集合规则检查角色内与用户级 SoD 冲突线索，输出红/关注/通过结论与自包含中文 HTML、Markdown、JSON 报告。用于“做角色权限矩阵 / 检查角色 SoD / 职责分离设计评审 / 看用户授权是否越权 / 评审权限设计快照”。当前 v0.7.0 只读消费设计或导出的角色快照，不连接 SAP、不读取 SU53、不创建或修改 PFCG 角色，不代表真实 SAP 权限已核实或正式审计结论。
---

# 角色与授权矩阵只读设计评审（v0.7.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能只读角色/授权设计快照并写本地报告与证据，不连接 SAP、不读取或写入 PFCG、不执行任何授权变更。

## 何时使用

- 团队已有角色、用户分配、授权对象或 SoD 规则的设计/导出快照，需要一份角色 × T-code 权限矩阵与职责分离（SoD）线索清单。
- 需要明确区分角色内冲突与用户跨角色合并后的冲突，并列出空角色、未分配角色、无角色用户、重复 T-code 等数据质量问题。
- 不用于：从 SAP 实时同步角色/用户/权限、读取 SU53、创建或修改 PFCG 角色、分配或撤销用户权限、审批授权变更、正式审计结论、字段级/组织级别真实授权核实。

## 前置与输入

- 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 与 `artifactsDir`）；不需要 `project-dashboard` 模型，不依赖 SAP 实时能力或任何能力绑定。
- 必须显式提供 `--snapshot <roles.json>`：快照由用户/团队提供（角色设计或导出的只读 JSON），不是从 SAP 实时读取的权限证明。仅可包含用户 ID 与角色 ID，**不得包含姓名、邮箱、手机号、凭据等个人敏感数据**。
- 脚本从已初始化项目根目录加载 `project.yaml`，只读输入快照并写 `artifactsDir/roles/` 下报告与 `.sap-workbench/runs/` 证据；不修改输入快照。

## 输入快照结构（`schemaVersion: 1`）

顶层：`schemaVersion: 1`、`meta`、`roles`、`users` 或 `assignments`（别名）、`authorizationObjects?`、`sodRules?`。本技能只支持 `schemaVersion: 1`。

- **`meta`**：`id`（2–64 位字母/数字/点/下划线/连字符，以字母或数字开头；产物目录与默认报告 id）、`synthetic`（**必须显式 true 或 false**；true 时报告显示合成样例横幅）、`capturedAt?`、`source?`（提供时为非空字符串）、`system?`（字符串或对象）、`asOf?`（有效 YYYY-MM-DD，仅记录）。
- **`roles[]`**（非空数组，`id` 唯一）：`{ id, name, type: 'business' | 'technical', owner?, description?, tcodes: [{ code, level: 'F' | 'C' | 'D', note? }] }`。`tcodes` 必须为数组，可为空数组（空角色记警告）。T-code 比较前去除首尾空白并转大写。`level` 是快照设计标签：`F` 完全、`C` 更改、`D` 显示，**不等同于 SAP 实际授权值**。
- **`users[]` 或 `assignments[]`**（同一字段的两种写法，必须提供其一且只能提供一种）：`{ userId, roleIds: [...] }`。`roleIds` 必须为数组，可为空数组（→ `USER_WITHOUT_ROLES` 警告）；引用不存在的角色直接拒绝；重复引用去重并记警告。`userId` 不得重复。
- **`authorizationObjects?[]`**：`{ id, roleId, object, field, value? }`。`id` 唯一，`roleId` 必须存在，`value` 可为字符串/数字/布尔值。仅作为设计线索展示，不校验真实 SAP 授权对象或字段值是否存在。
- **`sodRules?[]`**：`{ id, title?, description?, severity: 'high' | 'medium' | 'low', sideA: [T-code...], sideB: [T-code...] }`。`id` 唯一；`title`/`description` 至少一个非空；`sideA`、`sideB` 必须均为非空数组，且同一 T-code（转大写后）不得同时出现在两侧，否则拒绝快照。规则由团队提供，不是 SAP 标准 SoD 规则库。
- 所有 `id`/`userId`/`roleId` 按去除首尾空白后的文本区分大小写；不允许控制字符，最长 64 字符（role 名称、说明等展示文本不在此限）。

示例（合成样例）：

```json
{"schemaVersion":1,"meta":{"id":"ROLE-DESIGN-01","synthetic":true,"capturedAt":"2027-01-10T09:00:00+08:00","source":"角色设计评审工作底稿（合成样例）","system":{"sid":"QAS","client":"100"},"asOf":"2027-01-10"},"roles":[{"id":"Z_MM_BUYER","name":"采购执行","type":"business","owner":"采购流程组","tcodes":[{"code":"ME21N","level":"C","note":"创建采购订单"},{"code":"MIGO","level":"C","note":"收货"}]},{"id":"Z_MM_AP_CLERK","name":"发票校验","type":"business","tcodes":[{"code":"MIRO","level":"C","note":"发票校验"}]}],"users":[{"userId":"DEV_USER_A","roleIds":["Z_MM_BUYER","Z_MM_AP_CLERK"]},{"userId":"DEV_USER_B","roleIds":["Z_MM_AP_CLERK"]}],"authorizationObjects":[{"id":"AO-001","roleId":"Z_MM_BUYER","object":"S_TCODE","field":"TCD","value":"ME21N"}],"sodRules":[{"id":"SOD-PO-GR","title":"采购下单与收货职责分离","description":"同一主体不应同时创建采购订单与执行收货","severity":"high","sideA":["ME21N"],"sideB":["MIGO"]},{"id":"SOD-PO-INV","title":"采购收货与发票校验职责分离","severity":"medium","sideA":["MIGO"],"sideB":["MIRO"]}]}
```

## 执行

```bash
node .agents/skills/role-matrix/scripts/role-matrix.mjs --snapshot <roles.json>
# 可选：--id <id> 覆盖产物/报告 id（默认 meta.id）；项目不在当前目录：--root <dir>
```

- `--id` 与 `meta.id` 均须匹配 `^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$`，防止路径穿越；不提供 `--id` 时报告 id 取 `meta.id`。`--id` 不改变快照身份（`report.snapshot.id` 仍为 `meta.id`）。
- 读取 stdout JSON 摘要与 `htmlPath` 指向的报告；产物路径为项目内 `sap-artifacts/roles/<id>/<id>-role-matrix-zh-CN.{html,md,json}`（`artifactsDir` 可配置）。

## 确定性规则

### 归一化与 SoD 判定

- 同一角色内重复 T-code：按最高设计级别归并（`F > C > D`），备注去重后以“；”拼接，保留首次出现顺序；记 `DUPLICATE_TCODE` 警告。同一用户重复引用同一角色：去重并记 `DUPLICATE_USER_ROLE` 警告。
- 每条规则检查：主体（一个角色或一个用户）的 T-code 集合同时包含 `sideA` 中至少一个 T-code 与 `sideB` 中至少一个 T-code，即记一条 SoD 线索。
  - **角色内冲突**：单个角色自身的 T-code 集合同时含两侧。
  - **用户级冲突**：该用户全部角色的 T-code 并集同时含两侧（经不同角色合并）；同一用户、同一规则只记一条，不因贡献角色数量重复计数。
- 角色内与用户级分别计数；同一角色已有角色内冲突且被分配给用户时，相关用户也会得到用户级冲突。`sodFindings` 按“严重级别（高→中→低）→ 规则输入顺序 → 角色内先于用户级 → 主体输入顺序”稳定排序并编号 `SOD-001`…
- `resultSummary.sod` 提供 `rules / conflicts / high / medium / low / roleLevel / userLevel / rulesWithConflicts`；每个 finding 含 `ruleId, ruleTitle, severity, scope('role'|'user'), subjectId, subjectName, viaRoles, matchedA, matchedB, detail`。

### 总体结论

- 任一 **high** SoD 冲突 → `tone = red`。
- 否则，存在任一 **medium/low** 冲突 **或任意数据警告** → `tone = amber`。
- 未命中任何 SoD 规则且无数据警告（角色非空且全部已分配、存在用户分配、提供至少一条 SoD 规则、无重复/空角色等）→ `tone = green`。
- 未提供 `sodRules`（或为空）会产生 `NO_SOD_RULES` 数据警告，因此**不会**得到 green；未命中规则不代表无 SoD 风险，也不代表已核实真实 SAP 权限或通过正式审计。`resultSummary.reasonCodes` 取值：`HIGH_SOD_CONFLICT`、`MEDIUM_SOD_CONFLICT`、`LOW_SOD_CONFLICT`、`DATA_WARNINGS`。

### 校验错误与数据警告

| 情况 | 处理 |
| --- | --- |
| `meta` 缺失、`meta.synthetic` 非显式布尔、`meta.id` 非法、`meta.asOf` 非法日期、`meta.system` 类型错误、`capturedAt/source` 提供了非字符串 | 拒绝：`INVALID_SNAPSHOT_META`，不写产物 |
| `roles` 为空或非数组、角色 `type` 非 `business/technical`、`level` 非 `F/C/D`、`severity` 非 `high/medium/low`、`tcodes/roleIds/sideA/sideB` 类型错误、`sideA/sideB` 为空、同一 T-code 同时在两侧、规则 `title` 与 `description` 均为空、重复的 role/user/rule/auth id、未知角色引用、缺少 `users`/`assignments` 或两者并存、`authorizationObjects` 引用未知角色 | 拒绝：`INVALID_SNAPSHOT`，不写产物 |
| `EMPTY_ROLE` 空角色（`tcodes: []`）、`DUPLICATE_TCODE` 角色内重复 T-code、`DUPLICATE_USER_ROLE` 用户重复引用角色、`USER_WITHOUT_ROLES` 用户无角色、`UNASSIGNED_ROLE` 角色未被任何用户分配、`NO_USERS` 用户数组为空、`NO_SOD_RULES` 未提供/空 SoD 规则 | 数据警告：写入报告与 `warnings[]`，并使结论为 amber |

校验失败时 stderr 输出 JSON 错误，且不会创建报告目录或新的运行证据。所有报告标签/描述来自中文语言包（`roleMatrix` 顶层键）。

## 产物与证据

- **报告**：`sap-artifacts/roles/<id>/<id>-role-matrix-zh-CN.html`（自包含简体中文离线 HTML，使用通用只读报告壳，含 KPI 卡、合成样例横幅、SoD 冲突表、角色×T-code 矩阵表、用户分配表、授权对象表、规则摘要、角色总览、数据警告与边界说明；移动端可横向滚动宽表）及同目录 `.md`、`.json`。
- **JSON**：含 `kind: "role-matrix"`、`id`、`title`、`verdict`、`tone`、`summary`、`kpis`、`sections`、`notices`、`snapshot`（含 `sha256`、`synthetic`、`asOf`），以及 `resultSummary`、`sodFindings`、`roles`、`users`、`rules`（规则摘要与命中计数）、`authorizationObjects`、`matrix`、`warnings`。Section id：`sodFindings`、`matrix`、`userAssignments`、`authorizationObjects`、`rules`、`roles`、`warnings`；矩阵列为“角色 | 类型 | T-code | 级别 | 说明”。
- **证据**：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`。记录 `snapshot-read`（`observed`，快照 SHA-256、合成标记、字节数）、`sod-checked`（`inferred`，规则/冲突/警告计数）、`role-matrix-rendered`（`observed`，报告 id、结论、tone、摘要）；`inputs` 含 `snapshotId`、`snapshotSha256`、`snapshotSynthetic`，`outputs` 为 3 个产物路径。不修改输入快照。
- **stdout JSON**：`ok`、`skill`、`reportId`、`snapshotId`、`title`、`verdict`、`tone`、`snapshotSynthetic`、`resultSummary`、`sodFindings`、`warnings`（唯一警告码）、`htmlPath`、`markdownPath`、`jsonPath`、`runId`。

## 失败处理与错误码

stderr JSON `{ ok:false, error:{ code, message } }`，退出码 1（内部错误 2）。常见错误码：

- `NOT_INITIALIZED`（项目未初始化 → 先运行 `sap-setup init`）、`INVALID_ARGUMENTS`（未知参数/多余位置参数）、`UNSUPPORTED_LANGUAGE`、`INVALID_ID`（`--id` 非法）、`SNAPSHOT_REQUIRED`（缺少 `--snapshot`）、`SNAPSHOT_NOT_FOUND`、`INVALID_SNAPSHOT_JSON`、`INVALID_SNAPSHOT`、`UNSUPPORTED_SNAPSHOT_VERSION`、`INVALID_SNAPSHOT_META`；项目配置/产物目录错误由工作区模块返回 `INVALID_PROJECT_CONFIG`、`INVALID_ARTIFACTS_DIR`。
- 参数错误或非法输入不会写出产物、不会产生新的运行证据。按 stderr message 修正命令或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制

- **未实现**：从 SAP 实时同步角色/用户/授权、读取 SU53、枚举或修改 PFCG 角色、创建/分配/撤销用户权限、执行授权变更或审批、字段级/组织级别/复合授权与 S_TCODE 真实核实、导入 SAP 标准 SoD 规则库、正式审计结论、非 zh-CN 语言。
- 判定仅基于快照声明的 T-code 集合与团队规则，属于确定性线索匹配；不评估组织级别约束（如公司代码、工厂）、字段值限制、继承角色、用户组或角色参数，不验证 SAP 实际权限。未命中规则不代表无 SoD 风险；结论不得表述为“已通过审计/已核实真实权限”。
- 交付回复用中文：先给 tone/verdict 与关键计数（角色、用户、T-code、SoD 高/中/低、角色内/用户级、数据警告），再列冲突要点（规则、主体、命中的 A/B 侧 T-code）、数据警告、合成标记、产物路径与 runId；明确未连接 SAP、未修改输入快照、结论仅为只读设计评审线索。
