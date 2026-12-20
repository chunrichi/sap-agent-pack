# 合成演示示例

本目录包含两份**全部由合成数据生成**的可浏览报告，用于在阅读文档前直接看到实际输出效果。所有项目、对象、关系与数字都是合成示例，不代表任何真实 SAP 系统、客户数据或 SAP 官方结论。

| 示例 | 输入快照 | 可读报告 | 完整产物 | 首屏预览 |
|---|---|---|---|---|
| 全系统逻辑反演（采购协同合成场景） | [system-logic/input.json](system-logic/input.json) | [Markdown](system-logic/output/index.md) · [HTML](system-logic/output/index.html) | [`system-logic/output/`](system-logic/output/)：8 文件（HTML / Markdown / JSON / manifest + 4 SVG） | ![系统逻辑示例首屏](system-logic/preview.png) |
| 解决方案文档中心（零售采购订单跟踪合成方案） | [solution-docs/input.json](solution-docs/input.json) | [Markdown](solution-docs/output/index.md) · [HTML](solution-docs/output/index.html) | [`solution-docs/output/`](solution-docs/output/)：27 文件（门户 + 六卷 HTML / Markdown / JSON + 5 SVG + manifest / knowledge-model） | ![文档中心示例首屏](solution-docs/preview.png) |

## 内容要点

- **全部合成**：两份输入均显式标注 `meta.synthetic: true`；报告正文、页眉与声明保留合成样例标识。
- **system-logic 示例**：24 个节点、35 条关系、5 个入口（含 1 个未解析入口）；包含跨包依赖与循环、对象循环、入口到数据的代表链、共享核心、数据重力、覆盖缺口。
- **solution-docs 示例**：5 条需求、6 项功能、2 个流程、6 个开发对象、5 个上下文系统与 4 个配置活动，覆盖架构、功能、详细设计、开发、配置、用户六卷与门户。
- HTML 为自包含静态文件：无脚本、无外链资源；Markdown 含 Mermaid / ASCII 进度条 / 折叠清单。用浏览器打开 HTML 即可阅读；在 GitHub 上可直接查看 Markdown（Mermaid 是否渲染取决于查看器）。
- 示例产物由仓库 v0.8.0 代码在本地离线生成（生成时间与快照指纹见各 `manifest.json`）；输入快照经过脱敏，不含真实系统/客户数据。

## 复现示例

在任意项目目录中复制本仓库的 `.agents/`，然后用 `sap-setup init` 初始化工作区，再执行对应技能：

```bash
# 1. 准备隔离项目（示例）
mkdir /tmp/sap-agent-pack-demo && cd /tmp/sap-agent-pack-demo
cp -R /path/to/sap-agent-pack/.agents .
cat > answers.json <<'JSON'
{"projectCode":"SAPDEMO","projectName":"SAP Agent Pack 合成演示","language":"zh-CN","modules":["MM","SD","FI"]}
JSON
node .agents/skills/sap-setup/scripts/sap-setup.mjs init --answers answers.json

# 2. 运行全系统逻辑反演（输入为合成快照）
node .agents/skills/system-logic/scripts/system-logic.mjs \
  --snapshot /path/to/sap-agent-pack/examples/system-logic/input.json

# 3. 运行解决方案文档中心（输入为合成快照）
node .agents/skills/solution-docs/scripts/solution-docs.mjs \
  --snapshot /path/to/sap-agent-pack/examples/solution-docs/input.json
```

产物默认写入项目内 `sap-artifacts/logic/<reportId>/` 与 `sap-artifacts/docs/<reportId>/`，运行证据写入 `.sap-workbench/runs/`（均被 `.gitignore` 忽略，不会误提交）。

> 示例仅用于展示报告结构、可读性与离线生成效果。系统逻辑结论只表示证据覆盖，不代表系统质量或运行时实测；文档完整度只表示输入结构完整性，不代表业务正确性或验收通过。
