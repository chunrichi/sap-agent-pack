#!/usr/bin/env node
// ops-report v0.8.0：只读快照 → 确定性报告；不连接 SAP、不写 SAP。
import { resolveReportRun } from '../../../sap/toolkit/lib/report-cli.mjs';
import { buildOpsReport } from '../../../sap/toolkit/lib/ops-report.mjs';

resolveReportRun({
  skill: 'ops-report', argv: process.argv.slice(2), primaryCapability: 'sap.runtime.dumps.list',
  subdir: 'ops', stemSuffix: 'ops-report', stage: 'run', buildReport: buildOpsReport
});
