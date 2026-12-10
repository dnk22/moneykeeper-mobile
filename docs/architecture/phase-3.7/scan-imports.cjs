/* Run from the repository root after staging the intended source snapshot. Writes only to the supplied output folder. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequire, isBuiltin } = require('node:module');

const legacyRoots = new Set(['features', 'components', 'libs', 'navigation', 'services', 'share', 'store', 'database', 'utils']);
const sourceAliases = new Set(['app', 'modules', 'core', 'ui', 'resources', 'assets']);
const legacyRootPath = /^src\/([^/]+)(?:\/|$)/;
const isLegacyTarget = (file) => /^src\/App(?:\.[cm]?[jt]sx?)?$/.test(file) ||
  legacyRoots.has(legacyRootPath.exec(file)?.[1]?.toLowerCase());

function localHint(specifier, file, aliases) {
  if (specifier.startsWith('<rootDir>/')) {
    const target = path.posix.normalize(specifier.slice(10));
    return [target, isLegacyTarget(target) ? 'legacy-path' : ''];
  }
  if (specifier.startsWith('.')) {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
    return [target, isLegacyTarget(target) ? 'legacy-path' : ''];
  }
  if (specifier.startsWith('src/')) {
    const target = path.posix.normalize(specifier);
    return [target, isLegacyTarget(target) ? 'legacy-path' : ''];
  }
  if (specifier.startsWith('/')) {
    const target = path.posix.normalize(specifier).slice(1);
    return [target, isLegacyTarget(target) ? 'legacy-path' : 'root-alias'];
  }

  const prefix = specifier.split('/')[0];
  const canonicalPrefix = prefix.toLowerCase();
  if (legacyRoots.has(canonicalPrefix)) return ['src/' + specifier, 'legacy-alias'];
  if (prefix !== canonicalPrefix && sourceAliases.has(canonicalPrefix)) {
    return ['src/' + canonicalPrefix + specifier.slice(prefix.length), '', canonicalPrefix];
  }
  if (sourceAliases.has(prefix) || aliases.has(prefix)) return ['src/' + specifier, ''];
  return ['', ''];
}

module.exports = { localHint };
if (require.main === module) scan();

function scan() {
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
  const aliases = new Set(Object.keys(options.paths || {}).map((alias) => alias.split('/')[0]));
  const cache = ts.createModuleResolutionCache(process.cwd(), (name) => name, options);
  const sourceExtensions = ['.js', '.jsx', '.json', '.ts', '.tsx'];
  const extensions = [...sourceExtensions.flatMap((ext) => ['.ios' + ext, '.native' + ext, ext]), '.d.ts', '.svg'];
  const asset = /\.(png|jpe?g|webp|gif|svg|ttf|otf|wav|mp3|pdf)$/i;
  const sources = tracked.filter((file) =>
    (/^(?:src|data|scripts)\//.test(file) && /\.(?:[jt]sx?|[cm]js)$/.test(file)) ||
    /^[^/]+\.(?:[jt]sx?|[cm]js)$/.test(file) ||
    /^src\/(?:services|core)\/.*\/demo$/.test(file),
  );
  const checkedOutsideRoots = sources.filter((file) => !file.includes('/'));
  execFileSync('git', ['diff', '--exit-code', '--', ...checkedOutsideRoots], { stdio: 'inherit' });
  const ambient = new Map();
  for (const file of sources.filter((file) => file.endsWith('.d.ts'))) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (ts.isModuleDeclaration(statement) && ts.isStringLiteral(statement.name)) ambient.set(statement.name.text, file);
    }
  }
  const packageEvidence = new Map();
  const fileKind = (file) => file === 'index.js' || file.startsWith('src/') ? 'production' : 'config-or-data';
  const safe = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ');
  function write(name, header, rows) {
    fs.writeFileSync(path.join(output, name), [header, ...rows].map((row) => row.map((value, index) => safe(value) || (index === row.length - 1 ? '—' : '')).join('\t')).join('\n') + '\n');
  }
  function resolve(specifier, file) {
    const [location, finding, expectedAlias] = localHint(specifier, file, aliases);
    const resolved = ts.resolveModuleName(specifier, path.resolve(file), options, ts.sys, cache).resolvedModule;
    const tsPath = resolved && !resolved.isExternalLibraryImport
      ? path.relative(process.cwd(), resolved.resolvedFileName) : '';
    const ambientFile = [...ambient].find(([name]) => name === specifier || (name.startsWith('*') && specifier.endsWith(name.slice(1))))?.[1];
    if (!location && ambientFile && !resolved) return ['ambient', ambientFile, '', 'Declared ambient module', finding];
    if (!location && !tsPath) {
      const cacheKey = path.dirname(file) + '\0' + specifier;
      if (!packageEvidence.has(cacheKey)) {
        let evidence = isBuiltin(specifier) ? 'Node builtin' : resolved ? 'TypeScript resolved package' : '';
        if (!evidence) {
          try {
            createRequire(path.resolve(file)).resolve(specifier);
            evidence = 'Node resolver';
          } catch {
            evidence = '';
          }
        }
        packageEvidence.set(cacheKey, evidence);
      }
      const evidence = packageEvidence.get(cacheKey);
      return evidence ? ['package', '', '', evidence, finding]
        : ['missing-package', '', '', 'No installed package or matching declaration resolved', finding];
    }
    const root = location || tsPath;
    const candidates = path.extname(root) && files.has(root) ? [root] : [
      root, ...extensions.map((ext) => root + ext),
      ...extensions.map((ext) => root + '/index' + ext),
    ];
    const exact = candidates.filter((candidate) => files.has(candidate));
    const matched = exact[0] || candidates.map((candidate) => caseLookup.get(candidate.toLowerCase())).find(Boolean);
    if (!matched) {
      const note = expectedAlias ? 'No tracked iOS candidate | Expected alias ' + expectedAlias + '/*' : 'No tracked iOS candidate';
      return ['unresolved-local', '', tsPath, note, finding];
    }
    if (expectedAlias) return ['case-mismatch', matched, tsPath, 'Expected alias ' + expectedAlias + '/*', finding];
    if (!exact.length) return ['case-mismatch', matched, tsPath, 'Reference casing differs from Git', finding];
    const owner = asset.test(matched) ? 'asset' : matched.endsWith('.d.ts') ? 'declaration' : 'local';
    const ambiguity = exact.length > 1 ? 'Multiple iOS candidates in resolver order: ' + exact.join(' | ') : '';
    return [owner, matched, tsPath, ambiguity || (!tsPath ? 'Tracked candidate; TypeScript unresolved' : ''), finding, ambiguity ? exact.join(' | ') : ''];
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
    ).map((node) => node.kind + ':' + node.moduleSpecifier.text));
    const scope = /(?:\.test\.|\.spec\.|__tests__\/|jest\.(config|setup)|scripts\/jest\/)/.test(file) ? 'test' : fileKind(file);
    function add(node, argument, syntax, mode, symbols = '') {
      const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
      if (!argument || !ts.isStringLiteralLike(argument)) {
        edges.push([file, line, syntax, mode, '<nonliteral>', '', '', 'nonliteral', '', scope, 'Target cannot be inferred', '', '']);
        return;
      }
      const [kind, target, tsTarget, note, legacy, alternatives] = resolve(argument.text, file);
      edges.push([file, line, syntax, mode, argument.text, target, tsTarget, kind, symbols, scope, note, legacy, alternatives]);
    }
    function walk(node) {
      if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) {
        const clause = node.importClause || node.exportClause;
        const named = clause?.namedBindings || (node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause : undefined);
        const bindings = named?.elements || [];
        const typeBindings = [...bindings].filter((binding) => binding.isTypeOnly);
        const valueBindings = [...bindings].filter((binding) => !binding.isTypeOnly);
        const explicit = node.isTypeOnly || clause?.isTypeOnly || file.endsWith('.d.ts');
        const symbols = (elements, other) => [
          other && clause?.name?.text && 'default',
          other && named?.name?.text && '*',
          ...elements.map((binding) => (binding.propertyName || binding.name).text),
        ].filter(Boolean).join(' | ');
        const syntax = ts.isImportDeclaration(node) ? 'import' : 'export-from';
        const typeMode = syntax === 'export-from' ? 'type-export' : 'type-explicit';
        if (explicit) {
          add(node, node.moduleSpecifier, syntax, typeMode, symbols(bindings, true));
        } else {
          if (typeBindings.length) add(node, node.moduleSpecifier, syntax, typeMode, symbols(typeBindings, false));
          if (!typeBindings.length || valueBindings.length || clause?.name) {
            const emitted = runtimeSpecifiers.has(node.kind + ':' + node.moduleSpecifier.text);
            const mode = emitted || !clause ? 'runtime' : 'type-or-unused-elided';
            add(node, node.moduleSpecifier, syntax, mode, symbols(valueBindings, true));
          }
        }
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
        add(node, node.moduleReference.expression, 'import-equals', node.isTypeOnly ? 'type-explicit' : 'runtime');
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        add(node, node.argument.literal, 'import-type', 'type-explicit');
      } else if (ts.isCallExpression(node)) {
        const name = node.expression.getText(ast);
        const syntax = node.expression.kind === ts.SyntaxKind.ImportKeyword ? 'dynamic-import'
          : name === 'require' ? 'require' : name === 'require.resolve' ? 'resolve-reference'
          : /^jest\.(mock|doMock|unmock|requireActual|requireMock|setMock)$/.test(name) ? name : null;
        if (syntax) add(node, node.arguments[0], syntax, syntax.startsWith('jest') || syntax === 'resolve-reference' ? 'test-or-config' : syntax === 'dynamic-import' ? 'dynamic-runtime' : 'runtime');
      }
      ts.forEachChild(node, walk);
    }
    walk(ast);
  }
  write('import-edges.tsv', ['source', 'line', 'syntax', 'mode', 'specifier', 'tracked_ios_target', 'typescript_target', 'resolution', 'bindings', 'scope', 'note', 'legacy', 'platform_candidates'], edges);

  const normalized = edges.filter((row) => row[0].startsWith('src/') && row[5].startsWith('src/') && row[9] === 'production' && ['local', 'case-mismatch'].includes(row[7]));
  const runtime = (edge) => ['runtime', 'dynamic-runtime'].includes(edge[3]);
  const typeOnly = (edge) => edge[3].startsWith('type');
  function components(name, wanted, accept = () => true) {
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
    const eligible = groups.filter((group) => {
      const members = new Set(group);
      const internal = group.flatMap((node) => adjacency.get(node) || []).filter((edge) => members.has(edge[5]));
      return accept(internal);
    });
    const rows = eligible.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0])).flatMap((group, index) => {
      const members = new Set(group);
      return group.flatMap((source) => (adjacency.get(source) || [])
        .filter((edge) => members.has(edge[5]))
        .map((edge) => [name + (index + 1), group.length, source, edge[1], edge[5], edge[2], edge[3]]));
    });
    return rows;
  }
  write('strong-components.tsv', ['component', 'members', 'source', 'line', 'target', 'syntax', 'mode'], [
    ...components('R', runtime),
    ...components('T', typeOnly),
    ...components('M', (edge) => runtime(edge) || typeOnly(edge), (edges) => edges.some(runtime) && edges.some(typeOnly)),
  ]);
  const moduleOwner = (file) => /^src\/modules\/([^/]+)\//.exec(file)?.[1];
  const appConsumer = /^src\/app\/(contracts\/|navigation\/(constants\/|types\/|helpers\/navigate\.ts$)|store\/app\.store\.ts$)/;
  const explicitEntry = /\/index\.[jt]sx?$/;
  const boundary = [];
  const access = [];
  for (const edge of edges) {
    const [from, line, syntax, mode, reference, target, , resolution, symbols, scope, , legacy, alternatives] = edge;
    const row = [from, line, mode, scope, reference, target];
    const add = (kind, status) => boundary.push([kind, status, ...row]);
    if (legacy) add(legacy, 'violation');
    if (['case-mismatch', 'unresolved-local'].includes(resolution)) add(resolution, 'violation');
    if (resolution === 'unresolved-local' && localHint(reference, from, aliases)[2]) add('case-mismatch', 'violation');
    if (['nonliteral', 'missing-package'].includes(resolution)) add(resolution, 'review');
    if (alternatives) add('platform-candidates', 'review');
    if (from.startsWith('src/core/') && /^src\/(app|modules|ui)\//.test(target)) add('core-reverse', 'violation');
    if (from.startsWith('src/ui/') && /^src\/(app|modules)\//.test(target)) add('ui-reverse', 'violation');

    const sourceOwner = moduleOwner(from);
    const targetOwner = moduleOwner(target);
    if (sourceOwner && target.startsWith('src/app/')) {
      add('module-to-app', appConsumer.test(target) ? 'approved-consumer' : 'violation');
    }
    if (sourceOwner && targetOwner && sourceOwner !== targetOwner) {
      const entry = explicitEntry.test(target);
      access.push([sourceOwner, targetOwner, entry ? 'public-entry' : 'leaf-contract-review', ...row, symbols, syntax]);
      if (!entry) add('cross-module-leaf', 'review');
    }
  }
  write('boundary-findings.tsv', ['finding', 'status', 'source', 'line', 'mode', 'scope', 'specifier', 'target'], boundary);
  write('cross-module-dependencies.tsv', ['from_module', 'to_module', 'interface', 'source', 'line', 'mode', 'scope', 'specifier', 'target', 'bindings', 'syntax'], access);
  console.log(JSON.stringify({
    tracked: tracked.length, src: src.length, assets: src.filter((file) => file.startsWith('src/assets/')).length,
    analyzed: sources.length, edges: edges.length,
    kinds: Object.fromEntries([...new Set(edges.map((row) => row[7]))].map((kind) => [kind, edges.filter((row) => row[7] === kind).length])),
  }));
}
