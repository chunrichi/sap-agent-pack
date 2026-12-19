import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYaml, stringifyYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';

test('YAML 子集：映射、序列、引号、注释与内联集合', () => {
  const doc = parseYaml([
    '# 注释',
    'name: "示例：项目"',
    'count: 3',
    'enabled: true',
    'nothing: null',
    'quoted_number: "03"',
    'modules: [MM, SD, "FI"]',
    'team:',
    '  - name: 王敏',
    '    role: pm',
    '  - name: "李倩"',
    '    role: pmo # 行尾注释',
    'empty_list: []',
    'at: {anchor: pre, pct: 8}',
    'single: \'O\'\'Brien\'',
    'url: http://example.test/a#b',
    ''
  ].join('\n'));
  assert.equal(doc.name, '示例：项目');
  assert.equal(doc.count, 3);
  assert.equal(doc.enabled, true);
  assert.equal(doc.nothing, null);
  assert.equal(doc.quoted_number, '03');
  assert.deepEqual(doc.modules, ['MM', 'SD', 'FI']);
  assert.deepEqual(doc.team, [{ name: '王敏', role: 'pm' }, { name: '李倩', role: 'pmo' }]);
  assert.deepEqual(doc.empty_list, []);
  assert.deepEqual(doc.at, { anchor: 'pre', pct: 8 });
  assert.equal(doc.single, "O'Brien");
  assert.equal(doc.url, 'http://example.test/a#b');
});

test('YAML 子集：零缩进序列、嵌套值与布尔/数字解析', () => {
  const doc = parseYaml([
    'modules:',
    '- MM',
    '- FI',
    'project:',
    '  code: DEMO-01',
    '  flags:',
    '    alpha: 1',
    '    beta: 2.5',
    '    gamma: false',
    ''
  ].join('\n'));
  assert.deepEqual(doc.modules, ['MM', 'FI']);
  assert.deepEqual(doc.project.flags, { alpha: 1, beta: 2.5, gamma: false });
});

test('YAML 序列化往返保持结构，并为日期与保留字加引号', () => {
  const value = {
    schemaVersion: 1, project: { code: 'RETAIL-S4', name: '零售 示例：项目' }, startDate: '2027-01-05',
    modules: ['MM', 'SD'], flags: [], team: [{ name: '王敏', role: 'pm', note: 'a: b # c' }], enabled: true, none: null
  };
  const yaml = stringifyYaml(value);
  assert.match(yaml, /startDate: "2027-01-05"/);
  assert.deepEqual(parseYaml(yaml), value);
});

test('YAML 解析对非法输入给出明确错误', () => {
  assert.throws(() => parseYaml('a: |\n  block'), /块标量/);
  assert.throws(() => parseYaml('a: 1\na: 2'), /重复的键/);
  assert.throws(() => parseYaml('a: "unterminated'), /未闭合|格式无效/);
  assert.throws(() => parseYaml('a:\n    b: 1\n  c: 2'), /缩进|无法解析/);
});
