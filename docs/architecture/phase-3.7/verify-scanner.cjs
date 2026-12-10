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

test('AST scan reports wrong-case active aliases as local violations', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'moneykeeper-alias-case-'));
  try {
    const git = (...args) => execFileSync('git', args, { cwd: fixture, stdio: 'pipe' });
    const write = (file, contents) => {
      const destination = path.join(fixture, file);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, contents);
    };
    const aliases = ['app', 'modules', 'core', 'ui', 'resources', 'assets'];
    const cases = [
      ["import 'modules/auth/store';", 'modules/auth/store', 'local', 'src/modules/auth/store/index.ts', []],
      ["import 'Modules/auth/store';", 'Modules/auth/store', 'case-mismatch', 'src/modules/auth/store/index.ts', ['case-mismatch'], 'modules'],
      ["export type { Auth } from 'MODULES/auth/store';", 'MODULES/auth/store', 'case-mismatch', 'src/modules/auth/store/index.ts', ['case-mismatch'], 'modules'],
      ["require('core/Firebase/client');", 'core/Firebase/client', 'case-mismatch', 'src/core/firebase/client.ts', ['case-mismatch']],
      ["import 'Core/firebase/client';", 'Core/firebase/client', 'case-mismatch', 'src/core/firebase/client.ts', ['case-mismatch'], 'core'],
      ["import 'App/contract';", 'App/contract', 'case-mismatch', 'src/app/contract.ts', ['case-mismatch'], 'app'],
      ["import 'UI/view';", 'UI/view', 'case-mismatch', 'src/ui/view.ts', ['case-mismatch'], 'ui'],
      ["import 'Resources/theme';", 'Resources/theme', 'case-mismatch', 'src/resources/theme.ts', ['case-mismatch'], 'resources'],
      ["require('Assets/icon.svg');", 'Assets/icon.svg', 'case-mismatch', 'src/assets/icon.svg', ['case-mismatch'], 'assets'],
      ["import('Modules/missing');", 'Modules/missing', 'unresolved-local', '', ['case-mismatch', 'unresolved-local'], 'modules'],
      ["import 'features/screen';", 'features/screen', 'unresolved-local', '', ['legacy-alias', 'unresolved-local']],
      ["import '@react-navigation/native';", '@react-navigation/native', 'package', '', []],
    ];

    git('init', '-q');
    write('tsconfig.json', JSON.stringify({ compilerOptions: {
      baseUrl: '.', paths: Object.fromEntries(aliases.map((alias) => [alias + '/*', ['src/' + alias + '/*']])),
    } }));
    write('src/app/entry.ts', cases.map(([statement]) => statement).join('\n'));
    write('src/modules/auth/store/index.ts', 'export type Auth = string;\n');
    for (const file of ['src/core/firebase/client.ts', 'src/app/contract.ts', 'src/ui/view.ts', 'src/resources/theme.ts']) {
      write(file, 'export {};\n');
    }
    write('src/assets/icon.svg', '<svg/>\n');
    // Use an isolated package stub so external resolution does not depend on installed packages.
    write('node_modules/@react-navigation/native/index.js', 'module.exports = {};\n');
    git('add', '--', 'tsconfig.json', 'src');
    const output = path.join(fixture, 'output');
    fs.mkdirSync(output);

    execFileSync(process.execPath, [path.join(__dirname, 'scan-imports.cjs'), output], { cwd: fixture });
    const rows = (file) => fs.readFileSync(path.join(output, file), 'utf8').trimEnd().split('\n').slice(1)
      .map((line) => line.split('\t'));
    const edges = new Map(rows('import-edges.tsv').map((row) => [row[4], row]));
    const findings = rows('boundary-findings.tsv');
    assert.equal(edges.size, cases.length);

    for (const [, specifier, resolution, target, violations, canonicalAlias] of cases) {
      const edge = edges.get(specifier);
      assert.ok(edge, specifier);
      assert.deepEqual([edge[7], edge[5]], [resolution, target], specifier);
      if (canonicalAlias) assert.ok(edge[10].includes('Expected alias ' + canonicalAlias + '/'), specifier);
      assert.deepEqual(findings.filter((row) => row[6] === specifier)
        .map((row) => [row[0], row[1]]).sort(), violations.map((kind) => [kind, 'violation']).sort(), specifier);
    }
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
