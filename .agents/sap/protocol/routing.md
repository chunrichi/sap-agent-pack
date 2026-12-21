# 技能路由与当前阶段范围（v0.8）

宿主按技能 `description` 选技能；本文件说明边界。当前交付 **30 个技能**：M1 只读闭环 14 个、M2 文档/场景/预览 8 个、M3–M4 离线/只读与安全门禁 6 个、v0.7 引入的解决方案文档中心 1 个、v0.8 全系统逻辑反演 1 个。脚本不连接 SAP、不收凭据、不写 SAP；输入来自显式本地快照、项目模型或内置知识包。

## M1 只读（14）

| 请求 | 技能 | 不负责 / 注意 |
|---|---|---|
| 初始化/检查项目配置、记录本机能力与绑定 | `sap-setup` | 不安装连接器、不保存凭据、不写 SAP、不创建项目计划 |
| 新建项目基线计划、团队/WBS/里程碑/WRICEF/风险/待决/KPI、基线看板与组合页 | `project-dashboard` | 不读 SAP 实际数据；实际看板/周报/切换检查分别用后三个技能；不支持页面编辑 |
| 周报、里程碑/Q-gate 证据检查、风险/待决/KPI 周期更新 | `weekly-status` | 只消费基线+执行快照；不改模型/看板；未上报/未核实不按完成/通过；非正式签核 |
| 基线 vs 实际融合看板、进度偏差/延迟天数、里程碑偏差 | `project-actuals` | 只读基线+实际快照；不改基线/看板/快照；未上报不计 0%；非实时数据 |
| 切换/上线准备就绪检查：任务依赖/演练/回滚/Go-No-Go 清单 | `cutover-readiness` | 只读计划/演练快照；不执行切换/回滚/演练、不批准 Go-No-Go；缺数据不视为就绪 |
| 模块知识咨询、流程/T-code/表/配置框架/集成与版本陷阱 | `sap-consult` | 只检索 49 条内置知识（MM/SD/FI/CO/WM 六类 + PP/QM/PM/PS/TM/HCM/BW/Ariba/TR 仅增强 + CROSS）；不连 SAP、不读客户配置、不查 SAP Help；未覆盖必须说明 |
| 审查 ABAP 源码、找性能/健壮性/安全线索 | `abap-review` | 单份源码文本规则；不修复、不做 AST/数据流/ATC/SLIN |
| 对比 2–5 个 ABAP 版本/实现差异与风险信号 | `abap-compare` | 文本 diff/启发式信号；不判定哪个更安全、不替代 ATC/运行时测试 |
| 盘点客户对象包 CBO：类型/包、复用度、未引用/重复线索 | `cbo-inventory` | 只读对象包快照；不连 Repository、不修改对象；复用/未使用只是线索 |
| CBO 对象关系图：SVG、业务枢纽、连通分组、影响面 | `cbo-relation-map` | 只读节点/边快照与 provenance；不做全系统调用链/数据流；不代表全量事实 |
| 角色与授权矩阵、T-code F/C/D、用户分配、授权对象、SoD | `role-matrix` | 只读设计/导出快照（仅 userId）；不读 PFCG/USR*、不写角色、不做 SU53/真实鉴权或正式审计 |
| 运维事件汇总/环比：转储、失败作业、更新错误、错误 IDoc、传输线索 | `ops-report` | 只读运行时快照（1–31 天）；不实时监控/根因/告警/派单；未读取不当 0 |
| 候选传输请求导入前只读检查 | `sap-transport-check` | 只核对快照；不释放/导入/回滚、不执行 ATC；就绪不是导入批准 |
| 分析 dump/失败作业/错误 IDoc 根因候选与验证建议 | `sap-diagnose` | 只读事件快照；不确认根因、不修复、不重处理；证据不足给低可信候选 |

## M2 文档、设计与测试场景（8，只读离线）

| 请求 | 技能 | 不负责 / 注意 |
|---|---|---|
| 从 ABAP 源码整理规格：选择屏幕、表访问、权限、消息、步骤与行号 | `abap-to-spec` | 确定性文本/有限块观察；不编译、不做 AST/数据流/完整语义还原；不连 SAP、不改源码；标出未验证/缺口 |
| 生成最终用户手册：前置、字段、编号步骤、输出、消息、注意事项 | `abap-to-manual` | 只渲染人工事实快照；不读界面/不截图/不执行；不从规格补造步骤；未提供显式标注 |
| 梳理接口映射、覆盖率、必填缺口、类型/长度风险、未解决项 | `interface-spec` | 只读接口定义快照；不连 SAP/真实 DDIC、不生成或执行转换代码；类型族为启发式 |
| 模块 IMG/配置文档：活动、配置项、表行、变更记录、基线对比 | `config-doc` | 只读配置快照；不读实时 IMG、不修改配置；unavailable/notProvided 不当无配置/默认值 |
| 流程地图与 Gap 分析：L1–L4 层级、负责人/系统/CBO、fit/partial/gap/未评估、SVG | `process-map` | 只读流程快照；不连 SAP、不读取实时流程；notAssessed 不计 fit；处置为规则建议 |
| UAT/SIT 测试场景与执行报告、通过率、缺陷台账、CSV 导出 | `uat-scenarios` | 只读测试快照；不执行测试、不写测试工具/缺陷；notRun 不计通过；非验收签核 |
| SmartForm 打印布局离线预览（内联 SVG、越界/缺字段/表格溢出） | `smartform-preview` | 只读布局快照；不解析 SAP Smart Forms 源对象、不调用 SAP 渲染/打印、不产出 PDF |
| Adobe 打印布局离线预览（内联 SVG、告警） | `adobe-preview` | 只读布局快照；不解析 Adobe 模板、不调用 ADS/SAP 渲染、不产出 PDF；非真实打印件 |

## 解决方案文档中心（v0.7 引入，1，只读离线）

| 请求 | 技能 | 不负责 / 注意 |
|---|---|---|
| 把解决方案事实整理为架构、功能设计、详细设计、开发、配置、用户使用六卷文档与文档门户；需要结构化 JSON、逻辑追溯、可打印版式与 SVG 图表 | `solution-docs` | 只读显式统一知识模型快照；**只编译/呈现，不做需求发现、调研、设计决策或自动吸收旧报告**；不连接/不写 SAP、不执行测试/审批/业务动作；完整度/缺口只反映输入结构，不代表正确性/验收；不导出 PDF/DOCX/XLSX/PPTX、不提供在线编辑协作或多语言；`--apply` 等非法参数拒绝 |

模型与流程：主 Agent 先将团队材料/需求/流程/接口/配置/开发/角色/证据事实整理为 `schemaVersion: 1` 的解决方案快照（须显式 synthetic），再运行 `solution-docs --snapshot <solution.json>`；缺失写缺口、未知引用告警 `BROKEN_REFERENCE`、未读取配置 `CONFIG_NOT_READ`、证据缺口 `EVIDENCE_GAP`、图表截断 `DIAGRAM_TRUNCATED`；不得把快照文档说成真实系统配置、已实施或已验收。方案详见 `docs/solution-docs-blueprint.md`（仓库）与技能 `SKILL.md`。

## v0.8 全系统逻辑反演（1，只读离线）

| 请求 | 技能 | 不负责 / 注意 |
|---|---|---|
| 梳理整个系统的逻辑（不是只看一个模块/功能）：入口到数据的全链路、跨包依赖矩阵与包循环、对象循环、计算分层、共享核心、数据重力、枢纽与覆盖缺口 | `system-logic` | 只读显式全系统证据图快照（节点/有证据的边/入口/来源/缺口）；**不连接 SAP、不抓源码/运行时/配置/角色**；静态 where-used 引用不升级为 calls/reads/writes；未解析入口、无出边、截断、读写未分、未扫描类型必须按 gap 披露；覆盖/verdict 不代表系统质量或上线资格 |

模型与流程：宿主/团队用只读导出（TADIR/TSTC/TSTCT、where-used 等）整理 `schemaVersion: 1` 的 system-scan 快照（nodes/edges/entries/sources/gaps，`meta.synthetic` 显式），再运行 `system-logic --snapshot <system-scan.json>`；输出 `index.html`、`index.md`、`system-logic.json`、`manifest.json` 与 4 张 SVG（跨包拓扑、入口代表链、计算分层、数据重力），共 8 文件 + 运行证据。详见技能 `SKILL.md`。

## M3–M4 构建、测试、表单与业务助手（6，离线/只读 + 门禁）

| 请求 | 技能 | 不负责 / 注意 |
|---|---|---|
| 生成 ABAP 报表/类源码草稿、更新 diff、审查与验收清单 | `abap-build` | **仅离线**；不连接/写入/激活/读回 SAP、不释放/导入传输；`--apply` 等拒绝 `WRITE_CAPABILITY_UNAVAILABLE`；不保证可编译/业务完整 |
| 汇总 ABAP 测试用例/执行结果/缺陷、双口径通过率与阻断 | `abap-test` | 只消费测试快照；不执行 SAP/ABAP Unit、不写回、不替代 ATC/SLIN/签核；notRun 不计通过 |
| 生成 SmartForm 构建规格、构造映射、前置条件与验收清单 | `smartform-build` | 仅离线规格/计划；不生成可导入 SAP SmartForm 源码/XML、不创建/激活/打印；`--apply` 拒绝 |
| 规划 SmartForm→Adobe 逐元素映射、人工步骤与缺口 | `smartform-to-adobe` | 仅布局级离线计划；不执行转换、不调用 ADS、不生成 Adobe 表单/PDF；不宣称 1:1 或自动可执行 |
| 评估 Adobe 表单构建可行性/离线规格草案（实验/未来槽） | `adobe-build` | **实验/未来项、非基线承诺**；无设计器/渲染器/写入 API/ADS/SAP 连接器；不生成可部署表单；`--apply` 拒绝 |
| 业务单据交付预检、采购到货/发票状态、影响链、动作计划预览 | `business-assist` | 只读业务快照；不连 SAP、不查实时库存/ATP/信用/发票/应收应付；动作全部未执行；`--execute` 拒绝 `WRITE_CAPABILITY_UNAVAILABLE` |

## 宿主 abap CLI 实机验证（可选，仅用户显式要求）

技能脚本默认离线；当用户明确要求在测试 SAP 上做 ABAP 实机测试且宿主提供 `abap` CLI 时，主 Agent 在隔离工作区绑定测试 profile（`abap init --profile test --yes`，2.9.0 无 `profile use`），仅在 `$TMP` 专用 Z/Y 测试对象上执行 create/push/check/test/run/run-report/project gate，逐次展示对象/源码/差异并读回激活版本。不支持 SmartForm/Adobe/ADS/业务事务；细节与本次证据见 [abap-cli-live-testing.md](abap-cli-live-testing.md)。

## 快照与执行规则

1. **新技能统一显式 `--snapshot`**：全部 M2–M4、v0.7 `solution-docs`、v0.8 `system-logic` 与多份 M1 技能只读显式本地 JSON，要求项目已由 `sap-setup init` 初始化；未知/非法/超限/缺字段在写产物与建 run 前拒绝。快照是人工/团队/宿主整理，不是 SAP 自动遥测。
2. **人工/项目快照不是 SAP 能力**：`weekly-status` 执行快照、`project-actuals` 实际快照、`cutover-readiness`、`role-matrix`、`cbo-*`、`abap-compare` 与所有 M2–M4 快照均为团队整理或导出；不得伪造成实时 SAP 遥测。
3. **只读绑定与知识包**：`sap-setup` 只记录本机能力；`file-snapshot`/`host-tool`/`connector-cli` 按绑定只声明只读能力；注册表不含写入/ADS/业务执行。`sap-consult` 只检索内置 49 条通用知识。
4. **合成与缺失**：`meta.synthetic` 必须显式为 true/false；合成样例标注；未读取/未上报/未核实/未提供/缺字段保持原状，不按 0、完成、通过、安全或就绪处理。
5. **先环境后工作**：没有 `.sap-workbench/project.yaml` 先 `sap-setup init`；`weekly-status`/`project-actuals` 需要已有 `project-dashboard` 模型；不要临时造基线或伪造快照。
6. **写入门禁不可绕过**：`abap-build`/`smartform-build`/`adobe-build` 收到 `--apply`/`--execute`/`--activate`/`--deploy`/`--release` 等写入意图、或 `business-assist` 收到 `--execute`，一律退出码 1、`WRITE_CAPABILITY_UNAVAILABLE`、不写产物/不建 run。实际 SAP 写入/测试/ADS/业务执行未实现；不得绕过门禁或直接手写 SAP 命令。
7. **不冒充审批/验证/签核**：所有绿色/tone/ready/通过率只代表快照规则未命中或完整度；`abap-build` 源码不是已激活代码；`smartform-to-adobe`/`adobe-build`/`adobe-preview` 不是真实表单输出；`business-assist` 不是库存/应收应付财务结论。
8. **语言与不改包**：仅 `zh-CN`；不修改 `.agents/`、输入快照或既有模型；不交付页面内编辑、XLSX/PDF、多语言或额外模块知识包。
