#!/usr/bin/env node
// weekly-status v0.8.0：项目执行快照 + 项目模型 → 周报与 Q-gate 只读检查；不连接/不写 SAP。
import { runWeeklyCli } from '../../../sap/toolkit/lib/weekly-status-cli.mjs';

runWeeklyCli(process.argv.slice(2));
