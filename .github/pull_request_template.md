## 改动摘要

<!-- 说明用户可见的变化，以及为什么需要它。 -->

## 影响范围

- [ ] 技能 / 脚本：
- [ ] 文档 / README：
- [ ] 报告界面 / 样式：
- [ ] 测试 / CI：

## 验证

- [ ] `npm test` 全绿（当前基线：178 / 178）
- [ ] 如改动 HTML：已检查桌面 1440px、移动 390px、打印与 `prefers-reduced-motion`，无脚本/外链/横向溢出
- [ ] 文档中的数字、路径与命令已与实际脚本/测试核对

## 边界与数据检查

- [ ] 未提交 `tmp/`、`.sap-workbench/`、`sap-artifacts/` 或真实 SAP 数据/凭据
- [ ] 新增示例/夹具显式使用合成数据（`meta.synthetic: true`），不把实机导出当合成数据
- [ ] 未新增 SAP 写入或凭据处理路径；写入意图仍以 `WRITE_CAPABILITY_UNAVAILABLE` 拒绝
