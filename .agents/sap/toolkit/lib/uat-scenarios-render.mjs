import { UAT_LABEL_KEYS } from './uat-scenarios.mjs';

const FORMULA_PREFIX = /^[\s]*[=+\-@]/;
const FORMULA_CONTROL_PREFIX = /^[\t\r]/;

export function csvEscape(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX.test(text) || FORMULA_CONTROL_PREFIX.test(text)) text = "'" + text;
  if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

export function csvLine(values) {
  return values.map((value) => csvEscape(value)).join(',');
}

export function renderUatStepsCsv(report, t) {
  const scenarioTitles = new Map(report.scenarios.map((scenario) => [scenario.id, scenario.title]));
  const lines = [[
    t('uatScenarios.csv.steps.scenarioId'), t('uatScenarios.csv.steps.scenario'), t('uatScenarios.csv.steps.stepId'),
    t('uatScenarios.csv.steps.action'), t('uatScenarios.csv.steps.expected'), t('uatScenarios.csv.steps.result'),
    t('uatScenarios.csv.steps.actual'), t('uatScenarios.csv.steps.evidence'), t('uatScenarios.csv.steps.defectId')
  ].map(csvEscape).join(',')];
  for (const step of report.steps) {
    lines.push(csvLine([
      step.scenarioId,
      scenarioTitles.get(step.scenarioId) || '',
      step.id,
      step.action,
      step.expected,
      t(UAT_LABEL_KEYS.stepResult[step.result]),
      step.actual || '',
      step.evidence || '',
      step.defectIds.join('; ')
    ]));
  }
  return lines.join('\r\n') + '\r\n';
}

export function renderUatDefectsCsv(report, t) {
  const lines = [[
    t('uatScenarios.csv.defects.id'), t('uatScenarios.csv.defects.title'), t('uatScenarios.csv.defects.severity'),
    t('uatScenarios.csv.defects.status'), t('uatScenarios.csv.defects.scenarioId'), t('uatScenarios.csv.defects.stepId'),
    t('uatScenarios.csv.defects.note')
  ].map(csvEscape).join(',')];
  for (const defect of report.defects) {
    lines.push(csvLine([
      defect.id,
      defect.title,
      t(UAT_LABEL_KEYS.severity[defect.severity]),
      t(UAT_LABEL_KEYS.defectStatus[defect.status]),
      defect.effectiveScenarioId || '',
      defect.effectiveStepId || '',
      defect.note || ''
    ]));
  }
  return lines.join('\r\n') + '\r\n';
}
