# 当前架构与阶段边界（v0.2）

## 设计要点

1. **文件包，不是运行时**：可复制到项目 `.agents/` 的技能、协议、语言包、规则与确定性工具库；执行者是宿主自带的单一主 Agent。
2. **同一套技能跨宿主**：`SKILL.md` frontmatter 仅通用 `name` + `description`；不依赖某家插件、hooks、斜杠命令或具体 MCP 工具名。
3. **连接器无关的只读能力**：技能引用 `capabilities/registry.yaml` 中 14 个只读语义能力；实际工具/命令或导出文件由本机绑定提供。脚本不连接 SAP、不收凭据；连接器卡片是声明式资料。
4. **快照为输入事实，规则为推断**：四个只读技能消费规范化 JSON 快照；报告记录 `snapshot.sha256`、来源、采集时间、系统信息与 `synthetic` 标记，输出均为待人工确认的规则结果。
5. **默认简体中文**：所有新报告、规则标题/消息/建议、表头与声明来自 `authoring/lang/zh-CN/`；SAP 标识符保持原文；语言机制不绑定其他语言，当前只交付 `zh-CN`。
6. **模型先行、离线可复核**：项目计划、只读分析均有 JSON 规范模型 + Markdown + 自包含 HTML（内联 CSS，无外链脚本/样式/图片），证据写 `.sap-workbench/runs/<runId>/`。
7. **零外部运行时依赖**：Node.js 内置模块 + 自带 YAML 子集解析器；`.agents/` 复制即用。

## 工作区与产物

```text
<用户项目>/
├── .agents/                              # 技能与工具包
├── inputs/                               # 用户提供的输入/导出快照（示例项目约定，非框架强制目录）
├── .sap-workbench/                       # 本地状态（不提交）
│   ├── project.yaml                      # 项目配置（可提交）
│   ├── local/bindings.yaml               # 本机语义能力绑定
│   ├── snapshots/                        # 宿主只读工具采集的规范化快照（按需）
│   ├── runs/<run-id>/                    # run.json + evidence.jsonl
│   └── .gitignore                        # 排除 local/、runs/、cache/
└── sap-artifacts/                        # 默认产物目录
    ├── setup/capability-report.{md,json}
    ├── projects/…                        # 项目模型、看板、组合页
    ├── abap/reviews/AR-<id>/…            # 源码审查
    ├── ops/OPS-<id>/…                    # 运维事件报告
    ├── transport/checks/TR-<id>/…        # 传输检查
    └── diagnose/DG-<id>/…                # 事件诊断
```

## 只读能力与数据流

```text
用户导出快照 ─────────────┐
宿主绑定只读工具 ─► 主 Agent 调用并规范化快照 ─► 技能脚本校验/分析/渲染 ─► 报告 + 运行证据
file-snapshot 绑定 path ──┘                          （不连接 SAP、不写 SAP）
```

- `sap-setup record` 将能力状态与绑定写入 `local/bindings.yaml`（`file-snapshot` 含 `path`；宿主工具为 `host-tool`/`connector-cli`）。
- `report-cli` 统一处理参数、配置/语言加载、快照解析（`--snapshot` 优先，其次 `file-snapshot` 绑定的 `path` 或显式 `--snapshot`）、SHA-256、安全报告 ID、证据、HTML/Markdown/JSON 写盘与错误 JSON。
- `meta.synthetic` 必须显式为 `true`/`false`；合成快照报告显示固定声明。`meta.id` 与各技能 ID 规则防止路径穿越。
- `snapshot` 只读输入；所有写入在项目产物目录与 `.sap-workbench/runs/` 内。

## 技能与规则（v0.2）

| 技能 | 输入快照 | 确定性规则（全部为只读启发式） | 产物子目录 |
|---|---|---|---|
| `abap-review` | 源码对象数组（name/type/source…） | AR001–AR011：命名、SELECT *、未限制 SELECT、硬编码客户端/凭据/URL、READ TABLE sy-subrc、AUTHORITY-CHECK、TABLES、循环内 DB、FOR ALL ENTRIES 空表保护 | `abap/reviews` |
| `ops-report` | 四类数据集 current/previous + period + 可选 transportChanges | 周期 1–31 天；分组对比；unavailable 不当 0；仅同程序转储重合提示 | `ops` |
| `sap-transport-check` | candidateRequests、tasks、objects、可选 inactive/dependencies/target | TR001–TR009：未释放任务/本地包/未激活/开放请求重复对象/未释放依赖/目标未读取/目标覆盖/缺依赖/回滚；按阻断 > 需检查 > 就绪 | `transport/checks` |
| `sap-diagnose` | incident（dump/job_failure/idoc_error）+ evidence.sources/recentChanges | 错误码/错误文本分类、源码异常行附近线索、对象/消息类型与近期变更重合、时间关系标注；可信度排序 | `diagnose` |

每个技能均输出 HTML/Markdown/JSON 三种格式与独立运行证据；规则文案、字段与失败错误码见各 `SKILL.md`。

## 曾交付与当前路线

| 版本/阶段 | 已交付/状态 |
|---|---|
| v0.1 · M0 基础 + S1 Prepare | `.agents` 架构、zh-CN 基础、证据、`sap-setup`、`project-dashboard` 基线计划/看板/组合 |
| v0.2 · M1 第一个只读增量（当前） | 能力注册表扩至 14 个只读能力；共享报告壳与四个只读技能（审查/运维/传输/诊断）；快照与合成标记；26 项测试 |
| M1 后续增量（未实现） | 模块知识咨询问答、ABAP 双版本对比、CBO 盘点与关系图、角色/权限矩阵；`project-dashboard` 的实际数据/周报/Q-gate/切换就绪/编辑 |
| 后续阶段（未实现） | 规格/手册/流程/接口/配置文档、UAT、表单、ABAP 构建与测试工件、业务单据助手与更多交互/语言 |

每个增量以同一版代码通过宿主（如 opencode CLI）实际驱动，产出样例报告后复核。未实现领域只出现在路线中，不放进当前技能或伪装为可用。
