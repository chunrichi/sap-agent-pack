#!/usr/bin/env node
// abap-review v0.8.0：只读快照 → 确定性报告；不连接 SAP、不写 SAP。
import { resolveReportRun } from '../../../sap/toolkit/lib/report-cli.mjs';
import { buildAbapReviewReport } from '../../../sap/toolkit/lib/abap-review.mjs';

resolveReportRun({
  skill: 'abap-review', argv: process.argv.slice(2), primaryCapability: 'abap.source.read',
  subdir: 'abap/reviews', stemSuffix: 'review', stage: 'realize', buildReport: buildAbapReviewReport
});
