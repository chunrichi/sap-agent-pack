# 证据与运行记录

## 存在哪里

- 每次脚本执行创建一个运行目录：`.sap-workbench/runs/<run-id>/`。默认不提交（`.sap-workbench/.gitignore` 排除 `runs/`、`local/`、`cache/`）。
- `run.json`：运行 ID、技能、阶段、触发方式、状态（`running` / `completed` / `failed`）、开始/完成时间、输入摘要、结果摘要、输出路径、警告。
- `evidence.jsonl`：追加式事件，每行包含时间、runId、skill、type、status、detail。

## 状态用词

| 状态 | 含义 |
|---|---|
| `observed` | 系统实际返回、命令实际成功且已读回的事实 |
| `inferred` | 根据模板/规则推断，需要人工确认 |
| `unverified` | 尚未核实或缺少证据 |
| `unavailable` | 能力缺失或被拒绝，无法读取/执行 |

## 报告要求

- 脚本输出的 JSON 是本次动作的事实依据；`ok: true` 表示脚本动作完成并写出产物。
- 模板生成的任务、日期、负责人是计划基线（`inferred` 性质），不是实际执行结果；看板显示的里程碑“计划中”不能描述成“已通过”。
- 没有 SAP 能力时，`sap-setup` 报告明确写“不可用”，不得写成 SAP 没有数据。
- 警告（例如 WBS 叶子任务未分配负责人、团队缺少 PM/PMO）必须转告用户，不能只报成功。
- 产物文件（模型、HTML）是查看/复核入口；仓库或 tmp 中保存的运行日志可用于二次核对。
