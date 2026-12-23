#!/usr/bin/env node
// Screenshot client. Usage:
//   node tools/shot.mjs <page> --out shots/x.jpg [--w 390 --h 780 --dpr 1] [--eval "js"] [--out2 …]
//   node tools/shot.mjs <page> --steps '[{"eval":"__step(2)"},{"shot":"shots/a.jpg"},{"eval":"__step(3)"},{"shot":"shots/b.jpg"}]'
// The page must set window.__ready=true after its first frame is drawn. Starts the daemon if it is not running.
import { spawn } from 'node:child_process';
import path from 'node:path';
const PORT = +(process.env.PORT || 8123);
const a = process.argv.slice(2), page = a[0], o = {};
for (let i = 1; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
const steps = o.steps ? JSON.parse(o.steps) : [...(o.eval ? [{ eval: o.eval }] : []), { shot: o.out || 'shots/out.jpg' }];
const job = { url: page, w: +(o.w || 390), h: +(o.h || 780), dpr: +(o.dpr || 1), touch: o.touch === '1', steps, timeout: +(o.timeout || 60000) };
const post = () => fetch(`http://127.0.0.1:${PORT}/__shot`, { method: 'POST', body: JSON.stringify(job), signal: AbortSignal.timeout(600000) });
let res;
try { res = await post(); } catch {
  spawn(process.execPath, [path.join(path.dirname(new URL(import.meta.url).pathname), 'shotd.mjs')], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 250)); try { res = await post(); break; } catch {} }
}
const r = await res.json();
console.log(`${r.ok ? 'ok' : 'FAILED'} in ${r.ms}ms`); r.shots.forEach(s => console.log('shot ' + s)); r.results.forEach(x => console.log('eval → ' + JSON.stringify(x)));
r.logs.filter(l => !/GPU stall|swiftshader|GL Driver Message/i.test(l)).forEach(l => console.log(l));
process.exit(r.ok ? 0 : 1);
