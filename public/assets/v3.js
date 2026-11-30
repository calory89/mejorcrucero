// MejorCrucero v3: encaje personal, sorpréndeme, ranking, embeds, referidos, avisos,
// resumen anual ("Wrapped"), duelo compartible y herramientas nuevas.
(() => {
  'use strict';
  const BASE = document.body.dataset.base || '/';
  const $ = (s, el = document) => el.querySelector(s);
  // Fotos candidatas de una tarjeta: data-alt (lista) o data-ai (índices del bloque #ph-pool de la página)
  let PHP = null; const altsOf = (im) => { if (im.dataset.alt) return im.dataset.alt.split('|').map((z) => z.split('::')); if (PHP === null) { try { PHP = JSON.parse(document.getElementById('ph-pool')?.textContent || '[]'); } catch { PHP = []; } } return (im.dataset.ai || '').split(',').map((i) => PHP[+i]).filter(Boolean).map((z) => z.split('::')); };
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const qs = new URLSearchParams(location.search);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
  const dec = (n, d = 1) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: d });
  const memo = {};
  const getJson = (f) => memo[f] || (memo[f] = fetch(BASE + 'data/' + f).then((r) => r.json()));
  const getShips = () => getJson('ships.json');
  const cfg = () => getJson('config.json').catch(() => ({}));
  // Clave privada de este navegador: demuestra a la API que el perfil es tuyo (el id es público, la clave no sale de aquí)
  const ukeyOf = () => { try { let k = localStorage.getItem('mc_ukey'); if (!k || !/^[a-f0-9]{32,64}$/.test(k)) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('mc_ukey', k); } return k; } catch { return ''; } };
  async function api(path, opts = {}) {
    const c = await cfg(); if (!c.api) throw new Error('noapi');
    const r = await fetch(c.api + path, { method: opts.body ? 'POST' : 'GET', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, body: opts.body ? JSON.stringify({ ...opts.body, ukey: ukeyOf() }) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'error'); return j;
  }
  const uid = () => { let id = store.get('mc_uid'); if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24); store.set('mc_uid', id); } return id; };
  const scCls = (n) => (n >= 85 ? 'sc-a' : n >= 75 ? 'sc-b' : n >= 65 ? 'sc-c' : n >= 50 ? 'sc-d' : 'sc-e');
  const scColor = (n) => (n >= 85 ? '#065f46' : n >= 75 ? '#166534' : n >= 65 ? '#92400e' : n >= 50 ? '#9a3412' : '#991b1b');

  // ---------- Encaje personal (a partir del test "¿Qué crucero es para mí?") ----------
  const FAMILY = ['royal-caribbean', 'disney', 'msc', 'carnival', 'costa', 'norwegian'];
  const CALM = ['celebrity', 'princess', 'cunard', 'holland-america', 'oceania', 'viking', 'azamara', 'regent', 'silversea', 'seabourn', 'explora'];
  window.MC_profile = () => store.get('mc_profile', null);
  window.MC_match = (s, a, why) => {
    let got = 0, max = 0; const r = [];
    const add = (w, ok, txt) => { max += w; if (ok > 0) { got += w * ok; if (txt && ok >= 0.7) r.push(txt); } };
    if (a.es === 'yes') add(3, s.es ? 1 : 0, 'español a bordo');
    if (a.size === 'giant') add(2, s.gt >= 200000 ? 1 : s.gt >= 160000 ? 0.6 : 0, 'barco gigante con atracciones');
    if (a.size === 'mid') add(2, s.gt < 170000 && s.gt > 80000 ? 1 : 0.2, 'tamaño mediano');
    if (a.size === 'small') add(2, s.gt < 60000 ? 1 : s.gt < 90000 ? 0.5 : 0, 'barco pequeño');
    if (a.budget && a.budget !== 'any') add(2, s.tier === a.budget ? 1 : 0, 'encaja con tu presupuesto');
    if (a.new === 'yes') add(1.5, Math.max(0, Math.min(1, (s.year - 2012) / 13)), 'barco moderno');
    if (a.who === 'family') add(2.5, ['virgin-voyages', 'viking'].includes(s.lineSlug) ? 0 : FAMILY.includes(s.lineSlug) ? 1 : 0.3, 'pensado para familias');
    if (a.who === 'couple' || a.who === 'senior') add(2, CALM.includes(s.lineSlug) ? 1 : 0.3, 'ambiente tranquilo');
    if (a.who === 'senior') add(1, (s.ratio || 0) > 40 ? 1 : 0.3, 'mucho espacio');
    if (a.who === 'friends') add(1.5, ['norwegian', 'carnival', 'royal-caribbean', 'msc', 'virgin-voyages'].includes(s.lineSlug) ? 1 : 0.3, 'ambiente animado');
    add(2, s.sc != null ? s.sc / 100 : 0.55, s.sc >= 80 ? `nota alta (${s.sc}/100)` : '');
    const m = Math.round((got / max) * 100);
    return why ? { m, why: r.slice(0, 3) } : m;
  };
  const box = $('.match-box');
  if (box) getShips().then((ships) => {
    const s = ships.find((x) => x.slug === box.dataset.slug); const a = window.MC_profile();
    if (!s) return;
    box.hidden = false;
    if (!a) { box.classList.add('mb-ask'); box.innerHTML = `<svg class="ico-i" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Zm0-14a6 6 0 1 0 6 6 6 6 0 0 0-6-6Zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4Zm0-6a2 2 0 1 0 2 2 2 2 0 0 0-2-2Z" fill="currentColor"/></svg> <a href="${BASE}herramientas/que-crucero/">Haz el test de 1 minuto</a> y te decimos qué encaje tiene este barco contigo.`; return; }
    const { m, why } = window.MC_match(s, a, true);
    box.innerHTML = `<svg class="ico-i" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Zm0-14a6 6 0 1 0 6 6 6 6 0 0 0-6-6Zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4Zm0-6a2 2 0 1 0 2 2 2 2 0 0 0-2-2Z" fill="currentColor"/></svg> <b>${m}% para ti</b>${why.length ? ` · ${esc(why.join(', '))}` : ''} · <a href="${BASE}herramientas/que-crucero/">rehacer el test</a>`;
  });

  // ---------- Sorpréndeme ----------
  $$('.js-surprise').forEach((b) => b.addEventListener('click', async () => {
    const ships = (await getShips()).filter((s) => (s.sc ?? 0) >= 65);
    const a = window.MC_profile();
    const pool = a ? ships.filter((s) => window.MC_match(s, a) >= 60) : ships;
    const s = (pool.length ? pool : ships)[Math.floor(Math.random() * (pool.length || ships.length))];
    if (s) location.href = `${BASE}barcos/${s.slug}/`;
  }));

  // ---------- Ranking: filtro por naviera ----------
  const rf = $('#rank-filter');
  rf?.addEventListener('change', () => { document.querySelectorAll('#top table.collapsed').forEach((t) => t.classList.remove('collapsed')); document.querySelectorAll('#top .m20-btn').forEach((b) => b.remove()); });
  if (rf) rf.addEventListener('input', () => { const l = rf.linea.value, v = rf.venta?.checked; $$('#top tbody tr').forEach((tr) => { tr.hidden = (l && tr.dataset.line !== l) || (v && tr.dataset.sale !== '1'); }); });

  // ---------- Copiar código para insertar ----------
  $$('.js-copy-text').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.text); b.textContent = '¡Copiado!'; } catch {} }));
  $$('.js-copy-embed').forEach((b) => b.addEventListener('click', () => { const t = b.previousElementSibling; t.select(); navigator.clipboard?.writeText(t.value); b.textContent = '¡Copiado!'; }));

  // ---------- Referidos: los enlaces que compartes llevan tu código ----------
  const ref = qs.get('ref');
  if (ref && /^[a-z0-9]{16,40}$/.test(ref) && ref !== store.get('mc_uid') && !store.get('mc_ref_from')) { store.set('mc_ref_from', ref); api('/ref', { body: { code: ref, user_id: uid(), page: location.pathname } }).catch(() => {}); }
  const withRef = (u) => { try { const x = new URL(u); x.searchParams.set('ref', uid()); return x.toString(); } catch { return u; } };
  $$('.js-share').forEach((b) => { if (b.dataset.url) b.dataset.url = withRef(b.dataset.url); });
  $$('a.btn-wa').forEach((a) => { a.href = a.href.replace(/(https?%3A%2F%2F[^&\s]+)/i, (m) => encodeURIComponent(withRef(decodeURIComponent(m)))); });

  // ---------- Avisos: respuestas a tus mensajes ----------
  const bell = $('.notif');
  (async () => {
    if (!bell || !store.get('mc_me', {}).name) return;
    const since = store.get('mc_notif_seen', '2026-01-01 00:00:00');
    const j = await api(`/notifications?user_id=${uid()}&since=${encodeURIComponent(since)}`).catch(() => null);
    if (!j || !j.items.length) return;
    store.set('mc_notifs', j.items);
    bell.hidden = false; $('span', bell).textContent = j.items.length;
  })();
  const nl = $('#my-notifs');
  if (nl) {
    const items = store.get('mc_notifs', []);
    const link = (t) => { const [k, a, b] = t.split(':'); return k === 'barco' ? `${BASE}barcos/${a}/#foro` : k === 'salida' ? `${BASE}comunidad/salida/?b=${a}&f=${b}` : BASE + 'comunidad/'; };
    nl.innerHTML = items.length ? `<ul class="mini">${items.map((x) => `<li><a href="${link(x.thread)}"><b>${esc(x.name)} te ha respondido</b><span>${esc(x.body)}</span></a></li>`).join('')}</ul>` : '<p class="muted">No tienes avisos nuevos. Cuando alguien responda a tus mensajes del foro, aparecerá aquí.</p>';
    if (items.length) { store.set('mc_notif_seen', new Date().toISOString().slice(0, 19).replace('T', ' ')); store.set('mc_notifs', []); }
  }

  // ---------- Canvas: tarjetas para compartir ----------
  const card = (draw, name) => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 1080); gr.addColorStop(0, '#0b2540'); gr.addColorStop(1, '#0e5a86'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1080);
    g.fillStyle = '#ffb09c'; g.font = 'bold 44px Georgia,serif'; g.fillText('MejorCrucero', 70, 110);
    draw(g);
    g.fillStyle = '#cfe0f3'; g.font = '30px system-ui,sans-serif'; g.fillText('mejorcrucero.com', 70, 1020);
    c.toBlob(async (blob) => {
      const file = new File([blob], name + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'MejorCrucero' }); return; } catch {} }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.png'; a.click();
    });
  };
  const wrap = (g, text, x, y, w, lh) => { let line = ''; for (const word of text.split(' ')) { if (g.measureText(line + word).width > w) { g.fillText(line, x, y); y += lh; line = ''; } line += word + ' '; } g.fillText(line, x, y); return y; };

  // Duelo de barcos compartible (comparador)
  const cmp = $('#cmp-form');
  if (cmp) {
    const b = document.createElement('p'); b.innerHTML = '<button class="btn btn-ghost btn-sm" type="button">Imagen del duelo para compartir</button>'; cmp.after(b);
    b.firstChild.addEventListener('click', async () => {
      const ships = await getShips();
      const sel = [0, 1, 2].map((i) => cmp['s' + i].value).filter(Boolean).map((x) => ships.find((s) => s.slug === x)).filter(Boolean).slice(0, 3);
      if (sel.length < 2) { alert('Elige al menos dos barcos.'); return; }
      const win = [...sel].sort((a, z) => (z.sc ?? -1) - (a.sc ?? -1))[0];
      card((g) => {
        g.fillStyle = '#fff'; g.font = 'bold 64px Georgia,serif'; g.fillText('Duelo de cruceros', 70, 220);
        sel.forEach((s, i) => {
          const y = 300 + i * 200; g.fillStyle = '#12345a'; g.fillRect(70, y, 940, 170);
          g.fillStyle = s.sc != null ? scColor(s.sc) : '#475569'; g.fillRect(90, y + 25, 120, 120);
          g.fillStyle = '#fff'; g.font = 'bold 56px system-ui,sans-serif'; g.fillText(s.sc != null ? s.sc : '–', s.sc >= 100 ? 95 : 112, y + 105);
          g.font = 'bold 44px system-ui,sans-serif'; g.fillText((s === win ? '🏆 ' : '') + s.name, 240, y + 75);
          g.fillStyle = '#cfe0f3'; g.font = '30px system-ui,sans-serif'; g.fillText(`${s.lineShort} · ${s.year} · ${s.gt.toLocaleString('es-ES')} GT`, 240, y + 125);
        });
        g.fillStyle = '#fbbf24'; g.font = 'bold 40px system-ui,sans-serif'; g.fillText(`Gana el ${win.name}`, 70, 960);
      }, 'duelo-cruceros');
    });
  }

  // ---------- Mis cruceros: diario de barcos y resumen anual ----------
  const logF = $('#log-form');
  if (logF) {
    const render = async () => {
      const ships = await getShips(); const by = Object.fromEntries(ships.map((s) => [s.slug, s]));
      const log = store.get('mc_sailed', []).filter((x) => by[x.slug]);
      const out = $('#log-out');
      out.innerHTML = log.length ? `<ul class="mini">${log.map((x, i) => `<li><a href="${BASE}barcos/${x.slug}/"><b>${esc(by[x.slug].name)}</b><span>${x.year} · ${esc(by[x.slug].lineShort)}${by[x.slug].sc != null ? ' · nota ' + by[x.slug].sc : ''}</span></a><button class="link js-del-log" data-i="${i}" type="button" aria-label="Quitar">✕</button></li>`).join('')}</ul>` : '<p class="muted">Añade los barcos en los que has navegado.</p>';
      // Resumen + retos
      const lines = new Set(log.map((x) => by[x.slug].lineSlug));
      const gt = log.reduce((a, x) => a + by[x.slug].gt, 0);
      const best = [...log].sort((a, z) => (by[z.slug].sc ?? -1) - (by[a.slug].sc ?? -1))[0];
      const RETOS = [['Primer crucero', log.length >= 1], ['5 cruceros', log.length >= 5], ['10 cruceros', log.length >= 10], ['3 navieras', lines.size >= 3], ['5 navieras', lines.size >= 5], ['Barco gigante (200.000 GT+)', log.some((x) => by[x.slug].gt >= 200000)], ['Crucero de lujo', log.some((x) => by[x.slug].tier === 'lujo')], ['Barco con nota 85+', log.some((x) => (by[x.slug].sc ?? 0) >= 85)], ['Barco pequeño', log.some((x) => by[x.slug].gt < 60000)]];
      $('#wrapped').innerHTML = log.length ? `<div class="stats"><div><b>${log.length}</b><span>cruceros</span></div><div><b>${lines.size}</b><span>navieras</span></div><div><b>${(gt / 1000).toLocaleString('es-ES', { maximumFractionDigits: 0 })}k</b><span>GT navegados</span></div><div><b>${best && by[best.slug].sc != null ? by[best.slug].sc : '–'}</b><span>tu mejor nota</span></div></div>
        <h3 class="h-sm">Retos</h3><ul class="retos">${RETOS.map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '🏅' : '⬜'} ${esc(t)}</li>`).join('')}</ul>
        <button class="btn js-wrapped" type="button">Compartir mi resumen</button>` : '';
      $('.js-wrapped')?.addEventListener('click', () => card((g) => {
        g.fillStyle = '#fff'; g.font = 'bold 72px Georgia,serif'; g.fillText('Mis cruceros', 70, 230);
        [[log.length, 'cruceros'], [lines.size, 'navieras'], [Math.round(gt / 1000) + 'k', 'GT navegados']].forEach(([v, l], i) => { g.fillStyle = '#12345a'; g.fillRect(70 + i * 320, 300, 290, 200); g.fillStyle = '#fff'; g.font = 'bold 80px system-ui,sans-serif'; g.fillText(v, 95 + i * 320, 410); g.fillStyle = '#cfe0f3'; g.font = '30px system-ui,sans-serif'; g.fillText(l, 95 + i * 320, 465); });
        if (best) { g.fillStyle = '#fbbf24'; g.font = 'bold 40px system-ui,sans-serif'; wrap(g, `Mi mejor barco: ${by[best.slug].name}${by[best.slug].sc != null ? ` (${by[best.slug].sc}/100)` : ''}`, 70, 600, 940, 52); }
        g.fillStyle = '#fff'; g.font = '34px system-ui,sans-serif'; g.fillText(`🏅 ${RETOS.filter((r) => r[1]).length} de ${RETOS.length} retos conseguidos`, 70, 760);
      }, 'mis-cruceros'));
    };
    logF.addEventListener('submit', async (e) => {
      e.preventDefault(); const ships = await getShips();
      const s = ships.find((x) => x.name.toLowerCase() === logF.ship.value.trim().toLowerCase());
      if (!s) { $('.form-msg', logF).textContent = 'Elige un barco de la lista.'; return; }
      const l = store.get('mc_sailed', []); l.unshift({ slug: s.slug, year: +logF.year.value || new Date().getFullYear() }); store.set('mc_sailed', l.slice(0, 200));
      const me = store.get('mc_me', {}); store.set('mc_me', { ...me, cruises: Math.max(me.cruises || 0, l.length) });
      logF.reset(); $('.form-msg', logF).textContent = ''; render();
    });
    document.addEventListener('click', (e) => { const d = e.target.closest('.js-del-log'); if (d) { const l = store.get('mc_sailed', []); l.splice(+d.dataset.i, 1); store.set('mc_sailed', l); render(); } });
    render();
  }

  // ---------- Herramienta: simulador de propinas ----------
  const tipF = $('#tip-form');
  if (tipF) {
    const calc = () => {
      const o = tipF.linea.selectedOptions[0]; const t = parseFloat(tipF.cabin.value === 'suite' ? o.dataset.suite : o.dataset.tip);
      const out = $('#tip-out'); const fx = +tipF.dataset.fx || 0.9;
      if (!t) { out.innerHTML = '<p class="muted">Esta naviera no publica un cargo de servicio en dólares o lo incluye en el precio. Consulta las condiciones de tu reserva.</p>'; return; }
      const n = +tipF.nights.value || 7, p = +tipF.people.value || 2, usd = t * n * p;
      out.innerHTML = `<p class="big-num">${usd.toLocaleString('es-ES', { maximumFractionDigits: 0 })} $ <small>≈ ${eur(usd * fx)}</small></p><p>${dec(t, 2)} $ por persona y noche × ${n} noches × ${p} personas. Referencia del mercado de EE. UU.; en reservas hechas en España algunas navieras lo cobran en euros o lo incluyen. Comprueba tus condiciones.</p>`;
    };
    tipF.addEventListener('input', calc); calc();
  }

  // ---------- Herramienta: ¿compensa el paquete de bebidas? ----------
  const drF = $('#drinks-form');
  if (drF) {
    const calc = () => {
      const v = (k) => parseFloat(drF[k].value) || 0;
      const perDay = v('coffee') * v('p_coffee') + v('soft') * v('p_soft') + v('beer') * v('p_beer') + v('wine') * v('p_wine') + v('cocktail') * v('p_cocktail') + v('water') * v('p_water');
      const withTip = perDay * (1 + v('service') / 100), pack = v('pack') * (1 + v('service') / 100);
      const diff = (withTip - pack) * v('nights');
      $('#drinks-out').innerHTML = `<p>Sueltas: <b>${eur(withTip)}</b> al día · Paquete: <b>${eur(pack)}</b> al día</p><p class="big-num ${diff > 0 ? 'ok' : 'ko'}">${diff > 0 ? `El paquete te ahorra ${eur(diff)}` : `Sin paquete ahorras ${eur(-diff)}`}</p><p class="muted small">En ${v('nights')} noches, para una persona. La mayoría de navieras obligan a contratar el paquete a todos los adultos del camarote.</p>`;
    };
    drF.addEventListener('input', calc); calc();
  }

  // ---------- Herramienta: presupuesto compartido ----------
  const spF = $('#split-form');
  if (spF) {
    const people = () => spF.people.value.split(',').map((x) => x.trim()).filter(Boolean);
    let items = store.get('mc_split', []);
    const render = () => {
      const ps = people(); spF.who.innerHTML = ps.map((p) => `<option>${esc(p)}</option>`).join('');
      const total = items.reduce((a, x) => a + x.amount, 0), share = ps.length ? total / ps.length : 0;
      const bal = Object.fromEntries(ps.map((p) => [p, -share])); items.forEach((x) => { if (bal[x.who] != null) bal[x.who] += x.amount; });
      // Liquidación mínima
      const deb = Object.entries(bal).filter(([, v]) => v < -0.5).map(([p, v]) => [p, -v]), cred = Object.entries(bal).filter(([, v]) => v > 0.5);
      const moves = []; let i = 0, j = 0;
      while (i < deb.length && j < cred.length) { const m = Math.min(deb[i][1], cred[j][1]); moves.push(`${deb[i][0]} paga ${eur(m)} a ${cred[j][0]}`); deb[i][1] -= m; cred[j][1] -= m; if (deb[i][1] < 0.5) i++; if (cred[j][1] < 0.5) j++; }
      $('#split-out').innerHTML = `<ul class="mini">${items.map((x, k) => `<li><span><b>${esc(x.what)}</b> · ${eur(x.amount)} · pagó ${esc(x.who)}</span><button class="link js-split-del" data-i="${k}" type="button" aria-label="Quitar">✕</button></li>`).join('')}</ul><p>Total <b>${eur(total)}</b> · ${ps.length ? `<b>${eur(share)}</b> por persona` : ''}</p>${moves.length ? `<h3 class="h-sm">Para quedar en paz</h3><ul>${moves.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}`;
      store.set('mc_split', items); store.set('mc_split_p', spF.people.value);
    };
    spF.people.value = store.get('mc_split_p', '');
    spF.people.addEventListener('change', render);
    spF.addEventListener('submit', (e) => { e.preventDefault(); const a = parseFloat(spF.amount.value); if (!a || !spF.what.value.trim()) return; items.push({ what: spF.what.value.trim(), amount: a, who: spF.who.value }); spF.what.value = ''; spF.amount.value = ''; render(); });
    document.addEventListener('click', (e) => { const d = e.target.closest('.js-split-del'); if (d) { items.splice(+d.dataset.i, 1); render(); } if (e.target.closest('.js-split-reset')) { items = []; render(); } });
    render();
  }

  // ---------- Herramienta: el tiempo en el puerto (Open-Meteo, sin claves) ----------
  const wF = $('#weather-form');
  if (wF) {
    const go = async () => {
      const [lat, lon, name] = wF.port.value.split('|'); const out = $('#weather-out');
      out.innerHTML = '<p class="muted">Cargando…</p>';
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=14`);
        const j = await r.json(); const d = j.daily;
        const icon = (c) => (c <= 1 ? '☀️' : c <= 3 ? '⛅' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌦️' : '⛈️');
        out.innerHTML = `<h2 class="h-sm">Próximos 14 días en ${esc(name)}</h2><div class="wx">${d.time.map((t, i) => `<div><b>${new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</b><span class="wx-i">${icon(d.weather_code[i])}</span><span>${Math.round(d.temperature_2m_max[i])}° / ${Math.round(d.temperature_2m_min[i])}°</span><small>💧${d.precipitation_probability_max[i] ?? '–'}% · 💨${Math.round(d.wind_speed_10m_max[i])} km/h</small></div>`).join('')}</div><p class="muted small">Previsión de <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. El viento fuerte (más de 40 km/h) puede hacer que el barco se mueva o que se cancele una escala con lanchas.</p>`;
      } catch { out.innerHTML = '<p class="muted">No se ha podido cargar la previsión. Inténtalo más tarde.</p>'; }
    };
    if (qs.get('lat') && qs.get('lon')) { const o = document.createElement('option'); o.value = `${qs.get('lat')}|${qs.get('lon')}|${qs.get('n') || 'Puerto'}`; o.textContent = qs.get('n') || 'Puerto'; wF.port.prepend(o); wF.port.value = o.value; }
    wF.addEventListener('input', go); if (qs.get('p')) { const o = [...wF.port.options].find((x) => x.value.endsWith('|' + qs.get('p'))); if (o) wF.port.value = o.value; } go();
  }

  // ---------- Herramienta: maleta según destino y mes ----------
  const mF = $('#pack-form');
  if (mF) {
    const BASE_LIST = ['Documentación (DNI/pasaporte) y tarjetas de embarque', 'Seguro de viaje y tarjeta sanitaria europea', 'Medicación habitual en el equipaje de mano', 'Pastillas o pulseras para el mareo', 'Cargador y regleta sin protección contra sobretensiones (no suelen estar permitidas)', 'Bolsa para la primera tarde (la maleta llega horas después)', 'Ropa de noche para las cenas de gala', 'Botella reutilizable', 'Pequeña mochila para las escalas', 'Copia digital de los documentos'];
    const calc = () => {
      const o = mF.dest.selectedOptions[0]; const m = +mF.month.value; const months = JSON.parse(o.dataset.months || '[]');
      const warm = o.dataset.climate === 'warm' ? m >= 4 && m <= 10 || o.dataset.always === '1' : o.dataset.climate === 'mild' ? m >= 6 && m <= 9 : false;
      const cold = o.dataset.climate === 'cold' || (!warm && (m <= 3 || m >= 11));
      const extra = [];
      if (warm) extra.push('Crema solar alta y after-sun', 'Gorra o sombrero y gafas de sol', 'Bañador (mejor dos)', 'Sandalias y calzado cómodo para caminar', 'Ropa ligera de algodón o lino');
      if (cold) extra.push('Abrigo impermeable y forro polar', 'Capas: térmica, jersey y cortavientos', 'Gorro, guantes y bufanda', 'Calzado impermeable con buena suela', 'Prismáticos para ver paisajes y fauna');
      if (!warm && !cold) extra.push('Chaqueta ligera para la noche', 'Capas para el viento en cubierta', 'Paraguas plegable');
      if (o.dataset.religious === '1') extra.push('Ropa que cubra hombros y rodillas para visitar templos');
      if (o.dataset.plane === '1') extra.push('Revisa los límites de equipaje de tu vuelo');
      $('#pack-out').innerHTML = `${months.length && !months.includes(m) ? '<p class="tip">Ojo: no es la mejor época para este destino. Mira la guía del destino.</p>' : ''}<ul class="chk">${[...extra, ...BASE_LIST].map((x, i) => `<li><label><input type="checkbox" data-k="${i}"> ${esc(x)}</label></li>`).join('')}</ul>`;
    };
    mF.addEventListener('input', calc); calc();
  }
  // ---------- Ofertas: búsqueda en lenguaje natural ----------
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fold = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sing = (t) => t.replace(/(^|[^\d.,])1 (ofertas|cruceros|fechas|salidas|noches)\b/g, (m, a, w) => `${a}1 ${({ ofertas: 'oferta', cruceros: 'crucero', fechas: 'fecha', salidas: 'salida', noches: 'noche' })[w]}`);
  const nlParse = (raw) => {
    let t = fold(raw); if (!t.trim()) return null;
    const money = /(?:menos de|hasta|maximo|max|por)\s*(\d{2,5})|(\d{2,5})\s*(?:€|eur)/.exec(t); const max = money ? +(money[1] || money[2]) : 0; if (money) t = t.replace(money[0], ' ');
    const nm = /(\d{1,2})\s*noches?/.exec(t); const nights = nm ? +nm[1] : 0; if (nm) t = t.replace(nm[0], ' ');
    const month = MESES.findIndex((m) => t.includes(m)); if (month >= 0) t = t.replace(MESES[month], ' ');
    const words = t.replace(/\b(crucero|cruceros|en|de|del|la|el|los|las|por|desde|con|y|a|para|un|una|barato|baratos|baratas|islas|oferta|ofertas|euros?)\b/g, ' ').split(/\s+/).filter((w) => w.length > 2).map((w) => (w.length > 5 ? w.slice(0, -1) : w));
    return (c) => (!max || +c.dataset.price <= max) && (!nights || Math.abs(+c.dataset.nights - nights) <= 1) && (month < 0 || +String(c.dataset.m).slice(5) === month + 1) && words.every((w) => fold(c.dataset.q).includes(w));
  };
  // ---------- Ofertas: vista lista o tarjetas (se recuerda) ----------
  $$('.js-view').forEach((b) => { const g = $('#offer-grid'); if (!g) return; const set = (on) => { g.classList.toggle('as-list', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? 'Vista tarjetas' : 'Vista lista'; }; set(store.get('mc_view', '') === 'list'); b.addEventListener('click', () => { const on = !g.classList.contains('as-list'); store.set('mc_view', on ? 'list' : ''); set(on); }); });
  // ---------- Ofertas: ordenar y filtrar el listado sin recargar ----------
  $$('.offer-filter').forEach((f) => {
    const g = $(f.dataset.target); if (!g) return;
    // Móvil: arriba solo el buscador; noches, presupuesto, mes, salida y orden van en "Filtros y orden" (las tarjetas suben media pantalla)
    if (matchMedia('(max-width: 700px)').matches) { const mf = $('.more-f', f), inn = $('.more-f-in', f), main = $('.main-f', f), ord = f.elements.o?.closest('label');
      if (mf && inn && main) { inn.prepend(main); if (ord) inn.prepend(ord); const sm = $('summary', mf); if (sm) sm.firstChild.textContent = 'Filtros y orden '; } }
    $$('[data-open-wide]', f).forEach((d) => { if (innerWidth > 760) d.open = true; });
    const cards = [...g.children];
    // El servidor pinta las primeras 48; el resto se carga una vez al filtrar o pedir más
    const allIds = (g.dataset.all || '').split(',').filter(Boolean);
    let full = cards.length >= allIds.length, loading = null;
    const ensureAll = () => full ? Promise.resolve() : (loading = loading || getJson('cards.json').then((h) => {
      const have = new Set(cards.map((c) => c.dataset.id)); const tmp = document.createElement('div'); const hp = h.p || [], hc = h.c || h;
      tmp.innerHTML = allIds.filter((id) => !have.has(id) && hc[id]).map((id) => hc[id]).join('');
      tmp.querySelectorAll('img[data-ai]').forEach((im) => { im.dataset.alt = im.dataset.ai.split(',').map((i) => hp[+i]).filter(Boolean).join('|'); im.removeAttribute('data-ai'); });
      const extra = [...tmp.children]; extra.forEach((c) => { c.hidden = true; g.appendChild(c); }); cards.push(...extra); full = true; extra.forEach((c) => { c.classList.toggle('is-seen', seenIds.has(c.dataset.id)); c.classList.toggle('is-saved', favIds.has(c.dataset.id)); });
    }).catch(() => { full = true; }));
    const PAGE = 24; let limit = PAGE;
    const seenIds = new Set(store.get('mc_offer_recent', []).map((x) => x.id));
    const favIds = new Set(store.get('mc_offer_favs', []).map((x) => x.id)); const mark = () => cards.forEach((c) => { c.classList.toggle('is-seen', seenIds.has(c.dataset.id)); c.classList.toggle('is-saved', favIds.has(c.dataset.id)); }); setTimeout(mark, 0);
    const key = (o) => ({ score: (c) => -+c.dataset.score, price: (c) => +c.dataset.price, ppn: (c) => +c.dataset.ppn, date: (c) => c.dataset.date, real: (c) => +c.dataset.real, nights: (c) => +c.dataset.nights, ssc: (c) => -+c.dataset.ssc, drop: (c) => -+c.dataset.drop, near: (c) => { const P = window.__mcPos; if (!P || !c.dataset.ll) return 1e9; const [la, lo] = c.dataset.ll.split(',').map(Number), r = Math.PI / 180; return Math.acos(Math.min(1, Math.sin(P[0] * r) * Math.sin(la * r) + Math.cos(P[0] * r) * Math.cos(la * r) * Math.cos((lo - P[1]) * r))); }, fit: (c) => { const pf = store.get('mc_pref', {}); return -(+c.dataset.score + (pf.dst && c.dataset.dst === pf.dst ? 30 : 0) + (pf.port && c.dataset.port === pf.port ? 20 : 0) + (pf.b && +c.dataset.price <= pf.b ? 15 : 0)); } }[o] || ((c) => -+c.dataset.score));
    const moreBtn = document.createElement('button'); moreBtn.type = 'button'; moreBtn.className = 'btn btn-ghost btn-block js-more'; g.after(moreBtn);
    moreBtn.addEventListener('click', () => { limit += PAGE; if (!full) { g.insertAdjacentHTML('beforeend', '<div class="card skel-card" aria-hidden="true"></div>'.repeat(6)); g.setAttribute('aria-busy', 'true'); } ensureAll().then(() => { $$('.skel-card', g).forEach((x) => x.remove()); g.removeAttribute('aria-busy'); apply(true); }); });
    const reset = $('.js-reset-filters', f.parentNode);
    const state = () => { const p = new URLSearchParams(); for (const el of f.elements) if (el.name && (el.type === 'checkbox' ? el.checked : el.value) && !(el.name === 'o' && el.value === 'score')) p.set(el.name, el.type === 'checkbox' ? '1' : el.value); return p; };
    const apply = (keepLimit) => {
      if (keepLimit !== true) limit = PAGE;
      if (!full && [...f.elements].some((el) => el.name && el.name !== 'o' && (el.type === 'checkbox' ? el.checked : el.value)) || (!full && f.elements.o?.value !== 'score')) { ensureAll().then(() => apply(keepLimit)); }
      const v = (n) => f.elements[n]?.value || '';
      const o = v('o'), n = v('n'), b = +v('b'), es = v('es'), mo = v('m'), nv = v('nv'), sh = v('sh'), ssc = +v('ssc'), dsc = +v('dsc'), hv = f.elements.hv?.checked, nl = nlParse(v('q')), sea = v('sea'), rt = f.elements.rt?.checked, tx = f.elements.tx?.checked, wk = f.elements.wk?.checked, eu = f.elements.eu?.checked; const cab = v('cab'), pais = v('pais'), escala = fold(v('esc')).trim(), sp = v('sp'); const hidL = store.get('mc_hide_lines', []), hidS = store.get('mc_hide_ships', []);
      const k = key(o);
      g.dataset.sort = o; cards.sort((a, c) => { const x = k(a), y = k(c); return x < y ? -1 : x > y ? 1 : 0; });
      let shown = 0, match = 0, grouped = 0; const seenIt = new Set(), allDates = f.elements.alld?.checked;
      cards.forEach((c) => {
        let ok = !((n && c.dataset.n !== n) || (b && (+c.dataset.real < 1e7 ? +c.dataset.real : +c.dataset.price) > b) || (es === '1' && c.dataset.es !== '1') || (mo && (mo === '30d' ? !(c.dataset.date && new Date(c.dataset.date) - Date.now() <= 30 * 864e5) : mo === '90d' ? !(c.dataset.date && new Date(c.dataset.date) - Date.now() <= 90 * 864e5) : c.dataset.m !== mo)) || (nv && c.dataset.line !== nv) || (sh && c.dataset.ship !== sh) || (ssc && +c.dataset.ssc < ssc) || (dsc && +c.dataset.score < dsc) || (hv && seenIds.has(c.dataset.id)) || (sea !== '' && +c.dataset.sea > +sea) || (rt && c.dataset.rt !== '1') || (tx && c.dataset.tax !== '1') || (wk && c.dataset.wk !== '1') || (eu && c.dataset.cur !== 'EUR') || (cab && !(c.dataset.cab || '').split(' ').includes(cab)) || (pais && !(c.dataset.q || '').includes(pais)) || (escala && !fold(c.dataset.q).includes(escala)) || (sp && !(c.dataset.sp || '').split(' ').includes(sp)) || (!nv && hidL.includes(c.dataset.line)) || (!sh && hidS.includes(c.dataset.ship)) || (nl && !nl(c)));
        // Una tarjeta por crucero (mismo barco, ruta y noches): las demás fechas se ven en la ficha ("+N fechas")
        if (ok && !allDates && c.dataset.it) { if (seenIt.has(c.dataset.it)) { ok = false; grouped++; } else seenIt.add(c.dataset.it); }
        if (ok) match++;
        c.hidden = !ok || match > limit; if (!c.hidden) shown++; g.appendChild(c);
      });
      // Tras ordenar o filtrar, que dos tarjetas visibles no repitan foto (cada una trae sus fotos candidatas en data-alt)
      { const used = new Map(), last = new Map(); let k = 0; const cost = (u) => (used.get(u) || 0) * 1e6 + (last.has(u) ? last.get(u) : -1e6);
        cards.forEach((c) => { if (c.hidden) return; const im = c.querySelector('img[data-alt],img[data-ai]'); if (!im) return;
          const alts = altsOf(im); if (!alts.length) return;
          const best = alts.find(([u]) => !used.has(u)) || alts.reduce((a, b) => (cost(b[0]) < cost(a[0]) ? b : a));
          used.set(best[0], (used.get(best[0]) || 0) + 1); last.set(best[0], k++);
          if (im.getAttribute('src') !== best[0]) { im.setAttribute('src', best[0]); if (best[1]) im.alt = best[1]; }
          const cap = im.nextElementSibling; if (cap && cap.classList.contains('ph-cap')) { cap.textContent = best[1] || ''; cap.hidden = !best[1]; } }); }
      let m = $('.offer-count', f); if (!m) { m = document.createElement('p'); m.className = 'offer-count muted small'; m.setAttribute('aria-live', 'polite'); f.appendChild(m); }
      const total = full ? match : Math.max(match, allIds.length);
      m.textContent = sing(grouped ? (full ? `${total} cruceros (${total + grouped} fechas)${total > shown ? ` · mostrando ${shown}` : ''}` : `${total} ofertas · mostrando ${shown} cruceros distintos`) : `${total} ofertas${total > shown ? ` · mostrando ${shown}` : ''}`);
      moreBtn.hidden = total <= shown; match = total; moreBtn.textContent = sing(`Ver ${Math.min(PAGE, match - shown)} ofertas más (quedan ${match - shown})`);
      const p = state(); const qsNew = p.toString();
      try { history.replaceState(null, '', location.pathname + (qsNew ? '?' + qsNew : '') + location.hash); } catch (e) {}
      store.set('mc_filters', { ...store.get('mc_filters', {}), [location.pathname]: qsNew });
      if (reset) reset.hidden = !qsNew;
      // Filtros activos como etiquetas que se quitan con una x
      { let af = $('.active-f', f.parentNode); if (!af) { af = document.createElement('div'); af.className = 'active-f'; f.after(af); }
        const items = [...p.keys()].filter((k) => k !== 'o').map((k) => { const el = f.elements[k]; if (!el) return ''; const lab = el.closest('label')?.querySelector('span')?.textContent?.trim() || k; const val = el.type === 'checkbox' ? '' : el.tagName === 'SELECT' ? el.selectedOptions[0]?.textContent : el.value; return `<button type="button" class="af-chip" data-k="${k}" aria-label="Quitar ${esc(lab)}">${esc(val ? `${lab}: ${val}` : lab)} <span aria-hidden="true">×</span></button>`; }).join('');
        af.innerHTML = items; af.hidden = !items;
        af.onclick = (ev) => { const b = ev.target.closest('.af-chip'); if (!b) return; const el = f.elements[b.dataset.k]; if (el.type === 'checkbox') el.checked = false; else el.value = ''; apply(); }; }
      const nf = [...p.keys()].filter((x) => !['o', 'q'].includes(x) && f.elements[x]?.closest?.('.more-f')).length; const fn = $('.f-n', f); if (fn) fn.textContent = nf ? `(${nf})` : '';
      let more = $('.nl-more', f.parentNode); if (more) more.remove();
      if (!match) {
        // Cero resultados: qué filtro quitar y cuántas saldrían
        const tries = ['b', 'm', 'n', 'nv', 'sh', 'ssc', 'dsc', 'es', 'q'].filter((x) => f.elements[x]?.value).map((x) => {
          const saved = f.elements[x].value; f.elements[x].value = '';
          const nl2 = nlParse(v('q'));
          const c2 = cards.filter((c) => !((v('n') && c.dataset.n !== v('n')) || (+v('b') && (+c.dataset.real < 1e7 ? +c.dataset.real : +c.dataset.price) > +v('b')) || (v('es') === '1' && c.dataset.es !== '1') || (v('m') && c.dataset.m !== v('m')) || (v('nv') && c.dataset.line !== v('nv')) || (v('sh') && c.dataset.ship !== v('sh')) || (+v('ssc') && +c.dataset.ssc < +v('ssc')) || (+v('dsc') && +c.dataset.score < +v('dsc')) || (nl2 && !nl2(c)))).length;
          f.elements[x].value = saved; return [x, c2];
        }).filter(([, c2]) => c2 > 0).sort((a, c) => c[1] - a[1]);
        const NAMES = { b: 'el presupuesto', m: 'el mes', n: 'las noches', nv: 'la naviera', sh: 'el barco', ssc: 'la nota del barco', dsc: 'la nota del precio', es: '"solo desde España"', q: 'el texto de búsqueda' };
        try { if (!f.dataset.zt) { f.dataset.zt = 1; fetch && cfg().then((c) => c.api && fetch(c.api + '/evt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'search_zero', page: location.pathname, target: String(location.search).slice(0, 200) }) })).catch(() => {}); } } catch {}
        { const box = document.createElement('div'); box.className = 'nl-more tip mc-empty'; box.innerHTML = `<b>Ninguna oferta cumple todos los filtros.</b> ${tries.slice(0, 3).map(([x, c2]) => `<button type="button" class="btn btn-sm btn-ghost" data-clear="${x}">Quitar ${NAMES[x]} (${c2})</button>`).join(' ')} <button type="button" class="btn btn-sm" data-clear-all="1">Quitar todos los filtros</button>`; box.addEventListener('click', (e) => { if (e.target.dataset.clearAll) { for (const el of f.elements) { if (!el.name || el.name === 'o') continue; if (el.type === 'checkbox') el.checked = false; else el.value = ''; } apply(); } }); g.before(box); box.addEventListener('click', (e) => { const x = e.target.dataset.clear; if (x) { f.elements[x].value = ''; apply(); } }); return; }
      }
      if (nl && match < 6) getJson('ofertas.json').then((all) => {
        const vis = new Set(cards.filter((c) => !c.hidden).map((c) => c.getAttribute('href')));
        const hits = all.filter((o) => !vis.has(`${BASE}salidas/${o.i}/`) && nl({ dataset: { price: o.pr, nights: o.n, m: o.d.slice(0, 7), q: [o.dst, o.sn, o.p, ...(o.pts || []), MESES[+o.d.slice(5, 7) - 1]].join(' ') } })).sort((a, c) => c.sc - a.sc).slice(0, 24);
        $('.nl-more', f.parentNode)?.remove();
        if (!hits.length) return;
        const box = document.createElement('div'); box.className = 'nl-more';
        box.innerHTML = `<h3 class="h-sm">${hits.length} ofertas más en otras fechas y destinos que encajan</h3><ul class="mini">${hits.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · desde ${esc(o.p)} · ${eur(o.r || o.pr)} · nota ${o.sc}</span></a></li>`).join('')}</ul>`;
        g.before(box);
      }).catch(() => {});
    };
    f.addEventListener('input', () => apply()); f.addEventListener('change', () => apply()); f.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
    reset?.addEventListener('click', () => { for (const el of f.elements) if (el.name) { if (el.type === 'checkbox') el.checked = false; else if (el.name === 'o') el.value = 'score'; else el.value = ''; } apply(); });
    // Filtros desde la URL o, si no hay, los últimos usados en esta página
    const src = [...qs.keys()].length ? qs : new URLSearchParams(store.get('mc_filters', {})[location.pathname] || '');
    for (const el of f.elements) if (el.name && src.get(el.name)) { if (el.type === 'checkbox') el.checked = true; else el.value = src.get(el.name); }
    // Noches y salida como botones (el desplegable sigue guardando el valor)
    ['n', 'es'].forEach((k) => { const sel = f.elements[k]; if (!sel || sel.tagName !== 'SELECT' || sel.options.length > 6) return; const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', sel.closest('label')?.querySelector('span')?.textContent || k);
      seg.innerHTML = [...sel.options].map((o) => `<button type="button" data-v="${esc(o.value)}" aria-pressed="false">${esc(o.value ? o.textContent.replace('Solo desde España', 'Desde España') : 'Todas')}</button>`).join(''); sel.after(seg); sel.classList.add('sr'); sel.tabIndex = -1;
      const sync = () => $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === sel.value))); seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sel.value = b.dataset.v; sel.dispatchEvent(new Event('change', { bubbles: true })); sync(); }); f.addEventListener('change', sync); sync(); });
    // Presupuesto con deslizador (añade la opción al desplegable si hace falta)
    { const sel = f.elements.b; if (sel && sel.tagName === 'SELECT') { const wrap = document.createElement('div'); wrap.className = 'rng'; wrap.innerHTML = '<input type="range" min="0" max="3000" step="100" aria-label="Presupuesto máximo por persona"><output></output>'; sel.after(wrap); sel.classList.add('sr'); sel.tabIndex = -1; const r = $('input', wrap), out = $('output', wrap);
      const show = () => { const v = +sel.value || 0; r.value = v || 3000; out.textContent = v ? `Hasta ${v.toLocaleString('es-ES')} €` : 'Sin límite'; };
      r.addEventListener('input', () => { const v = +r.value; const val = v >= 3000 ? '' : String(Math.max(100, v)); if (val && ![...sel.options].some((o) => o.value === val)) sel.add(new Option(`Hasta ${(+val).toLocaleString('es-ES')} €`, val)); sel.value = val; out.textContent = val ? `Hasta ${(+val).toLocaleString('es-ES')} €` : 'Sin límite'; });
      r.addEventListener('change', () => sel.dispatchEvent(new Event('change', { bubbles: true }))); f.addEventListener('change', show); show(); } }
    // Barra fija con el contador y acceso a los filtros al bajar por el listado
    { const bar = document.createElement('div'); bar.className = 'f-sticky'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Filtros rápidos'); bar.innerHTML = '<span class="f-sticky-n"></span><button type="button" class="btn btn-sm">Filtros</button>'; document.body.append(bar);
      $('button', bar).addEventListener('click', () => { const d = f.querySelector('details'); if (d) d.open = true; f.scrollIntoView({ behavior: 'smooth', block: 'start' }); const fi = d && d.querySelector('select, input:not([type=hidden])'); if (fi) setTimeout(() => fi.focus({ preventScroll: true }), 450); });
      const io = new IntersectionObserver(([e]) => { bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0); $('.f-sticky-n', bar).textContent = ($('.offer-count', f)?.textContent || '').split(' · ')[0]; }); io.observe(f); }
    // Meses como fila de botones desplazable
    { const sel = f.elements.m; if (sel && sel.tagName === 'SELECT' && sel.options.length > 2) { const row = document.createElement('div'); row.className = 'seg seg-scroll'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Mes');
      row.innerHTML = [...sel.options].map((o) => `<button type="button" data-v="${esc(o.value)}" aria-pressed="false">${esc(o.value ? o.textContent.replace(/ (\d{4})$/, ' $1').replace(/^(\w{3})\w*/, '$1') : 'Todos')}</button>`).join(''); sel.after(row); sel.classList.add('sr'); sel.tabIndex = -1;
      const sync = () => $$('button', row).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === sel.value))); row.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sel.value = b.dataset.v; sel.dispatchEvent(new Event('change', { bubbles: true })); sync(); }); f.addEventListener('change', sync); sync(); } }
    // Más filtros en hoja inferior en el móvil, con botón para ver los resultados
    { const mf = $('.more-f', f); if (mf) { const inn = $('.more-f-in', mf); const done = document.createElement('button'); done.type = 'button'; done.className = 'btn btn-block sheet-done'; inn.append(done); const upd = () => { done.textContent = 'Ver ' + ($('.offer-count', f)?.textContent.split(' ')[0] || '') + ' cruceros'; }; f.addEventListener('change', () => setTimeout(upd, 50)); mf.addEventListener('toggle', upd); done.addEventListener('click', () => { mf.open = false; g.scrollIntoView({ behavior: 'smooth' }); }); } }
    // Ocultar navieras o barcos que no te interesan (se recuerda en este navegador)
    { const box = document.createElement('p'); box.className = 'small hide-ctl'; f.after(box);
      const nameOf = (sel, v) => [...(f.elements[sel]?.options || [])].find((o) => o.value === v)?.textContent || v;
      const draw = () => { const L = store.get('mc_hide_lines', []), S = store.get('mc_hide_ships', []), nv = f.elements.nv?.value, sh = f.elements.sh?.value;
        box.innerHTML = `${nv ? `<button class="btn btn-ghost btn-sm" type="button" data-hide="l">Ocultar ${esc(nameOf('nv', nv))} en los listados</button> ` : ''}${sh ? `<button class="btn btn-ghost btn-sm" type="button" data-hide="s">Ocultar el ${esc(nameOf('sh', sh))}</button> ` : ''}${L.length + S.length ? `<button class="btn btn-ghost btn-sm" type="button" data-hide="x">Mostrar lo oculto (${L.length + S.length})</button>` : ''}`; };
      box.addEventListener('click', (e) => { const k = e.target.dataset.hide; if (!k) return; if (k === 'l') { store.set('mc_hide_lines', [...new Set([...store.get('mc_hide_lines', []), f.elements.nv.value])]); f.elements.nv.value = ''; } if (k === 's') { store.set('mc_hide_ships', [...new Set([...store.get('mc_hide_ships', []), f.elements.sh.value])]); f.elements.sh.value = ''; } if (k === 'x') { store.set('mc_hide_lines', []); store.set('mc_hide_ships', []); } apply(); draw(); });
      f.addEventListener('change', draw); draw(); }
    // Al volver atrás desde una ficha: mismas tarjetas cargadas y misma posición
    let back = null; try { back = JSON.parse(sessionStorage.getItem('mc_back') || 'null'); } catch {}
    g.addEventListener('click', (e) => { if (e.target.closest('a')) try { sessionStorage.setItem('mc_back', JSON.stringify({ p: location.pathname, q: location.search, y: scrollY, limit, t: Date.now() })); } catch {} });
    if (back && back.p === location.pathname && back.q === location.search && Date.now() - back.t < 18e5) {
      try { history.scrollRestoration = 'manual'; sessionStorage.removeItem('mc_back'); } catch {}
      limit = Math.max(PAGE, back.limit || PAGE); const go = () => { apply(true); requestAnimationFrame(() => scrollTo(0, back.y)); };
      if (limit > cards.length) { apply(true); ensureAll().then(go); } else go();
    } else (window.requestIdleCallback || ((fn) => setTimeout(fn, 1)))(() => apply(), { timeout: 800 }); // tras pintar: la página ya llega ordenada
  });
  $$('.js-share-search').forEach((b) => b.addEventListener('click', async () => {
    const u = location.href, t = document.querySelector('h1')?.textContent.trim() || 'Ofertas de cruceros';
    if (navigator.share) { try { await navigator.share({ title: t, url: u }); return; } catch (e) { return; } }
    window.open(`https://wa.me/?text=${encodeURIComponent(t + ': ' + u)}`, '_blank', 'noopener');
  }));
// ---------- Salida que ya no existe: proponer la próxima fecha del mismo itinerario ----------
  const ns = $('.next-sail');
  if (ns) { const m = /\/salidas\/([a-z]+)-([a-z0-9]{2})[a-z0-9]*-([a-z0-9]+)\/?$/.exec(location.pathname); if (m) getJson('ofertas.json').then((all) => {
    const same = all.filter((o) => o.i.startsWith(m[1] + '-') && o.i.endsWith('-' + m[3])).sort((a, b) => a.d.localeCompare(b.d));
    const ship = all.filter((o) => o.i.startsWith(`${m[1]}-${m[2]}`)).sort((a, b) => b.sc - a.sc).slice(0, 4);
    const l = same.length ? same.slice(0, 6) : ship; if (!l.length) return;
    ns.hidden = false; ns.className = 'next-sail tip';
    ns.innerHTML = `<b>${same.length ? 'Esta salida ya no está disponible, pero el mismo itinerario sale también en:' : 'Esa salida ya no está disponible. Otras salidas del mismo barco:'}</b><ul class="mini">${l.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · ${eur(o.r || o.pr)}</span></a></li>`).join('')}</ul>`;
  }).catch(() => {}); }
// ---------- Ficha de salida: vigilar el precio de esta salida ----------
  $$('.watch-form').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = $('.watch-msg', f), btn = $('button', f);
    btn.disabled = true;
    try {
      await api('/alert', { body: { kind: 'watch', id: f.dataset.id, date: f.dataset.date, nights: +f.dataset.nights || null, ship: f.dataset.ship, base: +f.dataset.base, target: +f.target.value || null, email: f.email.value.trim(), website: f.website.value, page: location.pathname } });
      const l = store.get('mc_watch', []).filter((x) => x.id !== f.dataset.id); l.unshift({ id: f.dataset.id, base: +f.dataset.base, target: +f.target.value || null, at: Date.now() }); store.set('mc_watch', l.slice(0, 50));
      msg.textContent = 'Hecho. Te avisaremos si baja. Puedes darte de baja desde cualquier email.'; if (typeof track === 'function') track('watch_alert');
    } catch (err) { btn.disabled = false; msg.innerHTML = 'No hemos podido guardarla ahora. Inténtalo de nuevo o usa la <a href="' + BASE + 'herramientas/alerta-precio/">alerta de precio</a>.'; }
  }));
// ---------- "Comprobado hace X horas" ----------
  $$('.js-checked-ago').forEach((el) => { const t = el.dataset.t && new Date(el.dataset.t); if (!t || isNaN(t)) return; const h = Math.round((Date.now() - t) / 36e5); el.textContent = h < 1 ? ', hace menos de una hora' : h < 48 ? `, hace ${h} ${h === 1 ? 'hora' : 'horas'}` : `, hace ${Math.round(h / 24)} días`; });
// ---------- Contador de guardadas en la barra inferior ----------
  { const n = store.get('mc_offer_favs', []).length; $$('.bn-count').forEach((b) => { if (n) { b.hidden = false; b.textContent = n > 9 ? '9+' : n; } }); }
// ---------- Mis cruceros: exportar, importar y borrar los datos del navegador ----------
  const MY_KEYS = ['mc_ukey', 'mc_uid', 'mc_offer_favs', 'mc_offer_recent', 'mc_pref', 'mc_hide_lines', 'mc_hide_ships', 'mc_notes', 'mc_watch', 'mc_searches', 'mc_filters', 'mc_group', 'mc_recent_q', 'mc_prices'];
  $$('.js-export-my').forEach((b) => b.addEventListener('click', () => { const data = Object.fromEntries(MY_KEYS.map((k) => [k, store.get(k, null)]).filter(([, v]) => v != null)); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mejorcrucero', v: 1, data }, null, 1)], { type: 'application/json' })); a.download = 'mis-cruceros.json'; a.click(); }));
  $$('.js-import-my').forEach((inp) => inp.addEventListener('change', async () => { const msg = $('.js-my-msg'); try { const j = JSON.parse(await inp.files[0].text()); if (j.app !== 'mejorcrucero') throw 0; for (const [k, v] of Object.entries(j.data || {})) if (MY_KEYS.includes(k)) store.set(k, v); msg.textContent = 'Datos cargados. Recargando…'; setTimeout(() => location.reload(), 600); } catch { msg.textContent = 'Ese fichero no es una copia de Mis cruceros.'; } }));
  $$('.js-clear-my').forEach((b) => b.addEventListener('click', () => { if (b.dataset.sure) { MY_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch {} }); $('.js-my-msg').textContent = 'Datos borrados de este navegador.'; setTimeout(() => location.reload(), 600); } else { b.dataset.sure = 1; b.textContent = '¿Seguro? Pulsa otra vez para borrar'; } }));
// ---------- Ofertas: vistas recientemente encima del listado ----------
  { const og = $('#offer-grid'); const rec = store.get('mc_offer_recent', []).slice(0, 6); if (og && rec.length >= 2 && location.pathname.replace(BASE, '/') === '/ofertas/') { const box = document.createElement('div'); box.className = 'recent-strip'; box.innerHTML = `<h2 class="h-sm">Vistas recientemente</h2><ul class="mini mini-grid">${rec.map((x) => `<li><a href="${BASE}salidas/${esc(x.id)}/"><b>${esc(x.t)}</b><span>${esc(x.d ? new Date(x.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '')} · desde ${eur(x.p)}</span></a></li>`).join('')}</ul>`; og.parentNode.insertBefore(box, og); } }
// ---------- Tamaño del texto (100 %, 112,5 %, 125 %) ----------
  $$('.js-textsize').forEach((b) => b.addEventListener('click', () => {
    const steps = ['', '112.5%', '125%']; let cur = ''; try { cur = localStorage.getItem('mc_textsize') || ''; } catch {}
    const next = steps[(steps.indexOf(cur) + 1) % steps.length]; document.documentElement.style.fontSize = next;
    try { next ? localStorage.setItem('mc_textsize', next) : localStorage.removeItem('mc_textsize'); } catch {}
    b.setAttribute('aria-label', `Tamaño del texto: ${next || '100%'}. Pulsa para cambiarlo`);
  }));
// ---------- Notas privadas por oferta (solo en este navegador) ----------
  $$('.js-note').forEach((t) => { const all = store.get('mc_notes', {}); t.value = all[t.dataset.id] || ''; let tm; t.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { const a = store.get('mc_notes', {}); if (t.value.trim()) a[t.dataset.id] = t.value.slice(0, 2000); else delete a[t.dataset.id]; store.set('mc_notes', a); }, 400); }); });
// ---------- Copiar presupuesto ----------
  $$('.js-copy-budget').forEach((b) => b.addEventListener('click', async () => {
    const txt = b.dataset.text; let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch {}
    if (!ok && navigator.share) { try { await navigator.share({ text: txt }); ok = true; } catch {} }
    b.textContent = ok ? '✅ Presupuesto copiado' : '📋 No se pudo copiar'; setTimeout(() => { b.textContent = 'Copiar presupuesto'; }, 2500);
  }));
// ---------- Precarga de páginas internas al acercar el dedo o el ratón ----------
  const pre = new Set();
  const prefetch = (e) => { const a = e.target.closest?.('a[href]'); if (!a || a.origin !== location.origin || a.hash && a.pathname === location.pathname || pre.has(a.pathname) || pre.size > 30) return; if (navigator.connection?.saveData) return; pre.add(a.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.pathname; document.head.appendChild(l); };
  document.addEventListener('pointerenter', prefetch, { capture: true, passive: true }); document.addEventListener('touchstart', prefetch, { capture: true, passive: true });
// ---------- Portada: "Porque viste…" con ofertas parecidas a las últimas que miraste ----------
  const fy = $('#for-you');
  if (fy) { const rec = store.get('mc_offer_recent', []); if (rec.length) getJson('ofertas.json').then((all) => {
    const by = Object.fromEntries(all.map((o) => [o.i, o])); const seen = rec.map((r) => by[r.id]).filter(Boolean); if (!seen.length) return;
    const ids = new Set(rec.map((r) => r.id)); const base = seen[0];
    const sim = all.filter((o) => !ids.has(o.i) && (o.dst === base.dst || o.s === base.s) && Math.abs(o.n - base.n) <= 3).sort((a, b) => b.sc - a.sc).slice(0, 6);
    // Preferencias deducidas de lo que miras: destino y puerto más vistos y presupuesto de tus filtros
    const mode = (a) => { const c = {}; a.filter(Boolean).forEach((k) => { c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0]; };
    const pDst = mode(seen.map((o) => o.dst)), pPort = mode(seen.map((o) => o.p)); const budgets = Object.values(store.get('mc_filters', {})).map((q) => +new URLSearchParams(q).get('b')).filter((v) => v > 0); const pB = budgets.length ? Math.max(...budgets) : 0;
    store.set('mc_pref', { dst: pDst, port: pPort, b: pB });
    const ideal = seen.length >= 2 ? all.filter((o) => !ids.has(o.i) && o.dst === pDst && o.p === pPort && (!pB || o.pr <= pB)).sort((a, b) => b.sc - a.sc).slice(0, 6) : [];
    if (ideal.length) { const box = document.createElement('section'); box.className = 'wrap block'; box.innerHTML = `<div class="block-h"><h2>Para ti: ${esc(ideal[0].t.split(' · ')[0])} desde ${esc(pPort)}${pB ? ` por menos de ${eur(pB)}` : ''}</h2><button class="btn btn-ghost btn-sm js-forget-pref" type="button">Olvidar mis preferencias</button></div><p class="muted small">Lo deducimos de las salidas que has mirado en este navegador. No sale de tu dispositivo.</p><ul class="mini mini-grid">${ideal.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · ${eur(o.r || o.pr)} · nota del precio ${o.sc}</span></a></li>`).join('')}</ul>`; fy.before(box); $('.js-forget-pref', box).addEventListener('click', () => { ['mc_offer_recent', 'mc_pref'].forEach((k) => { try { localStorage.removeItem(k); } catch {} }); box.remove(); fy.hidden = true; }); }
    if (!sim.length) return;
    fy.hidden = false; fy.innerHTML = `<div class="block-h"><h2>Porque viste ${esc(base.t)} en el ${esc(base.sn)}</h2><a href="${BASE}mis-cruceros/">Tus vistas y guardadas</a></div><ul class="mini mini-grid">${sim.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · desde ${esc(o.p)} · ${eur(o.r || o.pr)} · nota del precio ${o.sc}</span></a></li>`).join('')}</ul>`;
  }).catch(() => {}); }
// ---------- Mis cruceros: compartir la lista de ofertas guardadas ----------
  const myo = $('#my-offers');
  if (myo) {
    const shared = (qs.get('lista') || '').split(',').filter((x) => /^[a-z0-9-]{5,80}$/.test(x)).slice(0, 30);
    if (shared.length) getJson('ofertas.json').then((all) => {
      const by = Object.fromEntries(all.map((o) => [o.i, o])); const l = shared.map((i) => by[i]).filter(Boolean);
      const box = document.createElement('div'); box.className = 'tip';
      box.innerHTML = l.length ? `<b>Te han compartido ${l.length} oferta${l.length > 1 ? 's' : ''}</b><ul class="mini">${l.map((o) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>${o.d} · desde ${eur(o.r || o.pr)}</span></a></li>`).join('')}</ul><button class="btn btn-sm js-save-shared" type="button">Guardar todas en mi lista</button>` : 'Las ofertas de este enlace ya no están a la venta.';
      myo.before(box);
      $('.js-save-shared', box)?.addEventListener('click', (e) => { const f = store.get('mc_offer_favs', []); const have = new Set(f.map((x) => x.id)); l.filter((o) => !have.has(o.i)).forEach((o) => f.push({ id: o.i, t: `${o.t} · ${o.sn}`, d: o.d, p: o.pr })); store.set('mc_offer_favs', f.slice(0, 50)); e.target.textContent = 'Guardadas'; });
    }).catch(() => {});
    const favs = store.get('mc_offer_favs', []);
    if (favs.length) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.textContent = 'Compartir mi lista'; myo.after(b);
      b.addEventListener('click', async () => { const u = `${location.origin}${BASE}mis-cruceros/?lista=${favs.map((x) => x.id).join(',')}`; if (navigator.share) { try { await navigator.share({ title: 'Mis cruceros guardados', url: u }); return; } catch { return; } } try { await navigator.clipboard.writeText(u); b.textContent = 'Enlace copiado'; } catch { window.open(`https://wa.me/?text=${encodeURIComponent('Mira estos cruceros: ' + u)}`, '_blank', 'noopener'); } }); }
  }
// ---------- Mis cruceros: salidas vigiladas ----------
  { const box = $('#my-offers'); const w = store.get('mc_watch', []); if (box && w.length) getJson('ofertas.json').then((all) => { const by = Object.fromEntries(all.map((o) => [o.i, o])); const rows = w.map((x) => ({ x, o: by[x.id] })).filter((r) => r.o);
    if (rows.length) box.insertAdjacentHTML('beforebegin', `<div class="tip"><b>Salidas que vigilas</b><ul class="mini">${rows.map(({ x, o }) => `<li><a href="${BASE}salidas/${o.i}/"><b>${esc(o.t)} · ${esc(o.sn)}</b><span>Al empezar: ${eur(x.base)} · hoy: ${eur(o.r || o.pr)}${o.pr < x.base ? ` (📉 −${eur(x.base - o.pr)})` : o.pr > x.base ? ' (📈 ha subido)' : ''}${x.target ? ` · objetivo ${eur(x.target)}` : ''}</span></a></li>`).join('')}</ul></div>`); }).catch(() => {}); }
// ---------- Mis cruceros: guardadas que salen pronto, las que ya no están a la venta y calendario (.ics) ----------
  { const box = $('#my-offers'); const favs = store.get('mc_offer_favs', []);
    if (box && favs.length) getJson('ofertas.json').then((all) => {
      const live = new Set(all.map((o) => o.i)); const today = new Date();
      const gone = favs.filter((f) => !live.has(f.id)); const soon = favs.filter((f) => live.has(f.id) && f.d && (new Date(f.d) - today) / 864e5 <= 30 && new Date(f.d) >= today);
      const parts = [];
      if (soon.length) parts.push(`<div class="tip tip-ok"><b>Salen en menos de 30 días:</b> ${soon.map((f) => `<a href="${BASE}salidas/${esc(f.id)}/">${esc(f.t)}</a>`).join(', ')}</div>`);
      if (gone.length) parts.push(`<div class="tip"><b>Ya no están a la venta:</b> ${gone.map((f) => esc(f.t)).join(', ')}. <button type="button" class="btn btn-sm btn-ghost js-drop-gone">Quitarlas de mi lista</button></div>`);
      box.insertAdjacentHTML('beforebegin', parts.join(''));
      $('.js-drop-gone')?.addEventListener('click', () => { store.set('mc_offer_favs', favs.filter((f) => live.has(f.id))); location.reload(); });
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.textContent = 'Añadir mis guardadas al calendario'; box.after(b);
      b.addEventListener('click', () => { const by = Object.fromEntries(all.map((o) => [o.i, o])); const d8 = (d) => d.replace(/-/g, '');
        const ev = favs.filter((f) => by[f.id]).map((f) => { const o = by[f.id]; const end = new Date(new Date(o.d + 'T12:00').getTime() + (o.n + 1) * 864e5).toISOString().slice(0, 10); return `BEGIN:VEVENT\r\nUID:${o.i}@mejorcrucero.com\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\nDTSTART;VALUE=DATE:${d8(o.d)}\r\nDTEND;VALUE=DATE:${d8(end)}\r\nSUMMARY:Crucero ${o.t} · ${o.sn}\r\nDESCRIPTION:Desde ${o.p}. Precio guardado desde ${o.pr} €.\r\nURL:${location.origin}${BASE}salidas/${o.i}/\r\nEND:VEVENT`; });
        const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MejorCrucero//ES\r\n${ev.join('\r\n')}\r\nEND:VCALENDAR`; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'mis-cruceros.ics'; a.click(); });
    }).catch(() => {}); }
// ---------- Ficha de salida: total para el grupo ----------
  $$('.group-calc').forEach((g) => {
    const sel = $('.js-group', g), out = $('.js-group-out', g), real = +g.dataset.real;
    const upd = () => { const n = +sel.value; const pt = g.dataset.partial ? 'sin tasas, que la naviera no publica aquí' : 'tasas y cuota de servicio incluidas'; out.innerHTML = n === 1 ? `Precio por persona: <b>${eur(real)}</b> (${pt}). Si viajas solo, la naviera aplica suplemento individual.` : `Total para ${n} adultos: <b>${eur(real * n)}</b> (${pt}).`; store.set('mc_group', n); };
    const saved = store.get('mc_group', 2); if (saved) sel.value = String(saved); sel.addEventListener('change', upd); upd();
  });
// ---------- Ofertas guardadas y vistas ----------
  const so = $('.js-save-offer');
  if (so) {
    const o = JSON.parse(so.dataset.offer);
    const rec = store.get('mc_offer_recent', []).filter((x) => x.id !== o.id); rec.unshift({ ...o, seen: Date.now() }); store.set('mc_offer_recent', rec.slice(0, 20));
    const sync = () => { const on = store.get('mc_offer_favs', []).some((x) => x.id === o.id); so.setAttribute('aria-pressed', on); so.lastChild.textContent = on ? ' Guardada' : ' Guardar oferta'; };
    so.addEventListener('click', () => { const l = store.get('mc_offer_favs', []); const on = l.some((x) => x.id === o.id); store.set('mc_offer_favs', on ? l.filter((x) => x.id !== o.id) : [o, ...l].slice(0, 50)); sync(); });
    sync();
  }
  const mo = $('#my-offers');
  if (mo) {
    const favs = store.get('mc_offer_favs', []), rec = store.get('mc_offer_recent', []).filter((r) => !favs.some((f) => f.id === r.id)).slice(0, 8);
    const fd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : d || ''); const gone = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && d < new Date().toISOString().slice(0, 10);
    const li = (x, tag) => `<li><a href="${BASE}salidas/${esc(x.id)}/"><b>${esc(x.t)}</b><span>${esc(fd(x.d))} · desde ${eur(x.p)}${tag ? ' · ' + tag : ''}${gone(x.d) ? ' · ya ha salido' : ''}</span></a></li>`;
    if (favs.length || rec.length) mo.innerHTML = `<ul class="mini">${favs.map((x) => li(x, '❤️ guardada')).join('')}${rec.map((x) => li(x, 'vista')).join('')}</ul>`;
  }
// ---------- Ofertas: datos ligeros ----------
  const getOffers = () => getJson('ofertas.json');

  // Guardar búsquedas y sorpréndeme con un chollo
  $$('.js-save-search').forEach((b) => b.addEventListener('click', () => {
    const f = $('.offer-filter'); const params = new URLSearchParams();
    if (f) for (const el of f.elements) if (el.name && el.value) params.set(el.name, el.value);
    const item = { u: location.pathname + (params.toString() ? '?' + params : ''), t: document.querySelector('h1')?.textContent.trim() + (f?.q?.value ? ` · "${f.q.value}"` : ''), at: Date.now() };
    const l = store.get('mc_searches', []).filter((x) => x.u !== item.u); l.unshift(item); store.set('mc_searches', l.slice(0, 20)); b.textContent = 'Guardada en Mis cruceros';
  }));
  $$('.js-surprise-offer').forEach((b) => b.addEventListener('click', async () => {
    const vis = [...document.querySelectorAll('#offer-grid > a:not([hidden])')].filter((c) => +c.dataset.score >= 70);
    if (vis.length && location.search) { location.href = vis[Math.floor(Math.random() * vis.length)].href; return; }
    const l = (await getOffers()).filter((o) => o.sc >= 80); const o = l[Math.floor(Math.random() * l.length)]; if (o) location.href = `${BASE}salidas/${o.i}/`;
  }));

  // Cambio de precio desde tu última visita
  const pc = $('.price-change');
  if (pc) {
    const seen = store.get('mc_prices', {}); const now = +pc.dataset.price, prev = seen[pc.dataset.id];
    if (prev && prev !== now) { pc.hidden = false; pc.className = 'price-change tip ' + (now < prev ? 'tip-ok' : 'tip-hot'); pc.innerHTML = now < prev ? `📉 <b>Ha bajado ${eur(prev - now)}</b> desde tu última visita (antes ${eur(prev)}).` : `📈 Ha subido ${eur(now - prev)} desde tu última visita (antes ${eur(prev)}).`; }
    seen[pc.dataset.id] = now; store.set('mc_prices', seen);
  }
  // Mis cruceros: avisos de cambios de precio en ofertas guardadas + búsquedas guardadas
  const mo2 = $('#my-offers');
  if (mo2) getOffers().then((all) => {
    const by = Object.fromEntries(all.map((o) => [o.i, o])); const favs = store.get('mc_offer_favs', []);
    const changes = favs.filter((f) => by[f.id] && f.p && by[f.id].pr !== f.p).map((f) => `<li><a href="${BASE}salidas/${f.id}/"><b>${esc(f.t)}</b><span>${by[f.id].pr < f.p ? '📉 ha bajado' : '📈 ha subido'} de ${eur(f.p)} a ${eur(by[f.id].pr)}</span></a></li>`);
    if (changes.length) mo2.insertAdjacentHTML('afterbegin', `<div class="tip"><b>Cambios de precio en tus ofertas guardadas</b><ul class="mini">${changes.join('')}</ul></div>`);
    const ss = store.get('mc_searches', []);
    if (ss.length) mo2.insertAdjacentHTML('beforeend', `<h3 class="h-sm">Búsquedas guardadas</h3><ul class="mini">${ss.map((x) => `<li><a href="${esc(x.u)}"><b>${esc(x.t)}</b><span>${new Date(x.at).toLocaleDateString('es-ES')}</span></a></li>`).join('')}</ul>`);
  }).catch(() => {});

  // Comparar ofertas
  $$('.js-cmp-offer').forEach((b) => b.addEventListener('click', () => { const l = store.get('mc_cmp_offers', []).filter((x) => x !== b.dataset.id); l.unshift(b.dataset.id); store.set('mc_cmp_offers', l.slice(0, 3)); location.href = BASE + 'herramientas/comparar-ofertas/'; }));
  const cf = $('#cmpo-form');
  if (cf) getOffers().then((all) => {
    const by = Object.fromEntries(all.map((o) => [o.i, o]));
    const label = (o) => `${o.sn} · ${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} · ${o.n} noches · ${o.p} · ${o.pr} €`;
    $('#cmpo-dl').innerHTML = all.slice(0, 1500).map((o) => `<option value="${esc(label(o))}">`).join('');
    const render = () => {
      const sel = store.get('mc_cmp_offers', []).map((i) => by[i]).filter(Boolean); const out = $('#cmpo-out');
      if (!sel.length) { out.innerHTML = '<p class="muted">Añade al menos una oferta.</p>'; return; }
      const best = (f, low = true) => { const v = sel.map(f); const t = low ? Math.min(...v) : Math.max(...v); return (o) => (sel.length > 1 && f(o) === t ? ' class="best"' : ''); };
      const rows = [['Barco', (o) => esc(o.sn)], ['Salida', (o) => `${new Date(o.d + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })} desde ${esc(o.p)}`], ['Noches', (o) => o.n], ['Precio desde', (o) => eur(o.r || o.pr), best((o) => o.pr)], ['Precio real p.p.', (o) => eur(o.r), best((o) => o.r)], ['Real por noche', (o) => eur(Math.round(o.r / o.n)), best((o) => o.r / o.n)], ['Nota del precio', (o) => `<b class="scb ${o.sc >= 85 ? 'sc-a' : o.sc >= 70 ? 'sc-b' : o.sc >= 45 ? 'sc-c' : 'sc-e'}">${o.sc}</b>`, best((o) => o.sc, false)], ['Escalas', (o) => esc(o.pts.slice(1).join(', '))]];
      out.innerHTML = `<div class="table-wrap"><table class="cmp-t"><thead><tr><th></th>${sel.map((o) => `<th>${o.img ? `<img src="${esc(o.img)}" alt="" width="200" height="120" loading="lazy">` : ''}<a href="${BASE}salidas/${o.i}/">${esc(o.t)}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([l, f, b]) => `<tr><th scope="row">${l}</th>${sel.map((o) => `<td${b ? b(o) : ''}>${f(o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    cf.addEventListener('submit', (e) => { e.preventDefault(); const o = all.find((x) => label(x) === cf.q.value); if (!o) return; const l = store.get('mc_cmp_offers', []).filter((x) => x !== o.i); l.unshift(o.i); store.set('mc_cmp_offers', l.slice(0, 3)); cf.reset(); render(); });
    $('.js-cmpo-clear').addEventListener('click', () => { store.set('mc_cmp_offers', []); render(); });
    render();
  });

  // Imagen de la oferta para compartir
  $$('.js-offer-img').forEach((b) => b.addEventListener('click', () => card((g) => {
    const d = b.dataset;
    g.fillStyle = '#fff'; g.font = 'bold 60px Georgia,serif'; wrap(g, d.t, 70, 230, 940, 70);
    g.fillStyle = '#cfe0f3'; g.font = '36px system-ui,sans-serif'; g.fillText(`${d.s} · ${d.d}`, 70, 420); g.fillText(`Salida desde ${d.p}`, 70, 470);
    g.fillStyle = '#fbbf24'; g.font = 'bold 120px system-ui,sans-serif'; g.fillText(`${(+d.pr).toLocaleString('es-ES')} €`, 70, 650);
    g.fillStyle = '#cfe0f3'; g.font = '32px system-ui,sans-serif'; g.fillText('por persona, desde', 70, 700);
    g.fillStyle = scColor(+d.sc); g.fillRect(70, 760, 200, 140); g.fillStyle = '#fff'; g.font = 'bold 80px system-ui,sans-serif'; g.fillText(d.sc, 100, 860);
    g.font = 'bold 40px system-ui,sans-serif'; g.fillText(d.l, 300, 830); g.font = '28px system-ui,sans-serif'; g.fillStyle = '#cfe0f3'; g.fillText('Nota del precio', 300, 875);
  }, 'oferta-crucero')));

  // Prerrellenar checklist y cuenta atrás desde una oferta
  setTimeout(() => {
    const ck = $('#chk-opts'); if (ck) { let any = false; for (const el of ck.elements) if (qs.get(el.name) === '1') { el.checked = true; any = true; } if (any) ck.dispatchEvent(new Event('change', { bubbles: true })); }
    const cd = $('#cd-form'); if (cd && qs.get('fecha')) { cd.ship.value = qs.get('barco') || ''; cd.date.value = qs.get('fecha'); if (cd.port) cd.port.value = qs.get('puerto') || ''; }
  }, 60);

  // Contacto (se guarda como mensaje para el panel)
  // Tablas largas plegadas: "Ver todo" despliega la tabla anterior
  document.addEventListener('click', (e) => { const b = e.target.closest('.js-unfold'); if (!b) return; const t = b.previousElementSibling?.querySelector('table.collapsed'); if (t) { t.classList.remove('collapsed'); b.remove(); } });
  // Entradilla larga de la oferta plegada en móvil: un toque la abre
  $$('.offer-hero .lead-p').forEach((p) => { if (p.scrollHeight > p.clientHeight + 4) { p.classList.add('can-open'); p.addEventListener('click', () => p.classList.add('open'), { once: true }); } });
  // Ordenar por cercanía: pide la ubicación una vez (no se guarda ni se envía a ningún sitio)
  document.addEventListener('change', (e) => { const sel = e.target; if (sel.name !== 'o' || sel.value !== 'near' || window.__mcPos) return;
    if (!navigator.geolocation) { sel.value = 'score'; return; }
    navigator.geolocation.getCurrentPosition((p) => { window.__mcPos = [p.coords.latitude, p.coords.longitude]; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }, () => { sel.value = 'score'; sel.dispatchEvent(new Event('input', { bubbles: true })); alertMsg(sel); }, { maximumAge: 6e5, timeout: 10000 }); });
  const alertMsg = (el) => { const m = document.createElement('p'); m.className = 'small muted'; m.textContent = 'Sin permiso de ubicación: ordenamos por mejor oferta.'; el.closest('label')?.after(m); setTimeout(() => m.remove(), 5000); };
  const ctf = $('#contact-form');
  if (ctf) { const mo = new URLSearchParams(location.search).get('motivo'); const o = mo && [...ctf.kind.options].find((x) => x.value.toLowerCase().startsWith(mo.toLowerCase())); if (o) ctf.kind.value = o.value; }
  if (ctf) ctf.addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('.form-msg', ctf); if (ctf.website.value) return;
    try { await api('/report', { body: { target: 'contacto:' + ctf.email.value.trim(), reason: `[${ctf.kind.value}] ${ctf.msg.value.trim()}`, page: location.pathname } }); m.textContent = '¡Gracias! Te responderemos por email.'; ctf.reset(); }
    catch { m.textContent = 'No se ha podido enviar. Inténtalo de nuevo en un rato.'; }
  });

  // Cruceros desde el puerto más cercano
  const PORTS_ES = [['barcelona', 'Barcelona', 41.37, 2.18], ['palma', 'Palma', 39.56, 2.63], ['valencia', 'Valencia', 39.45, -0.32], ['malaga', 'Málaga', 36.71, -4.42], ['alicante', 'Alicante', 38.34, -0.48], ['cadiz', 'Cádiz', 36.53, -6.29], ['tarragona', 'Tarragona', 41.1, 1.24], ['tenerife', 'Tenerife', 28.47, -16.24], ['gran-canaria', 'Gran Canaria', 28.14, -15.41]];
  $$('.js-near').forEach((b) => b.addEventListener('click', () => {
    const out = $('.near-out'); if (!navigator.geolocation) { out.textContent = 'Tu navegador no permite la ubicación.'; return; }
    out.textContent = 'Buscando…';
    navigator.geolocation.getCurrentPosition((p) => {
      const d = (a, c) => Math.hypot(a - p.coords.latitude, (c - p.coords.longitude) * Math.cos((a * Math.PI) / 180));
      const n = [...PORTS_ES].sort((x, y) => d(x[2], x[3]) - d(y[2], y[3]))[0]; location.href = `${BASE}ofertas/desde-${n[0]}/`;
    }, () => { out.textContent = 'No hemos podido saber tu ubicación. Elige tu puerto en los botones de arriba.'; }, { timeout: 8000, maximumAge: 3600000 });
  }));

  // Volver arriba, atajo "/" para buscar y sugerencia de email mal escrito
  const tt = $('.to-top');
  if (tt) { addEventListener('scroll', () => { tt.hidden = scrollY < 1200; }, { passive: true }); tt.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' })); }
  addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) { const i = $('#gq'); if (i) { e.preventDefault(); i.focus(); } } });
  const TYPO = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.es': 'gmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'yahoo.co': 'yahoo.com', 'outlok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'telefonica.es': 'telefonica.net' };
  document.addEventListener('blur', (e) => {
    const i = e.target; if (!(i instanceof HTMLInputElement) || i.type !== 'email' || !i.value.includes('@')) return;
    const [u, dom] = i.value.trim().split('@'); const fix = TYPO[dom?.toLowerCase()]; let h = i.parentElement.querySelector('.typo');
    if (fix) { if (!h) { h = document.createElement('button'); h.type = 'button'; h.className = 'typo link'; i.after(h); } h.textContent = `¿Querías decir ${u}@${fix}?`; h.onclick = () => { i.value = `${u}@${fix}`; h.remove(); }; } else if (h) h.remove();
  }, true);
})();

// Mis cruceros vacío: una guía corta en vez de seis secciones vacías
(() => { const st = document.querySelector('.mine-start'); if (!st) return; try { const g = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } }; const any = ['mc_favs', 'mc_offer_favs', 'mc_offer_recent', 'mc_recent', 'mc_alerts', 'mc_cd', 'mc_sailed', 'mc_watch'].some((k) => { const v = g(k); return Array.isArray(v) ? v.length : v && Object.keys(v).length; }); st.hidden = !!any; } catch {} })();
// Pestañas fijas: marca la sección que estás viendo y la deja a la vista
(() => { const nav = document.querySelector('.tabs-nav'); if (!nav || !('IntersectionObserver' in window)) return; const links = [...nav.querySelectorAll('a[href^="#"]')]; const secs = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean); if (!secs.length) return;
  const set = (id) => links.forEach((a) => { const on = a.getAttribute('href') === '#' + id; a.classList.toggle('on', on); if (on) { a.setAttribute('aria-current', 'location'); const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect(); if (r.left < n.left || r.right > n.right) nav.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' }); } else a.removeAttribute('aria-current'); });
  const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) set(v.target.id); }, { rootMargin: '-30% 0px -60% 0px' }); secs.forEach((s) => io.observe(s)); })();
// Tiempo de los próximos 5 días en las páginas de puerto y escala (Open-Meteo, sin claves; se carga al verse)
(() => { const els = document.querySelectorAll('.wx-auto[data-lat]'); if (!els.length) return;
  const icon = (c) => (c <= 1 ? '☀️' : c <= 3 ? '⛅' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌦️' : '⛈️');
  const load = async (el) => { try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${el.dataset.lat}&longitude=${el.dataset.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`); const d = (await r.json()).daily;
    el.innerHTML = `<div class="wx">${d.time.map((t, i) => `<div><b>${new Date(t + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</b><span class="wx-i" aria-hidden="true">${icon(d.weather_code[i])}</span><span>${Math.round(d.temperature_2m_max[i])}° / ${Math.round(d.temperature_2m_min[i])}°</span><small>${d.precipitation_probability_max[i] ?? 0}% lluvia</small></div>`).join('')}</div><p class="muted small">Previsión de Open-Meteo para las coordenadas del puerto.</p>`; } catch { el.innerHTML = '<p class="muted small">No se ha podido cargar la previsión.</p>'; } };
  if (!('IntersectionObserver' in window)) { els.forEach(load); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }), { rootMargin: '200px' }); els.forEach((el) => io.observe(el)); })();

// Teclado: Escape cierra los paneles de filtros abiertos y devuelve el foco a su botón
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; document.querySelectorAll('.offer-filter details[open], .more-acts[open]').forEach((d) => { d.open = false; d.querySelector('summary')?.focus(); }); });

// /videos/: filtro "solo en español"
(() => { const g = document.querySelector('.vh-filters'); if (!g) return; g.addEventListener('click', (e) => { const b = e.target.closest('[data-vf]'); if (!b) return; g.querySelectorAll('[data-vf]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); document.body.classList.toggle('vh-only-es', b.dataset.vf === 'es'); }); })();

// Aviso breve al guardar o quitar un barco de favoritos
(() => {
  let t, box;
  const show = (html) => { if (!box) { box = document.createElement('div'); box.className = 'mc-toast'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); } box.innerHTML = html; box.classList.add('on'); clearTimeout(t); t = setTimeout(() => box.classList.remove('on'), 2600); };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-fav], .js-save-offer'); if (!b) return; setTimeout(() => { const on = b.getAttribute('aria-pressed') === 'true'; const base = document.body.dataset.base || '/'; show(on ? `<span aria-hidden="true">♥</span> Guardado en tus favoritos · <a href="${base}mis-cruceros/">Ver</a>` : 'Quitado de tus favoritos'); }, 0); });
})();

// Botón "Ver barcos por dentro" en la cabecera de navieras, destinos, puertos y meses que tienen franja de vídeos
(() => { const sec = document.getElementById('por-dentro'); const act = document.querySelector('.page-h .actions'); if (!sec || !act || act.querySelector('.btn-video')) return; const a = document.createElement('a'); a.className = 'btn btn-ghost btn-video'; a.href = '#por-dentro'; a.innerHTML = '<span aria-hidden="true">▶</span> Ver los barcos por dentro'; act.appendChild(a); })();

// Botón "Copiar enlace" de los bloques de compartir
document.addEventListener('click', async (e) => { const b = e.target.closest('.js-copylink'); if (!b) return; const sp = b.querySelector('span'); try { await navigator.clipboard.writeText(b.dataset.url); if (sp) { sp.textContent = '¡Copiado!'; setTimeout(() => { sp.textContent = 'Copiar enlace'; }, 2000); } } catch { prompt('Copia el enlace:', b.dataset.url); } });

// Atajos de /barcos/: marca el que está activo
(() => { const q = location.search; if (!q) return; document.querySelectorAll('.qk-ships a[href^="?"]').forEach((a) => { if (a.getAttribute('href') === q) { a.classList.add('on'); a.setAttribute('aria-current', 'true'); } }); })();


// Galería de fotos del barco: filtro por zona y visor a pantalla completa
(() => {
  const sec = document.getElementById('fotos'); if (!sec) return;
  const items = [...sec.querySelectorAll('.gal-g li')], dlg = sec.querySelector('.gal-dlg');
  sec.querySelector('.gal-f')?.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    sec.querySelectorAll('.gal-f .chip').forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    items.forEach((li) => { li.hidden = !!b.dataset.z && li.dataset.z !== b.dataset.z; });
  });
  if (!dlg || !dlg.showModal) return;
  const im = dlg.querySelector('img'), cap = dlg.querySelector('.gal-dc'), src = dlg.querySelector('.gal-ds');
  let cur = 0;
  const vis = () => items.filter((li) => !li.hidden).map((li) => li.querySelector('.gal-i'));
  const show = (b) => { cur = +b.dataset.i; im.src = b.dataset.full; im.alt = b.dataset.cap; cap.textContent = b.dataset.cap; src.textContent = b.dataset.cr + ' ↗'; src.href = b.dataset.src; };
  const step = (d) => { const v = vis(); const k = v.findIndex((b) => +b.dataset.i === cur); if (v.length) show(v[(k + d + v.length) % v.length]); };
  sec.addEventListener('click', (e) => { const b = e.target.closest('.gal-i'); if (!b) return; show(b); dlg.showModal(); });
  im.addEventListener('error', () => { const b = items[cur]?.querySelector('.gal-i img'); if (b && im.src !== b.src) im.src = b.src; });
  dlg.querySelector('.gal-prev').addEventListener('click', () => step(-1));
  dlg.querySelector('.gal-next').addEventListener('click', () => step(1));
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  let x0 = null; dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); x0 = null; });
  // Foto que ya no existe en el origen: se quita en vez de dejar un hueco roto
  items.forEach((li) => li.querySelector('img')?.addEventListener('error', () => { li.remove(); }));
})();
