import { executeCboSkill } from './cbo-cli.mjs';
import { buildRelationMapReport } from './cbo-model.mjs';

// cbo-relation-map-cli v0.5.0：薄 CLI 包装；graphPath 指向包含内联 SVG 的自包含 HTML 报告。
export function runCboRelationMapCli(argv) {
  executeCboSkill({
    skill: 'cbo-relation-map', argv, stemSuffix: 'cbo-relation-map',
    buildReport: buildRelationMapReport,
    extraPayload: ({ report, htmlPath }) => ({
      counts: report.resultSummary.counts,
      topHubs: report.resultSummary.topHubs,
      graphPath: htmlPath
    })
  });
}
