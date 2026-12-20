# 证据与运行记录（v0.8）

## 存在哪里

- 每次成功脚本执行创建一个运行目录：`.sap-workbench/runs/<run-id>/`（默认不提交，`.sap-workbench/.gitignore` 排除 `runs/`、`local/`、`cache/`）。
- `run.json`：运行 ID、技能、阶段、触发方式、状态（`running`/`completed`/`failed`）、开始/完成时间、输入摘要、结果摘要、输出路径、警告。
- `evidence.jsonl`：追加式事件，每行包含时间、runId、skill、type、status、detail。
- 只读/离线报告在 `.json` 规范模型中保存快照标识、`synthetic`、来源、采集时间、系统信息与 `snapshot.sha256`；运行记录记录快照摘要、是否合成、结论计数与输出路径。失败校验与写入意图拒绝不写产物、不建 run。

## 状态用词

| 状态 | 含义 |
|---|---|
| `observed` | 命令实际成功读取的快照元信息/输入，或实际成功渲染/写出的本地产物 |
| `inferred` | 根据规则、启发式、映射或聚合推断的候选/线索，需要人工确认 |
| `unverified` | 尚未核实或缺少证据 |
| `unavailable` | 能力缺失、数据未读取或被拒绝，无法读取/执行 |

## 报告要求

- 脚本输出的 JSON 是本次动作的事实依据；`ok: true` 表示脚本完成校验并写出产物，不代表业务结论已被 SAP 验证。
- **合成快照**（`meta.synthetic: true`）在报告顶部显示合成声明；回复必须说明“合成样例数据，仅用于功能验证，不代表真实系统/客户”。真实导出为 `false`，来源与采集时间如实填写。
- `abap-review`/`abap-to-spec`/`abap-compare` 的规则发现与差异是启发式线索；`sap-diagnose` 是根因候选；`ops-report` 分组/传输重合是聚合线索；`sap-transport-check`/`cutover-readiness` 的“就绪/通过”是未命中规则，不是批准。
- 未读取的数据集、未提供的前一周期、未上报任务/未核实标准必须保留为不可用/未提供/未核实，不按 0/完成/通过处理。
- `project-actuals` 未上报不计入实际平均完成度或 0%；`role-matrix` 的 SoD 冲突为待安全负责人复核线索；`cbo-*` 复用/孤立/枢纽与 stated/inferred 来源必须保留；`project-dashboard` 是计划基线，不是实际进度；`weekly-status` 不改写基线。
- **M2 文档/场景/预览证据**：`abap-to-spec` 保留行号引用/假设/缺口；`abap-to-manual` 保留未提供与事实缺口；`interface-spec` 的阻断/待确认/类型风险列出规则码；`config-doc` 只把 `status: read` 的数据纳入配置章节，其余单列缺口；`process-map` 的 fit/partial/gap/notAssessed 与 SVG 截断保留；`uat-scenarios` 的 notRun 不计通过并同时给出双口径通过率，CSV 导出为本地副本；`smartform-preview`/`adobe-preview` 的缺字段/越界/溢出警告必须转告，占位不补造。
- **M3–M4 证据**：`abap-build` 的源码/diff 是离线草稿，记录未写入/未激活与门禁结果，`--apply` 拒绝无 run；`abap-test` 记录快照证据/缺陷/notRun 口径，不执行测试；`smartform-build`/`smartform-to-adobe`/`adobe-build` 记录 `notExecuted`/`converted:false`/`experimental:true` 与缺失能力；`business-assist` 记录 `executed:false`、动作 `notExecuted`/待审批、数据缺口与非实时边界，`--execute` 拒绝无 run。
- `sap-consult` 记录问题、命中条目 ID/得分、`knowledgeDigest` 与未覆盖模块；命中只是文本相关度，`hitCount=0`/`NO_KNOWLEDGE_HIT` 必须说明；不把相关性当权威验证。
- **宿主 abap CLI 实机测试证据**（仅显式要求）：`.abap.json` 绑定的测试 profile 核验结果、`abap` 各命令 stdout/stderr JSON（create/push/check/test/run-report/project gate/pull --active）、激活版本读回比较、`.abap/reports/gate-*` 回执；与 `.sap-workbench/runs` 的离线证据分开保存，不把离线报告标成已激活。CLI 的 ATC gap/无 variant、`run-report --param` 只回显等限制如实记录；不支持的表单/ADS/业务执行不得声称已验证。
- 所有警告（未分配负责人、缺数据、未覆盖知识、规则缺口、布局越界、缺测试证据、未关闭缺陷、写入门禁拒绝等）必须转告用户，不能只报成功。
- 产物 HTML/Markdown/JSON（及 CSV/ABAP/diff）是查看/复核入口；运行日志可用于二次核对。
