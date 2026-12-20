#!/usr/bin/env node
// solution-docs v0.8.0：本地显式快照 → 中文解决方案文档中心（架构/功能/详细/开发/配置/用户六卷 + 门户 + 5 SVG + manifest/knowledge-model）。
// 只读编译输入快照；不连接 SAP、不联网、不写 SAP、不收集凭据。
import { runSolutionDocsCli } from '../../../sap/toolkit/lib/solution-docs-cli.mjs';
runSolutionDocsCli(process.argv.slice(2));
