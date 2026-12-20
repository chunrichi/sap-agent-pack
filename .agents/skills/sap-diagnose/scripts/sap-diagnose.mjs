#!/usr/bin/env node
// sap-diagnose v0.8.0：只读快照 → 确定性报告；不连接 SAP、不写 SAP。
import { resolveReportRun } from '../../../sap/toolkit/lib/report-cli.mjs';
import { buildDiagnoseReport } from '../../../sap/toolkit/lib/diagnose.mjs';

resolveReportRun({
  skill: 'sap-diagnose', argv: process.argv.slice(2), primaryCapability: 'sap.runtime.dump.read',
  subdir: 'diagnose', stemSuffix: 'diagnose', stage: 'run', buildReport: buildDiagnoseReport
});
