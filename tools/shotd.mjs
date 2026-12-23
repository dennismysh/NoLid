// Dev server + serialised screenshot daemon. One browser, one queue, shared by everyone.
// GET  /...            static files from the project root
// POST /__shot  {url,w,h,dpr,steps:[{eval,wait,shot}],timeout}  → {ok,shots,logs,results}
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const PORT = +(process.env.PORT || 8123);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

let browser = null, uses = 0;
async function getBrowser() {
  if (browser && browser.isConnected() && uses < 60) { uses++; return browser; }
  if (browser) { try { await browser.close(); } catch {} }
  uses = 1;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  return browser;
}

let chain = Promise.resolve();
const enqueue = fn => (chain = chain.then(fn, fn));

async function shoot(job) {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: { width: job.w || 390, height: job.h || 780 }, deviceScaleFactor: job.dpr || 1, hasTouch: !!job.touch, isMobile: !!job.touch });
  const page = await ctx.newPage();
  const logs = [], results = [], shots = [];
  page.on('console', m => { if (logs.length < 80) logs.push(`[${m.type()}] ${m.text()}`.slice(0, 1200)); });
  page.on('pageerror', e => logs.push('[pageerror] ' + (e.stack || e.message || String(e)).slice(0, 1500)));
  page.on('requestfailed', r => logs.push('[requestfailed] ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`); });
  const t0 = Date.now();
  let ok = true;
  try {
    const url = job.url.startsWith('http') ? job.url : `http://127.0.0.1:${PORT}/${job.url.replace(/^\//, '')}`;
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    try { await page.waitForFunction(() => window.__ready === true || window.__failed, null, { timeout: job.timeout || 60000 }); }
    catch { logs.push('[shotd] window.__ready never became true'); }
    const failed = await page.evaluate(() => window.__failed || null);
    if (failed) { ok = false; logs.push('[__failed] ' + failed); }
    for (const s of job.steps || [{ shot: job.out }]) {
      if (s.wait) await page.waitForTimeout(s.wait);
      if (s.key) await page.keyboard.press(s.key);
      if (s.tap) await page.mouse.click(s.tap[0], s.tap[1]);
      if (s.swipe) { const [x0, y0, x1, y1] = s.swipe; await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2); await page.mouse.move(x1, y1); await page.mouse.up(); }
      if (s.eval) { const r = await page.evaluate(async src => { const f = new Function('return (async()=>{' + src + '})()'); const v = await f(); try { return JSON.parse(JSON.stringify(v ?? null)); } catch { return String(v); } }, s.eval); results.push(r); }
      if (s.shot) { const p = path.isAbsolute(s.shot) ? s.shot : path.join(ROOT, s.shot); fs.mkdirSync(path.dirname(p), { recursive: true }); await page.screenshot({ path: p, type: p.endsWith('.png') ? 'png' : 'jpeg', ...(p.endsWith('.png') ? {} : { quality: 90 }), timeout: 90000 }); shots.push(p); }
    }
  } catch (e) { ok = false; logs.push('[shotd] ' + (e.stack || e).toString().slice(0, 1500)); }
  try { await ctx.close(); } catch {}
  return { ok, ms: Date.now() - t0, shots, results, logs };
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/__shot') {
    let body = ''; req.on('data', d => body += d); req.on('end', () => {
      let job; try { job = JSON.parse(body); } catch (e) { res.writeHead(400); return res.end(String(e)); }
      enqueue(() => shoot(job)).then(r => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(r)); }).catch(e => { res.writeHead(500); res.end(String(e)); });
    });
    return;
  }
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('shotd on ' + PORT));
