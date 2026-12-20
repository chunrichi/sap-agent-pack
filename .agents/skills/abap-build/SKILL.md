---
name: abap-build
description: 基于显式构建计划快照离线生成 ABAP 源码草稿与变更预览：校验程序/类命名、包与传输请求格式、选择屏幕参数、SELECT、AUTHORITY-CHECK 与有限结构化步骤，按 report/class 模板输出源码草稿、update 模式的 unified diff、验收/测试清单、写入门禁与自包含中文 HTML、Markdown、JSON 报告。用于“生成 ABAP 程序草稿 / 离线构建 ABAP 报表或类 / 预览 ABAP 变更 diff / 规划 ABAP 构建计划”等请求。当前 v0.6.0 仅离线生成，不连接 SAP、不创建/修改/激活/读回对象；传入 --apply 等写入意图会以 WRITE_CAPABILITY_UNAVAILABLE 拒绝；不得声称已创建或已激活，实际 SAP 写入未验证且不可用。
---

# ABAP 离线构建计划与源码草稿（v0.6.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能默认只离线读取显式 `--snapshot` 构建计划，生成本地草稿与写入门禁；不连接 SAP，不创建/修改/激活/读回任何 SAP 对象，不创建、释放或导入传输。

## 何时使用

- 已有显式本地 JSON 构建计划，需要离线生成可审查的 ABAP 源码草稿（report 报表程序或 class 全局类）、更新差异与验收检查清单。
- 需要明确检查“当前环境没有 SAP 写入能力”：把生成结果作为待评审草稿与写入前预览，而不是已执行变更。
- 不用于：在 SAP 中创建/修改/激活/读回对象、释放或导入传输、执行 ATC/SLIN、生成 ALV 网格模板/接口（ZIF_）源码、从业务需求自动补全复杂逻辑、实时读取 SAP 源码或对象目录。

## 强制边界（写入门禁）

- **默认仅离线**：命令只读 `--snapshot` 的本地 JSON，写本地报告、源码草稿、diff 与运行证据；不连接 SAP、不调用任何 SAP 接口、不创建/修改/激活/读回对象、不创建/释放/导入传输。
- **写入意图一律拒绝**：传入 `--apply` 或其他写入意图参数（`--execute`、`--exec`、`--activate`、`--deploy`、`--create`、`--write`、`--commit`、`--publish`、`--release`、`--confirm`、`--yes`、`--force`、`--allow-write`、`--mode apply|execute|write|activate|deploy|create|commit|publish|release`，含 `=value` 写法）时，脚本在参数解析前即以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，**不写任何产物、不建 run**。错误说明：当前没有 SAP 写入连接器/绑定，本环境未授权且不支持 SAP 写入；只支持离线生成与门禁。
- **M3 实机写入闭环未实现**：实机创建/修改/激活/读回需要宿主的真实写入连接器，并在每次写入前展示精确目标/完整源码/差异、取得逐次明确确认、写入后读回真实结果并留存证据；当前基线**只交付安全的离线生成、变更预览与门禁**，实际 SAP 写入未验证且不可用。不得声称对象已创建、已修改、已激活、已读回或可上线即用。
- 生成源码必须经过人工代码审查、目标版本语法检查/ATC、传输释放与写入前明确确认；本技能不执行这些步骤，也不把草稿称为“已激活”或“可直接上线”。

## 前置与输入

1. 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。不需要 project-dashboard 模型或任何 SAP 能力绑定。
2. 必须显式传 `--snapshot <build-plan.json>`。快照由用户/团队整理或宿主工具导出到本地；脚本不访问网络、不读取实时系统、不修改输入快照。
3. `meta.synthetic` 必须显式 `true`（合成样例，报告显示合成声明）或 `false`（真实整理输入）；不得写入凭据、个人敏感信息或不相关业务数据。未知附加字段被忽略。

## 快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`mode`、`template`、`target`、`spec`，可选 `requirements`、`acceptanceCriteria`。字段类型不符、枚举非法或超出上限一律拒绝（`INVALID_SNAPSHOT`），不写产物、不建 run。

### meta

- `id`：必填字符串，2–64 位字母/数字/点/下划线/连字符且以字母或数字开头；用于默认产物目录/文件名。`--id` 只覆盖产物/报告 id，不改变 `snapshot.id`。
- `synthetic`：必填布尔（显式 `true`/`false`）。
- `capturedAt`、`source`：必填非空字符串（≤500 字符，不含控制字符/换行）。
- `system?`：可选非空字符串或对象（如 `{"sid":"DEV","client":"100"}`）。

### mode / template / target

- `mode`：`create-program`（新建）或 `update-program`（更新）；其他值拒绝。
- `template`：`report`（报表程序）或 `class`（全局类）；`alv-report` 等其他模板未实现并拒绝。
- `target.name`：ABAP 标识符转大写后校验。`report` 模板要求 `^[ZY][A-Z0-9_]{1,29}$`（Z/Y 开头，2–30 位）；`class` 模板要求 `^(ZCL|LCL)_[A-Z0-9_]{1,26}---
name: abap-build
description: 基于显式构建计划快照离线生成 ABAP 源码草稿与变更预览：校验程序/类命名、包与传输请求格式、选择屏幕参数、SELECT、AUTHORITY-CHECK 与有限结构化步骤，按 report/class 模板输出源码草稿、update 模式的 unified diff、验收/测试清单、写入门禁与自包含中文 HTML、Markdown、JSON 报告。用于“生成 ABAP 程序草稿 / 离线构建 ABAP 报表或类 / 预览 ABAP 变更 diff / 规划 ABAP 构建计划”等请求。当前 v0.6.0 仅离线生成，不连接 SAP、不创建/修改/激活/读回对象；传入 --apply 等写入意图会以 WRITE_CAPABILITY_UNAVAILABLE 拒绝；不得声称已创建或已激活，实际 SAP 写入未验证且不可用。
---

# ABAP 离线构建计划与源码草稿（v0.6.0）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)、[evidence.md](../../sap/protocol/evidence.md)、[confirmations.md](../../sap/protocol/confirmations.md)。本技能默认只离线读取显式 `--snapshot` 构建计划，生成本地草稿与写入门禁；不连接 SAP，不创建/修改/激活/读回任何 SAP 对象，不创建、释放或导入传输。

## 何时使用

- 已有显式本地 JSON 构建计划，需要离线生成可审查的 ABAP 源码草稿（report 报表程序或 class 全局类）、更新差异与验收检查清单。
- 需要明确检查“当前环境没有 SAP 写入能力”：把生成结果作为待评审草稿与写入前预览，而不是已执行变更。
- 不用于：在 SAP 中创建/修改/激活/读回对象、释放或导入传输、执行 ATC/SLIN、生成 ALV 网格模板/接口（ZIF_）源码、从业务需求自动补全复杂逻辑、实时读取 SAP 源码或对象目录。

## 强制边界（写入门禁）

- **默认仅离线**：命令只读 `--snapshot` 的本地 JSON，写本地报告、源码草稿、diff 与运行证据；不连接 SAP、不调用任何 SAP 接口、不创建/修改/激活/读回对象、不创建/释放/导入传输。
- **写入意图一律拒绝**：传入 `--apply` 或其他写入意图参数（`--execute`、`--exec`、`--activate`、`--deploy`、`--create`、`--write`、`--commit`、`--publish`、`--release`、`--confirm`、`--yes`、`--force`、`--allow-write`、`--mode apply|execute|write|activate|deploy|create|commit|publish|release`，含 `=value` 写法）时，脚本在参数解析前即以退出码 1、错误码 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，**不写任何产物、不建 run**。错误说明：当前没有 SAP 写入连接器/绑定，本环境未授权且不支持 SAP 写入；只支持离线生成与门禁。
- **M3 实机写入闭环未实现**：实机创建/修改/激活/读回需要宿主的真实写入连接器，并在每次写入前展示精确目标/完整源码/差异、取得逐次明确确认、写入后读回真实结果并留存证据；当前基线**只交付安全的离线生成、变更预览与门禁**，实际 SAP 写入未验证且不可用。不得声称对象已创建、已修改、已激活、已读回或可上线即用。
- 生成源码必须经过人工代码审查、目标版本语法检查/ATC、传输释放与写入前明确确认；本技能不执行这些步骤，也不把草稿称为“已激活”或“可直接上线”。

## 前置与输入

1. 项目必须已由 `sap-setup init` 初始化（读取 `.sap-workbench/project.yaml` 与 `artifactsDir`）；项目不在当前目录时用 `--root <dir>`。不需要 project-dashboard 模型或任何 SAP 能力绑定。
2. 必须显式传 `--snapshot <build-plan.json>`。快照由用户/团队整理或宿主工具导出到本地；脚本不访问网络、不读取实时系统、不修改输入快照。
3. `meta.synthetic` 必须显式 `true`（合成样例，报告显示合成声明）或 `false`（真实整理输入）；不得写入凭据、个人敏感信息或不相关业务数据。未知附加字段被忽略。

## 快照结构（`schemaVersion: 1`）

顶层：`schemaVersion`（必须为 1）、`meta`、`mode`、`template`、`target`、`spec`，可选 `requirements`、`acceptanceCriteria`。字段类型不符、枚举非法或超出上限一律拒绝（`INVALID_SNAPSHOT`），不写产物、不建 run。

### meta

- `id`：必填字符串，2–64 位字母/数字/点/下划线/连字符且以字母或数字开头；用于默认产物目录/文件名。`--id` 只覆盖产物/报告 id，不改变 `snapshot.id`。
- `synthetic`：必填布尔（显式 `true`/`false`）。
- `capturedAt`、`source`：必填非空字符串（≤500 字符，不含控制字符/换行）。
- `system?`：可选非空字符串或对象（如 `{"sid":"DEV","client":"100"}`）。

### mode / template / target

- `mode`：`create-program`（新建）或 `update-program`（更新）；其他值拒绝。
- `template`：`report`（报表程序）或 `class`（全局类）；`alv-report` 等其他模板未实现并拒绝。
- `target.name`：ABAP 标识符转大写后校验。`report` 模板要求 `^[ZY][A-Z0-9_]{1,29}$`（Z/Y 开头，2–30 位）；（如 `ZCL_MM_PO_SERVICE`）。`ZIF_` 前缀保留给接口，`class` 模板不接受（请单独实现接口模板）；非自定义命名一律拒绝。
- `target.package`：必填，`$TMP` 本地包或 `^[ZY][A-Z0-9_]{1,29}$` 自定义包（统一转大写）。
- `target.transport?`：请求号格式 `^[A-Z0-9]{3}K\d{6}$`（如 `DEVK900123`）。`$TMP` 不得提供 transport；非 `$TMP` 自定义包必须提供 transport。
- `target.description?`：可选单行文本（≤200 字符）。
- `target.existingSource?`：仅 `update-program` 必填，非空字符串，UTF-8 字节数 ≤ 65536；`create-program` 提供该字段会被拒绝。输入按 LF 规范化并在缺末尾换行时补齐，用于比较与 diff。

### spec

- `purpose`：必填非空单行文本，≤1000 字符；写入源码头部注释。
- `author?`：可选单行文本 ≤100 字符。
- `parameters?[]`：最多 30 项，`name` 唯一（ABAP 标识符，转大写）。`{name, kind?, type?, label?}`：
  - `kind` 默认 `param`，可选 `param` 或 `select-option`。
  - `param`：`type` 为 DDIC/内置类型名（如 `MATNR`、`CHAR10`），省略默认 `CHAR10`；生成 `PARAMETERS <name> TYPE <type>.`。
  - `select-option`：必须提供 `type` 且为 `TABLE-FIELD`（如 `EKKO-EBELN`），生成 `SELECT-OPTIONS <name> FOR <type>.`；**仅 `report` 模板支持**，`class` 模板使用会拒绝。
  - `label?`：可选说明（≤60 字符），显示在报告与源码参数注释中。
- `selects?[]`：最多 20 项，`{fields, from, where?, into}`。`fields` 为 `"*"` 或非空字段数组（字段名或 `TABLE~FIELD`，不得混用 `*`、不得重复，转大写）；`from` 为单表/视图名；`where?` 为单行 ABAP 逻辑表达式（≤500 字符）；`into` 为唯一目标内表名（不得与参数或其他 `into` 重名）。生成 `TABLES:`（report）、`DATA <into> TYPE STANDARD TABLE OF <from> WITH EMPTY KEY.` 与 `SELECT <fields> FROM <from> INTO TABLE <into> [WHERE <where>].`。
- `authorityChecks?[]`：最多 20 项，`{object, field, value}`；`object`/`field` 为标识符，`value` 为表达式（≤100 字符，字面量请自带单引号如 `'03'`）。重复项拒绝。生成 `AUTHORITY-CHECK OBJECT '<object>' ID '<field>' FIELD <value>.` 与 `IF sy-subrc <> 0. ... MESSAGE ... TYPE 'E'. ENDIF.`。
- `steps?[]`：最多 50 项，`kind` 必须为下列五类之一（未知 `kind` 拒绝；完全相同（规范化后）的步骤重复出现也拒绝）：

| kind | 字段 | 生成与限制 |
| --- | --- | --- |
| `write` | `text?`（≤200）、`value?`（表达式 ≤200）、`loop?` | 仅 `report` 模板；`text`/`value` 至少一个。生成 `WRITE: / ...`。提供 `loop`（须等于某个 `selects[].into`）时生成 `LOOP AT <loop> INTO DATA(LS_OUT_<步骤序号>).` + `WRITE: / ...` + `ENDLOOP.`，`value` 此时为行字段路径（如 `EBELN`，生成 `LS_OUT_1-EBELN`）。 |
| `message` | `text`（必填 ≤300）、`type?` | `type` 为 `S/E/W/I`，默认 `S`；生成 `MESSAGE '<text>' TYPE '<type>'.`。 |
| `check` | `condition`（表达式 ≤300）、`message`（必填 ≤300）、`type?` | `type` 为 `E/W`，默认 `E`；生成 `IF <condition>. MESSAGE ... ENDIF.`。 |
| `call` | `function`（必填标识符）、`exporting?[{name,value}]`、`importing?[{name,target}]`、`exceptions?[name]` | 生成 `CALL FUNCTION '<function>'` + `EXPORTING/IMPORTING`（每项 `name = value/target`）+ `EXCEPTIONS`（列出异常 `= 1..n` 并自动追加 `OTHERS = n+1`）与 `IF sy-subrc <> 0. ... TYPE 'E'. ENDIF.`。`exceptions` 不得包含 `OTHERS`、不得重复；`target` 为变量/字段路径。 |
| `comment` | `text`（必填 ≤500，可多行） | 每个物理行生成 `* <line>` 注释；不改变逻辑。 |

- `requirements?[]`、`acceptanceCriteria?[]`：各最多 30 个非空单行字符串（每项 ≤300 字符）；仅展示与验收提示，不参与源码生成。`acceptanceCriteria` 缺失会产生 `NO_ACCEPTANCE_CRITERIA` 警告。
- 自由表达式（`where`、`value`、`condition`、`authorityChecks[].value`）必须为单行字符串；**字符串外**禁止 `.`、`;`、`"`、反引号、反斜杠、`|`（防止注入额外语句/注释/模板），单引号字符串允许（ABAP 内 `'` 写成 `''`）；未闭合字符串拒绝。

### 输入上限与示例

- 生成源码 UTF-8 长度上限 `65536` 字节（超出拒绝 `INVALID_SNAPSHOT`）；`existingSource` 同样上限。步骤数、参数、SELECT、权限检查等受上文各项上限约束。
- 所有 ABAP 标识符转大写；生成器不检查 ABAP 保留字/关键字冲突、DDIC 对象是否存在或字段是否匹配，这些由目标系统语法检查/ATC 与人工审查发现。
- 合成样例（非真实客户数据）：

~~~json
{
  "schemaVersion": 1,
  "meta": {"id": "BLD-2027-01", "synthetic": true, "capturedAt": "2027-01-18T09:00:00+08:00", "source": "合成样例：构建计划评审底稿", "system": {"sid": "DEV", "client": "100"}},
  "mode": "create-program",
  "template": "report",
  "target": {"name": "ZMMR_PO_LIST", "package": "$TMP", "description": "采购订单只读列表草稿"},
  "spec": {
    "purpose": "按采购订单号读取采购订单抬头并输出清单（仅用于构建流程演示）",
    "author": "示例开发",
    "parameters": [
      {"name": "p_ebeln", "label": "采购订单号", "kind": "param", "type": "EBELN"},
      {"name": "s_werks", "label": "工厂", "kind": "select-option", "type": "EKPO-WERKS"}
    ],
    "selects": [{"fields": ["EBELN", "EBELP"], "from": "EKPO", "where": "EBELN = P_EBELN", "into": "GT_DATA"}],
    "authorityChecks": [{"object": "M_BEST_ORDER", "field": "ACTVT", "value": "'03'"}],
    "steps": [
      {"kind": "write", "loop": "GT_DATA", "text": "采购订单行", "value": "EBELN"},
      {"kind": "check", "condition": "GT_DATA IS INITIAL", "message": "未找到采购订单行", "type": "E"}
    ]
  },
  "requirements": ["离线生成可审查的 ABAP 源码草稿"],
  "acceptanceCriteria": ["人工审查通过并完成目标系统 ATC 后才可进入传输流程"]
}
~~~

## 确定性规则

### 标量校验

- `meta` 缺失或类型错误 → `INVALID_SNAPSHOT_META`；其余快照内容/枚举/长度/重复/引用错误 → `INVALID_SNAPSHOT`；顶层非对象或非 JSON → 各自错误码（见下）。所有校验在创建 run 与产物目录之前完成。
- 重复判定：重复参数名、同一 SELECT 内重复字段、重复 `into`、重复权限检查（object+field+value）、完全相同步骤、重复 `export`/`import` 参数名与异常名 → 拒绝。

### update-program（整文件重建 + diff）

- 必须提供 `target.existingSource`。脚本按结构化 `spec` **整文件重建** 新源码（不做局部合并/补丁应用），再与既有源码比较，生成 `unified diff`（`--- a/<object>.abap` / `+++ b/<object>.abap`，3 行上下文，Myers 行级 diff）。
- `target.existingSource` 按 LF 规范化并补齐末尾换行后再比较与计算摘要。重建结果与既有源码完全一致 → 不生成 `.patch` 文件，产生警告 `NO_SOURCE_CHANGE`，`state: "noChange"`。
- 存在差异 → 生成 `<id>-<object>.abap.patch`，并**总是**产生警告 `UPDATE_REBUILDS_SOURCE`：spec 未建模的既有源码内容（注释、手工逻辑等）会被替换或移除，须逐行审查 diff。
- **不可自动更新（拒绝 `UNSAFE_UPDATE_TARGET`，不写产物、不建 run）**：既有源码未找到与目标同名的 `REPORT <name>.` 声明（report）或未同时找到 `CLASS <name> DEFINITION` 与 `CLASS <name> IMPLEMENTATION`（class）；或既有源码含 `INCLUDE` 语句（整文件重建会丢失包含结构）。
- `create-program` 不产生 diff/patch，不读取既有源码。

### 生成源码约定

- 源码头部注释含版本、模式、模板、警示（未创建/修改/激活，不得视为已激活或可上线即用）、对象/包/传输、`purpose`、可选 `author`；不包含时间戳，输出确定性。
- `report`：`REPORT <name>.` → `TABLES:`（去重来源表）→ 参数/选择选项 → `DATA` 声明 → 权限检查 → `SELECT` → 步骤 → 结束注释。
- `class`：`CLASS <name> DEFINITION PUBLIC FINAL CREATE PUBLIC.`，`PUBLIC SECTION.` 中 `METHODS RUN IMPORTING VALUE(<param>) TYPE <type> OPTIONAL ...`（无参数时为 `METHODS RUN.`），随后 `CLASS <name> IMPLEMENTATION.` 的 `METHOD RUN.` 中生成声明/权限检查/SELECT/步骤；无 `TABLES`；不支持 `write` 与 `select-option`。`ZIF_` 接口不在生成范围。
- 生成代码以 ABAP 7.40+ 语法（内联 `DATA(...)`、`WITH EMPTY KEY`）为基线；未在目标系统编译或执行 ATC，不保证可直接编译或满足业务需求。生成器只使用快照声明的用途、参数、表、权限检查、函数调用与注释，不补造业务逻辑。

### 警告码（不阻断离线生成，写入报告与 stdout/warnings）

- `NO_AUTHORITY_CHECKS`：未声明任何 `authorityChecks`。
- `NO_ACCEPTANCE_CRITERIA`：未提供 `acceptanceCriteria`。
- `UPDATE_REBUILDS_SOURCE`：update 模式整文件重建会替换/移除既有代码（有差异时）。
- `NO_SOURCE_CHANGE`：update 模式重建结果与既有源码一致，无 diff、无 patch。

### 状态与结论

- `state`：`offlineBuilt`（已离线生成）或 `noChange`（update 无变化）。
- `tone` 成功时固定为 `amber`：仅表示“离线草稿已生成、未写入 SAP、待人工审查”，不是通过/就绪/安全结论。失败时退出码 1 且无产物。
- `verdict` 按 `state` 与警告数渲染；`reasonCodes` 恒含 `OFFLINE_BUILD_ONLY` 并追加警告码。`resultSummary.write` 恒为 `{intent:false, capability:"unavailable", applied:false}`。

## 执行

~~~bash
node .agents/skills/abap-build/scripts/abap-build.mjs --snapshot <build-plan.json> [--id <id>] [--root <dir>]
~~~

- `--snapshot` 必填（相对项目根目录或绝对路径）；`--id` 可选，2–64 位字母/数字/点/下划线/连字符且以字母或数字开头，用于产物目录与文件名，非法即 `INVALID_ID`；`--root` 指定项目根目录，默认当前目录。`--id` 不改变 `snapshot.id`。
- 成功：退出码 0，stdout 输出 JSON（`ok`、`skill`、`reportId`、`snapshotId`、`mode`、`template`、`state`、`verdict`、`tone`、`snapshotSynthetic`、`warnings`、`object`、`resultSummary`、`write`、`htmlPath`、`markdownPath`、`jsonPath`、`sourcePath`、`patchPath`、`runId`）。
- 失败：退出码 1（已知参数/输入/校验/写入意图错误）或 2（未预期内部错误），stderr 输出 `{"ok":false,"error":{"code","message"}}`；不写产物、不建 run（内部错误除外，如文件写入阶段失败会记录 failed run）。

## 产物与证据

- 目录：`sap-artifacts/builds/abap/<id>/`（`artifactsDir` 可配置）。
  - `<id>-abap-build-zh-CN.html`：自包含简体中文离线报告（复用通用只读报告壳，移动端可用）：KPI、构建范围/对象/包/传输、规格摘要（参数、SELECT、权限检查、步骤）、生成源码（`<pre>` 转义）、update 的 unified diff、需求/验收清单、写入前后必须执行的检查表、警告与风险、写入门禁与未执行写入声明、合成声明（合成快照时）；不把草稿称为已激活/可上线即用。
  - `<id>-abap-build-zh-CN.md`、`<id>-abap-build-zh-CN.json`（规范模型：`kind:"abap-build"`、`snapshot` 含 sha256/合成标记、`build`（含 generatedSource、diff、writeGate）、`spec`、`warnings`、`resultSummary`、`sections`）。
  - `<id>-<object>.abap`：生成的 ABAP 源码草稿（确定性、UTF-8）；`<object>` 为规范化后的 `target.name`。
  - `<id>-<object>.abap.patch`：仅 `update-program` 且存在差异时生成；未变更（`NO_SOURCE_CHANGE`）或新建模式不生成。
- 运行证据：`.sap-workbench/runs/<runId>/run.json` 与 `evidence.jsonl`；记录 `snapshot-read`（observed，快照 SHA-256/合成/字节数）、`write-gate-checked`（observed，写入能力 `unavailable`、未应用）、`build-validated`（inferred，模式/警告/声明计数）、`source-draft-generated`（observed，源码字节/行数/SHA-256/diff 统计）、`abap-build-rendered`（observed，reportId/state/tone）。`inputs` 含 snapshotId、reportId、snapshotSha256、snapshotSynthetic、mode、template；`outputs` 列出全部产物（HTML/JSON/MD/源码/patch），`warnings` 为警告码列表。输入快照不被修改。

## 错误码

| 错误码 | 触发 |
| --- | --- |
| `WRITE_CAPABILITY_UNAVAILABLE` | 传入 `--apply` 等写入意图参数；无写入连接器/绑定，本环境不支持 SAP 写入；不写产物/不建 run |
| `NOT_INITIALIZED` | 项目未初始化（先运行 `sap-setup init`） |
| `UNSUPPORTED_LANGUAGE` | 项目配置语言非 zh-CN/无语言包 |
| `INVALID_ARGUMENTS` | 未知参数、多余位置参数、缺参数值（写入意图参数除外） |
| `SNAPSHOT_REQUIRED` | 缺少 `--snapshot` |
| `INVALID_ID` | `--id` 非法（防路径穿越） |
| `SNAPSHOT_NOT_FOUND` | 快照文件不存在或非普通文件 |
| `INVALID_SNAPSHOT_JSON` | 快照不是有效 JSON |
| `INVALID_SNAPSHOT` | 顶层非对象、mode/template/字段类型/枚举/名称/包/传输/重复/上限/表达式非法、生成源码超长等 |
| `UNSUPPORTED_SNAPSHOT_VERSION` | `schemaVersion` 不为 1 |
| `INVALID_SNAPSHOT_META` | `meta` 缺失、`synthetic` 非显式布尔、`id` 非法、`capturedAt/source` 缺失或非法、`system` 类型错误 |
| `UNSAFE_UPDATE_TARGET` | update 模式既有源码缺少同名声明或含 `INCLUDE`，标记为不可自动更新 |
| `INVALID_PROJECT_CONFIG` / `INVALID_ARTIFACTS_DIR` | 项目配置或产物目录非法（由 workspace 模块返回） |
| `INTERNAL_ERROR` | 未预期内部错误（退出码 2） |

按 stderr 的 message 修正参数或快照后重试一次；不要修改脚本、伪造快照/证据或绕过校验。

## 范围限制（未实现）

- **未实现**：任何 SAP 连接/写入连接器、创建/修改/激活/读回对象、传输创建/释放/导入、ATC/SLIN/语法检查执行、ALV 网格模板、接口（ZIF_）与其他对象类型、复杂业务逻辑自动生成、既有源码局部合并/补丁应用、自动修复、非 zh-CN 语言。
- 生成器是有限结构化模板：不解析 ABAP 语法/数据流，不验证 DDIC 对象/字段/函数模块/授权对象是否真实存在，不保证可编译或满足业务需求；表达式仅做防注入的结构限制。
- 成功生成仅代表离线草稿与门禁产物已写出；`tone=amber`、无警告或 update diff 均不代表已写入、已验证、已激活、已通过 ATC 或可上线。必须由有权限人员在正常变更流程中审查、测试、传输与确认。

## 交付回复

用中文简洁说明：模式/模板/对象/包/传输、生成源码行数与路径、diff 统计（update）、警告码（逐项转告）、`state`/`tone`、产物路径与 runId；明确“仅离线生成，未连接/写入 SAP，未创建/激活对象，实际 SAP 写入未验证且不可用”，并提示必须完成代码审查、ATC、传输释放与写入前明确确认。合成快照须说明“合成样例数据，仅用于功能验证”。若命令因 `WRITE_CAPABILITY_UNAVAILABLE` 被拒绝，明确说明未写任何产物/未建 run。
