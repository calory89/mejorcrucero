// Utilidades y piezas compartidas del generador
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { CONFIG } from './data/content.js';

export const SITE = CONFIG.siteUrl;
export const BASE = (process.env.BASE || '/').replace(/\/?$/, '/');
export const BUILD_DATE = new Date().toISOString().slice(0, 10);
export const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'dist');

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const dec = (r) => (r == null ? '–' : String(r).replace('.', ','));
export const fmt = (n) => (n == null || n === '' ? '–' : Number(n).toLocaleString('es-ES'));
export const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const pages = [];
// HTML más ligero: quita la sangría al principio de línea (fuera de <pre>, <textarea> y <script>)
function slim(html) {
  const keep = []; const t = html.replace(/<(pre|textarea|script)\b[\s\S]*?<\/\1>/gi, (m) => { keep.push(m); return `\u0000${keep.length - 1}\u0000`; });
  return t.replace(/\n[ \t]+/g, '\n').replace(/\n{2,}/g, '\n').replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
}
// Versión de cada fichero de assets según su contenido: la caché se renueva solo cuando el fichero cambia
const AVC = {};
export const AV = (f) => AVC[f] || (AVC[f] = (() => { try { return createHash('sha1').update(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'public', 'assets', f))).digest('hex').slice(0, 10); } catch { return BUILD_DATE; } })());
// Tarjetas con varias fotos candidatas (data-alt="url::pie|..."): en cada página se usa la primera libre,
// y si todas están ya usadas, la menos repetida. Así un listado de 48 salidas del mismo barco no repite foto.
export function pickPhotos(html) {
  if (!html.includes('data-alt="')) return html;
  const used = new Map(), last = new Map(); let k = 0;
  html = html.replace(/<img src="[^"]*" data-alt="([^"]*)"([^>]*)><span class="ph-cap"><\/span>/g, (m, list, rest) => {
    const alts = list.split('|').map((z) => z.split('::'));
    // Primero una foto sin usar; si no queda ninguna, la menos usada y, a igualdad, la que se usó hace más tiempo
    const cost = ([u]) => (used.get(u) || 0) * 1e6 + (last.get(u) ?? -1e6);
    const best = alts.find(([u]) => !used.has(u)) || alts.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    used.set(best[0], (used.get(best[0]) || 0) + 1); last.set(best[0], k++);
    const r = k <= 2 ? rest.replace(' loading="lazy"', ' fetchpriority="high"') : rest;
    return `<img src="${best[0]}" data-alt="${list}"${r}><span class="ph-cap"${best[1] ? '' : ' hidden'}>${best[1]}</span>`;
  });
  return poolAlts(html, true);
}
// Las fotos candidatas se repiten en cada tarjeta: un único bloque por página (#ph-pool) y en cada foto solo índices (data-ai).
// En listados grandes el HTML baja un 25-30 %. v3.js reconstruye la lista con el bloque.
export function poolAlts(html, page) {
  const pool = [], idx = new Map();
  const out = html.replace(/ data-alt="([^"]*)"/g, (m, list) => ' data-ai="' + list.split('|').map((z) => { if (!idx.has(z)) { idx.set(z, pool.length); pool.push(z); } return idx.get(z); }).join(',') + '"');
  if (!page) return { html: out, pool };
  return pool.length ? out.replace('</body>', `<script type="application/json" id="ph-pool">${JSON.stringify(pool).replace(/</g, '\\u003c')}</script></body>`) : out;
}
// "1 noches", "1 salidas"... -> singular (la mayoría de plantillas no lo distinguen)
const SING = { noches: 'noche', salidas: 'salida', ofertas: 'oferta', fechas: 'fecha', escalas: 'escala', barcos: 'barco', cruceros: 'crucero', puertos: 'puerto', navieras: 'naviera', 'días': 'día' };
export const singular = (s) => s.replace(/(^|[^\d.,])1 (noches|salidas|ofertas|fechas|escalas|barcos|cruceros|puertos|navieras|días)\b/g, (m, a, w) => `${a}1 ${SING[w]}`);
export function write(rel, html) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const txt = /\.(html|json|xml|txt)$/.test(rel) ? singular(html) : html;
  fs.writeFileSync(file, rel.endsWith('.html') ? slim(pickPhotos(txt)) : txt);
}
export function rebase(html) {
  if (BASE === '/') return html;
  return html.replace(/(href|src|action|data-base|data-href)="\/(?!\/)/g, `$1="${BASE}`);
}

export const ICON = {
  search: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M10 3a7 7 0 1 0 4.2 12.6l4.6 4.6 1.4-1.4-4.6-4.6A7 7 0 0 0 10 3Zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"/></svg>',
  play: '<svg viewBox="0 0 68 48" width="68" height="48" aria-hidden="true"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3s-21.3 0-26.5 1.4a8.5 8.5 0 0 0-6 6A89 89 0 0 0 .1 24a89 89 0 0 0 1.4 16.3 8.5 8.5 0 0 0 6 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.5-1.4a8.5 8.5 0 0 0 6-6A89 89 0 0 0 67.9 24a89 89 0 0 0-1.4-16.3Z" fill="#e11d48"/><path d="m45 24-18-10v20z" fill="#fff"/></svg>',
  wa: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.7-.8s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.2-.2-.5-.3Z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3.2 4.5 6.8 4.5c2 0 3.5 1.1 4.2 2.4h2c.7-1.3 2.2-2.4 4.2-2.4 3.6 0 5.9 3.6 4.4 7.1C19.5 16.4 12 21 12 21Z" fill="currentColor"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 3 2 11h3v9h6v-6h2v6h6v-9h3z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2Z"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>',
  ship: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 15h16l-2.5 5h-11zM7 14V9h10v5zm3-6V5h4v3z"/></svg>',
};

let svgN = 0;
export function shipSvg(s, w = 320) {
  const c = s.color;
  const id = 'w' + (++svgN);
  const decks = s.gt >= 200000 ? 7 : s.gt >= 160000 ? 6 : s.gt >= 100000 ? 5 : 4;
  let rows = '';
  for (let i = 0; i < decks; i++) {
    const y = 78 - i * 8, inset = 18 + i * 9, wd = 300 - inset * 2 + 20;
    rows += `<rect x="${inset}" y="${y}" width="${wd}" height="6" rx="2" fill="${i % 2 ? '#fff' : '#f1f5f9'}"/><rect x="${inset + 5}" y="${y + 1.5}" width="${wd - 10}" height="3" fill="url(#${id})"/>`;
  }
  return `<svg viewBox="0 0 340 130" width="${w}" role="img" aria-label="Ilustración del ${esc(s.name)}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="${id}" width="9" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="3" rx="1" fill="${c}" opacity=".55"/></pattern></defs>${rows}<rect x="150" y="${78 - decks * 8 - 10}" width="26" height="12" rx="3" fill="${c}"/><path d="M8 86H332L304 112H34Z" fill="${c}"/><path d="M8 86H332L328 92H12Z" fill="#fff" opacity=".25"/><path d="M0 116q20-6 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/></svg>`;
}

export function shipVisual(s, w = 300, eager = false) {
  if (s.photo) {
    return `<img src="${esc(s.photo.thumb)}" alt="${esc(s.name)} navegando" width="640" height="${Math.round(640 / (s.photo.ratio || 1.6))}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" class="ship-photo">`;
  }
  return shipSvg(s, w);
}

export function photoCredit(s) {
  if (!s.photo) return '';
  return `<p class="credit">Foto: <a href="${esc(s.photo.page)}" target="_blank" rel="noopener">${esc(s.photo.author || 'Wikimedia Commons')}</a> · ${esc(s.photo.license || '')} · Wikimedia Commons</p>`;
}

export const scoreBadge = (n, big = false) => (n == null ? '' : `<span class="scb ${n >= 85 ? 'sc-a' : n >= 75 ? 'sc-b' : n >= 65 ? 'sc-c' : n >= 50 ? 'sc-d' : 'sc-e'}${big ? ' scb-big' : ''}" title="MejorCrucero Score ${n}/100"><b>${n}</b>${big ? '<small>/100</small>' : ''}</span>`);

export function shipCard(s, opts = {}) {
  return `<article class="card ship-card" data-name="${esc(s.name.toLowerCase())}" data-line="${s.lineSlug}" data-size="${s.size}" data-gt="${s.gt}" data-year="${s.year}" data-ratio="${s.ratio ?? 0}" data-pax="${s.pax ?? 0}" data-tier="${s.tier}" data-sc="${s.sc ?? -1}" data-slug="${s.slug}">
  <a class="card-link" href="/barcos/${s.slug}/"><div class="ship-art${s.photo ? ' has-photo' : ''}" style="--c:${s.color}">${shipVisual(s, 300)}${s.videos.length ? `<span class="pill pill-video"><span aria-hidden="true">▶</span> ${s.videos.length} vídeo${s.videos.length > 1 ? 's' : ''}</span>` : ''}${scoreBadge(s.sc)}${s.awards?.length ? `<span class="pill pill-award" title="${esc(s.awards.join(' · '))}">🏆 Premio ${new Date().getFullYear()}</span>` : ''}</div>
  <div class="card-body"><h3>${esc(s.name)}</h3><p class="card-sub"><span>${esc(s.lineShort)}</span></p>
  <dl class="facts-dl"><div><dt>Año</dt><dd>${s.year}</dd></div><div><dt>Pasajeros</dt><dd>${fmt(s.pax)}</dd></div><div><dt title="Arqueo bruto por pasajero (GT/pasajero)">Espacio <small>GT/pax</small></dt><dd>${dec(s.ratio)}</dd></div></dl>${s.sailings?.length ? `<p class="has-offers">${s.sailings.length} salida${s.sailings.length > 1 ? 's' : ''} a la venta</p>` : ''}</div></a>
  <button class="fav" type="button" data-fav="${s.slug}" aria-label="Guardar ${esc(s.name)} en favoritos" aria-pressed="false">${ICON.heart}</button>
  ${opts.compare !== false ? `<button class="cmp-add" type="button" data-cmp="${s.slug}">+ Comparar<span class="sr"> ${esc(s.name)}</span></button>` : ''}
</article>`;
}

// Datos de cada vídeo (fecha, duración en s, visualizaciones, canal, insertable) sacados de la API de YouTube: src/data/vmeta.json
export const VMETA = (() => { try { return JSON.parse(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), 'data', 'vmeta.json'), 'utf8')); } catch { return {}; } })();
export const vDur = (sec) => sec ? (sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}` : Math.floor(sec / 60)) + ':' + String(sec % 60).padStart(2, '0') : '';
export const vViews = (n) => !n ? '' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' mil' : String(n);
export function videoFacade(id, title, es) {
  const m = VMETA[id] || [];
  const fresh = m[0] && (Date.parse(BUILD_DATE) - Date.parse(m[0])) / 864e5 < 120;
  return `<button class="yt" type="button" data-id="${id}" title="${esc(title)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360"><span class="yt-play">${ICON.play}</span>${es ? '<span class="yt-es" aria-hidden="true">ES</span>' : ''}${m[1] ? `<span class="yt-dur" aria-hidden="true">${vDur(m[1])}</span>` : ''}${fresh ? '<span class="yt-new">Nuevo</span>' : ''}<span class="yt-title"><span class="sr">Reproducir vídeo${m[1] ? ` de ${Math.max(1, Math.round(m[1] / 60))} minutos` : ''}: </span>${esc(title)}${m[3] ? `<small class="yt-ch">${esc(m[3].trim())}${m[2] ? ' · ' + vViews(m[2]) + ' visualizaciones' : ''}</small>` : ''}</span></button>`;
}
// Datos estructurados VideoObject (resultados de vídeo en Google)
export function videoLd(id, title, desc) {
  const m = VMETA[id]; if (!m || !m[0]) return null;
  return { '@context': 'https://schema.org', '@type': 'VideoObject', name: title, description: desc || title, thumbnailUrl: [`https://i.ytimg.com/vi/${id}/hqdefault.jpg`], uploadDate: m[0], ...(m[1] ? { duration: `PT${Math.floor(m[1] / 60)}M${m[1] % 60}S` } : {}), embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, contentUrl: `https://www.youtube.com/watch?v=${id}`, ...(m[2] ? { interactionStatistic: { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: m[2] } } : {}), ...(m[3] ? { author: { '@type': 'Person', name: m[3].trim() } } : {}) };
}

// Enlace por Awin: la tienda recibe al visitante en la página exacta (ued) y clickref dice qué página de MejorCrucero lo mandó
export const awinLink = (mid, url, page = '') => `https://www.awin1.com/cread.php?awinmid=${mid}&awinaffid=${CONFIG.awin.affid}${page ? `&clickref=${encodeURIComponent(('mc-' + page).slice(0, 50))}` : ''}&ued=${encodeURIComponent(url)}`;
// Logitravel: ficha del barco (o página de la naviera) en logitravel.com; mapa en src/data/logitravel.json
const LT = (() => { try { return JSON.parse(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), 'data', 'logitravel.json'), 'utf8')); } catch { return { lines: {}, ships: {} }; } })();
export function ltUrl(line, ship) {
  const base = 'https://www.logitravel.com/cruceros/';
  if (ship && LT.ships?.[ship]) return `${base}navieras/${LT.ships[ship]}/barcos/${ship}/`;
  if (line && LT.lines?.[line]) return `${base}navieras/${LT.lines[line]}/`;
  return base;
}
export const ltLink = (line, ship, page = '') => affLink('logitravel', page, ltUrl(line, ship));
// Página de Logitravel para un puerto de salida o un destino (solo si existe: comprobadas a mano en src/data/logitravel.json)
export function ltPlace(kind, slug, page = '') {
  const v = kind === 'port' ? LT.ports?.[slug] : LT.destinations?.[slug];
  if (!v) return null;
  return affLink('logitravel', page, `https://www.logitravel.com/cruceros/${kind === 'port' ? `puertos/cruceros-desde-${v}` : `destinos/${v}`}/`);
}
export function affLink(key, page = '', deep = null) {
  const a = CONFIG.affiliates[key];
  if (a.awin?.mid && CONFIG.awin?.affid) return awinLink(a.awin.mid, deep || a.url, page);
  let url = deep || a.url;
  if (a.param) url += (url.includes('?') ? '&' : '?') + a.param;
  return url;
}
export const isAff = (key) => !!CONFIG.affiliates[key]?.param || !!CONFIG.affiliates[key]?.awin?.mid || (key === 'cruisedirect' && !!CONFIG.cj.links.cruisedirect?.aid);
// Enlace de afiliado CJ (solo programas aprobados). url = destino profundo (si el programa lo permite).
export function cj(kind, url, sid = 'web') {
  const L = CONFIG.cj.links[kind];
  const u = url || L.def;
  return `${CONFIG.cj.host}/click-${CONFIG.cj.pid}-${L.aid}?sid=${encodeURIComponent('mc-' + sid)}${u ? '&url=' + encodeURIComponent(u) : ''}`;
}
// GetYourGuide: búsqueda en español de excursiones en una escala (el nombre del puerto sin el país entre paréntesis)
export const placeName = (n) => String(n || '').split(' (')[0].split(',')[0].trim();
export const gygUrl = (place) => `https://www.getyourguide.com/es-es/s/?q=${encodeURIComponent(placeName(place))}`;
export const gygLink = (place, sid = 'web') => cj('gyg', gygUrl(place), sid);
export const affA = (href, kind, sid, html, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${href}" target="_blank" rel="sponsored noopener" data-aff="cj-${kind}" data-page="${esc(sid)}">${html}</a>`;
export const bookingHotels = (city, checkin, checkout) => `https://www.booking.com/searchresults.es.html?ss=${encodeURIComponent(city)}&lang=es&group_adults=2${checkin ? `&checkin=${checkin}&checkout=${checkout}` : ''}`;
// Caja "Prepara tu viaje al puerto": hotel la noche antes, traslado, vuelo, coche y excursiones (CJ)
export function tripBox(city, { date, sid = 'web', title, attrCity } = {}) {
  const before = date ? new Date(new Date(date + 'T12:00:00') - 864e5).toISOString().slice(0, 10) : null;
  const a = (kind, url, icon, t, sub) => `<a class="trip-a" href="${cj(kind, url, sid)}" target="_blank" rel="sponsored noopener" data-aff="cj-${kind}" data-page="${esc(sid)}"><span class="trip-i" aria-hidden="true">${icon}</span><b>${esc(t)}</b><small>${esc(sub)}</small></a>`;
  return `<section class="block trip"><h2>${esc(title || `Prepara tu viaje a ${city}`)}</h2><div class="trip-g">
  ${a('hotel', bookingHotels(city, before, date), '🏨', `Hotel en ${city}${date ? ' la noche antes' : ''}`, 'Embarca sin prisas · Booking.com')}
  ${a('taxi', null, '🚕', 'Traslado al puerto', 'Taxi reservado con precio cerrado · Booking.com')}
  ${a('flight', null, '✈️', `Vuelo a ${city}`, 'Compara vuelos · Booking.com')}
  ${a('car', null, '🚗', 'Coche de alquiler', 'Para llegar o hacer excursiones · Holiday Autos')}
  ${a('gyg', gygUrl(attrCity || city), '🧭', `Qué hacer en ${attrCity || city}`, 'Tours y excursiones con opiniones · GetYourGuide')}
  ${a('attr', null, '🎟️', `Excursiones en ${attrCity || city}`, 'Entradas y tours por libre · Booking.com')}
  </div><p class="muted small">Enlaces de afiliado: si reservas, podemos cobrar una comisión y tú pagas lo mismo.</p></section>`;
}
export function civLink(slug) {
  const a = CONFIG.affiliates.civitatis;
  return a.base + slug + '/' + (a.param ? '?' + a.param : '');
}
// CruiseDirect (agencia de EE. UU., 3 % por CJ): enlace a la salida exacta = página de la naviera filtrada por barco y día.
// Los IDs de barco los mantiene tools/cruisedirect.py (src/data/cruisedirect.json). Si hay AID de CJ, el enlace va por CJ.
const CD = (() => { try { return JSON.parse(fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), 'data', 'cruisedirect.json'), 'utf8')); } catch { return { lines: {}, ships: {} }; } })();
export const cdHas = (line) => !!CD.lines?.[line];
export function cdLink(line, ship, date, sid = 'web') {
  const page = CD.lines?.[line];
  if (!page) return null;
  const id = CD.ships?.[ship];
  const day = date ? Math.floor(Date.parse(date + 'T00:00:00Z') / 1000) : null;
  const now = Math.floor(Date.now() / 1000);
  const min = day ? day - 86400 : now, max = day ? day + 2 * 86400 - 1 : now + 365 * 86400;
  let u = `https://www.cruisedirect.com/cruise-line/${page}?f%5B0%5D=departure_date%3A%28min%3A${min}%2Cmax%3A${max}%29`;
  if (id) u += `&f%5B1%5D=ship%3A${id}`;
  return CONFIG.cj.links.cruisedirect?.aid ? cj('cruisedirect', u, sid) : u;
}
export const cdAff = () => !!CONFIG.cj.links.cruisedirect?.aid;
export function partnerLink({ href, key, title, sub, page }) {
  const aff = key ? isAff(key) : false;
  return `<a class="partner" href="${href}" target="_blank" rel="${key ? 'sponsored ' : ''}noopener" data-aff="${esc(key || 'oficial')}" data-page="${esc(page)}"><b>${esc(title)}</b><span>${esc(sub)}</span><span class="go">Ver precios</span>${aff ? '<small class="comm">Enlace de afiliado</small>' : ''}</a>`;
}

export function leadForm(source, cta = 'Quiero los chollos', extra = '') {
  const id = 'em-' + slugify(source);
  return `<form class="lead" data-source="${esc(source)}"><label class="sr" for="${id}">Tu email</label><input id="${id}" type="email" name="email" placeholder="tu@email.com" required autocomplete="email">${extra}<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">${esc(cta)}</button><p class="form-msg" role="status" aria-live="polite"></p></form>`;
}

export function shareBar(text, url) {
  const full = SITE + url;
  return `<div class="share"><a class="btn btn-wa" href="https://wa.me/?text=${encodeURIComponent(text + ' ' + full)}" target="_blank" rel="noopener">${ICON.wa} Compartir por WhatsApp</a><button class="btn btn-ghost js-share" type="button" data-title="${esc(text)}" data-url="${full}">Compartir</button><button class="btn btn-ghost js-copylink" type="button" data-url="${full}"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg> <span>Copiar enlace</span></button></div>`;
}

export function reportBtn(target) {
  return `<button class="link-btn js-report" type="button" data-target="${esc(target)}">Reportar un error en estos datos</button>`;
}

// Foro / reseñas / preguntas nativos (API propia). Sin API: modo "abre pronto".
export function forumBlock(thread, title, opts = {}) {
  const opt = opts.optional ? ' data-optional="1"' : '';
  const tabs = opts.tabs || [['review', 'Opiniones'], ['question', 'Preguntas'], ['cabin', 'Camarotes'], ['comment', 'Comentarios']];
  return `<section class="forum" id="foro" aria-labelledby="foro-h"${opt} data-thread="${esc(thread)}" data-kinds="${tabs.map((t) => t[0]).join(',')}">
  <div class="forum-h"><h2 id="foro-h">${esc(title)}</h2><span class="forum-count" aria-live="polite"></span></div>
  <div class="forum-stats" hidden></div>
  <div class="forum-summary" hidden></div>
  <div class="tabs" role="tablist">${tabs.map(([k, n], i) => `<button role="tab" type="button" class="tab" data-kind="${k}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
  <div class="forum-list"><div class="skel"></div><div class="skel"></div></div>
  <details class="forum-write"><summary class="btn btn-ghost">Escribir en el foro</summary>
  <form class="forum-form" novalidate>
    <h3 class="h-sm forum-form-title">Escribe tu opinión</h3>
    <div class="rating-row" data-for="review">${[['general', 'General'], ['comida', 'Comida'], ['camarote', 'Camarote'], ['animacion', 'Animación'], ['ninos', 'Niños'], ['limpieza', 'Limpieza']].map(([k, n]) => `<label><span>${n}</span><select name="r_${k}"><option value="">–</option>${[5, 4, 3, 2, 1].map((v) => `<option value="${v}">${'★'.repeat(v)}</option>`).join('')}</select></label>`).join('')}<label><span>¿Repetirías?</span><select name="r_repetiria"><option value="">–</option><option value="1">Sí</option><option value="0">No</option></select></label></div>
    <div class="photo-row" data-for="review"><label><span>Foto (opcional, se publica cuando la revisamos)</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
    <div class="cabin-row" data-for="cabin"><label><span>Nº de camarote</span><input name="cabin" inputmode="numeric" maxlength="8" placeholder="Ej.: 12045"></label><label><span>Vídeo de YouTube (opcional)</span><input name="video" type="url" placeholder="https://youtube.com/…"></label></div>
    <details class="proof" data-for="review"><summary>Verifica tu opinión (opcional)</summary><label><span>Pega aquí el email de confirmación de tu reserva. Solo comprobamos que es de este barco: no se guarda ni se publica.</span><textarea name="proof" rows="3" maxlength="6000"></textarea></label></details>
    <div class="diary-row" data-for="diary"><label><span>Día del crucero</span><select name="day"><option value="">Sin día</option>${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Día ${i + 1}</option>`).join('')}</select></label></div>
    <label><span>Tu nombre</span><input name="name" maxlength="40" autocomplete="nickname" required></label>
    <label><span>Tu mensaje</span><textarea name="body" rows="4" maxlength="4000" required></textarea></label>
    <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn" type="submit">Publicar</button><p class="form-msg" role="status" aria-live="polite"></p>
    <p class="muted small">Sin registro. Tu nombre y tu mensaje serán públicos: no escribas tu teléfono, tu email ni tu número de reserva. Puedes editar tu mensaje durante 15 minutos y borrarlo cuando quieras desde este navegador. La comunidad puede reportar mensajes inapropiados. <a href="/privacidad/">Privacidad</a>.</p>
  </form></details>
  <div class="forum-soon" hidden><p><strong>El foro se abre muy pronto.</strong> Apúntate y te avisamos.</p>${leadForm('foro:' + thread, 'Avisadme')}</div>
</section>`;
}

const BURGER_ICON = {'/': '🏠', '/ofertas/chollos/': '🔥', '/ofertas/': '🏷️', '/barcos/': '🚢', '/destinos/': '🌍', '/herramientas/': '🧮', '/blog/': '📰', '/comunidad/': '💬', '/navieras/': '⚓', '/rankings/': '🏆', '/videos/': '▶️', '/guias/': '📘', '/puertos/': '📍', '/metodologia/': '📐', '/comparativas/': '⚖️', '/meses/': '📅', '/excursiones/': '🎟️', '/mis-cruceros/': '❤️', '/herramientas/asistente/': '🤖'};
const NAV = [['/ofertas/', 'Ofertas'], ['/barcos/', 'Barcos'], ['/destinos/', 'Destinos'], ['/herramientas/', 'Herramientas'], ['/blog/', 'Blog'], ['/comunidad/', 'Comunidad']];

export function layout({ title, desc, url, body, schema = [], ogType = 'website', crumbs = null, noindex = false, og = '/og.png', image = null, preload = null, preloadMedia = null, analytics = true }) {
  pages.push({ url, noindex, title });
  // Descripción de 160 caracteres como máximo, cortada por palabra
  if (desc && desc.length > 160) desc = desc.slice(0, 157).replace(/\s+\S*$/, '').replace(/[,;:·\s]+$/, '') + '…';
  const fullTitle = url === '/' ? title : title.length > 55 ? title : `${title} | MejorCrucero`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Organization', name: 'MejorCrucero', url: SITE, logo: SITE + '/icon-512.png', sameAs: [CONFIG.happyLowCost, 'https://www.happylowcost.com/'], founder: { '@type': 'Person', name: CONFIG.author.name } }, ...schema];
  if (crumbs) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
  const crumbHtml = crumbs ? `<nav class="crumbs wrap" aria-label="Migas de pan"><ol>${crumbs.map(([n, u], i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`).join('')}</ol></nav>` : '';
  const ogImg = image || SITE + og;
  return rebase(`<!doctype html>
<html lang="es-ES">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<link rel="alternate" hreflang="es-ES" href="${SITE}${url}"><link rel="alternate" hreflang="x-default" href="${SITE}${url}">
<meta property="og:locale" content="es_ES"><meta name="geo.region" content="ES"><link rel="alternate" type="application/rss+xml" title="Chollos de cruceros" href="/ofertas/feed.xml"><link rel="alternate" type="application/rss+xml" title="Blog de MejorCrucero" href="/blog/feed.xml">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#0F5BD8">
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="MejorCrucero"><meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}"><meta property="og:image" content="${esc(ogImg)}"><meta property="og:image:alt" content="${esc(fullTitle)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="es_ES">
<meta name="twitter:card" content="summary_large_image">
${/class="yt[ "]/.test(body) ? '<link rel="preconnect" href="https://i.ytimg.com" crossorigin><link rel="dns-prefetch" href="https://www.youtube-nocookie.com">' : ''}<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-48.png" sizes="48x48" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png"><link rel="manifest" href="/manifest.webmanifest">
<script>try{var t=localStorage.getItem('mc_theme');if(t)document.documentElement.dataset.theme=t;var z=localStorage.getItem('mc_textsize');if(z)document.documentElement.style.fontSize=z}catch(e){}</script>
${preload ? `<link rel="preload" as="image" href="${preload}" fetchpriority="high"${preloadMedia ? ` media="${preloadMedia}"` : ''}>` : ''}<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://www.clarity.ms https://*.clarity.ms https://www.googletagmanager.com https://unpkg.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self' https://mejorcrucero-api.mejorcrucero.workers.dev https://*.clarity.ms https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.doubleclick.net https://www.google.com https://cloudflareinsights.com https://api.open-meteo.com https://api.frankfurter.dev; frame-src https://www.youtube-nocookie.com https://www.youtube.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests">
<link rel="preload" href="/fonts/jakarta-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css?v=${AV('style.css')}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
${analytics ? `<script>window.clarity=window.clarity||function(){(clarity.q=clarity.q||[]).push(arguments)};(function(){var d=0;function L(){if(d)return;d=1;[["https://www.clarity.ms/tag/wqn50nb6kp"],["https://www.googletagmanager.com/gtag/js?id=G-3GES6R9Z8N"]].forEach(function(u){var t=document.createElement("script");t.async=1;t.src=u[0];document.head.appendChild(t)})}addEventListener("load",function(){setTimeout(function(){(window.requestIdleCallback||setTimeout)(L)},5000)});["pointerdown","keydown","touchstart","scroll"].forEach(function(e){addEventListener(e,L,{once:true,passive:true})})})();/* Analítica: se carga tras la página o al primer gesto (no bloquea la carga) */clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"denied"});clarity("set","site","mejorcrucero");</script>` : ''}
${analytics ? `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"denied",region:["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","IS","LI","NO","GB","CH"]});gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"granted"});gtag("js",new Date());gtag("config","G-3GES6R9Z8N");gtag("config","G-FJKJE77K4V");</script>` : ''}
<script type="speculationrules">{"prefetch":[{"source":"document","where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/admin/*","/embed/*"]}}]},"eagerness":"moderate"}]}</script>
</head>
<body data-base="/" data-page="${esc(url)}">
<a class="skip" href="#main">Saltar al contenido</a>
<header class="top"><div class="wrap top-in">
<a class="logo" href="/" aria-label="MejorCrucero, inicio"><svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true"><defs><linearGradient id="mcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F7BFF"/><stop offset="1" stop-color="#0A47B8"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#mcg)"/><path d="M6.5 22.4h27.2l-4.3 6.4a2 2 0 0 1-1.7.9H12.2a2 2 0 0 1-1.6-.8z" fill="#fff"/><path d="M10.6 22.4v-3.5c0-.6.5-1.1 1.1-1.1h15l2.7 4.6z" fill="#fff" fill-opacity=".9"/><path d="M14.6 17.8v-3c0-.6.5-1 1-1h7.4l1.9 4z" fill="#fff" fill-opacity=".72"/><rect x="17.8" y="9.3" width="4.2" height="4.5" rx="1.1" fill="#FFC400"/><path d="M5.5 33c2.4 0 2.4-1.4 4.8-1.4s2.4 1.4 4.8 1.4 2.4-1.4 4.8-1.4 2.4 1.4 4.8 1.4 2.4-1.4 4.8-1.4 2.4 1.4 4.8 1.4" fill="none" stroke="#A9CBFF" stroke-width="1.7" stroke-linecap="round"/></svg><span>Mejor<b>Crucero</b></span></a>
<nav class="nav" aria-label="Principal"><ul>${NAV.map(([u, n]) => `<li><a href="${u}"${url.startsWith(u) ? ' aria-current="page"' : ''}>${n}</a></li>`).join('')}</ul></nav>
<form class="gsearch" action="/buscar/" role="search" aria-label="Buscar en MejorCrucero"><label class="sr" for="gq">Buscar barco, naviera, destino o puerto</label><input id="gq" name="q" type="search" aria-keyshortcuts="/" placeholder="Barco, destino, puerto…" autocomplete="off" aria-autocomplete="list" aria-controls="gq-list"><kbd class="gq-k" aria-hidden="true">/</kbd><ul id="gq-list" class="ac" role="listbox" hidden></ul></form>
<a class="notif" href="/mis-cruceros/#avisos" hidden aria-label="Tienes respuestas nuevas">💬<span></span></a>
<details class="settings"><summary class="icon-btn set-aa" aria-label="Ajustes de lectura: modo oscuro, contraste y tamaño de letra" title="Ajustes de lectura"><span aria-hidden="true">Aa</span></summary><div class="settings-pop"><button class="set-btn js-theme" type="button">${ICON.moon}<span>Modo oscuro</span></button><button class="set-btn js-contrast" type="button" aria-pressed="false"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg><span>Alto contraste</span></button><button class="set-btn js-textsize" type="button"><span aria-hidden="true" class="set-i">A</span><span>Texto más grande</span></button></div></details>
<a class="btn btn-sm nav-cta" href="/herramientas/alerta-precio/">Crear alerta</a>
<details class="burger"><summary aria-label="Abrir menú">${ICON.menu}</summary><nav class="burger-nav" aria-label="Menú completo"><ul>
${[['/', 'Inicio'], ['/ofertas/chollos/', 'Chollos de hoy'], ...NAV, ['/navieras/', 'Navieras'], ['/rankings/', 'Rankings'], ['/videos/', 'Vídeos de barcos'], ['/guias/', 'Guías'], ['/puertos/', 'Puertos'], ['/metodologia/', 'Cómo puntuamos'], ['/comparativas/', 'Comparativas de navieras'], ['/meses/', 'Cruceros por mes'], ['/excursiones/', 'Excursiones'], ['/mis-cruceros/', 'Mis cruceros y favoritos'], ['/herramientas/asistente/', 'Asistente IA']].map(([u, n]) => `<li><a href="${u}"><span class="bn-i" aria-hidden="true">${BURGER_ICON[u] || '•'}</span>${n}</a></li>`).join('')}
</ul></nav></details>
</div></header>
${crumbHtml}
<main id="main">${body}</main>
<div class="cmp-bar" hidden><div class="wrap cmp-bar-in"><span class="cmp-bar-list"></span><a class="btn btn-sm" href="/herramientas/comparar/">Comparar</a><button class="link-btn js-cmp-clear" type="button">Vaciar</button></div></div>
<nav class="bottom-nav" aria-label="Accesos rápidos"><a href="/"${url === '/' || ('/' !== '/' && url.startsWith('/')) ? ' aria-current="page"' : ''}>${ICON.home}<span>Inicio</span></a><a href="/ofertas/"${url === '/ofertas/' || ('/ofertas/' !== '/' && url.startsWith('/ofertas/')) ? ' aria-current="page"' : ''}>${ICON.search}<span>Ofertas</span></a><a href="/herramientas/alerta-precio/"${url === '/herramientas/alerta-precio/' || ('/herramientas/alerta-precio/' !== '/' && url.startsWith('/herramientas/alerta-precio/')) ? ' aria-current="page"' : ''}>${ICON.bell}<span>Alertas</span></a><a href="/comunidad/"${url === '/comunidad/' || ('/comunidad/' !== '/' && url.startsWith('/comunidad/')) ? ' aria-current="page"' : ''}>${ICON.chat}<span>Comunidad</span></a><a href="/mis-cruceros/" class="bn-my"${url === '/mis-cruceros/' || ('/mis-cruceros/' !== '/' && url.startsWith('/mis-cruceros/')) ? ' aria-current="page"' : ''}>${ICON.user}<span>Mis cruceros</span><i class="bn-count" hidden></i></a></nav>
<dialog class="modal" id="exit-modal" aria-labelledby="exit-h"><form method="dialog" class="modal-x"><button aria-label="Cerrar">×</button></form><h2 id="exit-h">¿Te vas sin tu alerta de precio?</h2><p>Te avisamos cuando bajen los cruceros que te interesan. Un email a la semana como mucho.</p>${leadForm('exit-intent', 'Quiero alertas')}</dialog>
<dialog class="modal" id="report-modal" aria-labelledby="rep-h"><form method="dialog" class="modal-x"><button aria-label="Cerrar">×</button></form><h2 id="rep-h">Reportar un error</h2><form class="report-form"><label><span>¿Qué dato está mal y cuál es el correcto?</span><textarea name="reason" rows="4" required maxlength="1000"></textarea></label><button class="btn" type="submit">Enviar</button><p class="form-msg" role="status" aria-live="polite"></p></form></dialog>
<footer class="foot"><div class="wrap foot-in">
<div><a class="logo logo-foot" href="/" aria-label="MejorCrucero, inicio"><svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true"><defs><linearGradient id="mcg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F7BFF"/><stop offset="1" stop-color="#0A47B8"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#mcg2)"/><path d="M6.5 22.4h27.2l-4.3 6.4a2 2 0 0 1-1.7.9H12.2a2 2 0 0 1-1.6-.8z" fill="#fff"/><path d="M10.6 22.4v-3.5c0-.6.5-1.1 1.1-1.1h15l2.7 4.6z" fill="#fff" fill-opacity=".9"/><path d="M14.6 17.8v-3c0-.6.5-1 1-1h7.4l1.9 4z" fill="#fff" fill-opacity=".72"/><rect x="17.8" y="9.3" width="4.2" height="4.5" rx="1.1" fill="#FFC400"/><path d="M5.5 33c2.4 0 2.4-1.4 4.8-1.4s2.4 1.4 4.8 1.4 2.4-1.4 4.8-1.4 2.4 1.4 4.8 1.4 2.4-1.4 4.8-1.4 2.4 1.4 4.8 1.4" fill="none" stroke="#A9CBFF" stroke-width="1.7" stroke-linecap="round"/></svg><span>Mejor<b>Crucero</b></span></a><p>El comparador de cruceros en español hecho por cruceristas: barcos, vídeos, precio real y comunidad. De los creadores de <a href="${CONFIG.happyLowCost}" target="_blank" rel="noopener">Happy Low Cost</a>, más de 400.000 viajeros en Facebook.</p></div>
<details class="fcol" open><summary><h2>Ofertas</h2></summary><ul><li><a href="/ofertas/chollos/">Chollos de hoy</a></li><li><a href="/ofertas/">Todas las ofertas</a></li><li><a href="/ultima-hora/">Última hora</a></li><li><a href="/ofertas/bajadas/">Bajadas de precio</a></li><li><a href="/novedades/">Novedades de las navieras</a></li><li><a href="/ofertas/observatorio/">Observatorio de precios</a></li><li><a href="/ofertas/desde-america/">Cruceros desde América</a></li></ul></details>
<details class="fcol" open><summary><h2>Explorar</h2></summary><ul><li><a href="/barcos/">Todos los barcos</a></li><li><a href="/videos/">Vídeos de barcos por dentro</a></li><li><a href="/blog/">Blog de cruceros</a></li><li><a href="/destinos/">Destinos</a></li><li><a href="/meses/">Cruceros por mes</a></li><li><a href="/comparativas/">Comparativas</a></li><li><a href="/rankings/">Rankings</a></li><li><a href="/rankings/premios/">Premios del año</a></li><li><a href="/puertos/">Puertos</a></li><li><a href="/excursiones/">Excursiones</a></li></ul></details>
<details class="fcol" open><summary><h2>Herramientas</h2></summary><ul><li><a href="/herramientas/precio-real/">Precio real</a></li><li><a href="/herramientas/alerta-precio/">Alerta de precio</a></li><li><a href="/herramientas/asistente/">Asistente IA</a></li><li><a href="/herramientas/que-crucero/">¿Qué crucero es para mí?</a></li><li><a href="/herramientas/comparar/">Comparar barcos</a></li><li><a href="/herramientas/checklist/">Checklist</a></li><li><a href="/herramientas/">Todas</a></li></ul></details>
<details class="fcol" open><summary><h2>MejorCrucero</h2></summary><ul><li><a href="/sobre-nosotros/">Quiénes somos</a></li><li><a href="/por-que-fiarte/">Por qué fiarte</a></li><li><a href="/afiliacion/">Cómo ganamos dinero</a></li><li><a href="/creditos-fotos/">Créditos de las fotos</a></li><li><button class="link-btn js-install" type="button" hidden>Instalar la app en tu móvil</button></li><li><a href="/datos/">Datos abiertos</a></li><li><a href="/prensa/">Prensa</a></li><li><a href="/para-navieras/">Para navieras</a></li><li><a href="/contacto/">Contacto</a></li><li><a href="/aviso-legal/">Aviso legal</a></li><li><a href="/privacidad/">Privacidad</a></li><li><a href="/cookies/">Cookies</a></li><li><a href="/accesibilidad/">Accesibilidad</a></li></ul></details>
</div><p class="wrap fine">© ${new Date().getFullYear()} MejorCrucero.com · Algunos enlaces son de afiliado: si reservas a través de ellos podemos recibir una comisión, sin coste extra para ti. Los datos técnicos proceden de fuentes públicas citadas en cada página.</p></footer>
<button class="to-top" type="button" aria-label="Volver arriba" hidden>↑</button>
<script src="/assets/v3.js?v=${AV('v3.js')}" defer></script>
<script src="/assets/app.js?v=${AV('app.js')}" defer></script>
${CONFIG.cfBeacon ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${CONFIG.cfBeacon}"}'></script>` : ''}
</body></html>`);
}

// Bandera (emoji) de un país escrito en español; vacío si no se conoce
const ISO = {"Alemania": "DE", "Antigua y Barbuda": "AG", "Antillas Neerlandesas": "CW", "Argentina": "AR", "Aruba": "AW", "Australia": "AU", "Bahamas": "BS", "Barbados": "BB", "Brasil": "BR", "Bélgica": "BE", "Cabo Verde": "CV", "Canadá": "CA", "Chile": "CL", "Corea": "KR", "Costa Rica": "CR", "Croacia": "HR", "Dinamarca": "DK", "Dominica": "DM", "España": "ES", "Estados Unidos": "US", "Fiyi": "FJ", "Francia": "FR", "Gibraltar": "GI", "Gran Bretaña": "GB", "Gran Turca": "TC", "Grecia": "GR", "Guadalupe": "GP", "Guatemala": "GT", "Holanda": "NL", "Hong Kong": "HK", "Irlanda": "IE", "Islandia": "IS", "Islas Cook": "CK", "Islas Vírgenes Británicas": "VG", "Italia": "IT", "Japón": "JP", "Las Islas Malvinas": "FK", "Malasia": "MY", "Maldivas": "MV", "Malta": "MT", "Marruecos": "MA", "Martinica": "MQ", "Mauricio": "MU", "Montenegro": "ME", "México": "MX", "Namibia": "NA", "Noruega": "NO", "Nueva Caledonia": "NC", "Nueva Zelanda": "NZ", "Panamá": "PA", "Papúa Nueva Guinea": "PG", "Pitcairn Island": "PN", "Polinesia Francesa": "PF", "Polonia": "PL", "Portugal": "PT", "República Dominicana": "DO", "Saint Kitts y Nevis": "KN", "Samoa": "WS", "San Vicente y las Granadinas": "VC", "Sri Lanka": "LK", "Sudáfrica": "ZA", "Suecia": "SE", "Tailandia": "TH", "Taiwán": "TW", "Tonga": "TO", "Turquía": "TR", "Túnez": "TN", "Uruguay": "UY", "Vietnam": "VN"};
export const flag = (c) => { const k = ISO[String(c).trim()]; return k ? String.fromCodePoint(...[...k].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : ''; };

// Moneda oficial de cada país (para el aviso "qué moneda llevar" en cada oferta)
const CUR_N = {"EUR": "euro", "XCD": "dólar del Caribe Oriental", "XCG": "florín caribeño", "ARS": "peso argentino", "AWG": "florín arubeño", "AUD": "dólar australiano", "BSD": "dólar bahameño", "BBD": "dólar de Barbados", "BRL": "real brasileño", "CVE": "escudo caboverdiano", "CAD": "dólar canadiense", "CLP": "peso chileno", "KRW": "won surcoreano", "CRC": "colón costarricense", "DKK": "corona danesa", "USD": "dólar estadounidense", "FJD": "dólar fiyiano", "GIP": "libra de Gibraltar", "GBP": "libra esterlina", "GTQ": "quetzal", "HKD": "dólar de Hong Kong", "ISK": "corona islandesa", "NZD": "dólar neozelandés", "JPY": "yen", "FKP": "libra malvinense", "MYR": "ringgit", "MVR": "rufiya", "MAD": "dírham marroquí", "MUR": "rupia mauriciana", "MXN": "peso mexicano", "NAD": "dólar namibio", "NOK": "corona noruega", "XPF": "franco CFP", "PAB": "balboa (y dólar estadounidense)", "PGK": "kina", "PLN": "esloti", "DOP": "peso dominicano", "WST": "tala", "LKR": "rupia de Sri Lanka", "ZAR": "rand", "SEK": "corona sueca", "THB": "baht", "TWD": "nuevo dólar taiwanés", "TOP": "paanga", "TRY": "lira turca", "TND": "dinar tunecino", "UYU": "peso uruguayo", "VND": "dong"};
const CUR = {"DE": "EUR", "AG": "XCD", "CW": "XCG", "AR": "ARS", "AW": "AWG", "AU": "AUD", "BS": "BSD", "BB": "BBD", "BR": "BRL", "BE": "EUR", "CV": "CVE", "CA": "CAD", "CL": "CLP", "KR": "KRW", "CR": "CRC", "HR": "EUR", "DK": "DKK", "DM": "XCD", "ES": "EUR", "US": "USD", "FJ": "FJD", "FR": "EUR", "GI": "GIP", "GB": "GBP", "TC": "USD", "GR": "EUR", "GP": "EUR", "GT": "GTQ", "NL": "EUR", "HK": "HKD", "IE": "EUR", "IS": "ISK", "CK": "NZD", "VG": "USD", "IT": "EUR", "JP": "JPY", "FK": "FKP", "MY": "MYR", "MV": "MVR", "MT": "EUR", "MA": "MAD", "MQ": "EUR", "MU": "MUR", "ME": "EUR", "MX": "MXN", "NA": "NAD", "NO": "NOK", "NC": "XPF", "NZ": "NZD", "PA": "PAB", "PG": "PGK", "PN": "NZD", "PF": "XPF", "PL": "PLN", "PT": "EUR", "DO": "DOP", "KN": "XCD", "WS": "WST", "VC": "XCD", "LK": "LKR", "ZA": "ZAR", "SE": "SEK", "TH": "THB", "TW": "TWD", "TO": "TOP", "TR": "TRY", "TN": "TND", "UY": "UYU", "VN": "VND"};
export const currencyOf = (c) => { const k = CUR[ISO[String(c).trim()]]; return k ? { code: k, name: CUR_N[k] } : null; };

// "Cruceros por el Caribe", "por los fiordos noruegos": artículo delante de los destinos que lo llevan en español
const ART = { 'Caribe': 'el Caribe', 'Mediterráneo occidental': 'el Mediterráneo occidental', 'Mediterráneo oriental e islas griegas': 'el Mediterráneo oriental e islas griegas', 'Mediterráneo oriental': 'el Mediterráneo oriental', 'Fiordos noruegos': 'los fiordos noruegos', 'Norte de Europa y Báltico': 'el norte de Europa y el Báltico', 'Bermudas': 'las Bermudas', 'Canal de Panamá': 'el canal de Panamá', 'Riviera Mexicana y Baja California': 'la Riviera Mexicana y Baja California', 'Pacífico': 'el Pacífico', 'Caribe sur': 'el Caribe sur' };
export const conArt = (n) => ART[String(n)] || n;
