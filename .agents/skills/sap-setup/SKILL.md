---
name: sap-setup
description: 初始化或检查 SAP 项目工作区：创建 .sap-workbench 项目配置（默认简体中文、业务国家、行业、模块、产物目录），检查当前宿主实际可见的 SAP 工具与连接器能力，执行只读会话能力探测，记录本机绑定并生成中文能力报告。用于“准备 SAP 环境、初始化项目配置、检查 SAP 连接/能力、记录能力报告、重新检查配置”。不安装 MCP 或连接器，不收取凭据，不写 SAP，不创建项目计划。
---

# SAP 环境就绪与能力绑定（v0.1）

> 先读 [AGENT.md](../../sap/agent/AGENT.md)。本技能工作流，当前只交付本机项目配置与能力检查；不创建连接器配置。

## 何时使用

- 用户要求准备/初始化 SAP 项目工作区、设定交付语言/业务国家/行业/模块/产物目录。
- 用户要求检查当前宿主能否连 SAP、有哪些能力、重新刷新绑定或查看能力报告。

## 当前版本范围

- 只支持 `language: zh-CN`；`companions` 必须为空（双语伴随版本后续提供）。
- 能力注册表当前只有 `sap.session.describe`（只读会话元数据）；其它能力随后续阶段技能加入。
- 没有 SAP 工具时仍然可以初始化并生成“不可用”报告；**不要把不可用写成已连接**。
- 不安装 MCP/连接器、不改宿主配置、不收凭据、不写 SAP。

## 输入

从用户请求或用户给出的结构化文件收集以下字段（JSON 或 YAML 均可）：

| 字段 | 必需 | 规则 |
|---|---|---|
| `projectCode` | 是 | 2–30 位字母/数字/`_`/`-`，以字母或数字开头 |
| `projectName` | 是 | 非空 |
| `language` | 否 | 默认且目前只能为 `zh-CN` |
| `companions` | 否 | 必须为空数组或省略 |
| `businessCountries` | 否 | 大写地区码数组（如 `["CN"]`、`["DE","EU"]`）；不凭语言猜国家，缺失可留空 |
| `industry` | 否 | 行业键或说明；缺失留空 |
| `modules` | 是 | 至少一个模块代码，如 `["MM","SD","FI","CO","WM"]` |
| `artifactsDir` | 否 | 项目内相对目录，默认 `sap-artifacts` |

如果用户已提供输入文件（例如请求中指定了路径），直接使用该文件；否则把收集到的字段写入 `.sap-workbench/setup-answers.json`。缺失的必需字段向用户提问，不要编造。

## 步骤

以下命令都在用户项目根目录运行（不要传 `--root` 除非用户明确要求处理另一个项目）：

### 1. 读取契约与当前状态

运行：

```bash
node .agents/skills/sap-setup/scripts/sap-setup.mjs check
```

- 退出码 0 且 `ok: true`：已有项目配置。若用户只是查看状态或重新检查，继续第 4 步（必要时先按第 3 步修改需要由用户确认的字段；v0.1 的 `init` 不覆盖已有配置）。
- 退出码非 0 且错误码 `NOT_INITIALIZED`：进入第 2 步初始化。
- 其他错误：把错误 JSON 的 `error.code` 与 `message` 告诉用户并停止，不要绕过。

### 2. 初始化项目配置（仅当尚未初始化）

1. 收集并校验上表字段，必要时写入答案文件。
2. 运行：

```bash
node .agents/skills/sap-setup/scripts/sap-setup.mjs init --answers <答案文件>
```

3. 读取 stdout JSON：`ok: true` 时记下 `projectCode`、`configPath`、`runId`。若 `ALREADY_INITIALIZED`，不要重跑覆盖，改运行 `check` 查看现有配置；若字段校验失败，向用户确认修正后重试。

### 3. 只读能力检查与记录

1. 检查**当前会话实际可见的工具定义**里是否有能提供 `sap.session.describe` 的 SAP 工具或连接器。只使用宿主实际展示给你的工具；不要猜测或编造不存在的 MCP 工具名。当前阶段没有内置具体连接器卡片，只有 `connectors/_template.yaml` 格式参考；除非用户明确提供了可用工具并读完其说明，否则不要登记绑定。
2. 只有在确实完成了一次只读探测并得到真实会话结果时，才能把 `sap.session.describe` 标为 `bound`（或 `partial`）并在 `binding` 中给出 `kind`（`host-tool`/`connector-cli`/`file-snapshot`）及实际的 `tool`/`command`/`path` 与结果摘要。否则一律记为：

```json
{
  "status": "unavailable",
  "reason": "当前会话没有发现可提供 SAP 会话信息的工具或连接器"
}
```

3. 把探测记录写到 `.sap-workbench/setup-probe.json`（示例，按实际情况填写）：

```json
{
  "host": "<当前宿主标识，如 opencode 1.19.0；不确定则 unknown>",
  "toolsInspected": true,
  "summary": "当前会话没有可见的 SAP 工具，未进行 SAP 只读探测。",
  "capabilities": {
    "sap.session.describe": {
      "status": "unavailable",
      "reason": "当前会话没有发现可提供 SAP 会话信息的工具或连接器"
    }
  }
}
```

4. 运行：

```bash
node .agents/skills/sap-setup/scripts/sap-setup.mjs record --input .sap-workbench/setup-probe.json
```

   它写入 `.sap-workbench/local/bindings.yaml`、`sap-artifacts/setup/capability-report.json` 与 `capability-report.md`，并记录运行证据。

### 4. 核对并回复用户

- 运行 `check` 或直接读取输出文件，确认配置、`bindings.yaml` 与报告存在。
- 向用户说明：项目配置已在哪、各能力的状态计数（已绑定/部分支持/候选/不可用）、报告路径、运行记录 ID、下一步（例如先在宿主配置 SAP 连接器后再重新运行 `sap-setup` 刷新）。
- 当前没有任何 SAP 工具时，明确说“当前会话未发现可用的 SAP 连接；仅完成本地初始化与能力记录”，不要暗示已连接到 SAP。

## 失败与边界

- 所有失败返回 JSON `{ "ok": false, "error": { "code", "message" } }` 到 stderr；按 `message` 修正输入或报告给用户，不要循环重试同一错误。
- 不要修改 `.agents/`、不要直接手写伪造 `bindings.yaml` 中的 `bound` 状态、不要调用未声明的 SAP 写入工具。
- 不修改已有 `.sap-workbench/project.yaml`；若用户要变更模块/语言等，说明当前 v0.1 配置初始化不覆盖，后续版本再提供设置修订。
