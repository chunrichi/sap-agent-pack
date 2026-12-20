#!/usr/bin/env node
// abap-to-manual v0.7.0：只读消费最终用户手册事实快照，生成中文用户手册报告；不连接 SAP、不执行界面、不补造步骤。
import { runAbapManualCli } from '../../../sap/toolkit/lib/abap-to-manual-cli.mjs';
runAbapManualCli(process.argv.slice(2));
