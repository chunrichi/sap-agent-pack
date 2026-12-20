#!/usr/bin/env node
// uat-scenarios v0.7.0：只读 UAT/SIT 场景与执行快照 → 中文场景进度/步骤/缺陷报告与 CSV；不连接 SAP、不执行测试步骤。
import { runUatScenariosCli } from '../../../sap/toolkit/lib/uat-scenarios-cli.mjs';

runUatScenariosCli(process.argv.slice(2));
