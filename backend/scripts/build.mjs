import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const configPath = fileURLToPath(new URL('../tsconfig.build.json', import.meta.url));
const config = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: report,
});
if (!config || config.errors.length) {
  config?.errors.forEach(report);
  process.exit(1);
}

const { options } = config;
const host = ts.createCompilerHost(options);
const program = ts.createProgram(config.fileNames, options, host);
const cache = ts.createModuleResolutionCache(host.getCurrentDirectory(), host.getCanonicalFileName, options);
const aliasPrefixes = Object.keys(options.paths ?? {}).map((alias) => alias.slice(0, -1));
const outputExtensions = { '.ts': '.js', '.tsx': '.js', '.mts': '.mjs', '.cts': '.cjs' };
const { diagnostics, emitSkipped } = program.emit(undefined, undefined, undefined, false, {
  after: [makeNodeImportsExplicit],
});
diagnostics.forEach(report);
if (emitSkipped) process.exitCode = 1;

function report(diagnostic) {
  process.stderr.write(ts.formatDiagnosticsWithColorAndContext([diagnostic], {
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getCanonicalFileName: (file) => file,
    getNewLine: () => ts.sys.newLine,
  }));
}

function makeNodeImportsExplicit(context) {
  return (source) => {
    function visit(node) {
      let specifier;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        specifier = node.moduleSpecifier;
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        specifier = node.arguments[0];
      }

      return ts.visitEachChild(node, (child) => {
        if (child === specifier && ts.isStringLiteralLike(child)) {
          return toNodeSpecifier(child, source.fileName);
        }
        return visit(child);
      }, context);
    }
    return ts.visitNode(source, visit);
  };
}

function toNodeSpecifier(literal, sourceFile) {
  const name = literal.text;
  if (!/^\.\.?\//.test(name) && !aliasPrefixes.some((prefix) => name.startsWith(prefix))) return literal;

  const target = ts.resolveModuleName(name, sourceFile, options, host, cache).resolvedModule;
  const extension = outputExtensions[target?.extension];
  if (!extension || !program.getSourceFile(target.resolvedFileName)) return literal;

  // The emit mirrors src/, so relative paths between source files also work in dist/.
  const relative = path.relative(path.dirname(sourceFile), target.resolvedFileName)
    .split(path.sep).join('/');
  const output = relative.slice(0, -target.extension.length) + extension;
  const specifier = output.startsWith('../') ? output : './' + output;
  return ts.setTextRange(ts.factory.createStringLiteral(specifier), literal);
}
