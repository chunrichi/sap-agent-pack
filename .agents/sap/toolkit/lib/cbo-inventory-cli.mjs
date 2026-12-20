import { executeCboSkill } from './cbo-cli.mjs';
import { buildInventoryReport } from './cbo-model.mjs';

// cbo-inventory-cli v0.7.0：薄 CLI 包装；核心分析与报告模型在 cbo-model，渲染在 cbo-render。
export function runCboInventoryCli(argv) {
  executeCboSkill({
    skill: 'cbo-inventory', argv, stemSuffix: 'cbo-inventory',
    buildReport: buildInventoryReport,
    extraPayload: ({ report }) => ({ counts: report.resultSummary.counts, topReusable: report.resultSummary.topReusable })
  });
}
