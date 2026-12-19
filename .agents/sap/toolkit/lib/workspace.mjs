import fs from 'node:fs';
import path from 'node:path';
import { assertWithin, readYamlFile, writeYamlAtomic } from './fsutil.mjs';

export const WORKBENCH_DIR = '.sap-workbench';
export const PROJECT_CONFIG_FILE = 'project.yaml';
export const LOCAL_DIR = 'local';
export const BINDINGS_FILE = 'bindings.yaml';
export const DEFAULT_ARTIFACTS_DIR = 'sap-artifacts';

export function resolveRoot(rootArg) { return path.resolve(rootArg || process.cwd()); }

export function projectConfigPath(root) { return path.join(root, WORKBENCH_DIR, PROJECT_CONFIG_FILE); }
export function bindingsPath(root) { return path.join(root, WORKBENCH_DIR, LOCAL_DIR, BINDINGS_FILE); }

export function loadProjectConfig(root) {
  const file = projectConfigPath(root);
  if (!fs.existsSync(file)) return null;
  const config = readYamlFile(file);
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('INVALID_PROJECT_CONFIG: project.yaml 内容无效');
  return config;
}

export function resolveArtifactsDir(root, config = {}) {
  const raw = String(config.artifactsDir || DEFAULT_ARTIFACTS_DIR).replace(/\\/g, '/').replace(/\/+$/, '');
  if (!raw || path.isAbsolute(raw) || raw.split('/').includes('..') || raw === '.' || raw === WORKBENCH_DIR || raw.startsWith(`${WORKBENCH_DIR}/`)) {
    throw new Error('INVALID_ARTIFACTS_DIR: artifactsDir 必须是项目内的相对目录，不能指向工作区或项目外');
  }
  return assertWithin(root, path.resolve(root, raw));
}

export function artifactBaseFor(root, config) { return resolveArtifactsDir(root, config); }

export function writeProjectConfig(root, config) {
  const file = projectConfigPath(root);
  writeYamlAtomic(file, config);
  const gi = path.join(root, WORKBENCH_DIR, '.gitignore');
  if (!fs.existsSync(gi)) {
    fs.writeFileSync(gi, '# 本地状态：不提交绑定、运行记录与缓存\nlocal/\nruns/\ncache/\n', 'utf8');
  }
  fs.mkdirSync(path.join(root, WORKBENCH_DIR, LOCAL_DIR), { recursive: true });
  return file;
}

export function loadBindingsIfExists(root) {
  const file = bindingsPath(root);
  if (!fs.existsSync(file)) return null;
  return readYamlFile(file);
}
