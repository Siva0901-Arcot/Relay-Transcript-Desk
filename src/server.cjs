const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2'); }

const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const cfg = () => ({ clientId: process.env.WEBEX_CLIENT_ID, clientSecret: process.env.WEBEX_CLIENT_SECRET,
  redirectUri: process.env.WEBEX_REDIRECT_URI || 'http://localhost:4173/oauth/callback',
  scopes: process.env.WEBEX_SCOPES || '', apiBase: process.env.WEBEX_API_BASE_URL,
  orgId: process.env.WEBEX_ORG_ID });
let token = null; // memory only; never written to disk or returned to renderer
let pendingState = null;
const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const readBody = req => new Promise((resolve, reject) => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e6) reject(new Error('Request too large')); }); req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { reject(new Error('Invalid JSON')); } }); });
async function startServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost:4173');
    try {
      if (url.pathname === '/api/status') return send(res, 200, { connected: !!token, configured: !!(cfg().clientId && cfg().clientSecret && cfg().scopes && cfg().apiBase && cfg().orgId) });
      if (url.pathname === '/api/login') {
        const c = cfg(); if (!c.clientId || !c.clientSecret || !c.scopes) return send(res, 400, { error: 'Configure Webex client ID, secret, and approved scopes in .env.' });
        pendingState = crypto.randomBytes(24).toString('hex');
        const auth = new URL('https://webex.com/v1/authorize'); auth.search = new URLSearchParams({ response_type: 'code', client_id: c.clientId, redirect_uri: c.redirectUri, scope: c.scopes, state: pendingState }).toString();
        res.writeHead(302, { location: auth.toString(), 'cache-control': 'no-store' }); return res.end();
      }
      if (url.pathname === '/oauth/callback') {
        const c = cfg(); if (url.searchParams.get('state') !== pendingState || !pendingState) return send(res, 400, { error: 'OAuth state validation failed. Restart sign-in.' });
        pendingState = null; if (url.searchParams.get('error')) return res.end('Webex sign-in was cancelled. You can close this window.');
        const response = await fetch('https://webex.com/v1/access_token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: c.clientId, client_secret: c.clientSecret, code: url.searchParams.get('code'), redirect_uri: c.redirectUri }) });
        const payload = await response.json(); if (!response.ok) throw new Error(payload.error_description || payload.error || 'Token exchange failed');
        token = { accessToken: payload.access_token, expiresAt: Date.now() + (payload.expires_in || 0) * 1000 };
        res.writeHead(302, { location: '/' }); return res.end();
      }
      if (url.pathname === '/api/logout' && req.method === 'POST') { token = null; return send(res, 200, { ok: true }); }
      if (url.pathname === '/api/transcripts' && req.method === 'POST') {
        if (!token || token.expiresAt < Date.now()) { token = null; return send(res, 401, { error: 'Sign in to Webex again.' }); }
        const c = cfg(); if (!c.apiBase || !c.orgId) return send(res, 400, { error: 'Set WEBEX_API_BASE_URL and WEBEX_ORG_ID in .env.' });
        const body = await readBody(req); const ids = [...new Set((body.ids || []).map(x => String(x).trim()).filter(Boolean))];
        if (!ids.length) return send(res, 400, { error: 'Enter at least one interaction ID.' });
        const results = [];
        for (let i = 0; i < ids.length; i += 10) {
          const batch = ids.slice(i, i + 10);
          const r = await fetch(`${c.apiBase.replace(/\/$/, '')}/v1/captures/query`, { method: 'POST', headers: { authorization: `Bearer ${token.accessToken}`, accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ query: { orgId: c.orgId, urlExpiration: 10, taskIds: batch, includeAllDigitalVersions: true } }) });
          if (!r.ok) { const detail = await r.text(); throw new Error(`Captures API returned ${r.status}: ${detail.slice(0, 400)}`); }
          const payload = await r.json(); results.push(...(payload.data || []));
        }
        return send(res, 200, { data: results });
      }
      if (url.pathname === '/') { res.writeHead(200, { 'content-type': mime['.html'] }); return fs.createReadStream(path.join(root, 'index.html')).pipe(res); }
      send(res, 404, { error: 'Not found' });
    } catch (e) { send(res, 500, { error: e.message }); }
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(4173, '127.0.0.1', () => resolve(server)); });
}
if (require.main === module) startServer().then(() => console.log('Relay listening at http://localhost:4173'));
module.exports = { startServer };
