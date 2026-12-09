/* Run from the repository root after staging the intended source snapshot. Writes only to the supplied output folder. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ts = require('typescript');

const output = process.argv[2];
if (!output) throw Error('Usage: node scan-imports.cjs OUTPUT');
execFileSync('git', ['diff', '--exit-code', '--', 'src', 'data', 'index.js', 'tsconfig.json', 'babel.config.js', 'metro.config.js', 'jest.config.js', 'jest.setup.js', 'declarations.d.ts', 'scripts'], { stdio: 'inherit' });
const tracked = execFileSync('git', ['ls-files', '--cached', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const files = new Set(tracked);
const caseLookup = new Map(tracked.map((file) => [file.toLowerCase(), file]));
const src = tracked.filter((file) => file.startsWith('src/'));
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const options = ts.parseJsonConfigFileContent(config.config, ts.sys, '.').options;
const aliases = Object.keys(options.paths).map((alias) => alias.replace(/\*$/, ''));
const cache = ts.createModuleResolutionCache(process.cwd(), (name) => name, options);
const variants = ['.ios.ts', '.ios.tsx', '.ios.js', '.ios.jsx', '.native.ts', '.native.tsx', '.native.js', '.native.jsx'];
const extensions = [...variants, '.ts', '.tsx', '.js', '.jsx', '.json', '.d.ts', '.svg'];
const asset = /\.(png|jpe?g|webp|gif|svg|ttf|otf|wav|mp3|pdf)$/i;
const sources = tracked.filter((file) =>
  (/^(?:src|data)\//.test(file) && /\.[jt]sx?$/.test(file)) ||
  (/^(?:scripts\/[^/]+|scripts\/jest\/[^/]+|[^/]+)\.[cm]?js$/.test(file)) ||
  file === 'declarations.d.ts' || /^src\/(?:services|core)\/.*\/demo$/.test(file),
);
const safe = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ');
function write(name, header, rows) {
  fs.writeFileSync(path.join(output, name), [header, ...rows].map((row) => row.map((value, index) => safe(value) || (index === row.length - 1 ? '—' : '')).join('\t')).join('\n') + '\n');
}
function resolve(specifier, file) {
  if (specifier === '@env') return ['ambient', 'src/core/types/env.d.ts', '', 'Babel dotenv'];
  if (specifier.startsWith('<rootDir>/')) specifier = './' + specifier.slice(10);
  const isRelative = specifier.startsWith('.');
  const isLocal = isRelative || aliases.some((alias) => specifier.startsWith(alias));
  const resolved = ts.resolveModuleName(specifier, path.resolve(file), options, ts.sys, cache).resolvedModule;
  const tsPath = resolved && !resolved.isExternalLibraryImport
    ? path.relative(process.cwd(), resolved.resolvedFileName) : '';
  if (!isLocal && !tsPath) return ['package', '', '', resolved ? 'TypeScript resolved package' : 'package or optional tooling'];
  const location = isRelative ? path.normalize(path.join(path.dirname(file), specifier)) : 'src/' + specifier;
  const candidates = [
    location, ...extensions.map((ext) => location + ext),
    ...extensions.map((ext) => location + '/index' + ext),
  ];
  const exact = candidates.filter((candidate) => files.has(candidate));
  const matched = exact[0] || candidates.map((candidate) => caseLookup.get(candidate.toLowerCase())).find(Boolean);
  if (!matched) return ['unresolved-local', '', tsPath, 'No tracked candidate'];
  if (!exact.length) return ['case-mismatch', matched, tsPath, 'Requires exact-case correction in move phase'];
  return [
    asset.test(matched) ? 'asset' : matched.endsWith('.d.ts') ? 'declaration' : 'local',
    matched,
    tsPath,
    exact.length > 1 ? 'Candidates: ' + exact.join(' | ') : !tsPath ? 'Tracked candidate / TypeScript unresolved' : '',
  ];
}
const edges = [];
for (const file of sources) {
  const source = fs.readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('/demo') ? ts.ScriptKind.TS : undefined);
  const runtimeText = file.endsWith('.d.ts') ? '' : ts.transpileModule(source, {
    fileName: file.endsWith('/demo') ? file + '.ts' : file,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve, experimentalDecorators: true },
  }).outputText;
  const runtimeAst = ts.createSourceFile(file, runtimeText, ts.ScriptTarget.Latest, true);
  const runtimeSpecifiers = new Set(runtimeAst.statements.filter((node) =>
    (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier
  ).map((node) => node.moduleSpecifier.text));
  const test = /(?:\.test\.|\.spec\.|__tests__\/|jest\.(config|setup))/.test(file);
  function add(node, argument, syntax, mode, symbols = '') {
    const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
    if (!argument || !ts.isStringLiteralLike(argument)) {
      edges.push([file, line, syntax, mode, '<nonliteral>', '', '', 'nonliteral', '', test ? 'test' : 'production', 'Target cannot be inferred']);
      return;
    }
    const [kind, target, tsTarget, note] = resolve(argument.text, file);
    edges.push([file, line, syntax, mode, argument.text, target, tsTarget, kind, symbols, test ? 'test' : 'production', note]);
  }
  function walk(node) {
    if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) {
      const clause = node.importClause || node.exportClause;
      const named = clause?.namedBindings || (node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause : undefined);
      const bindings = named?.elements || [];
      const explicit = clause?.isTypeOnly || (bindings.length && bindings.every((binding) => binding.isTypeOnly) && !clause?.name);
      let mode = 'runtime';
      if (explicit || file.endsWith('.d.ts')) mode = 'type-explicit';
      else if (!runtimeSpecifiers.has(node.moduleSpecifier.text) && (clause || ts.isExportDeclaration(node))) {
        mode = ts.isExportDeclaration(node) ? 'runtime' : 'type-or-unused-elided';
      }
      const symbols = [clause?.name?.text && 'default', named?.name?.text && '*', ...bindings.map((b) => (b.propertyName || b.name).text)].filter(Boolean).join(' | ');
      add(node, node.moduleSpecifier, ts.isImportDeclaration(node) ? 'import' : 'export-from', mode, symbols);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node, node.moduleReference.expression, 'import-equals', node.isTypeOnly ? 'type-explicit' : 'runtime');
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node, node.argument.literal, 'import-type', 'type-explicit');
    } else if (ts.isCallExpression(node)) {
      const name = node.expression.getText(ast);
      const syntax = node.expression.kind === ts.SyntaxKind.ImportKeyword ? 'dynamic-import'
        : name === 'require' ? 'require' : name === 'require.resolve' ? 'resolve-reference'
        : /^jest\.(mock|doMock|unmock|requireActual|requireMock|setMock)$/.test(name) ? name : null;
      if (syntax) add(node, node.arguments[0], syntax, syntax.startsWith('jest') || syntax === 'resolve-reference' ? 'test-or-config' : 'runtime');
    }
    ts.forEachChild(node, walk);
  }
  walk(ast);
}
write('import-edges.tsv', ['source', 'line', 'syntax', 'mode', 'specifier', 'tracked_ios_target', 'typescript_target', 'resolution', 'bindings', 'scope', 'note'], edges);

const normalized = edges.filter((row) => row[0].startsWith('src/') && row[5].startsWith('src/') && row[9] === 'production' && ['local', 'case-mismatch'].includes(row[7]));
function components(name, wanted) {
  const adjacency = new Map();
  for (const edge of normalized.filter(wanted)) {
    const targets = adjacency.get(edge[0]) || [];
    targets.push(edge);
    adjacency.set(edge[0], targets);
  }
  let clock = 0;
  const indices = new Map(), low = new Map(), stack = [], active = new Set(), groups = [];
  function visit(source) {
    indices.set(source, clock);
    low.set(source, clock++);
    stack.push(source);
    active.add(source);
    for (const edge of adjacency.get(source) || []) {
      const target = edge[5];
      if (!indices.has(target)) {
        visit(target);
        low.set(source, Math.min(low.get(source), low.get(target)));
      } else if (active.has(target)) low.set(source, Math.min(low.get(source), indices.get(target)));
    }
    if (low.get(source) !== indices.get(source)) return;
    const group = [];
    let current;
    do {
      current = stack.pop();
      active.delete(current);
      group.push(current);
    } while (current !== source);
    if (group.length > 1 || (adjacency.get(source) || []).some((edge) => edge[5] === source)) groups.push(group.sort());
  }
  for (const file of [...adjacency.keys()].sort()) if (!indices.has(file)) visit(file);
  const rows = groups.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0])).flatMap((group, index) => {
    const members = new Set(group);
    return group.flatMap((source) => (adjacency.get(source) || [])
      .filter((edge) => members.has(edge[5]))
      .map((edge) => [name + (index + 1), group.length, source, edge[1], edge[5], edge[2], edge[3]]));
  });
  return rows;
}
write('strong-components.tsv', ['component', 'members', 'source', 'line', 'target', 'syntax', 'mode'], [
  ...components('R', (edge) => edge[3] === 'runtime'),
  ...components('T', (edge) => edge[3].startsWith('type')),
]);
console.log(JSON.stringify({
  tracked: tracked.length, src: src.length, assets: src.filter((file) => file.startsWith('src/assets/')).length,
  analyzed: sources.length, edges: edges.length,
  kinds: Object.fromEntries([...new Set(edges.map((row) => row[7]))].map((kind) => [kind, edges.filter((row) => row[7] === kind).length])),
}));
