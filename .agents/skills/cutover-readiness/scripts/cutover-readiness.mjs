#!/usr/bin/env node
// cutover-readiness v0.8.0：只读消费切换计划与演练快照，生成就绪检查报告；不连接 SAP、不执行切换、不批准 Go/No-Go。
import { runCutoverCli } from '../../../sap/toolkit/lib/cutover-readiness-cli.mjs';

runCutoverCli(process.argv.slice(2));
