#!/usr/bin/env node
// abap-compare v0.8.0：只读快照 → 确定性多版本对比报告；不连接 SAP、不修改源码。
import { runAbapCompareCli } from '../../../sap/toolkit/lib/abap-compare-cli.mjs';

runAbapCompareCli(process.argv.slice(2));
