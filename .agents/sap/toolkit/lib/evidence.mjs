import fs from 'node:fs';
import path from 'node:path';
import { appendJsonl, ensureDir, writeJsonAtomic } from './fsutil.mjs';

function stamp(d = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${p(d.getMilliseconds(), 3)}`;
}

export function createRun(root, skill, { stage = null, trigger = 'skill', inputs = {} } = {}) {
  const base = path.join(root, '.sap-workbench', 'runs');
  ensureDir(base);
  const baseId = `${stamp()}-${skill}`;
  let id = baseId;
  for (let n = 2; fs.existsSync(path.join(base, id)); n++) id = `${baseId}-${n}`;
  const dir = path.join(base, id);
  ensureDir(dir);
  const startedAt = new Date().toISOString();
  const run = { schemaVersion: 1, id, skill, stage, trigger, status: 'running', startedAt, inputs, summary: null, outputs: [] };
  writeJsonAtomic(path.join(dir, 'run.json'), run);
  const evidenceFile = path.join(dir, 'evidence.jsonl');
  const log = (event) => appendJsonl(evidenceFile, { timestamp: new Date().toISOString(), runId: id, skill, ...event });
  log({ type: 'run-started', status: 'observed', detail: { stage, trigger } });
  return {
    id, dir, run, evidenceFile,
    record(type, data = {}) { log({ type, ...data }); },
    finish({ status = 'completed', summary = null, outputs = [], warnings = [] } = {}) {
      const finishedAt = new Date().toISOString();
      const finalRun = { ...run, status, finishedAt, summary, outputs, warnings };
      writeJsonAtomic(path.join(dir, 'run.json'), finalRun);
      log({ type: 'run-finished', status: status === 'completed' ? 'observed' : 'incomplete', detail: { status, outputs, warnings } });
      return finalRun;
    },
    fail(error) {
      const message = error instanceof Error ? error.message : String(error);
      log({ type: 'run-failed', status: 'incomplete', detail: { message } });
      this.finish({ status: 'failed', summary: { error: message } });
    }
  };
}
