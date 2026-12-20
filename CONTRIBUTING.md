# 参与贡献

感谢你改进 SAP Agent Pack。提交前请先阅读 [README](README.md)、[docs/architecture.md](docs/architecture.md) 与 [AGENTS.md](AGENTS.md)，并遵循以下约定。

## 环境与验证

- Node.js ≥ 20；项目零运行时依赖，不需要 `npm install`。
- 运行 `npm test`（178 项测试，25 个测试文件）；提交前必须全绿。
- 若改动报告界面或文档渲染，请同时在桌面（1440px）、移动（390px）和打印/减少动效模式检查 HTML，并确认无脚本、无外链、无横向溢出。

## 提交范围与数据规则

- **不要提交** `tmp/`、`.sap-workbench/`、`sap-artifacts/`、`.abap/`、日志、真实 SAP 快照/报告、客户数据、凭据或个人信息。
- 测试夹具与新示例必须显式使用合成数据（`meta.synthetic: true`）；不能把真实系统导出伪装成合成数据。
- 每个技能保持自包含：`SKILL.md` + `skill.yaml` + `scripts/`，共享逻辑放在 `.agents/sap/toolkit/lib/`，不引入外部 npm 依赖。
- 保持离线、只读与安全门禁：脚本不得获得 SAP 写连接器或凭据；写入意图仍以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝。

## 新增或修改技能

1. 在 `.agents/skills/<name>/` 添加 `SKILL.md`（frontmatter 仅 `name` 与 `description`）、`skill.yaml` 与入口脚本；版本号与语言包契约保持一致。
2. 遵循 [AGENTS.md](AGENTS.md) 与 `.agents/sap/agent/AGENT.md`：零依赖、快照显式输入、失败不写产物、输出自包含中文 HTML/Markdown/JSON（以及 SKILL.md 声明的增量产物）。
3. 更新 `.agents/sap/protocol/routing.md`、`README.md` 的技能表与测试计数；同步相关语言包/文档。
4. 为新技能补齐成功、校验失败、注入/转义、只读/不写与回归测试，并运行 `npm test`。共享契约测试位于 `tests/skills-contract.test.mjs`。

## 文档与界面改动

- 文档说明以真实行为为准：区分事实、推导、未读取/未验证与边界；新增指标/数字须与生成器和测试一致。
- 界面改动遵循 [docs/report-design-system.md](docs/report-design-system.md)：结论先行、内容有数据支撑、细节按需展开、克制动效，保留 `prefers-reduced-motion` 与打印规则。
- 不要提交内部工作区路径（如 `tmp/...`）作为可点击依据；需要示例时在 `README` 或技能文档中写可复现的输入/命令。

## 提交与 PR

- 提交信息清晰描述用户可见变化（例如 `feat: ...`、`fix: ...`、`docs: ...`）。
- PR 描述中列出：改动目的、影响的技能/文档、已运行的验证命令与结果、已知边界或后续项。
- 一个 PR 只解决一个主题，避免混入无关生成物或格式重排。
