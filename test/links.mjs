// Comprueba que ningún enlace interno de dist/ apunte a una página que no existe. Uso: node test/links.mjs
import fs from 'node:fs'; import path from 'node:path';
const root = 'dist'; const bad = {}; let n = 0;
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (f.endsWith('.html')) check(p); } };
const B = process.env.BASE || '/';
const exists = (u) => { u = u.split('#')[0].split('?')[0]; if (B !== '/' && u.startsWith(B)) u = '/' + u.slice(B.length); if (!u || u === '/') return true; let p = path.join(root, decodeURIComponent(u)); if (fs.existsSync(p) && fs.statSync(p).isFile()) return true; if (fs.existsSync(path.join(p, 'index.html'))) return true; return false; };
const check = (p) => { const h = fs.readFileSync(p, 'utf8'); for (const m of h.matchAll(/href="(\/[^"]*)"/g)) { n++; const u = m[1]; if (u.startsWith('//')) continue; if (!exists(u)) { const k = u.split('#')[0].split('?')[0]; (bad[k] = bad[k] || []).push(p.replace('dist', '')); } } };
walk(root);
const e = Object.entries(bad).sort((a, b) => b[1].length - a[1].length);
if (e.length) { console.log('✖ Enlaces internos rotos:', e.length); e.slice(0, 25).forEach(([u, l]) => console.log(l.length, u, l[0])); process.exit(1); } else console.log('✔ Enlaces internos OK (' + n + ' revisados)');
