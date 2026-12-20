---
name: project-dashboard
description: 创建并查看 SAP 实施项目的基线计划与中文项目看板：按项目类型（实施、S/4 转换、推广、AMS 发布、小型任务）生成团队、工作流、WBS、里程碑、WRICEF、风险与待决事项模型，校验后渲染自包含离线 HTML 项目看板和项目组合页。用于“新建 SAP 项目/初始化项目计划/生成项目看板/项目组合/查看里程碑与团队”。当前 v0.8.0 只做本地基线计划与渲染，不读 SAP 实际数据，不做周报、Q-gate 检查、切换就绪或页面编辑。
---

# SAP 项目计划与看板（v0.8.0，Prepare 基线能力）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)、[routing.md](../../sap/protocol/routing.md)。本技能按 SAP Activate 准备/蓝图起始工作生成**计划基线**；不是实际进度或 SAP 实际数据。

## 何时使用

- 新项目立项/启动后要形成项目计划基线：项目类型、团队、WBS、里程碑、初始 WRICEF 与风险/待决事项。
- 要把一个或多个 SAP 项目汇总成组合概览，用于项目启动确认与后续跟踪。
- 用户要求“项目看板、项目计划、WBS、里程碑、团队、Q-gate 计划（仅列里程碑，不做检查）”。

## 当前版本范围（v0.8.0）

**已实现**：新建项目模型（五种类型模板）、生成中文项目看板与组合页、模型校验、按已有模型重新渲染。

**未实现（不要声称或临时拼造）**：读取 SAP 实际数据（传输/对象/dump/作业）、周报与 Q-gate 证据检查、切换就绪/演练/runbook、页面内编辑与导入导出、修改已有项目模型的结构化命令、中文以外的交付语言、双语伴随版本。遇到这些请求时说明当前版本边界与已有替代（例如本版只能生成基线计划）。

## 第一步：确认环境与项目配置

项目必须已由 `sap-setup` 初始化（存在 `.sap-workbench/project.yaml`）。如果 `init`/`check` 返回 `NOT_INITIALIZED`，先按 `sap-setup` 完成初始化，再继续本技能。

## 第二步：收集项目输入

从用户请求或用户提供的结构化答案文件（JSON 或 YAML）读取。若用户已给出含完整字段的答案文件，直接使用该文件；否则在提问补齐所需字段后写到 `.sap-workbench/project-answers-<CODE>.json`（不要修改 `.agents/`）。

| 字段 | 必需 | 说明 |
|---|---|---|
| `code` | 否 | 项目代码；省略时用项目配置 `project.code`。2–30 位字母/数字/`_`/`-` |
| `name` | 否 | 项目名称；省略时用项目配置 `project.name`，不可为空 |
| `type` | **是** | `implementation`（实施）、`conversion`（S/4 转换）、`rollout`（推广）、`ams`（运维发布）、`task`（小型任务） |
| `startDate` | **是** | 项目/计划开始日 `YYYY-MM-DD` |
| `goLiveDate` | **是** | 计划上线/发布日 `YYYY-MM-DD`；不早于开始日 |
| `endDate` | 否 | 计划结束日；默认上线日 + 模板的 Hypercare 天数（`task` 类型等于上线日）。`endDate` 不早于上线日 |
| `system` | 否 | 系统/版本说明（如 `SAP S/4HANA 2023 本地部署`），非 SAP 实时读取 |
| `modules` | 否 | 项目模块代码数组（如 `["MM","SD","FI","CO","WM"]`）；省略用配置 `modules`。至少一个 |
| `team` | 建议 | 成员数组，见下。缺失/不完整会生成警告；不要编造姓名 |
| `wricef` | 否 | 初始 WRICEF 条目数组，可空 |
| `risks` | 否 | 风险数组，可空 |
| `decisions` | 否 | 待决事项数组，可空 |
| `kpis` | 否 | 手动 KPI 数组（本版只展示，不做计算引擎） |

**团队 `team[]`**：`{ "name": "真实/用户提供的姓名", "role": "pm|pmo|lead|module|dev|basis|security|data|test|ocm|business|other", "module": "可选，模块顾问所负责模块", "from": "可选 YYYY-MM-DD，默认项目开始日", "to": "可选结束日", "note": "可选" }`。角色由用户提供或从用户描述明确转换，不猜测职级/角色。

**WRICEF `wricef[]`**：`{ "kind": "R|I|C|E|F|W", "title": "...", "module": "项目已包含的模块", "owner": "可选", "stage": "可选，如 待启动/方案设计", "objects": ["可选对象名"], "due": "可选 YYYY-MM-DD" }`。

**风险 `risks[]`**：`{ "text": "...", "impact": "H|M|L", "owner": "可选", "due": "可选日期", "status": "open|closed（默认 open）" }`。

**待决事项 `decisions[]`**：`{ "text": "...", "owner": "可选", "due": "可选日期", "status": "open|decided（默认 open）", "decidedDate": "可选", "note": "可选" }`。

**KPI `kpis[]`**：`{ "label": "...", "target": "可选", "current": "可选", "unit": "可选", "group": "可选" }`。

只写用户提供或已明确确认的内容；缺 `type`/`startDate`/`goLiveDate` 时先问。用户要求从未提供的团队/风险时，留空并在结果中如实显示警告，不要虚构。

## 第三步：初始化并生成看板

在项目根目录运行：

```bash
node .agents/skills/project-dashboard/scripts/project.mjs init --answers <答案文件>
```

- 脚本选择 `type` 对应的中文模板，结合开始/上线/结束日期生成阶段、任务、负责人匹配（按角色与模块）、里程碑和验收标准；写入项目模型并渲染看板与组合页。
- 成功输出 JSON 包含 `modelPath`、`dashboardPath`、`portfolioPath`、`runId`、`warnings`、`summary`、`asOf`。
- `warnings` 常见：`UNASSIGNED_WBS_OWNER`（模板任务找不到对应角色/模块负责人）、`NO_PM_OR_PMO`、`EMPTY_TEAM`、`NO_WRICEF`、`MILESTONE_WITHOUT_ACTUAL`。必须向用户转述，不得省略。
- 如答案校验失败，脚本返回 `{ "ok": false, "error": { "code", "message" } }`（stderr），修正答案后再运行；不要自行绕过模板/校验。

### 已存在项目的处理

- `PROJECT_EXISTS`：不要覆盖已有模型。若用户只是想重新渲染已有模型/更新页面，运行：

```bash
node .agents/skills/project-dashboard/scripts/project.mjs build --project <CODE>
```

  它只校验模型并重渲染看板与组合页。当前版本 **不提供修改已有模型的命令或页面编辑器**；用户要改变计划内容时说明将在后续阶段提供，不要手改模型或删除项目来“重做”。
- `PROJECT_NOT_FOUND`：先按本技能 `init` 创建。

### 其他有用命令

- 校验已有项目：`node .agents/skills/project-dashboard/scripts/project.mjs check --project <CODE>`（`valid`、`errors`、`warnings`、`summary`）。
- 只重建组合页：`node .agents/skills/project-dashboard/scripts/project.mjs portfolio`。
- 需要与用户指定评估日期不同的情况，可加 `--as-of YYYY-MM-DD`（默认取本机当天）。

## 第四步：读回并回复用户

1. 确认 `dashboardPath` 与 `portfolioPath` 文件存在；必要时读取 `summary` 与 `warnings`（脚本已输出）。
2. 回复包含：
   - 项目代码/名称/类型与时间线；已生成的**模型、看板、组合页**路径；`runId`。
   - 基线状态（健康度/平均完成度/里程碑总数/下一里程碑/团队人数/WRICEF 数/开放风险/待决事项等）。
   - 所有警告（如哪些任务待分配、团队缺 PM/PMO、未录入 WRICEF），以及“计划基线、非实际执行结果”的说明。
   - 下一步建议（例如补齐负责人、确认成员/风险、后续阶段接入实际数据与周报检查等）。
3. 产物语言为简体中文；SAP 对象/模块代码保持原文。

## 失败处理

- 参数/答案错误按 JSON `message` 修正后重试一次；同一错误反复出现就交给用户确认，不自行捏造数据。
- 格式/结构问题（模板缺失、语言包缺失、校验失败）不得通过改脚本或改 `.agents/` 绕过。

## 产物位置

- 项目模型：`<artifactsDir>/projects/<CODE>/<CODE>-project.json`
- 项目看板：`<artifactsDir>/projects/<CODE>/<CODE>-dashboard-zh-CN.html`（自包含、离线、只读）
- 项目组合：`<artifactsDir>/projects/portfolio-zh-CN.html`
- 运行证据：`.sap-workbench/runs/<run-id>/run.json`、`evidence.jsonl`
- 默认 `<artifactsDir>` 为 `sap-artifacts`（来自项目配置，可改）。
