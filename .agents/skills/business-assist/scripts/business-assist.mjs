#!/usr/bin/env node
// business-assist v0.7.0：业务单据只读预检、影响分析与动作计划预览（不连接 SAP、不执行业务写入）。
import { runBusinessAssistCli } from '../../../sap/toolkit/lib/business-assist-cli.mjs';
runBusinessAssistCli(process.argv.slice(2));
