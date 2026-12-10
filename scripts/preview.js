/* Serve the editor and its storage shim locally without installing the extension. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const extension = path.resolve(__dirname, '../extension');
const storageShim = path.resolve(__dirname, '../tests/chrome-smoke.js');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2'
};

http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const name = pathname === '/' ? 'canvas.html' : pathname.slice(1);
  const file = name === 'mock-storage.js' ? storageShim : path.resolve(extension, name);
  const type = types[path.extname(file)];
  if (!type || (file !== storageShim && !file.startsWith(extension + path.sep))) {
    response.writeHead(404).end();
    return;
  }
  fs.readFile(file, (error, contents) => {
    if (error) { response.writeHead(404).end(); return; }
    const body = name === 'canvas.html'
      ? contents.toString('utf8').replace('<head>', '<head><script src="/mock-storage.js"></script>')
      : contents;
    response.writeHead(200, { 'Content-Type': type }).end(body);
  });
}).listen(8765, '127.0.0.1', () => console.log('Theme canvas: http://127.0.0.1:8765'));
