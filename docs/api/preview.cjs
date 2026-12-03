const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const swagger = require('swagger-ui-dist');
const swaggerDir = swagger.getAbsoluteFSPath();

const assets = new Map([
  ['/', [path.join(__dirname, 'index.html'), 'text/html; charset=utf-8']],
  ['/index.html', [path.join(__dirname, 'index.html'), 'text/html; charset=utf-8']],
  ['/openapi.json', [path.join(__dirname, 'openapi.json'), 'application/json; charset=utf-8']],
  ['/openapi.yaml', [path.join(__dirname, 'openapi.yaml'), 'application/yaml; charset=utf-8']],
  ['/swagger-ui.css', [path.join(swaggerDir, 'swagger-ui.css'), 'text/css; charset=utf-8']],
  ['/swagger-ui-bundle.js', [path.join(swaggerDir, 'swagger-ui-bundle.js'), 'text/javascript; charset=utf-8']],
]);

const port = Number(process.env.DOCS_PORT ?? 8080);
const server = createServer(async (request, response) => {
  const [pathname] = request.url.split('?');
  const asset = assets.get(pathname);
  if (!asset) {
    response.writeHead(404).end('File not found');
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const [file, type] = asset;
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    console.error(`Could not read ${pathname}: ${error.message}`);
    response.writeHead(500).end('Could not read documentation asset');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`HireD Swagger UI is available at http://127.0.0.1:${server.address().port}/`);
});
