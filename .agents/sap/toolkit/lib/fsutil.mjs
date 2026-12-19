import fs from 'node:fs';
import path from 'node:path';
import { parseYaml, stringifyYaml } from './yaml.mjs';

export function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

export function writeTextAtomic(file, text) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(16).slice(2)}`;
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}

export function writeJsonAtomic(file, value) {
  writeTextAtomic(file, `${JSON.stringify(value, null, 2)}\n`);
}

export function writeYamlAtomic(file, value) { writeTextAtomic(file, stringifyYaml(value)); }

export function appendJsonl(file, value) {
  ensureDir(path.dirname(file));
  fs.appendFileSync(file, `${JSON.stringify(value)}\n`, 'utf8');
}

export function readTextIfExists(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (err) { if (err?.code === 'ENOENT') return null; throw err; }
}

export function readJsonIfExists(file) {
  const text = readTextIfExists(file);
  return text === null ? null : JSON.parse(text);
}

export function readDataFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.json')) return JSON.parse(text);
  return parseYaml(text);
}

export function readYamlFile(file) { return parseYaml(fs.readFileSync(file, 'utf8')); }

export function relativePosix(root, file) { return path.relative(root, file).split(path.sep).join('/'); }

export function assertWithin(root, child) {
  const base = path.resolve(root);
  const resolved = path.resolve(child);
  if (resolved !== base && !resolved.startsWith(`${base}${path.sep}`)) throw new Error(`路径超出项目目录: ${child}`);
  return resolved;
}

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function todayLocal(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoToUtc(dateStr) {
  if (!isIsoDate(dateStr)) throw new Error(`无效日期: ${dateStr}`);
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function formatUtcDate(ms) {
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(dateStr, days) { return formatUtcDate(parseIsoToUtc(dateStr) + days * 86400000); }

export function dateBetween(startStr, endStr, pct) {
  const a = parseIsoToUtc(startStr);
  const b = parseIsoToUtc(endStr);
  const bounded = Math.max(0, Math.min(100, Number(pct)));
  return formatUtcDate(a + Math.round((b - a) * bounded / 100));
}

export function diffDays(fromStr, toStr) { return Math.round((parseIsoToUtc(toStr) - parseIsoToUtc(fromStr)) / 86400000); }
