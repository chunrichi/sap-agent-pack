#!/usr/bin/env node
// sap-transport-check v0.8.0：只读快照 → 确定性报告；不连接 SAP、不写 SAP。
import { resolveReportRun } from '../../../sap/toolkit/lib/report-cli.mjs';
import { buildTransportReport } from '../../../sap/toolkit/lib/transport-check.mjs';

resolveReportRun({
  skill: 'sap-transport-check', argv: process.argv.slice(2), primaryCapability: 'sap.transport.requests.search',
  subdir: 'transport/checks', stemSuffix: 'transport-check', stage: 'realize', buildReport: buildTransportReport
});
