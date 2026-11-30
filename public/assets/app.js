(() => {
  'use strict';
  const BASE = document.body.dataset.base || '/';
  const PAGE = document.body.dataset.page || location.pathname;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const qs = new URLSearchParams(location.search);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const dec = (r) => (r == null ? '–' : String(r).replace('.', ','));
  const num = (n) => (n == null ? '–' : Number(n).toLocaleString('es-ES'));
  const memo = {};
  const getJson = (f) => memo[f] || (memo[f] = fetch(BASE + 'data/' + f).then((r) => r.json()));
  const getShips = () => getJson('ships.json');
  const getConfig = () => getJson('config.json').catch(() => ({}));
  const uid = () => { let id = store.get('mc_uid'); if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24); store.set('mc_uid', id); } return id; };
  const me = () => store.get('mc_me', {});

  // Clave privada de este navegador: demuestra a la API que el perfil es tuyo (el id es público, la clave no sale de aquí)
  const ukeyOf = () => { try { let k = localStorage.getItem('mc_ukey'); if (!k || !/^[a-f0-9]{32,64}$/.test(k)) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('mc_ukey', k); } return k; } catch { return ''; } };
  async function api(path, opts = {}) {
    const cfg = await getConfig();
    if (!cfg.api) throw new Error('noapi');
    const r = await fetch(cfg.api.replace(/\/$/, '') + path, { method: opts.body ? 'POST' : 'GET', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, body: opts.body ? JSON.stringify({ ...opts.body, ukey: ukeyOf() }) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { data: j });
    return j;
  }
  const hasApi = async () => !!(await getConfig()).api;
  const track = (name, target = '', variant = '') => api('/evt', { body: { name, page: PAGE, target, variant } }).catch(() => {});
  // ---------- Velocidad real de los visitantes (LCP, CLS, INP), 1 de cada 4 visitas, sin datos personales ----------
  try { if (Math.random() < 0.25 && 'PerformanceObserver' in window) {
    const kind = (location.pathname.split('/')[1] || 'portada').slice(0, 20); let lcp = 0, cls = 0, inp = 0, sent = 0;
    new PerformanceObserver((l) => { const e = l.getEntries().pop(); if (e) lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) inp = Math.max(inp, Math.round(e.duration)); }).observe({ type: 'event', buffered: true, durationThreshold: 40 }); } catch {}
    const send = () => { if (sent || !lcp) return; sent = 1; const dev = matchMedia('(max-width:760px)').matches ? 'm' : 'd'; getConfig().then((c) => { if (!c.api) return; const b = JSON.stringify({ name: 'vitals', page: kind, target: `${lcp}|${cls.toFixed(3)}|${inp}`, variant: dev }); navigator.sendBeacon ? navigator.sendBeacon(c.api.replace(/\/$/, '') + '/evt', new Blob([b], { type: 'text/plain' })) : fetch(c.api.replace(/\/$/, '') + '/evt', { method: 'POST', body: b, keepalive: true }); }); };
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
  } } catch {}

  // ---------- Tema claro / oscuro ----------
  const themeNow = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const themeLbl = () => $$('.js-theme span').forEach((s) => { s.textContent = themeNow() === 'dark' ? 'Modo claro' : 'Modo oscuro'; });
  themeLbl();
  $$('.js-theme').forEach((b) => b.addEventListener('click', () => {
    const next = themeNow() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('mc_theme', next); } catch {}
    themeLbl();
  }));
  // Altura real de la cabecera fija: las pestañas de sección se pegan justo debajo (antes quedaban tapadas)
  { const hd = $('header.top'); const setH = () => hd && document.documentElement.style.setProperty('--hdr', hd.offsetHeight + 'px'); setH(); addEventListener('resize', setH, { passive: true }); if (hd && 'ResizeObserver' in window) new ResizeObserver(setH).observe(hd); }
  // Pie: columnas plegadas en móvil (en escritorio, abiertas)
  if (matchMedia('(max-width: 800px)').matches) $$('.fcol').forEach((d) => { d.open = false; });
  // Menú: el botón dice "Cerrar menú" cuando está abierto
  $$('.burger').forEach((d) => d.addEventListener('toggle', () => { const s = $('summary', d); if (s) s.setAttribute('aria-label', d.open ? 'Cerrar menú' : 'Abrir menú'); }));

  // ---------- Service worker (PWA) ----------
  if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {}));

  // ---------- Aviso de idioma y moneda para visitantes de fuera de España (una vez por navegador) ----------
  try { const lang = (navigator.language || 'es-ES'); const CUR = { 'es-MX': 'MXN', 'es-AR': 'ARS', 'es-CO': 'COP', 'es-CL': 'CLP', 'es-PE': 'PEN', 'es-US': 'USD', 'en-US': 'USD', 'en-GB': 'GBP', 'es-UY': 'UYU', 'es-DO': 'DOP' }; const cur = CUR[lang];
    if ((cur || !/^es\b/i.test(lang)) && !store.get('mc_locale_ok', 0)) { const bar = document.createElement('div'); bar.className = 'locale-bar small'; bar.setAttribute('role', 'status');
      bar.innerHTML = `<span>${/^es\b/i.test(lang) ? 'Los precios están en euros (€).' : 'Esta web está en español y los precios en euros (€).'} <span class="js-fx"></span></span><button type="button" class="btn btn-ghost btn-sm" aria-label="Cerrar aviso">✕</button>`;
      document.body.append(bar); /* aviso flotante: no empuja el contenido (sin saltos de diseño) */ $('button', bar).addEventListener('click', () => { store.set('mc_locale_ok', 1); bar.remove(); });
      setTimeout(() => { bar.classList.add('gone'); setTimeout(() => bar.remove(), 400); }, 9000);
      if (['USD', 'MXN', 'GBP'].includes(cur)) fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=' + cur).then((r) => r.json()).then((j) => { const v = j?.rates?.[cur]; if (v) $('.js-fx', bar).textContent = `Hoy, 1 € ≈ ${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(v)} ${cur} (cambio del BCE).`; }).catch(() => {}); } } catch {}

  // ---------- Autocompletar global ----------
  const gq = $('#gq'), gl = $('#gq-list');
  // Atajo: "/" lleva al buscador (como en GitHub o YouTube), salvo si ya se está escribiendo
  if (gq) document.addEventListener('keydown', (e) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t.closest && t.closest('input,textarea,select,[contenteditable]')) return; e.preventDefault(); gq.focus(); });
  if (gq) {
    let idx = [], active = -1;
    const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const loadIdx = () => (idx.length ? Promise.resolve() : getJson('index.json').then((d) => { idx = d.map((x) => [...x, norm(x[0])]); }));
    gq.addEventListener('focus', loadIdx, { once: true });
    const render = async () => {
      await loadIdx();
      const q = norm(gq.value.trim());
      if (q.length < 2) {
        // Campo vacío: búsquedas recientes y atajos populares
        const rec = store.get('mc_recent_q', []);
        const pop = [['Chollos de cruceros', '/ofertas/chollos/', 'Ofertas'], ['Cruceros desde Barcelona', '/ofertas/desde-barcelona/', 'Ofertas'], ['Islas griegas', '/ofertas/mediterraneo-oriental/', 'Ofertas'], ['Caribe', '/ofertas/caribe/', 'Ofertas'], ['Fiordos noruegos', '/ofertas/fiordos-noruegos/', 'Ofertas']];
        const items = [...rec.map((r) => [r[0], r[1], 'Reciente']), ...pop].slice(0, 8);
        gl.innerHTML = items.map((h, i) => `<li role="option" id="ac-${i}"><a href="${BASE}${h[1].slice(1)}"><b>${esc(h[0])}</b><span>${esc(h[2])}</span></a></li>`).join(''); gl.hidden = !items.length; active = -1; return;
      }
      // Coincidencia exacta de texto; si no hay, tolera una letra de diferencia por palabra (faltas de ortografía)
      const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
      let hits = idx.filter((x) => x[3].includes(q)).sort((a, b) => a[3].indexOf(q) - b[3].indexOf(q) || a[0].length - b[0].length).slice(0, 8);
      if (!hits.length) { const ws = q.split(/\s+/).filter((w) => w.length >= 2); hits = idx.filter((x) => { const xw = x[3].split(/[^a-z0-9]+/); return ws.length && ws.every((w) => xw.some((y) => y.startsWith(w) || (w.length >= 5 && lev1(w, y)))); }).slice(0, 8); }
      active = -1;
      // También salidas concretas (y las próximas del barco si se busca un barco)
      let offs = [];
      try { if (q.length >= 3) { const all = await (window.__mcOffers = window.__mcOffers || getJson('ofertas.json')); const ws = q.split(/\s+/).filter(Boolean);
        offs = all.filter((o) => { const t = norm([o.sn, o.t, o.p, ...(o.pts || [])].join(' ')); return ws.every((w) => t.includes(w)); }).sort((a, c) => (norm(c.sn || '').includes(q) - norm(a.sn || '').includes(q)) || a.d.localeCompare(c.d)).slice(0, 4)
          .map((o) => [`${o.sn}: ${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}, ${o.n} ${o.n === 1 ? "noche" : "noches"} desde ${o.p}`, `/salidas/${o.i}/`, (o.r ? `Salida · ${eur(o.r)} con tasas` : `Salida · desde ${eur(o.r || o.pr)}`)]); } } catch {}
      // Resultados agrupados por tipo
      const groups = {}; [...hits, ...offs].forEach((h) => { const u = h[1], g = /^\/salidas\//.test(u) ? 'Salidas' : /^\/barcos\//.test(u) ? 'Barcos' : /^\/destinos\/|^\/ofertas\/[a-z-]+\/$/.test(u) && /Destino|salidas/.test(h[2]) ? 'Destinos y ofertas' : /^\/puertos\/|escala|desde-/.test(u) ? 'Puertos' : /^\/guias\/|Guía/.test(u + h[2]) ? 'Guías' : 'Más'; (groups[g] = groups[g] || []).push(h); });
      let n = 0; const order = ['Barcos', 'Salidas', 'Destinos y ofertas', 'Puertos', 'Guías', 'Más'];
      gl.innerHTML = order.filter((g) => groups[g]).map((g) => `<li class="ac-g" role="presentation" data-g="${g.split(' ')[0].toLowerCase()}">${g}</li>` + groups[g].map((h) => `<li role="option" id="ac-${n++}"><a href="${BASE}${h[1].slice(1)}"><b>${esc(h[0])}</b><span>${esc(h[2])}</span></a></li>`).join('')).join('')
        || `<li class="muted">Sin resultados. ¿Quizá alguno de estos destinos?</li>${[['Mediterráneo', '/ofertas/mediterraneo-occidental/'], ['Islas griegas', '/ofertas/mediterraneo-oriental/'], ['Caribe', '/ofertas/caribe/'], ['Fiordos noruegos', '/ofertas/fiordos-noruegos/'], ['Canarias', '/ofertas/canarias-y-madeira/']].map((h) => `<li role="option" id="ac-${n++}"><a href="${BASE}${h[1].slice(1)}"><b>${h[0]}</b><span>Destino</span></a></li>`).join('')}`;
      gl.hidden = false;
    };
    const saveQ = (a) => { const t = $('b', a)?.textContent || ''; const u = a.getAttribute('href').replace(BASE, '/'); const l = store.get('mc_recent_q', []).filter((r) => r[1] !== u); l.unshift([t, u]); store.set('mc_recent_q', l.slice(0, 5)); };
    gl.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) saveQ(a); });
    gq.addEventListener('focus', render);
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '') && !document.activeElement?.isContentEditable) { e.preventDefault(); gq.focus(); } });
    gq.addEventListener('input', render);
    gq.addEventListener('keydown', (e) => {
      const items = $$('li[role=option]', gl);
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((li, i) => li.classList.toggle('on', i === active)); gq.setAttribute('aria-activedescendant', 'ac-' + active); }
      if (e.key === 'Enter' && active >= 0 && items[active]) { e.preventDefault(); const a = $('a', items[active]); saveQ(a); location.href = a.href; }
      if (e.key === 'Escape') gl.hidden = true;
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.gsearch')) gl.hidden = true; });
  }

  // ---------- Vídeos (facade) ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.yt');
    if (!b || b.querySelector('iframe')) return;
    // Un solo vídeo a la vez: el que estaba sonando vuelve a su miniatura
    document.querySelectorAll('.yt.playing').forEach((o) => { if (o !== b && o.dataset.orig) { o.innerHTML = o.dataset.orig; o.classList.remove('playing'); } });
    b.dataset.orig = b.innerHTML; b.classList.add('playing');
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&rel=0`;
    f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.title = (b.querySelector('.yt-title')?.textContent || b.getAttribute('aria-label') || 'Vídeo').trim();
    b.replaceChildren(f);
    track('video_play', b.dataset.id);
  });

  // Esc para cerrar el vídeo que se está viendo
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; document.querySelectorAll('.yt.playing').forEach((o) => { if (o.dataset.orig) { o.innerHTML = o.dataset.orig; o.classList.remove('playing'); o.focus(); } }); });

  // ---------- Compartir, copiar, imprimir ----------
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('.js-share');
    if (s) {
      const data = { title: s.dataset.title, url: s.dataset.url };
      if (navigator.share) { try { await navigator.share(data); } catch {} } else { try { await navigator.clipboard.writeText(data.url); s.textContent = '¡Enlace copiado!'; } catch {} }
      track('share', data.url);
    }
    const c = e.target.closest('.js-copy');
    if (c) { const t = $(c.dataset.copy); try { await navigator.clipboard.writeText(t.value || t.textContent); c.textContent = '¡Copiado!'; } catch { t.select?.(); } }
    if (e.target.closest('.js-print')) print();
  });

  // ---------- Clics a afiliados y A/B ----------
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-aff]');
    if (a) track('aff_click', a.dataset.aff + ' ' + (a.dataset.page || PAGE));
  });
  getConfig().then((cfg) => {
    $$('.js-ab').forEach((el) => {
      const key = el.dataset.ab, vars = cfg.ab?.[key];
      if (!vars) return;
      const ab = store.get('mc_ab', {});
      if (ab[key] == null) { ab[key] = Math.floor(Math.random() * vars.length); store.set('mc_ab', ab); }
      const txt = String(vars[ab[key]]).replace('{n}', el.dataset.n || ''); const sp = el.querySelector('span'); if (sp && el.querySelector('svg')) sp.textContent = txt; else el.textContent = txt;
      track('ab_view', key, String(ab[key]));
      el.addEventListener('click', () => track('ab_click', key, String(ab[key])));
    });
  });

  // ---------- Favoritos, vistos recientemente, comparador ----------
  const favs = () => store.get('mc_favs', []);
  const syncFavs = () => $$('[data-fav]').forEach((b) => { const on = favs().includes(b.dataset.fav); b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    e.preventDefault();
    const f = favs(), s = b.dataset.fav;
    store.set('mc_favs', f.includes(s) ? f.filter((x) => x !== s) : [s, ...f].slice(0, 50));
    syncFavs(); b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 300);
  });
  syncFavs();
  const shipEl = $('article.ship');
  if (shipEl) store.set('mc_recent', [shipEl.dataset.ship, ...store.get('mc_recent', []).filter((x) => x !== shipEl.dataset.ship)].slice(0, 12));

  const cmpBar = $('.cmp-bar');
  const renderCmpBar = async () => {
    const list = store.get('mc_cmp', []);
    $$('[data-cmp]').forEach((b) => b.classList.toggle('on', list.includes(b.dataset.cmp)));
    if (!cmpBar || !list.length || PAGE.includes('/herramientas/comparar/')) { if (cmpBar) cmpBar.hidden = true; return; }
    const ships = await getShips();
    $('.cmp-bar-list', cmpBar).textContent = list.map((s) => ships.find((x) => x.slug === s)?.name || s).join(' · ');
    cmpBar.hidden = false;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cmp]');
    if (b) { e.preventDefault(); const l = store.get('mc_cmp', []).filter((x) => x !== b.dataset.cmp); l.unshift(b.dataset.cmp); store.set('mc_cmp', l.slice(0, 3)); renderCmpBar(); }
    if (e.target.closest('.js-cmp-clear')) { store.set('mc_cmp', []); renderCmpBar(); }
  });
  renderCmpBar();

  const miniCard = (s) => `<a class="card mini-card" href="${BASE}barcos/${s.slug}/">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy" width="320" height="200">` : ''}<div class="card-body"><span class="eyebrow">${esc(s.lineShort)}</span><h3>${esc(s.name)}</h3><ul class="facts"><li><b>${s.year}</b> año</li><li><b>${num(s.pax)}</b> pasajeros</li><li><b>${dec(s.ratio)}</b> espacio</li></ul></div></a>`;
  const fillShips = async (el, slugs) => { if (!el || !slugs.length) return; const ships = await getShips(); el.innerHTML = slugs.map((s) => ships.find((x) => x.slug === s)).filter(Boolean).map(miniCard).join(''); };
  const mine = $('section.mine');
  if (mine) { const sl = [...new Set([...favs(), ...store.get('mc_recent', [])])].slice(0, 4); if (sl.length) { mine.hidden = false; fillShips($('.mine-grid', mine), sl); } }
  fillShips($('#my-favs'), favs());
  fillShips($('#my-recent'), store.get('mc_recent', []));
  // Ficha de barco: los otros barcos que has visto hace poco
  if (shipEl) { const other = store.get('mc_recent', []).filter((x) => x !== shipEl.dataset.ship).slice(0, 4); if (other.length) { const sec = document.createElement('section'); sec.className = 'block'; sec.innerHTML = '<h2 class="h-sm">Vistos recientemente</h2><div class="grid mine-grid"></div>'; shipEl.appendChild(sec); fillShips($('.mine-grid', sec), other); } }

  // ---------- Formularios de email ----------
  $$('form.lead').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('.form-msg', f);
    const email = f.email.value.trim();
    const extra = f.channel ? { channel: f.channel.value } : {};
    let ok = false;
    try {
      if (f.dataset.source === 'creadores') ok = !!(await api('/alert', { body: { kind: 'creator', email, website: f.website?.value, ...extra } }));
      else ok = !!(await api('/lead', { body: { email, source: f.dataset.source, website: f.website?.value } }));
    } catch { const l = store.get('mc_leads', []); l.push({ email, source: f.dataset.source, ...extra }); store.set('mc_leads', l); }
    msg.innerHTML = (ok ? '¡Hecho! Si te llega un correo para confirmar tu email, púlsalo.' : '¡Apuntado! Te escribiremos en cuanto lancemos los envíos.') + ` <a href="${BASE}gracias/">Siguientes pasos</a>`;
    f.reset();
    const em = $('#exit-modal'); if (em?.open) setTimeout(() => em.close(), 1200);
  }));
  $$('form.follow').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = false;
    try { ok = !!(await api('/follow', { body: { email: f.email.value.trim(), thread: f.dataset.thread } })); } catch {}
    $('.form-msg', f).textContent = ok ? 'Listo: te avisaremos de las ofertas de este barco.' : 'Apuntado. Te avisaremos en cuanto activemos los avisos.';
    f.reset();
  }));
  $$('form.alert-crit').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const crit = f.id === 'crit-form' ? Object.fromEntries(new URLSearchParams(location.search)) : { destino: f.dataset.dest, mes: f.mes?.value, max: f.max?.value };
    let ok = false;
    try { ok = !!(await api('/alert', { body: { kind: 'criteria', email: f.email.value.trim(), website: f.website?.value, ...crit } })); } catch {}
    const l = store.get('mc_crit', []); l.push(crit); store.set('mc_crit', l);
    $('.form-msg', f).innerHTML = (ok ? 'Alerta creada: te escribiremos cuando haya cruceros así.' : 'Alerta guardada. Te escribiremos en cuanto activemos los avisos por email.') + ` <a href="${BASE}gracias/">Siguientes pasos</a>`;
    f.reset();
  }));

  // ---------- Reportar error ----------
  const rep = $('#report-modal');
  let repTarget = '';
  document.addEventListener('click', (e) => { const b = e.target.closest('.js-report'); if (!b) return; e.preventDefault(); repTarget = b.dataset.target; rep?.showModal(); });
  $('.report-form', rep || document)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    let ok = false;
    try { ok = !!(await api('/report', { body: { target: repTarget, reason: f.reason.value, page: PAGE } })); } catch {}
    if (!ok) { const r = store.get('mc_reports', []); r.push({ target: repTarget, reason: f.reason.value, page: PAGE }); store.set('mc_reports', r); }
    $('.form-msg', f).textContent = '¡Gracias! Lo revisamos.'; f.reset(); setTimeout(() => rep.close(), 1200);
  });

  // ---------- Aviso al salir (una vez por semana, solo escritorio) ----------
  const exitM = $('#exit-modal');
  // Sin ventanas emergentes al intentar salir: molestan y no las queremos (las agencias sí las usan)
  if (false && exitM && matchMedia('(pointer:fine)').matches && !PAGE.includes('/herramientas/alerta-precio/')) {
    const last = store.get('mc_exit', 0);
    if (Date.now() - last > 7 * 864e5) {
      const h = (e) => { if (e.clientY <= 0 && !e.relatedTarget && performance.now() > 15000) { document.removeEventListener('mouseout', h); store.set('mc_exit', Date.now()); exitM.showModal(); track('exit_intent'); } };
      document.addEventListener('mouseout', h);
    }
  }

  // ---------- Listado de barcos: filtros en la URL y paginación (datos de ships.json) ----------
  const filters = $('#filters');
  const NL_TAGS = [[/v[ií]deos?|por dentro/g, 'video'], [/solo adultos|sin niñ\w*|adultos/g, 'adultos'], [/famili\w*|niñ\w*|hij\w*|tobog\w*/g, 'familias'], [/lujo\w*|exclusiv\w*/g, 'lujo'], [/españo\w*|espano\w*|castellano/g, 'espanol'], [/espacios\w*|sin agobios|amplio\w*/g, 'espacioso'], [/pequeñ\w*|pequen\w*|íntimo|intimo/g, 'pequeno'], [/nuev\w*|recient\w*|estren\w*/g, 'nuevo'], [/tranquil\w*|relax\w*|pareja\w*/g, 'premium']];
  const fullCard = (s) => `<article class="card ship-card"><a class="card-link" href="${BASE}barcos/${s.slug}/"><div class="ship-art${s.img ? ' has-photo' : ''}" style="--c:${s.color}">${s.img ? `<img src="${esc(s.img)}" alt="${esc(s.name)} navegando" loading="lazy" decoding="async" width="640" height="400" class="ship-photo">` : `<svg viewBox="0 0 340 130" width="300" aria-hidden="true"><path d="M60 78h220v8H60zM80 64h180v10H80zM100 50h140v10H100z" fill="#fff"/><rect x="160" y="36" width="24" height="12" rx="3" fill="${s.color}"/><path d="M8 86H332L304 112H34Z" fill="${s.color}"/></svg>`}${s.v ? `<span class="pill pill-video">▶ ${s.v} vídeo${s.v > 1 ? 's' : ''}</span>` : ''}${s.sc != null ? `<span class="scb ${s.sc >= 85 ? 'sc-a' : s.sc >= 75 ? 'sc-b' : s.sc >= 65 ? 'sc-c' : s.sc >= 50 ? 'sc-d' : 'sc-e'}" title="MejorCrucero Score ${s.sc}/100"><b>${s.sc}</b></span>` : ''}${s.m != null ? `<span class="match">${s.m}% para ti</span>` : ''}</div><div class="card-body"><span class="eyebrow">${esc(s.lineShort)}</span><h3>${esc(s.name)}</h3><ul class="facts"><li><b>${s.year}</b> año</li><li><b>${num(s.pax)}</b> pasajeros</li><li><b>${dec(s.ratio)}</b> espacio</li></ul></div></a><button class="fav" type="button" data-fav="${s.slug}" aria-label="Guardar ${esc(s.name)} en favoritos" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3.2 4.5 6.8 4.5c2 0 3.5 1.1 4.2 2.4h2c.7-1.3 2.2-2.4 4.2-2.4 3.6 0 5.9 3.6 4.4 7.1C19.5 16.4 12 21 12 21Z" fill="currentColor"/></svg></button><button class="cmp-add" type="button" data-cmp="${s.slug}">+ Comparar<span class="sr"> ${esc(s.name)}</span></button></article>`;
  if (filters) {
    const grid = $('#ship-grid'), more = $('#more');
    const PER = 24; let shown = PER, touched = false;
    for (const [k, v] of qs) if (filters[k]) { filters[k].value = v; touched = true; }
    document.addEventListener('click', (e) => { if (!e.target.closest('.js-ship-reset')) return; for (const el of filters.elements) { if (!el.name || el.name === 'orden') continue; if (el.type === 'checkbox') el.checked = false; else el.value = ''; } apply(); });
    const apply = async (resetPage = true) => {
      if (resetPage) shown = PER;
      const ships = await getShips();
      let q = filters.q.value.trim().toLowerCase(); const line = filters.linea.value, size = filters.tam.value, tier = filters.gama.value, sort = filters.orden.value;
      const minSc = +(filters.nota?.value || 0), tag = filters.tag?.value || '';
      // Búsqueda en lenguaje natural: "familia español nuevo", "lujo tranquilo", "barco pequeño"
      const want = new Set(tag ? [tag] : []);
      for (const [re, t] of NL_TAGS) if (re.test(q)) { want.add(t); q = q.replace(re, ' '); }
      q = q.replace(/\b(crucero|cruceros|barco|barcos|para|con|de|en|un|una|el|la|los|las|y|que|mejor|mejores)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const prof = window.MC_profile ? window.MC_profile() : null;
      ships.forEach((s) => { s.m = prof ? window.MC_match(s, prof) : null; });
      const ok = ships.filter((s) => (!q || s.name.toLowerCase().includes(q) || s.lineShort.toLowerCase().includes(q)) && (!line || s.lineSlug === line) && (!size || s.size === size) && (!tier || s.tier === tier) && (!minSc || (s.sc ?? -1) >= minSc) && [...want].every((t) => (t === 'video' ? s.v > 0 : (s.tags || []).includes(t))));
      const key = { sc: (s) => -((s.sc ?? -1) * 1e7 + s.gt), m: (s) => -((s.m ?? -1) * 1e7 + (s.sc ?? 0)), gt: (s) => -s.gt, year: (s) => -s.year * 1e6 - s.gt, ratio: (s) => -(s.ratio || 0), name: null }[sort];
      ok.sort(key ? (x, y) => key(x) - key(y) : (x, y) => x.name.localeCompare(y.name));
      grid.innerHTML = ok.slice(0, shown).map(fullCard).join('');
      $('#count').textContent = `${ok.length} barco${ok.length === 1 ? '' : 's'}`;
      $('#empty').hidden = ok.length > 0;
      more.hidden = ok.length <= shown;
      syncFavs(); renderCmpBar();
      const p = new URLSearchParams();
      for (const el of filters.elements) if (el.name && el.value && !(el.name === 'orden' && el.value === 'sc')) p.set(el.name, el.value);
      history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
    };
    filters.addEventListener('input', () => apply());
    filters.addEventListener('submit', (e) => e.preventDefault());
    more.addEventListener('click', () => { shown += PER; apply(false); });
    if (touched) apply();
  }

  // ---------- Tablas ordenables ----------
  $$('table.sortable').forEach((t) => $$('.th-sort', t).forEach((b, col) => b.addEventListener('click', () => {
    const rows = $$('tbody tr', t), dir = b.dataset.dir === 'asc' ? -1 : 1;
    b.dataset.dir = dir === 1 ? 'asc' : 'desc';
    rows.sort((x, y) => { const a = x.cells[col], c = y.cells[col]; const va = a.dataset.v ?? a.textContent, vc = c.dataset.v ?? c.textContent; return (isNaN(va) ? va.localeCompare(vc) : va - vc) * dir; });
    $('tbody', t).append(...rows);
  })));

  // ---------- Buscador de cruceros ----------
  const sform = $('#sform');
  if (sform) {
    for (const [k, v] of qs) if (sform[k]) sform[k].value = v;
    const meta = JSON.parse($('#search-meta').textContent);
    const run = async () => {
      const p = new URLSearchParams();
      for (const el of sform.elements) if (el.name && el.value) p.set(el.name, el.value);
      history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
      const [sails, ships] = await Promise.all([getJson('sailings.json'), getShips()]);
      const v = Object.fromEntries(p);
      const [nmin, nmax] = (v.noches || '0-999').split('-').map(Number);
      // Búsqueda por palabras: sin tildes, sin palabras vacías; "junio" filtra el mes y "barato" ordena por precio
      const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const MES_N = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      const STOP = new Set(['crucero', 'cruceros', 'de', 'del', 'en', 'el', 'la', 'los', 'las', 'por', 'para', 'con', 'y', 'a', 'un', 'una', 'desde', 'barato', 'baratos', 'barata', 'oferta', 'ofertas', 'precio', 'precios', 'vs', 'o']);
      const toks = fold(v.q).split(/[^a-z0-9]+/).filter(Boolean);
      const qm = toks.map((t) => MES_N.indexOf(t)).find((i) => i >= 0); if (qm != null && !v.mes) v.mes = String(qm + 1);
      if (toks.some((t) => /^barat/.test(t)) && !v.orden) v.orden = 'precio';
      const qt = toks.filter((t) => !STOP.has(t) && MES_N.indexOf(t) < 0 && t.length > 1);
      const q = '';
      // Sinónimos habituales y corrección de erratas (sin tildes): "fiordos" = Noruega, "mediteraneo" = mediterraneo
      const SYN = { fiordos: ['noruega', 'fiord', 'geiranger', 'bergen'], fiordo: ['noruega', 'fiord'], griegas: ['grecia', 'griega', 'oriental', 'santorini', 'mikonos'], grecia: ['griega', 'oriental', 'santorini', 'atenas', 'pireo'], nordicas: ['baltico', 'norte de europa', 'copenhague', 'estocolmo'], capitales: ['baltico', 'norte de europa'], antillas: ['caribe'], bahamas: ['caribe', 'nassau', 'bahamas'], mexico: ['cozumel', 'costa maya', 'riviera mexicana', 'mexic'], canarias: ['canarias', 'tenerife', 'gran canaria', 'lanzarote'], islandia: ['islandia', 'reikiavik', 'akureyri'], egipto: ['egipto', 'alejandria', 'port said'], minicrucero: ['mini'], navidad: ['diciembre'], nochevieja: ['diciembre'] };
      const VOC = (meta.vocab || []);
      const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
      const fixed = [];
      const alts = qt.map((w) => { if (SYN[w]) return [w, ...SYN[w]]; if (w.length < 4 || !VOC.length || VOC.includes(w) || VOC.some((x) => x.startsWith(w))) return [w]; let best = null, bd = w.length >= 7 ? 3 : 2; for (const x of VOC) { const dd = lev(w, x); if (dd < bd) { bd = dd; best = x; } } if (best) { fixed.push([w, best]); return [w, best]; } return [w]; });
      const fx = $('#s-fix'); if (fx) { fx.hidden = !fixed.length; fx.textContent = fixed.length ? `Buscando también: ${fixed.map(([a, b]) => `«${b}» (has escrito «${a}»)`).join(', ')}` : ''; }
      // Páginas (guías, herramientas, comparativas, rankings…) que encajan con las palabras
      if (qt.length) getJson('paginas.json').then((pg) => { const toks = pg.map(([t, u]) => fold(t + ' ' + u.replace(/[-/]/g, ' ')).split(/[^a-z0-9]+/)); const hit = (ws, w) => ws.some((x) => x.startsWith(w) || (w.length > 4 && w.endsWith('s') && x.startsWith(w.slice(0, -1))));
        // Peso de cada palabra según lo rara que es (una palabra que sale en pocas páginas pesa más) y prioridad a las páginas principales
        const idf = Object.fromEntries(qt.map((w) => [w, Math.log((pg.length + 1) / (1 + toks.filter((ws) => hit(ws, w)).length))]));
        const sc = pg.map(([t, u], k) => { const m = qt.filter((w) => hit(toks[k], w)); if (!m.length) return [0, t, u]; const main = (u.match(/\//g) || []).length <= 3 ? 0.4 : 0; return [m.reduce((a, w) => a + idf[w], 0) + main + (m.length === qt.length ? 1 : 0), t, u]; }).filter((r) => r[0] > 0);
        const best = Math.max(0, ...sc.map((r) => r[0])); sc.sort((a, b) => b[0] - a[0] || a[1].length - b[1].length); const top = sc.filter((r) => r[0] >= best * 0.75).slice(0, 8);
        const box = $('#s-pages'); if (!box) return; box.hidden = !top.length; box.innerHTML = top.length ? `<h2 class="h-sm">Páginas</h2><ul class="mini mini-grid">${top.map(([, t, u]) => `<li><a href="${BASE}${u.slice(1)}"><b>${esc(t)}</b></a></li>`).join('')}</ul>` : ''; }).catch(() => {}); else { const box = $('#s-pages'); if (box) box.hidden = true; }
      const res = sails.filter((x) => {
        const s = ships.find((y) => y.slug === x.ship) || {};
        const min = Math.min(...Object.entries(x.prices || {}).filter(([k, val]) => val && (!v.cabina || k === v.cabina)).map(([, val]) => val));
        if (!isFinite(min)) return false;
        x._min = min; x._ppn = min / x.nights; x._s = s;
        return (!v.destino || x.destination === v.destino) && (!v.mes || new Date(x.date).getMonth() + 1 === +v.mes) && (!v.puerto || x.depart_port_slug === v.puerto) && x.nights >= nmin && x.nights <= nmax && (!v.max || min <= +v.max)
          && (!v.perfil || (v.perfil === 'adultos' ? x.adults_only : !x.adults_only)) && (!qt.length || (() => { const h = fold(`${s.name} ${s.lineShort} ${x.itinerary?.name} ${x.depart_port} ${(x.itinerary?.ports || []).map((pp) => pp.name).join(' ')} ${(meta.dest.find((d) => d.slug === x.destination) || {}).name || ''}`); return alts.every((al) => al.some((w) => h.includes(w) || (w.length > 4 && h.includes(w.slice(0, -1))))); })());
      }).sort(v.orden === 'precio' ? (a, b) => a._min - b._min : v.orden === 'fecha' ? (a, b) => a.date.localeCompare(b.date) : (a, b) => a._ppn - b._ppn);
      $('#s-count').textContent = sails.length ? `${res.length} salida${res.length === 1 ? '' : 's'}` : '';
      $('#s-results').innerHTML = res.slice(0, 60).map((x) => `<a class="card sail-card" href="${BASE}salidas/${x.id}/"><div class="card-body"><span class="eyebrow">${esc(x._s.lineShort || '')} · ${esc(x._s.name || x.ship)}</span><h3>${esc(((meta.names || {})[x.destination] || (meta.dest.find((d) => d.slug === x.destination) || {}).name || x.dest_name || x.itinerary?.name || 'Crucero') + ', ' + x.nights + ' noches')}</h3><p class="muted small">${new Date(x.date + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · ${x.nights} noches · desde ${esc(x.depart_port)}</p><p class="price">desde <b>${eur(x._min)}</b> <span class="muted small">(${eur(x._ppn)}/noche)</span></p></div></a>`).join('');
      const empty = !res.length;
      clearTimeout(run._t); if (v.q && v.q.trim().length > 2) run._t = setTimeout(() => track('search', v.q.trim().toLowerCase().slice(0, 80), String(res.length)), 1800);
      $('#s-empty').hidden = !empty;
      if (empty) {
        const dests = meta.dest.filter((d) => (!v.destino || d.slug === v.destino) && (!v.mes || d.months.includes(+v.mes)));
        const sh = ships.filter((s) => !q || `${s.name} ${s.lineShort}`.toLowerCase().includes(q)).sort((a, b) => b.year - a.year).slice(0, 8);
        const port = meta.ports.find((x) => x.slug === v.puerto);
        $('#s-alt').innerHTML = `${dests.length ? `<h2>Destinos que encajan</h2><div class="dest-grid">${dests.map((d) => `<a class="dest" href="${BASE}destinos/${d.slug}/"><span class="dest-e">${d.emoji}</span><b>${esc(d.name)}</b></a>`).join('')}</div>` : ''}${port ? `<p><a class="btn btn-ghost" href="${BASE}puertos/${port.slug}/">Guía del puerto de ${esc(port.name)}</a></p>` : ''}<h2>Barcos ${q ? 'que coinciden' : 'más nuevos'}</h2><div class="grid">${sh.map(miniCard).join('')}</div>`;
      }
    };
    { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const qi = sform.q; if (SR && qi) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm s-voice'; b.innerHTML = '<span aria-hidden="true">🎙️</span> Buscar hablando'; qi.closest('label').after(b);
      b.addEventListener('click', () => { const r = new SR(); r.lang = 'es-ES'; r.interimResults = false; b.disabled = true; b.lastChild.textContent = ' Escuchando…'; r.onresult = (e) => { qi.value = e.results[0][0].transcript; run(); }; r.onend = () => { b.disabled = false; b.lastChild.textContent = ' Buscar hablando'; }; r.onerror = r.onend; try { r.start(); } catch { r.onend(); } }); } }
    sform.addEventListener('input', run);
    sform.addEventListener('submit', (e) => { e.preventDefault(); run(); });
    run();
  }

  // ---------- Comparador de barcos ----------
  const cmp = $('#cmp-form');
  if (cmp) {
    (qs.get('b') ? qs.get('b').split(',') : store.get('mc_cmp', [])).forEach((s, i) => { if (cmp['s' + i]) cmp['s' + i].value = s; });
    const render = async () => {
      const ships = await getShips();
      const sel = [0, 1, 2].map((i) => cmp['s' + i].value).filter(Boolean).map((s) => ships.find((x) => x.slug === s)).filter(Boolean);
      store.set('mc_cmp', sel.map((s) => s.slug));
      const out = $('#cmp-out');
      if (!sel.length) { out.innerHTML = '<p class="muted">Elige al menos un barco.</p>'; return; }
      const rows = [
        ['MejorCrucero Score', (s) => (s.sc != null ? `<b class="scb ${s.sc >= 85 ? 'sc-a' : s.sc >= 75 ? 'sc-b' : s.sc >= 65 ? 'sc-c' : s.sc >= 50 ? 'sc-d' : 'sc-e'}">${s.sc}</b>` : 'Sin nota'), (s) => s.sc ?? -1],
        ...(window.MC_profile && window.MC_profile() ? [['Encaje contigo', (s) => window.MC_match(s, window.MC_profile()) + '%', (s) => window.MC_match(s, window.MC_profile())]] : []),
        ['Higiene CDC (/25)', (s) => (s.p?.higiene != null ? dec(s.p.higiene) : '–'), (s) => s.p?.higiene ?? -1],
        ['Tripulación', (s) => (s.crew ? num(s.crew) + ` (${dec(Math.round((s.pax / s.crew) * 100) / 100)} pax/trip.)` : '–'), (s) => (s.crew && s.pax ? -s.pax / s.crew : -99)],
        ['Naviera', (s) => esc(s.lineShort)],
        ['Gama', (s) => ({ estandar: 'Precio medio', premium: 'Premium', lujo: 'Lujo' }[s.tier])],
        ['Año', (s) => s.year, (s) => s.year],
        ['Arqueo (GT)', (s) => num(s.gt), (s) => s.gt],
        ['Pasajeros', (s) => num(s.pax)],
        ['Espacio por pasajero', (s) => dec(s.ratio), (s) => s.ratio || 0],
        ['Por dentro', (s) => (s.vid ? `<button class="yt yt-cmp" type="button" data-id="${esc(s.vid)}"><img src="https://i.ytimg.com/vi/${esc(s.vid)}/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"><span class="yt-play" aria-hidden="true">▶</span><span class="sr">Reproducir vídeo del ${esc(s.name)}</span></button>${s.v > 1 ? `<a class="small" href="${BASE}barcos/${s.slug}/#videos">+${s.v - 1} más</a>` : ''}` : '–')],
        ['Cargo servicio/noche (ref.)', (s) => (s.tip ? String(s.tip).replace('.', ',') + ' $' : 'Consultar')],
        ['Español a bordo (Med.)', (s) => (s.es ? 'Sí' : 'Consultar')],
      ];
      out.innerHTML = `<div class="table-wrap"><table class="cmp-t"><thead><tr><th></th>${sel.map((s) => `<th>${s.img ? `<img src="${esc(s.img)}" alt="" width="200" height="120" loading="lazy">` : ''}<a href="${BASE}barcos/${s.slug}/">${esc(s.name)}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([lbl, f, val]) => {
        const vals = val ? sel.map(val) : [];
        const top = val ? Math.max(...vals) : null;
        return `<tr><th scope="row">${lbl}</th>${sel.map((s, i) => `<td class="${val && sel.length > 1 && vals[i] === top ? 'best' : ''}">${f(s)}</td>`).join('')}</tr>`;
      }).join('')}</tbody></table></div>${sel.length > 1 && sel.every((z) => z.gt) ? (() => { const mx = Math.max(...sel.map((z) => z.gt)); return `<h2 class="h-sm">Tamaño, a escala</h2><div class="vs-size">${sel.map((z) => `<div class="vs-bar"><span style="width:${Math.max(8, Math.round((z.gt / mx) * 100))}%"></span><b>${esc(z.name)}</b> <small>${num(z.gt)} GT${z.pax ? ` · ${num(z.pax)} pasajeros` : ''}</small></div>`).join('')}</div><p class="small muted">Barras proporcionales al arqueo bruto (GT), la medida oficial del volumen del barco.</p>`; })() : ''}`;
    };
    cmp.addEventListener('input', render);
    render();
  }

  // ---------- Comparar salidas ----------
  const cmps = $('#cmps-form');
  if (cmps) {
    // Las opciones se cargan del JSON de salidas (antes iban en el HTML y la página pesaba 650 KB)
    getJson('sailings.json').then((sails) => getShips().then((ships) => {
      const nm = Object.fromEntries(ships.map((s) => [s.slug, s.name]));
      const opts = '<option value="">Elige una salida</option>' + [...sails].sort((a, b) => (nm[a.ship] || a.ship).localeCompare(nm[b.ship] || b.ship) || a.date.localeCompare(b.date)).map((x) => `<option value="${esc(x.id)}">${esc((nm[x.ship] || x.ship_name || x.ship) + ' · ' + x.date + ' · ' + (x.itinerary?.name || ''))}</option>`).join('');
      $$('.js-sail-select', cmps).forEach((s) => { s.innerHTML = opts; const v = qs.get(s.name); if (v) s.value = v; });
      if (qs.get('x0') || qs.get('x1')) cmps.dispatchEvent(new Event('input'));
    })).catch(() => {});
    const render = async () => {
      const [sails, ships] = await Promise.all([getJson('sailings.json'), getShips()]);
      const sel = [cmps.x0.value, cmps.x1.value].map((id) => sails.find((x) => x.id === id)).filter(Boolean);
      const minp = (x) => Math.min(...Object.values(x.prices || {}).filter(Boolean));
      if (!sel.length) { $('#cmps-out').innerHTML = ''; return; }
      const best = Math.min(...sel.map((x) => minp(x) / x.nights));
      $('#cmps-out').innerHTML = `<div class="table-wrap"><table class="cmp-t"><tbody>${[['Barco', (x) => esc(ships.find((s) => s.slug === x.ship)?.name || x.ship)], ['Itinerario', (x) => esc(x.itinerary?.name || '')], ['Fecha', (x) => x.date], ['Noches', (x) => x.nights], ['Salida', (x) => esc(x.depart_port)], ['Desde', (x) => eur(minp(x))], ['Por noche', (x) => `<span class="${minp(x) / x.nights === best && sel.length > 1 ? 'best' : ''}">${eur(minp(x) / x.nights)}</span>`]].map(([l, f]) => `<tr><th scope="row">${l}</th>${sel.map((x) => `<td>${f(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    cmps.addEventListener('input', render);
  }

  // ---------- Calculadora del precio real ----------
  const calc = $('#calc');
  if (calc) {
    let fx = null, last = null;
    const v = (n) => Math.max(0, parseFloat(calc[n]?.value) || 0);
    const setTip = (n) => {
      const o = calc['line_' + n].selectedOptions[0];
      const t = o.dataset.tip;
      calc['tip_' + n].value = t || 0;
      calc['tipcur_' + n].value = 'USD';
      $(`[data-offer="${n}"] .tip-note`).textContent = t ? `Referencia ${o.textContent}: ${t.replace('.', ',')} $ (mercado EE. UU.). Ajústalo si tu reserva dice otra cosa.` : (o.value ? `Sin referencia pública para ${o.textContent}: revisa tu reserva.` : 'Elige la naviera y te ponemos su cargo de servicio de referencia.');
    };
    const offer = (n, people, shared) => {
      const fare = v('fare_' + n); if (!fare) return null;
      const nights = Math.max(1, v('nights_' + n));
      const rate = calc['tipcur_' + n].value === 'USD' && fx ? fx.usdEur : 1;
      const tips = v('tip_' + n) * rate * nights * people;
      const drinks = v('drinks_' + n) * nights * people;
      const tax = calc['taxes_' + n].checked ? 0 : v('taxAmt_' + n);
      const total = fare + tips + drinks + tax + shared;
      return { fare, nights, total, extra: total - fare };
    };
    const run = () => {
      const people = Math.max(1, v('people'));
      const shared = ['wifi', 'tours', 'travel', 'hotel', 'parking', 'insurance'].reduce((t, k) => t + v(k), 0);
      const a = offer('a', people, shared), b = offer('b', people, shared);
      if (!a) return;
      last = { a, people };
      $('#out-total').textContent = eur(a.total);
      $('#out-pp').textContent = `${eur(a.total / people)} por persona`;
      $('#out-ppn').textContent = `${eur(a.total / people / a.nights)} por persona y noche`;
      $('#out-extra').textContent = `+${eur(a.extra)} sobre el precio anunciado (${Math.round((a.extra / a.fare) * 100)}% más)`;
      $('#out-b').hidden = !b;
      if (b) {
        $('#out-total-b').textContent = eur(b.total);
        $('#out-ppn-b').textContent = `${eur(b.total / people / b.nights)} por persona y noche`;
        const pa = a.total / a.nights, pb = b.total / b.nights;
        $('#out-win').textContent = Math.round(pa) === Math.round(pb) ? 'Empate por noche.' : `Sale más barata por noche la oferta ${pa < pb ? 'A' : 'B'} (${eur(Math.abs(pa - pb) / people)} menos por persona y noche).`;
      }
    };
    if (qs.get('linea')) calc.line_a.value = qs.get('linea');
    ['a', 'b'].forEach((n) => calc['line_' + n].addEventListener('change', () => { setTip(n); run(); }));
    setTip('a'); setTip('b');
    if (qs.get('precio')) calc.fare_a.value = qs.get('precio');
    if (qs.get('noches')) calc.nights_a.value = qs.get('noches');
    calc.addEventListener('input', run);
    run();
    getConfig().then((c) => { fx = c.fx; $('#fx-note').textContent = fx ? `Cambio aplicado: 1 $ = ${fx.usdEur.toFixed(4).replace('.', ',')} € (${fx.source}, ${fx.date}).` : 'Sin tipo de cambio disponible: los cargos en dólares se suman 1:1.'; run(); });
    $('.js-share-calc').addEventListener('click', async () => {
      const text = `Mi crucero de ${eur(last.a.fare)} en realidad cuesta ${eur(last.a.total)}. Calcula el tuyo:`;
      const url = location.origin + location.pathname;
      if (navigator.share) { try { await navigator.share({ title: 'Precio real de mi crucero', text, url }); } catch {} } else window.open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener');
      track('share_calc');
    });
    $('.js-card-calc').addEventListener('click', () => {
      const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#0b2540'); g.addColorStop(1, '#0f766e');
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = '#fff'; x.font = 'bold 54px Georgia, serif'; x.fillText('El precio real de mi crucero', 80, 170);
      x.font = '40px system-ui, sans-serif'; x.fillStyle = '#cfe0f3'; x.fillText(`Anunciado: ${eur(last.a.fare)}`, 80, 300);
      x.font = 'bold 130px Georgia, serif'; x.fillStyle = '#fff'; x.fillText(eur(last.a.total), 80, 470);
      x.font = 'bold 44px system-ui, sans-serif'; x.fillStyle = '#fbbf24'; x.fillText(`+${Math.round((last.a.extra / last.a.fare) * 100)}% sobre el precio de portada`, 80, 570);
      x.font = '40px system-ui, sans-serif'; x.fillStyle = '#cfe0f3'; x.fillText(`${eur(last.a.total / last.people / last.a.nights)} por persona y noche`, 80, 650);
      x.fillStyle = '#c93b1f'; x.beginPath(); (x.roundRect ? x.roundRect(80, 860, 560, 100, 50) : x.rect(80, 860, 560, 100)); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 46px system-ui, sans-serif'; x.fillText('mejorcrucero.com', 120, 925);
      c.toBlob(async (blob) => {
        const file = new File([blob], 'precio-real-crucero.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Precio real de mi crucero' }); return; } catch {} }
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      });
      track('card_calc');
    });
  }

  // ---------- Alerta de bajada de precio ----------
  const af = $('#alert-form');
  if (af) {
    const listEl = $('#alert-list');
    getShips().then((ss) => { const s = ss.find((x) => x.slug === qs.get('barco')); if (s) af.ship.value = s.name; if (qs.get('fecha')) af.date.value = qs.get('fecha'); });
    const claimText = (it) => `Asunto: Solicitud de ajuste de precio – reserva ${it.ref || '[nº de reserva]'}\n\nHola:\n\nTengo una reserva${it.ref ? ' (n.º ' + it.ref + ')' : ''} en el ${it.ship} con salida el ${it.date}, camarote ${it.cabin}, por la que pagué ${eur(it.price)}.\n\nHe visto que esa misma salida y categoría está ahora a ${eur(it.now)}, es decir, ${eur(it.price - it.now)} menos. Adjunto captura.\n\nOs pido, por favor, que se me aplique el nuevo precio o, si no fuera posible, que se me abone la diferencia como crédito a bordo.\n\nQuedo a la espera de vuestra respuesta.\n\nGracias,\n`;
    const render = () => {
      const items = store.get('mc_alerts', []);
      if (!items.length) { listEl.innerHTML = '<p class="muted">Todavía no has guardado ninguno.</p>'; return; }
      listEl.innerHTML = items.map((it, i) => `<div class="alert-item"><div class="row"><b>${esc(it.ship)}</b><span class="muted small">${esc(it.date)} · ${esc(it.cabin)}</span></div>
      <div class="row"><span>Pagaste <b>${eur(it.price)}</b>${it.where ? ' en ' + esc(it.where) : ''}</span>${it.now ? `<span class="${it.now < it.price ? 'extra' : 'muted'}">Hoy: ${eur(it.now)}${it.now < it.price ? ` · ¡${eur(it.price - it.now)} menos!` : ''}</span>` : ''}</div>
      <div class="row"><label class="small">Precio que ves hoy (€) <input type="number" min="1" data-now="${i}" value="${it.now || ''}" class="in-sm"></label>
      <span class="row-btns"><a class="btn btn-sm btn-ghost" href="${BASE}barcos/${slugify(it.ship)}/#reservar">Comprobar</a>${it.now && it.now < it.price ? `<button class="btn btn-sm" type="button" data-claim="${i}">Email de reclamación</button>` : ''}<button class="btn btn-sm btn-ghost" type="button" data-del="${i}">Quitar</button></span></div>
      <textarea class="claim-out" data-claim-out="${i}" rows="10" readonly hidden aria-label="Email de reclamación"></textarea></div>`).join('');
    };
    listEl.addEventListener('change', (e) => {
      const i = e.target.dataset.now; if (i == null) return;
      const items = store.get('mc_alerts', []); items[i].now = parseFloat(e.target.value) || null; store.set('mc_alerts', items); setTimeout(render);
    });
    listEl.addEventListener('click', (e) => {
      const d = e.target.dataset.del, c = e.target.dataset.claim;
      if (d != null) { const items = store.get('mc_alerts', []); items.splice(d, 1); store.set('mc_alerts', items); render(); }
      if (c != null) { const t = $(`[data-claim-out="${c}"]`, listEl); t.value = claimText(store.get('mc_alerts', [])[c]); t.hidden = false; t.select(); }
    });
    af.addEventListener('submit', async (e) => {
      e.preventDefault();
      const it = { ship: af.ship.value.trim(), date: af.date.value, cabin: af.cabin.value, price: parseFloat(af.price.value), where: af.where.value.trim(), ref: af.ref.value.trim(), email: af.email.value.trim() };
      const items = store.get('mc_alerts', []); items.unshift(it); store.set('mc_alerts', items);
      let ok = false;
      if (it.email) { try { ok = !!(await api('/alert', { body: { kind: 'price', website: af.website.value, ...it } })); } catch {} }
      $('.form-msg', af).textContent = ok ? 'Guardado. Te avisaremos por email si detectamos una bajada.' : 'Guardado en este dispositivo. Vuelve cuando quieras y apunta el precio que ves hoy para comparar.';
      af.reset(); render();
    });
    $('.js-parse')?.addEventListener('click', async () => {
      const t = $('#paste-t').value, msg = $('.paste .form-msg');
      if (t.trim().length < 20) { msg.textContent = 'Pega el texto completo del email.'; return; }
      const ships = await getShips();
      const low = t.toLowerCase();
      const ship = ships.filter((s) => low.includes(s.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
      const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      let date = null, m;
      if ((m = /(\d{4})-(\d{2})-(\d{2})/.exec(t))) date = `${m[1]}-${m[2]}-${m[3]}`;
      else if ((m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(t))) date = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      else if ((m = new RegExp(`(\\d{1,2}) de (${months.join('|')}) de (\\d{4})`, 'i').exec(t))) date = `${m[3]}-${String(months.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      const prices = [...t.matchAll(/(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)\s?(?:€|eur)|(?:€|eur)\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)/gi)].map((x) => parseFloat((x[1] || x[2]).replace(/[.\s]/g, '').replace(',', '.'))).filter((n) => n > 50);
      const cabin = /suite/i.test(t) ? 'Suite' : /balc[oó]n|balcony/i.test(t) ? 'Balcón' : /exterior|ocean ?view|vista mar/i.test(t) ? 'Exterior' : /interior|inside/i.test(t) ? 'Interior' : null;
      let data = { ship: ship?.name, date, price: prices.length ? Math.max(...prices) : null, cabin };
      if ((!data.ship || !data.date || !data.price) && (await hasApi())) { try { const r = await api('/parse-booking', { body: { text: t } }); data = { ...(r.data || {}), ...Object.fromEntries(Object.entries(data).filter(([, x]) => x)) }; } catch {} }
      if (data.ship) af.ship.value = data.ship; if (data.date) af.date.value = data.date; if (data.price) af.price.value = Math.round(data.price); if (data.cabin) af.cabin.value = data.cabin; if (data.where) af.where.value = data.where;
      const got = ['ship', 'date', 'price', 'cabin'].filter((k) => data[k]).length;
      msg.textContent = got ? `He rellenado ${got} de 4 datos. Revísalos antes de guardar.` : 'No he encontrado los datos: rellénalos a mano.';
    });
    render();
  }

  // ---------- Email de reclamación ----------
  const cf = $('#claim-form');
  if (cf) {
    const gen = () => {
      const v = Object.fromEntries(new FormData(cf));
      const diff = (+v.price || 0) - (+v.now || 0);
      const ask = { diff: 'que se me aplique el nuevo precio y se me devuelva la diferencia', credit: 'que se me abone la diferencia como crédito a bordo', reprice: 'que se reajuste mi tarifa al precio actual' }[v.ask];
      const txt = `Asunto: Solicitud de ajuste de precio – reserva ${v.ref || '[nº de reserva]'}\n\nHola:\n\nSoy ${v.name || '[tu nombre]'}, titular de la reserva ${v.ref || '[nº]'} en el ${v.ship || '[barco]'} con salida el ${v.date || '[fecha]'}, categoría ${v.cabin || '[camarote]'}, por la que pagué ${v.price ? eur(+v.price) : '[precio]'}.\n\nHe comprobado que esa misma salida y categoría se vende ahora a ${v.now ? eur(+v.now) : '[precio actual]'}${diff > 0 ? `, ${eur(diff)} menos` : ''}. Adjunto captura.\n\nOs solicito, por favor, ${ask}.\n\nQuedo a la espera de vuestra respuesta.\n\nUn saludo,\n${v.name || ''}`;
      $('#claim-out').value = txt;
      const [subj, ...rest] = txt.split('\n\n');
      $('#claim-mail').href = `mailto:?subject=${encodeURIComponent(subj.replace('Asunto: ', ''))}&body=${encodeURIComponent(rest.join('\n\n'))}`;
    };
    cf.addEventListener('input', gen); gen();
  }

  // ---------- Test: ¿qué crucero es para mí? ----------
  const quiz = $('#quiz');
  if (quiz) quiz.addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = Object.fromEntries(new FormData(quiz));
    store.set('mc_profile', a);
    const ships = await getShips();
    const dests = JSON.parse($('#dest-meta').textContent);
    const monthsFor = { summer: [6, 7, 8], winter: [12, 1, 2], spring: [3, 4, 5, 9, 10, 11], any: [] }[a.month];
    const goodDest = dests.filter((d) => (!monthsFor.length || monthsFor.some((m) => d.months.includes(m))) && (a.plane === 'yes' || d.fromSpain));
    $('#quiz-dest').innerHTML = goodDest.length ? `<h2>Destinos para ti</h2><div class="dest-grid">${goodDest.map((d) => `<a class="dest" href="${BASE}destinos/${d.slug}/"><span class="dest-e">${d.emoji}</span><b>${esc(d.name)}</b></a>`).join('')}</div>` : '';
    const scored = ships.map((s) => {
      let p = 0;
      if (a.es === 'yes') p += s.es ? 6 : -4;
      if (a.size === 'giant') p += s.gt >= 200000 ? 5 : s.gt >= 170000 ? 2 : -1;
      if (a.size === 'mid') p += s.gt < 170000 && s.gt > 80000 ? 4 : -2;
      if (a.size === 'small') p += s.gt < 60000 ? 5 : -3;
      if (a.budget !== 'any') p += s.tier === a.budget ? 4 : -2;
      if (a.new === 'yes') p += (s.year - 2015) / 2;
      if (a.new === 'no') p += s.year < 2019 ? 2 : 0;
      if (a.who === 'family') p += ['royal-caribbean', 'disney', 'msc', 'carnival', 'costa'].includes(s.lineSlug) ? 3 : 0;
      if (a.who === 'family' && ['virgin-voyages', 'viking'].includes(s.lineSlug)) p -= 10;
      if (a.who === 'couple' || a.who === 'senior') p += ['celebrity', 'princess', 'cunard', 'holland-america', 'oceania', 'viking'].includes(s.lineSlug) ? 3 : 0;
      if (a.who === 'senior') p += (s.ratio || 0) > 40 ? 2 : 0;
      if (a.who === 'friends') p += ['norwegian', 'carnival', 'royal-caribbean', 'msc', 'virgin-voyages'].includes(s.lineSlug) ? 2 : 0;
      p += s.v ? 1 : 0;
      return { s, p };
    }).sort((x, y) => y.p - x.p).slice(0, 6);
    $('#quiz-out').innerHTML = `<h2 class="full">Tus barcos recomendados</h2>` + scored.map(({ s }) => miniCard(s)).join('');
    // Ofertas reales que encajan: barcos recomendados o destinos para ti, en los meses elegidos y sin avión si lo pides
    getJson('ofertas.json').then((all) => {
      const top = new Set(scored.map(({ s }) => s.slug));
      const ES = ['barcelona', 'palma', 'valencia', 'malaga', 'alicante', 'cadiz', 'tarragona', 'bilbao', 'vigo', 'tenerife', 'gran-canaria'];
      const dset = new Set(goodDest.map((d) => d.slug));
      const hits = all.filter((o) => (top.has(o.s) || dset.has(o.dst)) && (!monthsFor.length || monthsFor.includes(+o.d.slice(5, 7))) && (a.plane === 'yes' || ES.includes(o.ps))).sort((x, y) => (top.has(y.s) - top.has(x.s)) || y.sc - x.sc).slice(0, 8);
      if (!hits.length) return;
      const box = document.createElement('div'); box.className = 'quiz-offers';
      box.innerHTML = `<h2>Ofertas que encajan contigo</h2><ul class="mini mini-grid">${hits.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} desde ${esc(o.p)} · ${eur(o.r || o.pr)} · nota del precio ${o.sc}</span></a></li>`).join('')}</ul>`;
      $('#quiz-out').after(box);
    }).catch(() => {});
    ($('#quiz-dest').firstChild ? $('#quiz-dest') : $('#quiz-out')).scrollIntoView({ behavior: 'smooth' });
    track('quiz_done');
  });

  // ---------- Asistente IA ----------
  const chatF = $('#chat-form');
  if (chatF) {
    const chat = $('#chat');
    const add = (cls, html) => { const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html; chat.append(d); chat.scrollTop = chat.scrollHeight; return d; };
    const linkify = (txt, ships) => { let h = esc(txt).replace(/\n/g, '<br>'); ships.slice().sort((a, b) => b.name.length - a.name.length).forEach((s) => { const n = esc(s.name); if (h.includes(n) && !h.includes('>' + n + '<')) h = h.split(n).join(`<a href="${BASE}barcos/${s.slug}/">${n}</a>`); }); return h; };
    const LINE_WORDS = { msc: 'msc', costa: 'costa', royal: 'royal-caribbean', norwegian: 'norwegian', ncl: 'norwegian', celebrity: 'celebrity', princess: 'princess', carnival: 'carnival', disney: 'disney', virgin: 'virgin-voyages', cunard: 'cunard', viking: 'viking' };
    const local = (q, ships) => {
      const t = q.toLowerCase();
      const lines = Object.entries(LINE_WORDS).filter(([w]) => t.includes(w)).map(([, l]) => l);
      let list = lines.length ? ships.filter((s) => lines.includes(s.lineSlug)) : ships.slice();
      const score = (s) => (/(niñ|famil|tobog|hij|beb)/.test(t) ? (s.gt > 170000 ? 4 : 0) + (['royal-caribbean', 'msc', 'disney', 'costa'].includes(s.lineSlug) ? 3 : 0) : 0)
        + (/(tranquil|sin niñ|pareja|relax)/.test(t) ? (['celebrity', 'princess', 'viking', 'virgin-voyages', 'cunard'].includes(s.lineSlug) ? 4 : 0) : 0)
        + (/(español|espan|barcelona|málaga|malaga|valencia|españa)/.test(t) ? (s.es ? 5 : -2) : 0) + (/(nuev|reciente|moderno)/.test(t) ? (s.year - 2018) : 0)
        + (/(barat|económ|econom|no gastar|presupuesto|ajustad)/.test(t) ? (s.tier === 'estandar' ? 3 : -3) : 0) + (/(lujo|exclusiv)/.test(t) ? (s.tier === 'lujo' ? 5 : 0) : 0) + (s.v ? 1 : 0);
      const top = list.sort((a, b) => score(b) - score(a)).slice(0, 3);
      return 'Te propongo estos barcos:\n' + top.map((s) => `• ${s.name} (${s.lineShort}, ${s.year}): ${s.gt >= 200000 ? 'gigante y con muchas actividades' : s.tier === 'lujo' ? 'gama de lujo' : s.tier === 'premium' ? 'ambiente más cuidado' : 'buena relación calidad-precio'}${s.es ? ', con español a bordo en el Mediterráneo' : ''}.`).join('\n') + '\n\nMira sus vídeos y calcula el precio real antes de reservar.';
    };
    const ask = async (q) => {
      add('user', esc(q));
      const wait = add('bot', '<span class="dots">Pensando</span>');
      const ships = await getShips();
      let answer = null;
      if (await hasApi()) {
        const ctx = ships.map((s) => `${s.name} | ${s.lineShort} | ${s.year} | ${s.gt} GT | ${s.pax || '?'} pax | gama ${s.tier} | español:${s.es ? 'sí' : 'no'}`).join('\n').slice(0, 6000);
        try { answer = (await api('/ask', { body: { q, context: ctx } })).answer; } catch {}
      }
      wait.innerHTML = linkify(answer || local(q, ships), ships);
      // Salidas reales que encajan con la pregunta, con su precio y la fecha en que lo comprobamos
      try { const all = await getJson('ofertas.json'); const t = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; const mo = MES.findIndex((m) => t.includes(m)); const money = /(\d{3,5})\s*(€|eur)|menos de (\d{3,5})/.exec(t); const max = money ? +(money[1] || money[3]) : 0;
        const words = t.split(/[^a-z0-9]+/).filter((w) => w.length > 4 && !/(queremos|quiero|somos|adultos|crucero|cruceros|salir|desde|barco|barcos|gastar|mucho|ninos|tranquilo)/.test(w));
        const hits = all.filter((o) => (mo < 0 || +o.d.slice(5, 7) === mo + 1) && (!max || o.pr <= max) && (!words.length || words.some((w) => [o.t, o.sn, o.p, ...(o.pts || [])].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(w.slice(0, -1))))).sort((a, b) => b.sc - a.sc).slice(0, 4);
        if (hits.length && (mo >= 0 || max || words.length)) add('bot', '<b>Salidas a la venta que encajan:</b><ul class="mini">' + hits.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · desde ${esc(o.p)} · ${eur(o.r || o.pr)} · precio comprobado el ${new Date((o.u || o.d) + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</span></a></li>`).join('') + '</ul>'); } catch {}
      track('ask');
    };
    chatF.addEventListener('submit', (e) => { e.preventDefault(); const q = chatF.q.value.trim(); if (q) { ask(q); chatF.reset(); } });
  }
  // ---------- Pregunta a la IA sobre una salida concreta (la salida va como contexto) ----------
  { const box = $('.ask-sail'); const af = $('.js-ask-sail');
    if (box && af) { const outEl = $('.js-ask-sail-out', box);
      af.addEventListener('submit', async (e) => { e.preventDefault(); const q = af.q.value.trim(); if (!q) return; const u = document.createElement('div'); u.className = 'msg user'; u.textContent = q; outEl.append(u); const w = document.createElement('div'); w.className = 'msg bot'; w.innerHTML = '<span class="dots">Pensando</span>'; outEl.append(w); af.reset();
        let a = null; try { if (await hasApi()) a = (await api('/ask', { body: { q, context: box.dataset.ctx } })).answer; } catch {}
        w.innerHTML = a ? esc(a).replace(/\n/g, '<br>') : 'Ahora mismo no puedo responder. Mira el itinerario y el desglose del precio en esta página, o pregunta en la comunidad.'; track('ask_sailing'); }); }
    $$('.js-ask').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
  }

  // ---------- Checklist ----------
  const chkOpts = $('#chk-opts');
  if (chkOpts) {
    const st = store.get('mc_chk', { opts: {}, items: {} });
    const sync = () => {
      for (const el of chkOpts.elements) $(`[data-group="${el.name}"]`).hidden = !el.checked;
      const vis = $$('.chk-group:not([hidden]) [data-item]');
      $('#chk-count').textContent = `${vis.filter((i) => i.checked).length} de ${vis.length} listos`;
    };
    for (const el of chkOpts.elements) el.checked = !!st.opts[el.name];
    $$('[data-item]').forEach((i) => { i.checked = !!st.items[i.dataset.item]; });
    document.addEventListener('change', (e) => {
      if (e.target.form === chkOpts) st.opts[e.target.name] = e.target.checked;
      if (e.target.dataset.item) st.items[e.target.dataset.item] = e.target.checked;
      store.set('mc_chk', st); sync();
    });
    sync();
  }

  // ---------- Cuenta atrás + calendario ----------
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const reminders = (c) => [['Pago final del crucero', c.pay, 'Revisa que se ha cobrado y guarda el justificante.'], ['Check-in online del crucero', addDays(c.date, -14), 'Suele abrirse unas semanas antes: compruébalo en la web de la naviera.'], ['Revisar checklist y documentos', addDays(c.date, -3), 'mejorcrucero.com/herramientas/checklist/'], [`Embarque en el ${c.ship}`, c.date, c.port ? 'Puerto: ' + c.port : '']].filter((r) => r[1]);
  const ics = (title, date, desc) => {
    const d = date.replace(/-/g, '');
    const blob = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MejorCrucero//ES\r\nBEGIN:VEVENT\r\nUID:${Date.now()}-${Math.random().toString(36).slice(2)}@mejorcrucero.com\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\nDTSTART;VALUE=DATE:${d}\r\nSUMMARY:${title}\r\nDESCRIPTION:${desc}\r\nBEGIN:VALARM\r\nTRIGGER:-P1D\r\nACTION:DISPLAY\r\nDESCRIPTION:${title}\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR`], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'recordatorio-crucero.ics'; a.click();
  };
  const cdHtml = (c, i) => {
    const days = Math.ceil((new Date(c.date + 'T12:00:00') - new Date()) / 864e5);
    return `<div class="cd-item"><p class="cd-days"><b>${days > 0 ? days : days === 0 ? '¡Hoy!' : '✓'}</b>${days > 0 ? ' días para tu crucero' : days < 0 ? ' Ya navegaste' : ''}</p><p><b>${esc(c.ship)}</b> · ${esc(c.date)}${c.port ? ' · ' + esc(c.port) : ''}</p><ul class="mini">${reminders(c).map(([t, d], j) => `<li class="row"><span>${esc(t)} <span class="muted small">${d}</span></span><button class="btn btn-sm btn-ghost" type="button" data-ics="${i}:${j}">Al calendario</button></li>`).join('')}</ul><button class="link-btn" type="button" data-cd-del="${i}">Quitar</button></div>`;
  };
  const renderCd = (el) => {
    if (!el) return;
    const list = store.get('mc_cd', []);
    if (list.length) el.innerHTML = list.map(cdHtml).join('') + `<p class="muted small">Fechas y horas en tu zona horaria: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone || 'local')}. A bordo, el barco usa a menudo la hora del puerto: mira el <a href="${BASE}herramientas/conversor-horario/">conversor horario</a>.</p>`;
    el.onclick = (e) => {
      const ic = e.target.dataset.ics, del = e.target.dataset.cdDel;
      if (ic) { const [i, j] = ic.split(':').map(Number); const r = reminders(store.get('mc_cd', [])[i])[j]; ics(r[0], r[1], r[2]); }
      if (del != null) { const l = store.get('mc_cd', []); l.splice(del, 1); store.set('mc_cd', l); el.innerHTML = '<p class="muted">Sin cruceros guardados.</p>'; renderCd(el); }
    };
  };
  const cdf = $('#cd-form');
  if (cdf) cdf.addEventListener('submit', (e) => { e.preventDefault(); const l = store.get('mc_cd', []); l.unshift(Object.fromEntries(new FormData(cdf))); store.set('mc_cd', l.slice(0, 5)); cdf.reset(); renderCd($('#cd-out')); });
  renderCd($('#cd-out')); renderCd($('#my-cd'));
  const myAl = $('#my-alerts');
  if (myAl) { const it = store.get('mc_alerts', []); if (it.length) myAl.innerHTML = it.map((a) => `<div class="alert-item"><b>${esc(a.ship)}</b> <span class="muted small">${esc(a.date)} · ${eur(a.price)}${a.now ? ' · hoy ' + eur(a.now) : ''}</span></div>`).join('') + `<p><a href="${BASE}herramientas/alerta-precio/">Gestionar alertas</a></p>`; }

  // ---------- Conversor horario ----------
  const tzf = $('#tz-form');
  if (tzf) {
    tzf.ship.value = 'Europe/Madrid';
    const off = (tz, d) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {}); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - d.getTime()) / 6e4); };
    const run = () => {
      const now = new Date();
      const [h, m] = (tzf.t.value || '17:30').split(':').map(Number);
      const shipOff = off(tzf.ship.value, now), portOff = off(tzf.tz.value, now), myOff = -now.getTimezoneOffset();
      const fmt = (mins) => { const t = ((Math.round(mins) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
      const base = h * 60 + m, diff = portOff - shipOff;
      $('#tz-out').innerHTML = `<div class="stats"><div><b>${fmt(base)}</b><span>Todos a bordo (hora del barco)</span></div><div><b>${fmt(base + diff)}</b><span>Esa hora en el puerto</span></div><div><b>${fmt(base - shipOff + myOff)}</b><span>Esa hora donde estás tú</span></div><div><b>${new Intl.DateTimeFormat('es-ES', { timeZone: tzf.tz.value, hour: '2-digit', minute: '2-digit' }).format(now)}</b><span>Hora actual en el puerto</span></div></div>${diff ? `<div class="tip"><b>Ojo:</b> el puerto va ${Math.abs(diff / 60)} h ${diff > 0 ? 'por delante' : 'por detrás'} del barco. Guíate por la hora del barco para volver.</div>` : '<p class="muted">El puerto y el barco tienen la misma hora.</p>'}`;
    };
    tzf.addEventListener('input', run); run();
  }

  // ---------- Comunidad: foros, reseñas, preguntas ----------
  const ago = (iso) => { const s = (Date.now() - new Date(String(iso).replace(' ', 'T') + (String(iso).includes('Z') ? '' : 'Z'))) / 1000; return s < 3600 ? `hace ${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : `hace ${Math.round(s / 86400)} d`; };
  $$('.js-ago').forEach((t) => { t.textContent = ago(t.getAttribute('datetime')); });
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const LBL = { general: 'General', comida: 'Comida', camarote: 'Camarote', animacion: 'Animación', ninos: 'Niños', limpieza: 'Limpieza' };
  const myPosts = () => store.get('mc_my_posts', {});
  let API_BASE = ''; getConfig().then((c) => { API_BASE = String(c.api || '').replace(/\/$/, ''); });
  // Reduce la foto en el navegador (máx. 1600 px, JPG) antes de subirla
  const shrink = (file) => new Promise((ok, ko) => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.82)); URL.revokeObjectURL(img.src); }; img.onerror = ko; img.src = URL.createObjectURL(file); });
  const postHtml = (p, all) => `<article class="post" id="p${p.id}"><header><b>${p.user_id ? `<a href="${BASE}comunidad/perfil/?id=${esc(p.user_id)}">${esc(p.name)}</a>` : esc(p.name)}</b>${p.verified ? ' <span class="verif" title="La persona aportó el texto de su confirmación de reserva; comprobamos que coincide el barco, no la reserva en sí">Con reserva aportada</span>' : ''}${p.expert ? ' <span class="verif" title="Miembro con experiencia reconocida por MejorCrucero">Experto</span>' : ''} <span class="muted small">${ago(p.created)}${p.cabin ? ' · camarote ' + esc(p.cabin) : ''}</span></header>
    ${p.rating ? `<p class="stars">${Object.entries(p.rating).filter(([k]) => LBL[k]).map(([k, v]) => `<span>${LBL[k]} <b aria-label="${v} de 5">${stars(v)}</b></span>`).join('')}${p.rating.repetiria != null ? `<span>${p.rating.repetiria ? '👍 Repetiría' : '👎 No repetiría'}</span>` : ''}</p>` : ''}
    ${p.body ? `<p>${esc(p.body).replace(/\n/g, '<br>')}</p>` : ''}
    ${p.photo && API_BASE ? `<img class="post-photo" src="${API_BASE}/foto/${esc(p.photo)}" alt="Foto de ${esc(p.name)}" loading="lazy">` : ''}
    ${p.video ? `<button class="yt yt-sm" type="button" data-id="${esc(p.video)}" aria-label="Reproducir vídeo de ${esc(p.name)}"><img src="https://i.ytimg.com/vi/${esc(p.video)}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="yt-play">▶</span></button>` : ''}
    <footer><button class="link-btn" type="button" data-vote="${p.id}">Útil (${p.votes})</button>${p.kind === 'question' ? `<button class="link-btn" type="button" data-reply="${p.id}">Responder</button>` : ''}<button class="link-btn" type="button" data-rep="${p.id}">Reportar</button>${['review', 'cabin', 'diary'].includes(p.kind) && p.body ? `<a class="link-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${p.name} en MejorCrucero: «${p.body.slice(0, 180)}${p.body.length > 180 ? '…' : ''}» ${location.origin}${location.pathname}#p${p.id}`)}">Compartir</a>` : ''}${myPosts()[p.id] ? `${Date.now() - new Date(String(p.created).replace(' ', 'T') + 'Z').getTime() < 15 * 6e4 ? `<button class="link-btn" type="button" data-edit="${p.id}">Editar</button>` : ''}<button class="link-btn" type="button" data-del="${p.id}">Borrar</button>` : ''}</footer>
    ${all.filter((r) => r.parent === p.id).map((r) => `<div class="reply"><b>${esc(r.name)}</b> <span class="muted small">${ago(r.created)}</span><p>${esc(r.body)}</p></div>`).join('')}</article>`;

  async function initForum(f) {
    const list = $('.forum-list', f), form = $('.forum-form', f);
    const kinds = f.dataset.kinds.split(',');
    let kind = kinds.includes(store.get('mc_tab', '')) ? store.get('mc_tab', '') : kinds[0], posts = [], replyTo = null;
    if (!(await hasApi())) { list?.remove(); form?.remove(); $('.tabs', f)?.remove(); $('.forum-soon', f).hidden = false; return; }
    const titles = { meetup: 'Propón una quedada (dónde, cuándo y para qué: cena, copa, excursión…)', review: 'Escribe tu opinión', question: 'Haz una pregunta', cabin: 'Cuenta cómo era tu camarote', comment: 'Escribe un comentario', excursion: 'Propón una excursión compartida (puerto, día, plan y cuántos sois)', diary: 'Escribe en tu diario de viaje' };
    const setKind = (k) => {
      kind = k; replyTo = null;
      $$('.tab', f).forEach((t) => t.setAttribute('aria-selected', t.dataset.kind === k));
      if (form) { $('.forum-form-title', f).textContent = titles[k]; $$('[data-for]', form).forEach((r) => { r.hidden = r.dataset.for !== k; }); }
      const shown = posts.filter((p) => (p.kind === k || (k === 'meetup' && p.kind === 'comment' && /^\[Quedada\]/.test(p.body || ''))) && !p.parent);
      list.innerHTML = shown.length ? shown.map((p) => postHtml(p, posts)).join('') : `<p class="muted">Todavía no hay nada aquí. ¡Sé el primero!</p>`;
    };
    const load = async () => {
      const thread = f.dataset.thread;
      try {
        const j = await api('/posts?thread=' + encodeURIComponent(thread));
        posts = j.posts;
        $('.forum-count', f).textContent = posts.length ? `${posts.length} mensaje${posts.length === 1 ? '' : 's'}` : '';
        const n = $('.rc-n'); if (n) n.textContent = j.members;
        if (kinds.includes('review')) {
          const st = await api('/stats?thread=' + encodeURIComponent(thread)).catch(() => null);
          if (st?.reviews) { const box = $('.forum-stats', f); box.hidden = false; box.innerHTML = `<div class="stats">${Object.entries(st.avg).map(([k, v]) => `<div><b>${String(v).replace('.', ',')}</b><span>${LBL[k] || k}</span></div>`).join('')}${st.repetiria != null ? `<div><b>${st.repetiria}%</b><span>Repetiría</span></div>` : ''}<div><b>${st.reviews}</b><span>Opiniones</span></div></div>`; }
          api('/summary?thread=' + encodeURIComponent(thread)).then((s) => { if (s.summary) { const b = $('.forum-summary', f); b.hidden = false; b.innerHTML = `<h3 class="h-sm">Resumen de opiniones (IA)</h3><p>${esc(s.summary).replace(/\n/g, '<br>')}</p><p class="muted small">Resumen automático de las opiniones publicadas; puede contener errores.</p>`; } }).catch(() => {});
        }
        setKind(kind);
      } catch { if (f.dataset.optional) { f.remove(); return; } list.innerHTML = '<p class="muted">No se ha podido cargar el foro. Inténtalo de nuevo más tarde.</p>'; }
    };
    $$('.tab', f).forEach((t) => t.addEventListener('click', () => { store.set('mc_tab', t.dataset.kind); setKind(t.dataset.kind); }));
    list.addEventListener('click', async (e) => {
      const v = e.target.dataset.vote, r = e.target.dataset.reply, rp = e.target.dataset.rep;
      const ed = e.target.dataset.edit, del = e.target.dataset.del;
      if (ed) { const art = $('#p' + ed); const pEl = art && [...art.children].find((c) => c.tagName === 'P' && !c.classList.contains('stars')); const ta = document.createElement('textarea'); ta.rows = 4; ta.value = pEl ? pEl.innerText : ''; ta.setAttribute('aria-label', 'Editar mensaje'); const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn btn-sm'; ok.textContent = 'Guardar cambios'; e.target.after(ta, ok);
        ok.addEventListener('click', async () => { try { await api('/posts/edit', { body: { id: +ed, key: myPosts()[ed], body: ta.value.trim() } }); load(); } catch (err) { ok.textContent = err.message === 'tarde' ? 'Ya han pasado 15 minutos' : 'No se ha podido guardar'; } }); }
      if (del) { if (e.target.dataset.sure) { try { await api('/posts/delete', { body: { id: +del, key: myPosts()[del] } }); const mp = myPosts(); delete mp[del]; store.set('mc_my_posts', mp); load(); } catch { e.target.textContent = 'No se ha podido borrar'; } } else { e.target.dataset.sure = 1; e.target.textContent = 'Pulsa otra vez para borrar'; } }
      if (v) { await api('/vote', { body: { id: +v } }).catch(() => {}); e.target.textContent = '¡Gracias!'; }
      if (r && form) { replyTo = +r; form.closest('details')?.setAttribute('open', ''); $('.forum-form-title', f).textContent = 'Tu respuesta'; form.body.focus(); }
      if (rp) { await api('/report', { body: { target: 'post:' + rp, reason: 'Reportado desde el foro', page: PAGE } }).catch(() => {}); e.target.textContent = 'Reportado'; }
    });
    if (form) {
      form.name.value = me().name || '';
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = $('.form-msg', form);
        if (form.name.value.trim().length < 2 || (form.body.value.trim().length < 3 && !form.video?.value)) { msg.textContent = 'Escribe tu nombre y un mensaje.'; return; }
        const rating = kind === 'review' ? Object.fromEntries(['general', 'comida', 'camarote', 'animacion', 'ninos', 'limpieza', 'repetiria'].map((k) => [k, form['r_' + k].value]).filter(([, x]) => x !== '').map(([k, x]) => [k, k === 'repetiria' ? x === '1' : +x])) : null;
        try {
          const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32);
          let photo = null; const pf = form.photo?.files?.[0];
          if (pf && kind === 'review') { msg.textContent = 'Subiendo la foto…'; try { photo = (await api('/photo', { body: { data: await shrink(pf) } })).key; } catch { msg.textContent = 'No se ha podido subir la foto; publicamos la opinión sin ella.'; } }
          const send = (k2, txt) => api('/posts', { body: { photo, key, proof: kind === 'review' ? form.proof?.value : '', thread: f.dataset.thread, kind: k2, parent: replyTo, name: form.name.value.trim(), body: txt, rating, cabin: kind === 'cabin' ? form.cabin?.value : '', video: kind === 'cabin' ? form.video?.value : '', user_id: uid(), website: form.website.value } });
          const k0 = replyTo ? 'answer' : kind, t0 = (kind === 'diary' && form.day?.value ? `Día ${form.day.value} · ` : '') + form.body.value.trim();
          // Si la API aún no conoce las quedadas, se publica como comentario marcado
          const res = await send(k0, t0).catch((er) => (k0 === 'meetup' && er.message === 'datos' ? send('comment', '[Quedada] ' + t0) : Promise.reject(er)));
          if (res.id) { const mp = myPosts(); mp[res.id] = key; store.set('mc_my_posts', mp); }
          store.set('mc_me', { ...me(), name: form.name.value.trim() });
          api('/user', { body: { id: uid(), name: form.name.value.trim(), cruises: me().cruises || 0, lines: me().lines || '' } }).catch(() => {});
          msg.textContent = res.photoPending && !res.held ? '¡Publicado! La foto aparecerá cuando la revisemos.' : res.held ? 'Gracias. Tu mensaje queda pendiente de revisión.' : res.verified ? '¡Publicado como opinión verificada! ✅' : '¡Publicado!'; if (form.proof) form.proof.value = ''; if (form.photo) form.photo.value = ''; form.body.value = ''; if (form.video) form.video.value = ''; replyTo = null; load();
          track('post', kind);
        } catch (err) { msg.textContent = err.message === 'repetido' ? 'Ese mismo texto ya está publicado. Escribe tu propia experiencia.' : err.message === 'rate' ? 'Has publicado mucho en poco tiempo: espera un poco.' : 'No se ha podido publicar. Revisa el mensaje e inténtalo de nuevo.'; }
      });
    }
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '300px' }); io.observe(f); } else load();
  }

  // Grupo de salida
  const rcTitle = $('#rc-title');
  if (rcTitle) {
    const names = JSON.parse($('#ships-min').textContent);
    const b = qs.get('b'), d = qs.get('f');
    const forum = $('.forum');
    if (b && names[b] && /^\d{4}-\d{2}-\d{2}$/.test(d || '')) {
      const nice = new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
      rcTitle.textContent = `${names[b]} · salida del ${nice}`;
      document.title = `${names[b]} · ${nice} | Grupo de salida | MejorCrucero`;
      $('#rc-sub').textContent = 'Preséntate, propón excursiones compartidas y resuelve dudas con quienes navegan contigo.';
      $('#rc-links').innerHTML = `<div class="share"><a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`¿Vas en el ${names[b]} el ${nice}? Únete a nuestro grupo: ${location.href}`)}">Invitar por WhatsApp</a><a class="btn btn-ghost" href="${BASE}barcos/${b}/">Ficha del barco</a><a class="btn btn-ghost" href="${BASE}herramientas/cuenta-atras/">Cuenta atrás</a></div>`;
      forum.dataset.thread = `salida:${b}:${d}`;
      hasApi().then((ok) => { if (!ok) return; const m = $('.rc-members'); m.hidden = false; $('.js-join').addEventListener('click', async (e) => { const name = me().name || prompt('¿Con qué nombre quieres aparecer?'); if (!name) return; store.set('mc_me', { ...me(), name }); const j = await api('/join', { body: { thread: forum.dataset.thread, user_id: uid(), name } }).catch(() => null); if (j) { $('.rc-n').textContent = j.members; e.target.textContent = '¡Dentro!'; e.target.disabled = true; } }); });
    } else {
      rcTitle.textContent = 'Elige tu barco y fecha';
      $('#rc-sub').innerHTML = `Vuelve a <a href="${BASE}comunidad/">la comunidad</a> y elige tu salida.`;
      forum.remove();
    }
  }

  // Perfil
  const pf = $('#pf-form');
  if (pf) {
    const id = qs.get('id') || uid();
    const mineP = id === uid();
    const forum = $('.forum');
    forum.dataset.thread = 'perfil:' + id;
    const show = async () => {
      try {
        const j = await api('/user?id=' + encodeURIComponent(id));
        $('#pf-title').textContent = mineP ? 'Tu perfil de crucerista' : j.user.name;
        $('#pf-view').innerHTML = `<div class="stats"><div><b>${j.user.cruises}</b><span>Cruceros</span></div><div><b>${j.user.posts}</b><span>Mensajes</span></div><div><b>${j.user.cabins}</b><span>Camarotes reportados</span></div></div><p class="badges">${j.user.badges.map((x) => `<span class="badge">${esc(x)}</span>`).join('')}</p>${j.user.lines ? `<p class="muted">Ha navegado con: ${esc(j.user.lines)}</p>` : ''}${mineP ? `<p class="small">Tu perfil público: <a href="?id=${id}">${location.origin}${location.pathname}?id=${id}</a></p>` : ''}`;
      } catch { if (!mineP) $('#pf-title').textContent = 'Perfil no encontrado'; }
    };
    if (!mineP) { pf.remove(); $('.forum-form', forum)?.remove(); }
    else {
      pf.name.value = me().name || ''; pf.cruises.value = me().cruises || 0; pf.lines.value = me().lines || '';
      pf.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = { name: pf.name.value.trim(), cruises: +pf.cruises.value || 0, lines: pf.lines.value.trim() };
        store.set('mc_me', v);
        let ok = false; try { ok = !!(await api('/user', { body: { id, ...v } })); } catch {}
        $('.form-msg', pf).textContent = ok ? 'Perfil guardado.' : 'Guardado en este dispositivo.';
        show();
      });
    }
    show();
  }

  // Ranking
  const lb = $('#lb');
  if (lb) hasApi().then(async (ok) => {
    if (!ok) { lb.innerHTML = '<p class="muted">El ranking se abre junto con el foro, muy pronto.</p>'; return; }
    const j = await api('/leaderboard').catch(() => ({ users: [] }));
    lb.innerHTML = j.users.length ? `<ol class="rank">${j.users.map((u, i) => `<li><span class="rank-n">${i + 1}</span><a href="${BASE}comunidad/perfil/?id=${esc(u.id)}">${esc(u.name)}</a><span class="muted small">${u.posts} mensajes · ${u.votes || 0} votos</span></li>`).join('')}</ol>` : '<p class="muted">Aún no hay nadie: ¡estrena el ranking con tu primera opinión!</p>';
  });

  $$('.forum').forEach(initForum);

  // Buscador de camarotes
  $$('.cabin-search').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = f.nextElementSibling;
    const ship = f.dataset.ship || f.ship.value, cab = f.cabin.value.trim().replace(/\D/g, '');
    if (!ship || !cab) return;
    if (!(await hasApi())) { out.innerHTML = '<p class="muted">El buscador de camarotes se abre junto con el foro, muy pronto.</p>'; return; }
    out.innerHTML = '<div class="skel"></div>';
    const j = await api('/posts?thread=' + encodeURIComponent('barco:' + ship)).catch(() => ({ posts: [] }));
    const n = +cab;
    const near = j.posts.filter((p) => p.kind === 'cabin' && p.cabin && Math.abs(+String(p.cabin).replace(/\D/g, '') - n) <= 6).sort((a, b) => Math.abs(a.cabin - n) - Math.abs(b.cabin - n));
    out.innerHTML = near.length ? near.map((p) => postHtml(p, [])).join('') : `<p class="muted">Nadie ha contado nada todavía del camarote ${esc(cab)} ni de los de al lado. Si has estado, cuéntalo en el foro del barco (pestaña "Camarotes").</p>`;
  }));

  // Mapa del itinerario (Leaflet bajo demanda)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.js-map'); if (!b) return;
    const box = b.parentElement, pts = JSON.parse(box.dataset.ports);
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; css.crossOrigin = ''; document.head.append(css);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; s.crossOrigin = '';
    s.onload = () => { box.innerHTML = '<div class="map-box"></div>'; const m = L.map($('.map-box', box)); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(m); const ll = pts.map((p) => [p[0], p[1]]); pts.forEach((p) => L.marker([p[0], p[1]]).addTo(m).bindPopup(esc(p[2]))); L.polyline(ll, { color: '#c93b1f' }).addTo(m); m.fitBounds(ll, { padding: [30, 30] }); };
    document.head.append(s);
  });

  // Mapa de cruceros por mes (Leaflet bajo demanda): filtra los puntos por mes sin recargar
  { const box = $('.mmap'); if (box) { const pts = JSON.parse(box.dataset.pts); let m = null, layer = null; const sel = $('.js-mmap-mes'); if (qs.get('mes')) sel.value = qs.get('mes');
    const draw = () => { if (!m) return; if (layer) layer.remove(); layer = L.layerGroup().addTo(m); const mo = +sel.value; const vis = [];
      for (const [la, lo, n, u, mm] of pts) { let c = 0, mn = Infinity; for (const [k, [cc, p]] of Object.entries(mm)) if (!mo || +k === mo) { c += cc; mn = Math.min(mn, p); } if (!c) continue; vis.push([la, lo]);
        L.circleMarker([la, lo], { radius: Math.min(20, 4 + Math.sqrt(c) * 1.5), color: '#0B1F4B', weight: 1.5, fillColor: '#FFC72C', fillOpacity: .55 }).addTo(layer).bindPopup(`<b>${esc(n)}</b><br>${c} salida${c > 1 ? 's' : ''} pasan por aquí · desde ${mn} €${u ? `<br><a href="${BASE}${u.slice(1)}">Ver cruceros con esta escala</a>` : ''}`); }
      if (vis.length) m.fitBounds(vis, { padding: [20, 20], maxZoom: 6 }); };
    sel.addEventListener('change', () => { const u = new URL(location); sel.value === '0' ? u.searchParams.delete('mes') : u.searchParams.set('mes', sel.value); history.replaceState(null, '', u); draw(); });
    const load = () => { const b = $('.js-mmap', box); if (b) { b.disabled = true; b.textContent = 'Cargando mapa…'; }
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; css.crossOrigin = ''; document.head.append(css);
      const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; s.crossOrigin = ''; s.onload = () => { box.innerHTML = '<div class="map-box map-tall"></div>'; m = L.map($('.map-box', box), { scrollWheelZoom: false, worldCopyJump: true }); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(m); m.setView([30, -20], 2); draw(); }; document.head.append(s); };
    box.addEventListener('click', (e) => { if (e.target.closest('.js-mmap')) load(); }); if (matchMedia('(min-width: 761px)').matches) load(); else if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }); io.observe(box); } } }

  // Mapa de puertos de salida (Leaflet bajo demanda): un punto por puerto con número de salidas y precio desde
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.js-map2'); if (!b) return;
    const box = b.parentElement, pts = JSON.parse(box.dataset.pts); b.disabled = true; b.textContent = 'Cargando mapa…';
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; css.crossOrigin = ''; document.head.append(css);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; s.crossOrigin = '';
    s.onload = () => { box.innerHTML = '<div class="map-box"></div>'; const m = L.map($('.map-box', box), { scrollWheelZoom: false }); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(m);
      pts.forEach(([la, lo, n, c, u, mn]) => L.circleMarker([la, lo], { radius: Math.min(18, 5 + Math.sqrt(c) * 1.4), color: '#0B1F4B', weight: 1.5, fillColor: '#FFC72C', fillOpacity: .55 }).addTo(m).bindPopup(`<b>${esc(n)}</b><br>${c} salida${c > 1 ? 's' : ''} · desde ${mn} €${u ? `<br><a href="${BASE}${u.slice(1)}">Ver salidas</a>` : ''}`));
      m.fitBounds(pts.map((p) => [p[0], p[1]]), { padding: [20, 20] }); };
    s.onerror = () => { b.disabled = false; b.textContent = 'No se ha podido cargar el mapa. Reintentar'; };
    document.head.append(s);
  });

  // ---------- Comunidad viva: opiniones recientes, actividad, preguntas sin responder, encuestas ----------
  const tName = (t) => { const [k, ...r] = String(t).split(':'); const v = r.join(':'); return { barco: 'barcos/' + v + '/#foro', puerto: 'puertos/' + v + '/#foro', guia: 'guias/' + v + '/#foro', naviera: 'navieras/' + v + '/#foro', escala: 'ofertas/escala-' + v + '/#foro' }[k] || 'comunidad/'; };
  const prettyT = (t) => String(t).split(':').slice(1).join(' ').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const feed = async (prefixes) => { const out = []; for (const pf of prefixes) { try { const j = await api('/posts?thread=' + encodeURIComponent(pf + ':*')); out.push(...(j.posts || [])); } catch {} } return out.sort((a, b) => b.id - a.id); };
  const mini = (p) => `<li><a href="${BASE}${tName(p.thread)}"><b>${p.rating?.general ? `<span class="stars-s" aria-label="${p.rating.general} de 5">${'★'.repeat(p.rating.general)}${'☆'.repeat(5 - p.rating.general)}</span> ` : ''}${esc(p.name)} · ${esc(prettyT(p.thread))}</b><span>${esc(String(p.body || '').slice(0, 140))}${String(p.body || '').length > 140 ? '…' : ''} · ${ago(p.created)}</span></a></li>`;
  { const rr = $('#recent-reviews'); if (rr) hasApi().then(async (ok) => { if (!ok) return; const l = (await feed(['barco'])).filter((p) => p.kind === 'review' && p.body).slice(0, 4); if (!l.length) return; rr.hidden = false; rr.innerHTML = `<div class="block-h"><h2>Opiniones recientes de cruceristas</h2><a href="${BASE}comunidad/">Comunidad</a></div><ul class="mini mini-grid">${l.map(mini).join('')}</ul>`; }); }
  { const act = $('#com-activity'), una = $('#com-unanswered'); if (act || una) hasApi().then(async (ok) => { if (!ok) return; const all = await feed(['barco', 'salida', 'puerto', 'guia', 'naviera', 'escala']);
    if (act && all.length) { act.hidden = false; act.innerHTML = `<h2>Actividad reciente</h2><ul class="mini">${all.filter((p) => p.body && p.thread.indexOf('salida:') !== 0).slice(0, 10).map(mini).join('')}</ul>`; }
    const q = all.filter((p) => p.kind === 'question' && !all.some((r) => r.parent === p.id)).slice(0, 8); if (una && q.length) { una.hidden = false; una.innerHTML = `<h2>Preguntas sin responder</h2><p class="muted small">¿Sabes la respuesta? Ayuda a otro crucerista.</p><ul class="mini">${q.map(mini).join('')}</ul>`; } }); }
  { const sr = $('.same-ship-reviews'); if (sr) hasApi().then(async (ok) => { if (!ok) return; try { const j = await api('/posts?thread=' + encodeURIComponent(sr.dataset.thread)); const l = (j.posts || []).filter((p) => p.kind === 'review' && p.body).slice(0, 3); if (!l.length) return; sr.hidden = false; sr.innerHTML = `<h2 class="h-sm">Lo que dicen del ${esc(sr.dataset.name)}</h2>${l.map((p) => `<blockquote class="tip"><p>${esc(p.body.slice(0, 300))}${p.body.length > 300 ? '…' : ''}</p><footer class="small">${esc(p.name)}${p.verified ? ' · con reserva aportada' : ''}${p.rating?.general ? ` · ${stars(p.rating.general)}` : ''}</footer></blockquote>`).join('')}<p class="small"><a href="${BASE}barcos/${esc(sr.dataset.ship)}/#foro">Todas las opiniones del barco</a></p>`; } catch {} }); }
  { const lr = $('.line-rating'); if (lr) hasApi().then(async (ok) => { if (!ok) return; try { const r = await api('/ratings'); const ships = lr.dataset.ships.split(','); let n = 0, s2 = 0, v = 0; ships.forEach((sl) => { const x = r['barco:' + sl]; if (x) { n += x.n; s2 += x.avg * x.n; v += x.v; } }); if (!n) return; lr.hidden = false; lr.innerHTML = `<div class="stats stats-light"><div><b>${(s2 / n).toFixed(1).replace('.', ',')} / 5</b><span>Nota media de la comunidad</span></div><div><b>${n}</b><span>opiniones de sus barcos</span></div><div><b>${v}</b><span>verificadas</span></div></div>`; } catch {} }); }
  { const grid = $('#ship-grid') || $('.ship-grid'); if (grid) hasApi().then(async (ok) => { if (!ok) return; try { const r = await api('/ratings'); $$('[data-slug]', grid).forEach((el) => { const x = r['barco:' + el.dataset.slug]; const card = el.closest('.card'); if (x && card && !$('.op-n', card)) { const sp = document.createElement('span'); sp.className = 'op-n small'; sp.textContent = `💬 ${x.n} opinión${x.n > 1 ? 'es' : ''} · ${String(x.avg).replace('.', ',')}/5`; ($('.card-body', card) || card).append(sp); } }); } catch {} }); }
  $$('.poll').forEach((pl) => { const id = pl.dataset.poll; const draw = (res) => { const tot = Object.values(res || {}).reduce((a, b) => a + b, 0); $$('button[data-opt]', pl).forEach((b) => { const n = res?.[b.dataset.opt] || 0; b.querySelector('.poll-n').textContent = tot ? ` ${Math.round(n / tot * 100)} %` : ''; b.style.setProperty('--pct', tot ? (n / tot * 100) + '%' : '0%'); }); const t = $('.poll-tot', pl); if (t) t.textContent = tot ? `${tot} voto${tot > 1 ? 's' : ''}` : ''; };
    hasApi().then(async (ok) => { if (!ok) { pl.hidden = true; return; } try { const voted = store.get('mc_polls', {}); if (voted[id]) { pl.classList.add('voted'); draw((await api('/poll?poll=' + id)).results); } } catch { pl.hidden = true; } });
    pl.addEventListener('click', async (e) => { const b = e.target.closest('button[data-opt]'); if (!b || pl.classList.contains('voted')) return; try { const j = await api('/poll', { body: { poll: id, option: b.dataset.opt } }); const v = store.get('mc_polls', {}); v[id] = b.dataset.opt; store.set('mc_polls', v); pl.classList.add('voted'); draw(j.results); } catch { $('.poll-tot', pl).textContent = 'Las encuestas se activan en breve.'; } }); });
  $$('.js-export-posts').forEach((b) => b.addEventListener('click', async () => { try { const j = await api('/user?id=' + encodeURIComponent(uid())); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mejorcrucero', exported: new Date().toISOString(), user: j.user, posts: j.posts }, null, 2)], { type: 'application/json' })); a.download = 'mis-mensajes-mejorcrucero.json'; a.click(); } catch { b.textContent = 'Todavía no has publicado nada desde este navegador'; } }));

  // ---------- Cuántos vigilan esta salida y medición de compartidos ----------
  { const wf = $('.watch-form'); if (wf) hasApi().then(async (ok) => { if (!ok) return; try { const j = await api('/watchers?id=' + encodeURIComponent(wf.dataset.id)); if (j.n >= 2) { const p = document.createElement('p'); p.className = 'small muted'; p.textContent = `👀 ${j.n} personas vigilan el precio de esta salida.`; wf.before(p); } } catch {} }); }
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href'); const net = /wa\.me|whatsapp/.test(h) ? 'whatsapp' : /facebook\.com\/sharer/.test(h) ? 'facebook' : /twitter\.com\/intent|x\.com\/intent/.test(h) ? 'x' : /t\.me\/share|telegram\.me/.test(h) ? 'telegram' : /^mailto:\?/.test(h) ? 'email' : ''; if (net) track('share_link', net, PAGE); }, { capture: true });

  // ---------- Tras ir a la web de la naviera: una pregunta y recordatorio de vigilar el precio ----------
  { const wf = $('.watch-form'); let clicked = false;
    document.addEventListener('click', (e) => { if (e.target.closest('a[data-aff]') && wf) clicked = true; });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || !clicked || $('.post-click')) return; clicked = false;
      const box = document.createElement('div'); box.className = 'post-click tip'; box.setAttribute('role', 'status');
      box.innerHTML = `<p><b>¿Has encontrado lo que buscabas?</b> <button type="button" class="btn btn-sm btn-ghost" data-pc="si">Sí</button> <button type="button" class="btn btn-sm btn-ghost" data-pc="no">No</button></p><p class="small">Si reservas, guarda el precio: te avisamos si baja para que puedas reclamar la diferencia. <a href="${BASE}herramientas/alerta-precio/">Vigilar mi reserva</a></p>`;
      wf.closest('section')?.before(box) || document.body.append(box);
      box.addEventListener('click', (ev) => { const a = ev.target.dataset.pc; if (!a) return; track('post_click_survey', a, PAGE); box.querySelector('p').innerHTML = a === 'si' ? '¡Genial! Buen viaje.' : 'Gracias. Mira las salidas parecidas más abajo o crea una alerta y te avisamos.'; }); }); }

  // ---------- Mis cruceros: recomendaciones; portada: atajos a tus búsquedas guardadas ----------
  { const mr = $('#my-recs'); if (mr) { const rec = store.get('mc_offer_recent', []), fav = store.get('mc_offer_favs', []); if (rec.length + fav.length) getJson('ofertas.json').then((all) => { const by = Object.fromEntries(all.map((o) => [o.i, o])); const base = [...fav, ...rec].map((r) => by[r.id]).filter(Boolean); if (!base.length) return; const ids = new Set([...fav, ...rec].map((r) => r.id)); const dsts = new Set(base.map((o) => o.dst)), ships = new Set(base.map((o) => o.s));
      const l = all.filter((o) => !ids.has(o.i) && (dsts.has(o.dst) || ships.has(o.s))).sort((a, b) => b.sc - a.sc).slice(0, 6); if (!l.length) return; mr.hidden = false; mr.innerHTML = `<h2>Te pueden gustar</h2><p class="muted small">Parecidas a las que has guardado o mirado, con la mejor nota del precio.</p><ul class="mini mini-grid">${l.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · ${eur(o.r || o.pr)} · nota ${o.sc}</span></a></li>`).join('')}</ul>`; }).catch(() => {}); } }
  { const ms = $('#my-searches'); const ss = store.get('mc_searches', []); if (ms && ss.length) { ms.hidden = false; ms.innerHTML = `<div class="block-h"><h2>Tus búsquedas guardadas</h2><a href="${BASE}mis-cruceros/">Gestionar</a></div><div class="chips">${ss.slice(0, 8).map((x) => `<a class="chip" href="${BASE}${String(x.u).replace(/^\//, '')}">${esc(String(x.t || x.u).slice(0, 60))}</a>`).join('')}</div>`; } }

  // ---------- Ficha de salida en el móvil: secciones secundarias plegables ----------
  if ($('#itinerario') && matchMedia('(max-width: 700px)').matches) {
    const keep = new Set(['precio', 'vigilar', 'nota-oferta', 'itinerario']);
    $$('#itinerario ~ section.block, #itinerario ~ * section.block').forEach((sec) => { const h = sec.querySelector(':scope > h2'); if (!h || keep.has(sec.id) || sec.classList.contains('faq')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fold-btn'; b.setAttribute('aria-expanded', 'false'); b.innerHTML = h.innerHTML; h.textContent = ''; h.append(b); sec.classList.add('folded');
      b.addEventListener('click', () => { const open = sec.classList.toggle('folded') === false; b.setAttribute('aria-expanded', String(open)); }); });
  }
  // ---------- Alto contraste (se recuerda) ----------
  { const set = (on) => { document.documentElement.toggleAttribute('data-contrast', on); $$('.js-contrast').forEach((b) => b.setAttribute('aria-pressed', String(on))); }; set(!!store.get('mc_contrast', 0));
    $$('.js-contrast').forEach((b) => b.addEventListener('click', () => { const on = !document.documentElement.hasAttribute('data-contrast'); store.set('mc_contrast', on ? 1 : 0); set(on); })); }
  // ---------- Errores de formulario con la solución, en español ----------
  document.addEventListener('invalid', (e) => { const el = e.target; if (!el.validity) return; const v = el.validity; let m = '';
    if (v.valueMissing) m = el.type === 'email' ? 'Escribe tu email para poder avisarte.' : el.type === 'date' ? 'Elige una fecha.' : 'Este campo es obligatorio: rellénalo para continuar.';
    else if (v.typeMismatch && el.type === 'email') m = 'Ese email no parece válido. Revisa que tenga @ y un dominio, por ejemplo nombre@gmail.com.';
    else if (v.typeMismatch && el.type === 'url') m = 'Pega el enlace completo, empezando por https://';
    else if (v.rangeUnderflow) m = `El valor mínimo es ${el.min}.`; else if (v.rangeOverflow) m = `El valor máximo es ${el.max}.`;
    else if (v.tooShort) m = `Escribe al menos ${el.minLength} caracteres.`; else if (v.stepMismatch) m = 'Usa un número redondo.';
    if (m) { el.setCustomValidity(m); let er = el.parentNode.querySelector('.f-err'); if (!er) { er = document.createElement('p'); er.className = 'f-err'; er.setAttribute('role', 'alert'); el.after(er); } er.textContent = m; el.setAttribute('aria-invalid', 'true'); el.addEventListener('input', () => { el.setCustomValidity(''); er.remove(); el.removeAttribute('aria-invalid'); }, { once: true }); } }, true);

  // Tablas con desplazamiento: accesibles con el teclado
  $$('.table-wrap, .hub-sum').forEach((t) => { if (t.scrollWidth > t.clientWidth + 2 || t.classList.contains('table-wrap')) { t.tabIndex = 0; t.setAttribute('role', 'region'); if (!t.getAttribute('aria-label')) t.setAttribute('aria-label', t.querySelector('caption, th')?.textContent?.trim() ? 'Tabla: ' + (t.previousElementSibling?.textContent || 'datos').trim().slice(0, 60) : 'Tabla'); } });

  // Cabecera más baja al desplazarse
  { const t = $('.top'); if (t) { const on = () => t.classList.toggle('scrolled', scrollY > 40); addEventListener('scroll', on, { passive: true }); on(); } }

  // Campos con euros: sufijo dentro del campo
  $$('.calc label').forEach((l) => { const sp = l.querySelector('span'), inp = l.querySelector('input[type=number]'); if (!sp || !inp || !/\(€\)$/.test(sp.textContent.trim())) return; sp.textContent = sp.textContent.replace(/\s*\(€\)$/, ''); const w = document.createElement('span'); w.className = 'sfx'; inp.replaceWith(w); w.append(inp); const u = document.createElement('i'); u.textContent = '€'; u.setAttribute('aria-hidden', 'true'); w.append(u); inp.setAttribute('aria-label', sp.textContent + ', en euros'); });
  // Guías: índice lateral con los apartados
  { const art = $('.prose-wrap'); const hs = art ? $$('h2', art) : []; if (hs.length >= 4 && innerWidth > 1100) { const nav = document.createElement('nav'); nav.className = 'toc'; nav.setAttribute('aria-label', 'En esta guía'); nav.innerHTML = '<b>En esta guía</b>' + hs.map((h, i) => { if (!h.id) h.id = 'g' + (i + 1); return `<a href="#${h.id}">${esc(h.textContent)}</a>`; }).join(''); art.classList.add('has-toc'); art.prepend(nav); } }

  // Ayudas emergentes propias en vez del título del navegador (también con teclado)
  $$('.shore[title], .hero-score [title], .card-tags span[title], .t-noplane[title]').forEach((el) => { el.dataset.tip = el.title; el.removeAttribute('title'); if (!el.closest('a,button')) el.tabIndex = 0; });
})();

// Instalar como app (Android/Chrome): el botón del pie solo aparece si el navegador lo permite
(() => { let ev = null; const btns = () => document.querySelectorAll('.js-install');
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; btns().forEach((b) => { b.hidden = false; }); });
  document.addEventListener('click', async (e) => { const b = e.target.closest('.js-install'); if (!b || !ev) return; ev.prompt(); try { await ev.userChoice; } catch {} ev = null; btns().forEach((x) => { x.hidden = true; }); });
  addEventListener('appinstalled', () => { btns().forEach((x) => { x.hidden = true; }); });
})();

// ---------- Asistente de cruceros ----------
(() => {
  const boxes = document.querySelectorAll('.mc-chat'); if (!boxes.length) return;
  const t0 = performance.now();
  const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eurF = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
  const fd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : d);
  const base = (document.body.dataset.base || '/').replace(/\/$/, '');
  const card = (it) => `<a class="mc-res" href="${base}${escH(it.u)}">${it.img ? `<img src="${base}${escH(it.img)}" alt="" loading="lazy" width="120" height="80">` : '<span class="mc-res-ph" aria-hidden="true"></span>'}<span class="mc-res-b"><b>${escH(it.t)}</b><small>${escH(String(it.sub || '').replace(/(\d{4}-\d{2}-\d{2})/, (m) => fd(m)))}</small></span><span class="mc-res-p">${it.pr ? `<b>${eurF(it.pr)}</b><small>${it.k === 'barco' ? 'desde, con tasas' : it.tx ? 'precio real' : 'sin tasas'}</small>` : ''}${it.sc != null ? `<i class="mc-sc">nota ${+it.sc}</i>` : ''}</span></a>`;
  boxes.forEach((box) => {
    const f = box.querySelector('form'), out = box.querySelector('.mc-chat-out'), inp = f.q;
    const ask = async (q) => {
      out.innerHTML = '<p class="mc-wait">Buscando…</p>'; f.querySelector('button').disabled = true;
      try {
        const c = await fetch(base + '/data/config.json').then((r) => r.json());
        const r = await fetch(c.api.replace(/\/$/, '') + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, website: f.website.value, t: Math.round(performance.now() - t0) }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { out.innerHTML = `<p class="mc-msg">${escH(j.msg || 'No he podido buscar ahora. Prueba otra vez en un momento.')}</p>`; return; }
        out.innerHTML = `<p class="mc-msg${j.off ? ' mc-off' : ''}">${escH(j.msg)}</p>${(j.items || []).length ? `<div class="mc-list">${j.items.map(card).join('')}</div>` : ''}${(j.links || []).length ? `<ul class="mini">${j.links.map((l) => `<li><a href="${base}${escH(l.u)}"><b>${escH(l.t)}</b></a></li>`).join('')}</ul>` : ''}${j.more ? `<p class="small muted">Hay ${j.more} salidas que encajan; te enseño las 6 primeras. Para verlas todas usa el <a href="${base}/buscar/?q=${encodeURIComponent(q)}">buscador</a>.</p>` : ''}`;
      } catch { out.innerHTML = '<p class="mc-msg">No he podido conectar con el asistente. Prueba el <a href="' + base + '/buscar/">buscador</a>.</p>'; }
      finally { f.querySelector('button').disabled = false; }
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); const q = inp.value.trim(); if (q.length >= 3) ask(q); });
    box.querySelectorAll('.js-chat-ex').forEach((b) => b.addEventListener('click', () => { inp.value = b.textContent; ask(b.textContent); }));
  });
})();
