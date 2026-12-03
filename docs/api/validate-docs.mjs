import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import SwaggerParser from '@apidevtools/swagger-parser';
import GithubSlugger from 'github-slugger';
import MarkdownIt from 'markdown-it';
import { parse, stringify } from 'yaml';

const apiDir = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.dirname(apiDir);
const spec = JSON.parse(readFileSync(path.join(apiDir, 'openapi.json'), 'utf8'));
const yamlFile = path.join(apiDir, 'openapi.yaml');

if (process.argv.includes('--write')) {
  const header = '# Generated from openapi.json by npm --prefix docs run api:sync.\n';
  writeFileSync(yamlFile, header + stringify(spec, { lineWidth: 0 }));
  console.log('Regenerated openapi.yaml from openapi.json');
} else {
  const operations = await validateApi();
  console.log(`OpenAPI validation passed for ${operations} operations. JSON and YAML match.`);
  const { pages, links } = validateNavigation();
  console.log(`Markdown validation passed for ${links} local links. All ${pages} pages are reachable from docs/README.md.`);
}

async function validateApi() {
  const yaml = parse(readFileSync(yamlFile, 'utf8'));
  assert(isDeepStrictEqual(yaml, spec), 'Regenerate YAML with npm --prefix docs run api:sync');
  const ids = new Set();
  const methods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);
  let operations = 0;

  for (const [route, item] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (!methods.has(method)) continue;
      operations++;
      const label = `${method.toUpperCase()} ${route}`;
      if (operation.operationId) {
        assert(!ids.has(operation.operationId), `${label} duplicates operation ID ${operation.operationId}`);
        ids.add(operation.operationId);
      }
      for (const requirement of operation.security ?? spec.security ?? []) {
        for (const name of Object.keys(requirement)) {
          assert(Object.hasOwn(spec.components?.securitySchemes ?? {}, name), `${label} uses undefined security scheme ${name}`);
        }
      }
    }
  }

  assertLocalReferences(spec);
  await SwaggerParser.validate(structuredClone(spec), { resolve: { external: false } });
  return operations;
}

function assertLocalReferences(value) {
  if (!value || typeof value !== 'object') return;
  if (typeof value.$ref === 'string') {
    assert(value.$ref.startsWith('#/'), `Expected a bundled reference, found ${value.$ref}`);
  }
  for (const entry of Object.values(value)) assertLocalReferences(entry);
}

function validateNavigation() {
  const markdown = new MarkdownIt({ html: true });
  const validateLink = markdown.validateLink.bind(markdown);
  markdown.validateLink = url => /^file:/i.test(url) || validateLink(url);
  const pages = new Map(markdownFiles(docsDir).map(file => [file, readPage(markdown, file)]));
  const failures = [];
  let links = 0;

  for (const [file, page] of pages) {
    for (const { url, line } of page.links) {
      if (!/^file:/i.test(url) && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) continue;
      links++;
      const error = validateTarget(markdown, pages, file, page, url);
      if (error) failures.push(`${path.relative(docsDir, file)}:${line} ${error}`);
    }
  }

  const reached = new Set();
  const pending = [path.join(docsDir, 'README.md')];
  for (const file of pending) {
    if (reached.has(file)) continue;
    reached.add(file);
    pending.push(...pages.get(file).targets);
  }
  for (const file of pages.keys()) {
    if (!reached.has(file)) failures.push(`${path.relative(docsDir, file)} is unreachable from docs/README.md`);
  }
  if (failures.length) throw new Error(`Documentation navigation failed:\n${failures.join('\n')}`);
  return { pages: pages.size, links };
}

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') return markdownFiles(file);
    return entry.isFile() && file.endsWith('.md') ? [file] : [];
  });
}

function readPage(markdown, file) {
  const tokens = markdown.parse(readFileSync(file, 'utf8'), {});
  const slugger = new GithubSlugger();
  const anchors = new Set();
  const links = [];
  let line = 1;

  for (const [index, token] of tokens.entries()) {
    if (token.map) line = token.map[0] + 1;
    if (token.type === 'inline' && tokens[index - 1]?.type === 'heading_open') {
      const heading = token.children.map(child => child.type === 'html_inline' ? '' : child.content).join('');
      anchors.add(slugger.slug(heading));
    }

    for (const child of token.children ?? []) {
      const attribute = child.type === 'link_open' ? 'href' : child.type === 'image' ? 'src' : null;
      if (attribute) links.push({ url: child.attrGet(attribute), line });
    }

    const html = token.type === 'html_block' ? token.content : (token.children ?? [])
      .filter(child => child.type === 'html_inline').map(child => child.content).join('');
    for (const match of html.matchAll(/<(?:a|img)\b[^>]*?\s(href|src|id|name)=["']([^"']+)["']/gi)) {
      if (match[1] === 'id' || match[1] === 'name') anchors.add(match[2]);
      else links.push({ url: match[2], line });
    }
  }

  return { anchors, links, targets: new Set() };
}

function validateTarget(markdown, pages, file, page, url) {
  if (/^file:/i.test(url)) return `Use a repository-relative link in place of ${url}`;
  const [rawPath, rawAnchor] = url.split('#');
  const pathname = decodeURIComponent(rawPath.split('?')[0]);
  let target = pathname ? path.resolve(path.dirname(file), pathname) : file;
  if (!existsSync(target)) return `Missing link target ${url}`;
  if (statSync(target).isDirectory()) {
    target = ['README.md', 'index.md', 'index.html'].map(index => path.join(target, index)).find(existsSync);
    if (!target) return;
  }

  const destination = pages.get(target);
  if (rawAnchor && target.endsWith('.md') && !/^L\d+(?:-L\d+)?$/.test(rawAnchor)) {
    const anchors = destination?.anchors ?? readPage(markdown, target).anchors;
    if (!anchors.has(decodeURIComponent(rawAnchor))) return `Missing section anchor ${url}`;
  }
  if (destination && target !== file) page.targets.add(target);
}
