import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from './yaml.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SAP_ROOT = path.resolve(HERE, '..', '..');
export const AUTHORING_ROOT = path.join(SAP_ROOT, 'authoring');
export const LANG_ROOT = path.join(AUTHORING_ROOT, 'lang');

export function listLanguages() {
  if (!fs.existsSync(LANG_ROOT)) return [];
  return fs.readdirSync(LANG_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
}

export function loadLanguage(lang = 'zh-CN') {
  const dir = path.join(LANG_ROOT, lang);
  if (!fs.existsSync(dir)) throw new Error(`UNSUPPORTED_LANGUAGE: ${lang}；当前可用: ${listLanguages().join(', ') || '无'}`);
  const data = {};
  const files = fs.readdirSync(dir).filter((f) => /\.(ya?ml|json)$/.test(f)).sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const parsed = file.endsWith('.json') ? JSON.parse(text) : parseYaml(text);
    if (parsed && typeof parsed === 'object') Object.assign(data, parsed);
  }
  return data;
}

function lookup(data, key) {
  return key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), data);
}

export function createTranslator(lang = 'zh-CN') {
  const data = loadLanguage(lang);
  function t(key, vars = {}) {
    const value = lookup(data, key);
    if (typeof value !== 'string') throw new Error(`MISSING_I18N: ${lang}:${key}`);
    return value.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`));
  }
  t.lang = lang;
  t.data = data;
  t.raw = (key) => lookup(data, key);
  t.has = (key) => typeof lookup(data, key) === 'string';
  return t;
}
