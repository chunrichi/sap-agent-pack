# 确认与变更边界（v0.8）

- **本地只读分析/离线生成**：用户要求报告、审查、诊断、文档、测试场景、离线构建草稿或预检时，授权在当前项目内写本地报告、源码草稿/计划/预览与证据；脚本拒绝非法快照、重复项目或覆盖输入；不覆盖 `.agents/`、输入快照或基线模型/看板。
- **不写 SAP（v0.7 强制）**：本版不提供 SAP 写入或业务动作。脚本不连 SAP、不激活/创建/修改 ABAP 或表单对象、不写 PFCG/角色、不创建/释放/导入传输、不执行切换/回滚/演练、不重处理 IDoc、不执行业务过账/收货/发货/开票/清账/改主数据。M3–M4 技能的 `--apply`/`--execute` 等写入意图直接以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝，不写产物/不建 run。
- **离线草稿不是可上线代码**：`abap-build` 仅生成待评审源码、diff/patch、验收清单；未做目标系统语法/DDIC 检查、ATC/SLIN、传输释放/导入或激活读回。`smartform-build` 仅构造规格/映射计划，不生成可导入 SmartForm 源码/XML；`smartform-to-adobe` 不执行转换/不调用 ADS；`adobe-build` 是实验/未来槽，不生成可部署表单。
- **周报/看板不改写基线**：`weekly-status`/`project-actuals` 消费人工执行快照生成独立报告，不覆盖基线模型、看板或原始快照；Q-gate/进度结论仅基于快照证据，不构成正式签核或实时状态。
- **文档/场景/预览需复核**：`abap-to-spec`/`abap-to-manual`/`interface-spec`/`config-doc`/`process-map` 只依据快照与规则；未提供/未读取/未评估/未验证明确标注，不补造事实；`uat-scenarios` 的 notRun 不计通过且不是验收签核；`smartform-preview`/`adobe-preview` 仅为离线 SVG，不是真实打印件/PDF。
- **测试与业务预检不是执行**：`abap-test` 只汇总显式测试快照，不执行 SAP/ABAP Unit、不写回结果；`business-assist` 只读业务快照生成预检/影响链/动作计划，全部动作 `notExecuted`、待审批，`--execute` 一律拒绝；不查实时库存/ATP/信用/发票/应收应付，不推算过账后库存或余额。
- **知识咨询不是系统验证**：`sap-consult` 只检索内置 127 条通用知识并写本地简报/证据；不改知识包、不连接 SAP、不读取客户配置。引用条目 ID，明确未覆盖范围；配置/财务/权限变更仍需目标系统与负责人确认。
- **安全与就绪结论需复核**：`role-matrix` 的 SoD 仅快照规则线索非正式审计；`cutover-readiness` 的 ready 仅快照门禁通过，不是 Go/No-Go 批准；`sap-transport-check` 就绪不是导入批准；`cbo-*`/`abap-compare`/`abap-review` 仅是快照/文本线索，不替代 Repository/ATC/运行时测试。
- **只读不等于无影响**：调用宿主只读工具仍可能被连接器审计；只请求任务所需范围，避免导出无关敏感数据；不绕过权限拒绝。
- **报告与修复分离**：审查发现、根因候选、传输阻断、测试缺陷、文档缺口与动作计划只作为证据与建议；修复、传输释放/导入、回滚、主数据调整、业务动作由有权限人员在正常流程中决策与执行。
- **宿主 abap CLI 实机测试（仅用户明确要求时）**：本版技能脚本仍不写入 SAP；若用户明确要求且宿主提供 `abap` CLI，可在隔离工作区绑定用户指定的测试 profile（如 `abap init --profile test --yes`，CLI 2.9.0 无 `profile use`），仅对 `$TMP` 中新建的专用 Z/Y 测试对象执行 `create/push/check/test/run/run-report/project gate`。写前展示精确对象/包/源码或差异并取得该次确认；写后 `pull --active` 读回与本地比较并保留日志；不修改既有客户对象、不生成/释放/导入传输、不碰 dev/prod。操作步骤和 `abap CLI` 不支持范围（SmartForm/Adobe/ADS/业务事务）见 [abap-cli-live-testing.md](abap-cli-live-testing.md)。
- **未来写入流程（技能写连接器未实现）**：若未来宿主为技能接入真实写连接器，仍必须：读取现状 → 展示精确目标/差异/影响 → 用户明确同意 → 执行 → 读回真实结果 → 证据；权限拒绝或读回不一致必须停下。当前不得尝试安装连接器、编辑宿主配置、修改 `.agents/`、读取凭据、调用未声明的 SAP 命令或写入动作。
