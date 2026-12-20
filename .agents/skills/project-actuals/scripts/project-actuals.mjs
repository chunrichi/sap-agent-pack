#!/usr/bin/env node
// project-actuals v0.8.0：项目基线模型 + 实际快照 → 基线/实际进度融合看板；不连接/不写 SAP，不改写基线。
import { runProjectActualsCli } from '../../../sap/toolkit/lib/project-actuals-cli.mjs';

runProjectActualsCli(process.argv.slice(2));
