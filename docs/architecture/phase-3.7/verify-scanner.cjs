const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { localHint } = require('./scan-imports.cjs');

test('legacy paths remain local without TypeScript alias declarations', () => {
  const aliases = new Set(['modules']);
  assert.deepEqual(localHint('features/screen', 'src/index.ts', aliases), ['src/features/screen', 'legacy-alias']);
  assert.deepEqual(localHint('../utils/constants', 'src/app/entry.ts', aliases), ['src/utils/constants', 'legacy-path']);
  assert.deepEqual(localHint('../App', 'src/app/entry.ts', aliases), ['src/App', 'legacy-path']);
  assert.deepEqual(localHint('<rootDir>/src/app/App', 'jest.config.js', aliases), ['src/app/App', '']);
  assert.deepEqual(localHint('@react-navigation/native', 'src/index.ts', aliases), ['', '']);
});

test('AST scan finds removed aliases in all supported reference forms', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'moneykeeper-scan-test-'));
  try {
    const git = (...args) => execFileSync('git', args, { cwd: fixture, stdio: 'pipe' });
    git('init', '-q');
    fs.mkdirSync(path.join(fixture, 'src', 'app'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'output'));
    fs.writeFileSync(path.join(fixture, 'tsconfig.json'), JSON.stringify({ compilerOptions: {
      baseUrl: '.', paths: { 'app/*': ['src/app/*'] },
    } }));
    fs.writeFileSync(path.join(fixture, 'src', 'app', 'entry.ts'), `
      import { x } from 'features/missing';
      export type { A } from 'services/missing';
      require('../database/query');
      import('navigation/missing');
      jest.mock('utils/missing');
      import('./computed/' + x);
    `);
    git('add', '--', 'tsconfig.json', 'src');
    execFileSync(process.execPath, [path.join(__dirname, 'scan-imports.cjs'), path.join(fixture, 'output')], { cwd: fixture });
    const rows = fs.readFileSync(path.join(fixture, 'output', 'import-edges.tsv'), 'utf8').trim().split('\n').slice(1)
      .map((row) => row.split('\t'));
    assert.deepEqual(rows.map((row) => [row[2], row[3], row[7], row[11]]), [
      ['import', 'runtime', 'unresolved-local', 'legacy-alias'],
      ['export-from', 'type-export', 'unresolved-local', 'legacy-alias'],
      ['require', 'runtime', 'unresolved-local', 'legacy-path'],
      ['dynamic-import', 'dynamic-runtime', 'unresolved-local', 'legacy-alias'],
      ['jest.mock', 'test-or-config', 'unresolved-local', 'legacy-alias'],
      ['dynamic-import', 'dynamic-runtime', 'nonliteral', ''],
    ]);
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
