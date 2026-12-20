#!/usr/bin/env node
// process-map v0.8.0：只读流程地图快照 → 中文流程地图、Gap 与处置清单报告；不连接 SAP、不写 SAP。
import { runProcessMapCli } from '../../../sap/toolkit/lib/process-map-cli.mjs';
runProcessMapCli(process.argv.slice(2));
