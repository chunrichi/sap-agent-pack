# 版本记录

## v0.8.0 — 全系统逻辑反演与阅读驾驶舱

- 新增 `system-logic` 技能：从显式全系统证据图确定性反演入口可达闭包、代表链、共享核心、跨包矩阵与包级循环、对象 SCC、依赖分层、数据重力、枢纽与覆盖缺口；输出 HTML / Markdown / JSON / manifest + 4 张 SVG。
- `system-logic` 与 `solution-docs` 报告升级为 Editorial Enterprise 纸面主题与 Editorial Cockpit 阅读驾驶舱：覆盖环图、关键发现、入口漏斗、章节密度、折叠证据与 CSS-only 微动效；保留离线、无脚本、无外链、白底打印与 `prefers-reduced-motion`。
- Markdown 输出与 HTML 同步重排：摘要/KPI 表、ASCII 进度条、Mermaid 拓扑/代表链/阅读流与 `<details>` 完整清单；保留来源、边界与缺口披露。
- 新增阅读体验契约测试；测试套件共 179 项全部通过。
- 修复 `business-assist` 在同一快照上生成多个意图（如 `order-delivery` 与 `action-plan`）时默认 `reportId` 相同、会静默覆盖旧报告的问题：写入前检测不同 `intent` 的既有报告并以 `REPORT_ID_CONFLICT` 拒绝，提示使用 `--id` 区分；补充对应测试与使用说明。
- 知识包扩展（`sap-consult`）：从参考仓库恢复 14 个模块的增强资料（BAdI、客户出口、Enhancement Spot、Append、S/4HANA 扩展等），共 49 条知识条目；MM/SD/FI/CO/WM 六类基础 + 9 个模块仅增强参考 + CROSS。新增 `.agents/sap/knowledge/references/modules/` 按需长参考与 `sap-consult/references/knowledge-guide.md`；`sap-consult` SKILL.md 精简并明确“Node 内检索 top-k，不直接读全量 YAML”的 token 边界。新增 `THIRD-PARTY-NOTICES.md`。
- 开源发布准备：MIT License、贡献指南、安全策略、GitHub Actions CI、PR/Issue 模板、合成演示示例（`examples/`）与公开文档清理。

## v0.7.0 — 解决方案文档中心

- 新增 `solution-docs`：统一解决方案知识模型、六卷 HTML/Markdown/JSON、门户、5 张 SVG、完整度与缺口检查。

## v0.6.0 — 文档、设计与离线构建基线

- 新增 M2 文档/设计/预览 8 个技能与 M3–M4 离线构建、测试汇总、表单规格/映射与业务只读预检 6 个技能。
- 引入显式写入门禁：`--apply` / `--execute` 返回 `WRITE_CAPABILITY_UNAVAILABLE`。
- 通过宿主外部 `abap` CLI 在 `$TMP` 专用测试对象上实机验证 ABAP create/push/syntax/test/readback；技能脚本本身保持离线。

## v0.1–v0.5 — M0 基线与 M1 只读闭环

- 建立 `.agents/skills/`、主 Agent 行为契约、显式证据与运行记录、zh-CN 语言包与零依赖 Node.js 工具库。
- 交付 14 个只读技能：环境/看板/周报/实际进度/切换就绪、咨询、ABAP 审查与对比、CBO 盘点/关系图、角色矩阵、运维事件、传输检查与只读诊断。
