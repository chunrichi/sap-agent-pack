# 数据、只读与证据边界政策

本目录汇总项目的数据边界政策摘要，权威原文见 `.agents/sap/agent/AGENT.md`、`.agents/sap/protocol/{routing,evidence,confirmations}.md` 与 `AGENTS.md`。

- 默认离线只读；不连接 SAP、不收凭据；`--apply` / `--execute` 写入请求以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，不写产物、不建 run。
- 所有结论来自显式快照和确定性规则；快照必须标注 `meta.synthetic`；未读取/未验证/未提供不得按 0、通过或就绪处理。
- 区分 observed / inferred / unverified / unavailable；启发式与静态关系不得描述成运行时实测或业务结论。
- 不把真实客户数据、真实 SAP 导出、个人敏感信息、凭据或本地工作区路径写入公开仓库；仅提交合成夹具与脱敏总结。
- 报告须结论先行、证据可追溯、边界公开；拓扑/图/表来自快照或确定性计算。

相关索引 `CROSS-POLICIES-01`。
