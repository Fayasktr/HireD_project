import { fileURLToPath } from 'node:url';
import parser from '@typescript-eslint/parser';
import ts from 'typescript';

const config = ts.getParsedCommandLineOfConfigFile(
  fileURLToPath(new URL('./tsconfig.json', import.meta.url)),
  {},
  { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} },
);
const { options } = config;
const host = ts.createCompilerHost(options);
const cache = ts.createModuleResolutionCache(host.getCurrentDirectory(), host.getCanonicalFileName, options);
const aliasPrefixes = Object.keys(options.paths ?? {}).map((alias) => alias.slice(0, -1));
const mockMethods = new Set(['mock', 'doMock', 'unmock', 'doUnmock', 'importActual', 'importMock']);

const extensionless = {
  meta: {
    schema: [],
    messages: { extension: 'Remove the extension from this internal TypeScript import.' },
  },
  create(context) {
    function check(node) {
      const name = node?.type === 'TemplateLiteral' && !node.expressions.length
        ? node.quasis[0].value.cooked
        : node?.value;
      if (typeof name !== 'string' || !/\.[cm]?[jt]sx?$/.test(name)) return;
      if (!/^\.\.?\//.test(name) && !aliasPrefixes.some((prefix) => name.startsWith(prefix))) return;

      const target = ts.resolveModuleName(name, context.filename, options, host, cache).resolvedModule;
      if (target && !target.isExternalLibraryImport && /^\.[cm]?tsx?$/.test(target.extension)) {
        context.report({ node, messageId: 'extension' });
      }
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source),
      TSExternalModuleReference: (node) => check(node.expression),
      TSModuleDeclaration: (node) => check(node.id),
      'CallExpression[callee.object.name="vi"][callee.computed=false]'(node) {
        if (mockMethods.has(node.callee.property.name)) check(node.arguments[0]);
      },
    };
  },
};

export default [
  { ignores: ['dist/**', 'graphify-out/**', '**/generated/**'] },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: { parser },
    plugins: { backend: { rules: { 'extensionless-imports': extensionless } } },
    rules: { 'backend/extensionless-imports': 'error' },
  },
];
