// Local development server. Vercel serves public/ and invokes the same handlers directly.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const securityHeaders = require('./vercel.json').headers[0].headers;
const root = path.join(__dirname,'public');
const handlers = new Map([
  ['/api/explain', require('./api/explain')],
  ['/api/report', require('./api/report')],
  ['/api/chat', require('./api/chat')]
]);
const types = {
  '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript',
  '.wasm':'application/wasm', '.woff2':'font/woff2', '.png':'image/png', '.svg':'image/svg+xml',
  '.jpg':'image/jpeg', '.json':'application/json', '.pdf':'application/pdf'
};

function makeServer() {
  return http.createServer(async (req,res) => {
    for (const {key,value} of securityHeaders) res.setHeader(key,value);
    res.status = code => { res.statusCode=code; return res; };
    res.json = data => { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify(data)); };
    try {
      const url = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if (handlers.has(url)) {
        res.setHeader('Cache-Control','private, no-store');
        const max = {'/api/report':4100000, '/api/chat':require('./lib/chat').MAX_BYTES, '/api/explain':1024}[url];
        const chunks = [];
        let length = 0;
        for await (const chunk of req) {
          length += chunk.length;
          if (length > max) return res.status(413).json({error:'large'});
          chunks.push(chunk);
        }
        try { req.body = length ? JSON.parse(Buffer.concat(chunks).toString()) : null; }
        catch { return res.status(400).json({error:'invalid'}); }
        return await handlers.get(url)(req,res);
      }
      const file = path.resolve(root, '.' + (url === '/' ? '/index.html' : url));
      if (!file.startsWith(root+path.sep)) throw Error();
      const data = await fs.readFile(file);
      const type = types[path.extname(file)] || 'application/octet-stream';
      res.setHeader('Content-Type',type + (type.startsWith('text/') ? '; charset=utf-8':''));
      res.end(data);
    } catch { res.status(404).end('Page unavailable'); }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  makeServer().listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port));
}
module.exports = makeServer;
