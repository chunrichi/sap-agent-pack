#!/usr/bin/env node
// abap-test v0.7.0：只读测试设计/执行快照 → 中文测试汇总报告；不执行 SAP 程序、不写测试结果。
import { runAbapTestCli } from '../../../sap/toolkit/lib/abap-test-cli.mjs';
runAbapTestCli(process.argv.slice(2));
