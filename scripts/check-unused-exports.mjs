import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');

function walk(dir) {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    if (entry.isFile() && fullPath.endsWith('.ts')) return [fullPath];
    return [];
  });
}

function toPosix(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join('/');
}

function resolveModule(fromFile, specifier) {
  if (!specifier.startsWith('.') && !specifier.startsWith('/src/')) return null;

  const basePath = specifier.startsWith('/src/')
    ? path.join(rootDir, specifier.slice(1))
    : path.resolve(path.dirname(fromFile), specifier);

  const candidates = [
    basePath,
    `${basePath}.ts`,
    path.join(basePath, 'index.ts'),
  ];

  return candidates.find(candidate => fs.existsSync(candidate) && candidate.startsWith(srcDir)) ?? null;
}

function ensureUsage(usedExports, modulePath) {
  const key = toPosix(modulePath);
  if (!usedExports.has(key)) usedExports.set(key, new Set());
  return usedExports.get(key);
}

function collectExportedNames(node) {
  if (ts.isVariableStatement(node)) {
    return node.declarationList.declarations
      .filter(declaration => ts.isIdentifier(declaration.name))
      .map(declaration => declaration.name.text);
  }

  if ('name' in node && node.name && ts.isIdentifier(node.name)) {
    return [node.name.text];
  }

  return [];
}

function hasExportModifier(node) {
  return Boolean(node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword));
}

function collectFromFile(filePath, sourceFile, exportedSymbols, usedExports) {
  const fileKey = toPosix(filePath);

  for (const node of sourceFile.statements) {
    if (hasExportModifier(node)) {
      for (const name of collectExportedNames(node)) {
        exportedSymbols.push({ file: fileKey, name, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 });
      }
    }

    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const element of node.exportClause.elements) {
        exportedSymbols.push({
          file: fileKey,
          name: element.name.text,
          line: sourceFile.getLineAndCharacterOfPosition(element.getStart(sourceFile)).line + 1,
        });
      }
    }

    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const resolved = resolveModule(filePath, node.moduleSpecifier.text);
      if (!resolved || !node.importClause) continue;

      const used = ensureUsage(usedExports, resolved);
      const { name, namedBindings } = node.importClause;
      if (name) used.add('default');
      if (namedBindings && ts.isNamespaceImport(namedBindings)) used.add('*');
      if (namedBindings && ts.isNamedImports(namedBindings)) {
        for (const element of namedBindings.elements) {
          used.add(element.propertyName?.text ?? element.name.text);
        }
      }
    }
  }

  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const resolved = resolveModule(filePath, node.arguments[0].text);
      if (resolved) ensureUsage(usedExports, resolved).add('*');
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

const files = walk(srcDir);
const exportedSymbols = [];
const usedExports = new Map();

for (const filePath of files) {
  const sourceText = fs.readFileSync(filePath, 'utf8');
  const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true);
  collectFromFile(filePath, sourceFile, exportedSymbols, usedExports);
}

const unused = exportedSymbols.filter(({ file, name }) => {
  const used = usedExports.get(file);
  return !used?.has('*') && !used?.has(name);
});

if (unused.length > 0) {
  console.error('Unused exported symbols found:');
  for (const symbol of unused) {
    console.error(`- ${symbol.file}:${symbol.line} ${symbol.name}`);
  }
  process.exit(1);
}

console.log('Unused exports check passed.');
