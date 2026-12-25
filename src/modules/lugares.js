// Lugares da parada 04 (O lazer): ao passar o mouse, a área se contorna na imagem, como na planta; ao clicar, o próprio
// contorno se abre como uma janela para o lugar (as imagens do cliente) e a ficha aparece ao lado. No celular, as piscinas e
// as quadras ficam fora do recorte da cena: entram atalhos embaixo e a ficha sobe por baixo, como a do lote.
// Contornos em pixels do quadro 4K da parada (3840 x 2160); o celular mostra a faixa x 1312..2527 (bdm/compo/lugares_areas.json).

import { LEVE } from './leve.js';
import { avifOK } from './tour.js';

const BASE = 'media/lugares/';
const MX0 = 1312, MW = 1215;   // recorte do celular dentro do quadro 4K
const NS = 'http://www.w3.org/2000/svg';
const SRC = ['av1', 'video/mp4; codecs="av01.0.08M.08"'], SRC2 = ['hevc', 'video/mp4; codecs="hvc1.1.6.L120.90"'], SRC3 = ['h264', 'video/mp4; codecs="avc1.640028"'];
// o vídeo dos lugares: o navegador toca o primeiro formato que aceitar (o app sem internet guarda o mesmo)
export const LUGAR_FORMATOS = [SRC, SRC2, SRC3];

const lens = '3055,1446 3052,1470 3048,1495 3044,1519 3039,1544 3033,1568 3027,1592 3019,1616 3011,1639 3001,1662 2991,1685 2979,1706 '
  + '2965,1727 2948,1745 2927,1758 2904,1762 2885,1746 2866,1730 2847,1714 2828,1697 2809,1681 2791,1664 2772,1648 2754,1631 2736,1614 '
  + '2718,1597 2700,1579 2683,1562 2666,1543 2650,1524 2635,1505 2622,1483 2612,1461 2604,1437 2600,1412 2598,1388 2599,1363 2605,1339 '
  + '2615,1316 2629,1296 2646,1277 2664,1260 2683,1245 2704,1230 2725,1217 2747,1206 2770,1197 2794,1192 2819,1188 2844,1186 2869,1187 '
  + '2893,1192 2915,1203 2936,1217 2955,1232 2975,1248 2993,1265 3010,1283 3025,1303 3037,1324 3046,1347 3053,1371 3056,1396 3057,1421';
const pts = (s) => s.split(' ').map((p) => p.split(',').map(Number));
const circle = (cx, cy, r, n = 64) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
const court1 = [[3081, 637], [3246, 712], [3213, 791], [3046, 718]];
const court2 = [[3109, 793], [3278, 869], [3245, 946], [3082, 873]];
const poli = [[2938, 170], [3108, 262], [3358, 128], [3380, 0], [2990, 0]];
const roda = circle(2038.6, 982.4, 170.7);

// o texto só diz o que está na planta e nos renders do cliente
const LUGARES = {
  piscinas: {
    title: 'Piscinas', num: '2', numText: 'piscinas: a lago, com prainha, e a infantil',
    line: 'Na piscina lago, a prainha desce para a água como uma praia. A infantil fica no mesmo conjunto.',
    facts: [['Piscinas', 'a lago e a infantil'], ['Prainha', 'entrada rasa, como na praia'], ['Em volta', 'espreguiçadeiras, guarda-sóis e coqueiros']],
    media: [
      { kind: 'img', alt: 'A prainha: a areia desce até a água', pos: '42% 62%', posM: '66% 72%' },
      { kind: 'vid', alt: 'A piscina lago, com guarda-sóis e coqueiros', pos: '45% 55%', posM: '52% 60%' },
      { kind: 'vid', alt: 'A prainha', pos: '45% 62%', posM: '56% 72%' },
      { kind: 'img', alt: 'As piscinas vistas de cima', pos: '35% 55%', posM: '30% 62%' },
    ],
    shapes: [pts(lens)], win: pts(lens),
  },
  rosacea: {
    title: 'Rotatória da rosácea', num: '3', numText: 'rotatórias na Avenida Ricardolorena',
    line: 'O canteiro repete o desenho da rosácea da marca, e o lazer começa logo ao lado.',
    facts: [['Canteiro', 'o desenho da rosácea da marca'], ['Avenida', 'Ricardolorena, com 3 rotatórias'], ['Ao lado', 'a praça e a entrada do lazer']],
    media: [
      { kind: 'img', alt: 'A rotatória com a rosácea no canteiro', pos: '50% 62%', posM: '55% 78%' },
      { kind: 'vid', alt: 'Chegando à rotatória da rosácea', pos: '50% 60%', posM: '56% 72%' },
    ],
    shapes: [roda], win: roda,
  },
  quadras: {
    title: 'Quadras', num: '3', numText: 'quadras: 2 de pickleball e 1 poliesportiva',
    line: 'Duas quadras de pickleball lado a lado e uma poliesportiva com traves e tabelas, no mesmo lazer da piscina.',
    facts: [['Pickleball', '2 quadras, piso azul, ao ar livre'], ['Poliesportiva', 'futsal e basquete, com alambrado'], ['Em volta', 'jardim e pista de caminhada']],
    media: [
      { kind: 'img', alt: 'Quadra de pickleball', pos: '45% 65%', posM: '44% 72%' },
      { kind: 'vid', alt: 'Pickleball, no fim da tarde', pos: '50% 62%', posM: '50% 72%' },
      { kind: 'vid', alt: 'A quadra poliesportiva', pos: '45% 62%', posM: '38% 70%' },
      { kind: 'img', alt: 'A poliesportiva vista de cima, com as quadras de pickleball ao fundo', pos: '55% 60%', posM: '70% 70%' },
    ],
    shapes: [court1, court2, poli], win: hull([...court1, ...court2]),
  },
};
const ORDER = ['rosacea', 'piscinas', 'quadras'];

function hull(P) {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const pathOf = (shapes) => shapes.map((s) => 'M' + s.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L') + 'Z').join('');
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const EASE = 'cubic-bezier(.65, 0, .25, 1)';

export function initLugares({ tour, reduce }) {
  const stop = document.querySelector('.stop[data-stop="p4"]');
  const dlg = document.getElementById('lugar');
  if (!stop || !dlg) return null;
  const root = document.documentElement;
  const stage = stop.closest('.reel__stage');
  const media = stage.querySelector('.reel__media');
  const areas = stop.querySelector('.stop__areas');
  const win = dlg.querySelector('.lugar__win');
  const box = dlg.querySelector('.lugar__media');
  const imgs = [...dlg.querySelectorAll('.lugar__img')];
  const vid = dlg.querySelector('.lugar__vid');
  const rim = dlg.querySelector('.lugar__rim');
  const rimPath = rim.querySelector('path');
  const dim = dlg.querySelector('.lugar__dim');
  const panel = dlg.querySelector('.lugar__panel');
  const mapFig = dlg.querySelector('.lugar__map');
  const T = {
    title: dlg.querySelector('.lugar__title'), num: dlg.querySelector('.lugar__num span'), numText: dlg.querySelector('.lugar__num small'),
    line: dlg.querySelector('.lugar__line'), dl: dlg.querySelector('.lugar__dl'), thumbs: dlg.querySelector('.lugar__thumbs'),
    cap: dlg.querySelector('.lugar__cap'), prev: dlg.querySelector('.lugar__prev'), next: dlg.querySelector('.lugar__next'),
    close: dlg.querySelector('.lugar__close'), body: dlg.querySelector('.lugar__body'),
  };
  const isM = () => root.classList.contains('tour-m');
  // no celular a foto fica no alto (47%): quanto ela cresce, a partir do topo, para cobrir a janela inteira
  const fillScale = () => (isM() && box.clientHeight ? win.clientHeight / box.clientHeight : 1);
  let avif = false;
  avifOK.then((ok) => { avif = ok; });
  const imgURL = (id, n, big) => `${BASE}${id}-${n}-${big ? (isM() ? 'm' : 'd') : 't'}.${big ? (avif ? 'avif' : 'webp') : 'webp'}`;
  const posterURL = (id, n) => `${BASE}${id}-${n}-p-${isM() ? 'm' : 'd'}.webp`;
  const loaded = new Map(), okURL = new Set();
  function preload(url) {
    if (!loaded.has(url)) {
      loaded.set(url, new Promise((res) => {
        const i = new Image(); i.decoding = 'async';
        i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { okURL.add(url); res(true); });
        i.onerror = () => res(false); i.src = url;
      }));
    }
    return loaded.get(url);
  }
  const firstURL = (id) => imgURL(id, 1, true);

  // ---------- contornos na imagem da parada ----------
  const G = {};
  for (const id of Object.keys(LUGARES)) {
    const d = pathOf(LUGARES[id].shapes);
    const g = svgEl('g', { class: 'area', 'data-place': id });
    g.appendChild(svgEl('path', { class: 'area__dim', d: 'M-4000 -4000H8000V8000H-4000Z' + d, 'fill-rule': 'evenodd' }));
    g.appendChild(svgEl('path', { class: 'area__halo', d }));
    g.appendChild(svgEl('path', { class: 'area__line', d }));
    const hit = svgEl('path', { class: 'area__hit', d });
    hit.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') hot(id, true); });
    hit.addEventListener('pointerleave', () => hot(id, false));
    hit.addEventListener('click', (e) => { e.stopPropagation(); open(id, null, e); });
    g.appendChild(hit);
    areas.appendChild(g);
    G[id] = g;
  }
  function fitAreas() { areas.setAttribute('viewBox', isM() ? `${MX0} 0 ${MW} 2160` : '0 0 3840 2160'); }
  fitAreas();
  window.addEventListener('resize', () => requestAnimationFrame(fitAreas), { passive: true });
  let hotId = null;
  function hot(id, on) {
    if (on && state) return;
    if (on) { hotId = id; preload(firstURL(id)); } else if (id === null || hotId === id) hotId = null;
    for (const k in G) G[k].classList.toggle('is-hot', k === hotId);
    stop.dataset.hot = hotId || '';
  }
  const triggers = [...stop.querySelectorAll('[data-place]')];
  triggers.forEach((b) => {
    const id = b.dataset.place;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') hot(id, true); });
    b.addEventListener('pointerleave', () => hot(id, false));
    // pelo teclado o foco acende o contorno; o foco que volta depois de um clique não deixa o contorno aceso
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) hot(id, true); });
    b.addEventListener('blur', () => hot(id, false));
    b.addEventListener('click', (e) => { e.stopPropagation(); open(id, b, e); });
  });
  // quando a parada aparece, as primeiras imagens já começam a baixar (sem pressa)
  let wasOn = false;
  new MutationObserver(() => {
    const on = stop.classList.contains('is-on');
    if (on && !wasOn) {
      setTimeout(() => {
        if (!stop.classList.contains('is-on')) return;
        ORDER.forEach((id) => preload(firstURL(id)));
        if (isM() && !reduce) preload(panURL());   // a vista larga da câmera do celular
      }, 1800);
    }
    else if (!on && state) shut(true);
    wasOn = on;
  }).observe(stop, { attributes: true, attributeFilter: ['class'] });

  // ---------- geometria ----------
  function frame() {
    const cs = getComputedStyle(stop);
    return { x: parseFloat(cs.getPropertyValue('--fx')) || 0, y: parseFloat(cs.getPropertyValue('--fy')) || 0,
      w: parseFloat(cs.getPropertyValue('--fw')) || stage.clientWidth, h: parseFloat(cs.getPropertyValue('--fh')) || stage.clientHeight };
  }
  function toScreen(P) {
    const f = frame(), m = isM();
    return P.map(([x, y]) => [f.x + ((m ? x - MX0 : x) / (m ? MW : 3840)) * f.w, f.y + (y / 2160) * f.h]);
  }
  const centroid = (P) => P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
  // quanto a forma precisa crescer (em volta do centro) para cobrir o palco inteiro
  function coverScale(P, c, W, H) {
    let s = 1;
    for (const q of [[0, 0], [W, 0], [W, H], [0, H]]) {
      const dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy) || 1;
      let best = Infinity;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const ex = b[0] - a[0], ey = b[1] - a[1];
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - c[0]) * ey - (a[1] - c[1]) * ex) / den;
        const u = ((a[0] - c[0]) * dy - (a[1] - c[1]) * dx) / den;
        if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t);
      }
      if (best < Infinity) s = Math.max(s, 1 / best);
    }
    return s * 1.06;
  }
  const scaled = (P, c, s) => P.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]);
  const poly = (P) => `polygon(${P.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
  // a forma do lugar na tela; fora do recorte (celular), um círculo que nasce do botão tocado
  function shapeOf(id, trigger) {
    const P = toScreen(LUGARES[id].win);
    const W = stage.clientWidth, H = stage.clientHeight;
    const c = centroid(P);
    const inside = c[0] > 8 && c[0] < W - 8 && c[1] > 8 && c[1] < H - 8;
    if (inside) return P;
    const r = trigger ? trigger.getBoundingClientRect() : null;
    const s = stage.getBoundingClientRect();
    const cx = r ? r.left + r.width / 2 - s.left : W / 2, cy = r ? r.top + r.height / 2 - s.top : H / 2;
    return circle(cx, cy, 22);
  }

  // ---------- ficha ----------
  let state = null;   // { id, i, trigger, P, c, s }
  function fill(id) {
    const L = LUGARES[id];
    T.title.textContent = L.title;
    T.num.textContent = L.num;
    T.numText.textContent = L.numText;
    T.line.textContent = L.line;
    T.dl.replaceChildren(...L.facts.map(([k, v]) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); return d; }));
    T.thumbs.replaceChildren(...L.media.map((m, i) => {
      const b = el('button', 'lugar__thumb' + (m.kind === 'vid' ? ' is-vid' : ''));
      b.type = 'button';
      b.setAttribute('aria-label', `${m.kind === 'vid' ? 'Vídeo' : 'Foto'} ${i + 1} de ${L.media.length}: ${m.alt}`);
      b.setAttribute('aria-pressed', 'false');
      const im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = imgURL(id, i + 1, false); im.width = 400; im.height = 250;
      b.appendChild(im);
      b.addEventListener('click', () => show(i));
      return b;
    }));
    const a = ORDER.indexOf(id);
    const pv = ORDER[(a + ORDER.length - 1) % ORDER.length], nx = ORDER[(a + 1) % ORDER.length];
    T.prev.textContent = '← ' + LUGARES[pv].title; T.prev.dataset.go = pv;
    T.next.textContent = LUGARES[nx].title + ' →'; T.next.dataset.go = nx;
    const mi = mapFig.querySelector('img');
    mi.src = `${BASE}${id}-mapa.webp`;
    mi.alt = `Onde fica, na vista de cima do lazer: ${L.title.toLowerCase()}`;
  }
  let front = 0, vidOn = false;
  function setPos(node, m) { node.style.objectPosition = isM() ? m.posM : m.pos; }
  // troca a mídia grande (foto: as duas camadas se cruzam; vídeo: entra por cima e toca uma vez)
  async function show(i, instant) {
    if (!state) return;
    const id = state.id, L = LUGARES[id], m = L.media[i];
    state.i = i;
    [...T.thumbs.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    T.cap.textContent = `${m.alt} · Perspectiva ilustrativa`;
    if (m.kind === 'img') {
      const url = imgURL(id, i + 1, true);
      await preload(url);
      if (!state || state.id !== id || state.i !== i) return;
      const nb = imgs[1 - front], cur = imgs[front];
      if (cur.dataset.src === url && !vidOn) return;
      nb.dataset.src = url; nb.src = url; nb.alt = m.alt; setPos(nb, m);
      nb.style.transition = instant || reduce ? 'none' : 'opacity .45s ease';
      nb.style.opacity = '1';
      cur.style.transition = instant || reduce ? 'none' : 'opacity .45s ease .05s';
      cur.style.opacity = '0';
      front = 1 - front;
      if (vidOn) { vid.style.opacity = '0'; vid.pause(); vidOn = false; }
    } else {
      const n = i + 1, v = isM() ? 'm' : 'd';
      vid.pause();
      vid.replaceChildren(...(LEVE.on ? [SRC3] : LUGAR_FORMATOS).map(([c, type]) => { const s = el('source'); s.src = `${BASE}${id}-${n}-${v}.${c}.mp4`; s.type = type; return s; }));
      vid.poster = posterURL(id, n);
      vid.setAttribute('aria-label', m.alt);
      setPos(vid, m);
      vid.load();
      vid.style.transition = reduce ? 'none' : 'opacity .35s ease';
      vid.style.opacity = '1';
      vidOn = true;
      vid.play().catch(() => {});
    }
  }
  function goPlace(id) {
    if (!state || id === state.id) return;
    state.id = id; state.i = 0;
    T.body.animate([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { duration: reduce ? 1 : 420, easing: 'ease' });
    setTimeout(() => { if (state && state.id === id) { fill(id); show(0); } }, reduce ? 0 : 200);
  }
  T.prev.addEventListener('click', () => goPlace(T.prev.dataset.go));
  T.next.addEventListener('click', () => goPlace(T.next.dataset.go));
  T.close.addEventListener('click', () => shut(false));

  // ---------- celular: a câmera atravessa a vista aérea até o lugar, o contorno se desenha e vira a janela ----------
  // As piscinas e as quadras ficam fora do recorte vertical. Uma vista larga (x 1312..3840 do quadro 4K, na mesma escala
  // da parada do celular) cobre a parada sem diferença e anda até o lugar.
  const PX0 = MX0, PW = 3840 - MX0;
  const panURL = () => `${BASE}lazer-pan-${window.devicePixelRatio * Math.max(stage.clientHeight, window.innerHeight) > 1960 ? 'm2' : 'm'}.${avif ? 'avif' : 'webp'}`;   // a mesma escolha da parada (tour.js)
  let pan = null;
  function panNodes() {
    if (pan) return pan;
    const wrap = el('div', 'lugar__pan');
    wrap.setAttribute('aria-hidden', 'true');
    const img = el('img', 'lugar__pan-img'); img.alt = ''; img.decoding = 'async';
    const dimSvg = svgEl('svg', { class: 'lugar__pan-dim', viewBox: `${PX0} 0 ${PW} 2160`, preserveAspectRatio: 'none' });
    const dimPath = svgEl('path', { 'fill-rule': 'evenodd' });
    dimSvg.appendChild(dimPath);
    const lineSvg = svgEl('svg', { class: 'lugar__pan-line', preserveAspectRatio: 'none' });
    const halo = svgEl('path', { class: 'lugar__pan-halo', pathLength: '1' });
    const line = svgEl('path', { class: 'lugar__pan-stroke', pathLength: '1' });
    lineSvg.append(halo, line);
    wrap.append(img, dimSvg, lineSvg);
    dlg.insertBefore(wrap, dlg.firstChild);
    pan = { wrap, img, dimSvg, dimPath, lineSvg, halo, line };
    return pan;
  }
  // a vista larga parada: o canto de cima à esquerda coincide com o da parada na tela (k = px da tela por px do 4K)
  function panBox() { const f = frame(), k = f.h / 2160; return { k, x: f.x, y: f.y, w: PW * k, h: 2160 * k }; }
  // o enquadramento com o lugar no meio da tela (sem sair da imagem): tela = canto + (tx, ty) + s * ponto
  function panAim(id, b, W, H) {
    const c = centroid(LUGARES[id].win), s = 1.06;
    const lx = (c[0] - PX0) * b.k, ly = c[1] * b.k;
    return { s, tx: Math.min(-b.x, Math.max(W - b.x - s * b.w, W / 2 - b.x - s * lx)),
      ty: Math.min(-b.y, Math.max(H - b.y - s * b.h, H * 0.46 - b.y - s * ly)) };
  }
  // a mesma vista aproximada em volta de um ponto da tela
  const panZoom = (T, b, c, z) => ({ s: T.s * z, tx: c[0] - b.x - (c[0] - b.x - T.tx) * z, ty: c[1] - b.y - (c[1] - b.y - T.ty) * z });
  const panTf = (T) => `translate(${T.tx.toFixed(1)}px, ${T.ty.toFixed(1)}px) scale(${T.s.toFixed(4)})`;
  const panPts = (Q, b, T) => Q.map(([x, y]) => [b.x + T.tx + T.s * (x - PX0) * b.k, b.y + T.ty + T.s * y * b.k]);
  function panSet(id, b) {
    const p = panNodes(), L = LUGARES[id], d = pathOf(L.shapes);
    Object.assign(p.wrap.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    p.dimPath.setAttribute('d', `M${PX0 - 20} -20H3860V2180H${PX0 - 20}Z` + d);
    // o contorno fica numa caixa do tamanho dele: só ela é redesenhada enquanto o traço anda
    const all = L.shapes.flat(), m = 40;
    const x0 = Math.min(...all.map((q) => q[0])) - m, y0 = Math.max(0, Math.min(...all.map((q) => q[1])) - m);
    const x1 = Math.max(...all.map((q) => q[0])) + m, y1 = Math.max(...all.map((q) => q[1])) + m;
    p.lineSvg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    Object.assign(p.lineSvg.style, { left: `${(x0 - PX0) * b.k}px`, top: `${y0 * b.k}px`, width: `${(x1 - x0) * b.k}px`, height: `${(y1 - y0) * b.k}px` });
    p.halo.setAttribute('d', d); p.line.setAttribute('d', d);
    p.halo.setAttribute('stroke-width', (9 / b.k).toFixed(1));
    p.line.setAttribute('stroke-width', (2.2 / b.k).toFixed(1));
    return p;
  }
  const run = (n, k, o) => { const a = n.animate(k, o); anims.push(a); return a; };
  function openPan(id, W, H) {
    const b = panBox(), p = panSet(id, b);
    p.img.src = panURL();
    const T0 = { tx: 0, ty: 0, s: 1 }, T1 = panAim(id, b, W, H);
    const P = panPts(LUGARES[id].win, b, T1), c = centroid(P), s = coverScale(P, c, W, H);
    const T2 = panZoom(T1, b, c, 1.14);
    // o caminho da câmera: mais longe, mais tempo (a rotatória está quase no meio; as quadras, a uma tela e pouco)
    const PAN = Math.round(Math.min(900, Math.max(520, 430 + Math.hypot(T1.tx, T1.ty))));
    const A = PAN + 110, D = 950, TOT = A + D + 200, S = fillScale();
    Object.assign(state, { P, c, s, pan: true, panId: id, winAt: performance.now() + A + 150 });
    // 1) a vista larga cobre a parada (igual a ela; só o título e as etiquetas somem) e a câmera vai até o lugar
    run(p.wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease', fill: 'both' });
    run(p.wrap, [{ transform: panTf(T0), easing: EASE }, { transform: panTf(T1), offset: PAN / TOT }, { transform: panTf(T1), offset: A / TOT, easing: EASE }, { transform: panTf(T2) }],
      { duration: TOT, fill: 'both' });
    // 2) no caminho, o resto escurece e o contorno do lugar se desenha, como na planta
    run(p.dimSvg, [{ opacity: 0 }, { opacity: 1 }], { duration: PAN * 0.55, delay: PAN * 0.35, easing: 'ease', fill: 'both' });
    run(p.dimSvg, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: A, easing: 'ease', fill: 'forwards' });
    for (const n of [p.halo, p.line]) {
      run(n, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: PAN * 0.62 + 110, delay: PAN * 0.38, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'both' });
    }
    run(p.line, [{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 260, delay: PAN, easing: 'ease', fill: 'both' });
    run(p.lineSvg, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: A + 80, easing: 'ease', fill: 'both' });
    // 3) a foto enche o contorno e o contorno vira a janela (igual ao computador); a folha sobe
    const C = P.map(() => c);
    run(dim, [{ opacity: 0 }, { opacity: 1 }], { duration: D * 0.6, delay: A, easing: 'ease', fill: 'both' });
    run(win, [{ clipPath: poly(C), easing: 'cubic-bezier(.2, .7, .3, 1)' }, { clipPath: poly(P), offset: 0.14, easing: EASE }, { clipPath: poly(scaled(P, c, s)) }],
      { duration: D + 150, delay: A, fill: 'both' });
    box.style.transformOrigin = '50% 0';
    run(box, [{ transform: `scale(${S})` }, { transform: `scale(${S})`, offset: 0.32, easing: 'cubic-bezier(.3, 0, .15, 1)' }, { transform: 'scale(1)' }],
      { duration: 1500, delay: A, fill: 'both' });
    rim.setAttribute('viewBox', `0 0 ${W} ${H}`);
    rimPath.setAttribute('d', 'M' + P.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
    rimPath.style.transformOrigin = `${c[0]}px ${c[1]}px`;
    run(rimPath, [{ transform: 'scale(1)', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: `scale(${s})`, opacity: 0 }],
      { duration: D, delay: A + 150, easing: EASE, fill: 'forwards' });
    run(panel, [{ opacity: 0, transform: 'translateY(100%)' }, { opacity: 1, transform: 'none' }],
      { duration: 560, delay: A + D * 0.5, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' });
  }
  // fechar no celular: a foto enche a janela, a janela volta para o contorno, o contorno fica um instante e a câmera volta
  async function shutPan(st, W, H) {
    const b = panBox(), p = panSet(st.id, b);
    const T0 = { tx: 0, ty: 0, s: 1 }, T1 = panAim(st.id, b, W, H);
    const P = panPts(LUGARES[st.id].win, b, T1), c = centroid(P), s = coverScale(P, c, W, H);
    const T2 = panZoom(T1, b, c, 1.14);
    const early = performance.now() < st.winAt;
    anims.forEach((a) => { try { a.commitStyles(); } catch (e) { /* sem estilo para guardar */ } });
    stopAnims();
    const back = () => {
      if (st.trigger) st.trigger.classList.remove('is-picked');
      stop.classList.add('is-return'); stop.classList.remove('is-away'); setTimeout(() => stop.classList.remove('is-return'), 700);
    };
    if (early) {
      // fechou antes da janela abrir: a câmera só volta
      run(p.wrap, [{ transform: panTf(T0) }], { duration: 420, easing: EASE, fill: 'forwards' });
      for (const n of [p.dimSvg, p.lineSvg, win, dim, panel]) run(n, [{ opacity: 0 }], { duration: 200, fill: 'forwards' });
      setTimeout(back, 260);
      await run(p.wrap, [{ opacity: 0 }], { duration: 280, delay: 320, easing: 'ease', fill: 'forwards' }).finished.catch(() => {});
      return;
    }
    const Q = 100, D = 680;
    const BACK = Q + D + 160, PANB = Math.round(Math.min(700, Math.max(420, 330 + Math.hypot(T1.tx, T1.ty) * 0.8))), TOTc = BACK + PANB;
    run(panel, [{ opacity: 0, transform: 'translateY(100%)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    box.style.transformOrigin = '50% 0';
    run(box, [{ transform: `scale(${fillScale()})` }], { duration: 420, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
    run(win, [{ clipPath: poly(scaled(P, c, s)) }, { clipPath: poly(P) }], { duration: D, delay: Q, easing: EASE, fill: 'both' });
    run(win, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: Q + D + 40, easing: 'ease', fill: 'forwards' });
    run(dim, [{ opacity: 1 }, { opacity: 0 }], { duration: D, delay: Q + 100, easing: 'ease', fill: 'both' });
    rim.setAttribute('viewBox', `0 0 ${W} ${H}`);
    rimPath.setAttribute('d', 'M' + P.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
    rimPath.style.transformOrigin = `${c[0]}px ${c[1]}px`;
    run(rimPath, [{ transform: `scale(${s})`, opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: 'scale(1)', opacity: 1 }], { duration: D, delay: Q, easing: EASE, fill: 'both' });
    run(rimPath, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: Q + D + 60, easing: 'ease', fill: 'forwards' });
    // a vista larga já está no lugar aberto agora (se mudou pelas setas, a troca fica atrás da janela)
    run(p.wrap, [{ transform: panTf(T2), easing: EASE }, { transform: panTf(T1), offset: (Q + D) / TOTc }, { transform: panTf(T1), offset: BACK / TOTc, easing: EASE }, { transform: panTf(T0) }],
      { duration: TOTc, fill: 'forwards' });
    for (const n of [p.halo, p.line]) { n.style.strokeDashoffset = '0'; }
    p.line.style.fillOpacity = '1';
    const TL = BACK + 420, kf = [{ opacity: 0 }, { opacity: 0, offset: (Q + D - 120) / TL }, { opacity: 1, offset: (Q + D + 60) / TL }, { opacity: 1, offset: (BACK + 120) / TL }, { opacity: 0 }];
    run(p.lineSvg, kf, { duration: TL, fill: 'both' });
    run(p.dimSvg, kf, { duration: TL, fill: 'both' });
    setTimeout(back, TOTc - 200);
    await run(p.wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: TOTc - 120, easing: 'ease', fill: 'both' }).finished.catch(() => {});
  }

  // ---------- abrir: o contorno vira janela ----------
  let anims = [];
  const stopAnims = () => { anims.forEach((a) => { try { a.cancel(); } catch (e) { /* já acabou */ } }); anims = []; };
  async function open(id, trigger, ev) {
    if (state || !stop.classList.contains('is-on')) return;
    if (ev && ev.preventDefault) ev.preventDefault();
    const L = LUGARES[id];
    if (!L) return;
    tour.stopAuto();
    tour.hold(onIntent);
    hot(null, false);
    state = { id, i: 0, trigger: trigger || triggers.find((b) => b.dataset.place === id && b.offsetParent) || null };
    if (state.trigger) state.trigger.classList.add('is-picked');
    await avifOK;
    fill(id);
    // a primeira imagem (e, no celular, a vista larga) prontas antes de abrir (no máximo 1,2 s)
    const usePan = isM() && !reduce;
    const waits = [preload(firstURL(id))];
    if (usePan) waits.push(preload(panURL()));
    await Promise.race([Promise.all(waits), new Promise((r) => setTimeout(r, 1200))]);
    if (!state) return;
    const panOK = usePan && okURL.has(panURL());
    const m0 = L.media[0];
    imgs.forEach((im) => { im.style.transition = 'none'; im.style.opacity = '0'; });
    front = 0; vidOn = false; vid.pause(); vid.style.opacity = '0';
    imgs[0].dataset.src = firstURL(id); imgs[0].src = firstURL(id); imgs[0].alt = m0.alt; setPos(imgs[0], m0); imgs[0].style.opacity = '1';
    [...T.thumbs.children].forEach((b, k) => b.setAttribute('aria-pressed', k === 0 ? 'true' : 'false'));
    T.cap.textContent = `${m0.alt} · Perspectiva ilustrativa`;
    dlg.hidden = false;
    root.classList.add('lugar-on');
    stop.classList.add('is-away');
    const W = stage.clientWidth, H = stage.clientHeight;
    const P = shapeOf(id, state.trigger), c = centroid(P), s = coverScale(P, c, W, H);
    Object.assign(state, { P, c, s });
    stopAnims();
    if (reduce) {
      win.style.clipPath = 'none';
      anims.push(dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'both' }));
    } else if (panOK) {
      openPan(id, W, H);
    } else {
      const D = 950;
      media.style.transformOrigin = `${c[0]}px ${c[1]}px`;
      anims.push(media.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }], { duration: D + 200, easing: EASE, fill: 'forwards' }));
      anims.push(dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D * 0.6, easing: 'ease', fill: 'forwards' }));
      anims.push(win.animate([{ clipPath: poly(P) }, { clipPath: poly(scaled(P, c, s)) }], { duration: D, easing: EASE, fill: 'forwards' }));
      if (isM()) {
        const S = fillScale();
        box.style.transformOrigin = '50% 0';
        anims.push(box.animate([{ transform: `scale(${S})` }, { transform: `scale(${S})`, offset: 0.32, easing: 'cubic-bezier(.3, 0, .15, 1)' }, { transform: 'scale(1)' }],
          { duration: 1500, fill: 'forwards' }));
      } else {
        anims.push(box.animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 1700, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'forwards' }));
      }
      rim.setAttribute('viewBox', `0 0 ${W} ${H}`);
      rimPath.setAttribute('d', 'M' + P.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
      rimPath.style.transformOrigin = `${c[0]}px ${c[1]}px`;
      anims.push(rimPath.animate([{ transform: 'scale(1)', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: `scale(${s})`, opacity: 0 }], { duration: D, easing: EASE, fill: 'forwards' }));
      anims.push(panel.animate([{ opacity: 0, transform: isM() ? 'translateY(100%)' : 'translateX(28px)' }, { opacity: 1, transform: 'none' }],
        { duration: 560, delay: D * 0.5, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' }));
      anims.push(mapFig.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: D * 0.75, easing: 'ease', fill: 'both' }));
    }
    T.title.focus({ preventScroll: true });
  }

  // ---------- fechar: a janela volta para a forma do lugar ----------
  async function shut(instant) {
    if (!state || state.closing) return;
    const st = state;
    st.closing = true;
    vid.pause();
    const done = () => {
      stopAnims();
      media.style.transform = ''; media.style.transformOrigin = '';
      win.style.clipPath = '';
      panel.style.transform = ''; panel.style.transition = '';
      box.style.transform = ''; box.style.transition = ''; box.style.transformOrigin = '';
      // o que as animações do celular deixaram gravado no estilo
      win.style.opacity = ''; dim.style.opacity = ''; panel.style.opacity = ''; rimPath.style.opacity = ''; rimPath.style.transform = '';
      if (pan) {
        pan.wrap.style.transform = ''; pan.wrap.style.opacity = ''; pan.dimSvg.style.opacity = ''; pan.lineSvg.style.opacity = '';
        for (const n of [pan.halo, pan.line]) { n.style.strokeDashoffset = ''; n.style.fillOpacity = ''; }
      }
      if (st.trigger) st.trigger.classList.remove('is-picked');
      dlg.hidden = true;
      root.classList.remove('lugar-on');
      stop.classList.remove('is-away');
      tour.hold(null);
      state = null;
      hot(null, false);
      const back = st.back || st.trigger;
      if (!instant && back && back.offsetParent) back.focus({ preventScroll: true });
    };
    if (instant || reduce) {
      if (!instant) await dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }).finished.catch(() => {});
      done();
      return;
    }
    // a janela fecha na forma do lugar que está aberto agora (pode ter mudado pelas setas)
    const W = stage.clientWidth, H = stage.clientHeight;
    const trig = st.trigger && st.trigger.dataset.place === st.id ? st.trigger : triggers.find((b) => b.dataset.place === st.id && b.offsetParent) || null;
    st.back = trig || st.trigger;
    if (st.pan && pan && isM()) {
      await shutPan(st, W, H);
      done();
      return;
    }
    const P = shapeOf(st.id, trig);
    const c = centroid(P), s = coverScale(P, c, W, H);
    stopAnims();
    media.style.transformOrigin = `${c[0]}px ${c[1]}px`;
    const D = 760;
    rim.setAttribute('viewBox', `0 0 ${W} ${H}`);
    rimPath.setAttribute('d', 'M' + P.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
    rimPath.style.transformOrigin = `${c[0]}px ${c[1]}px`;
    const a = [
      panel.animate([{ opacity: 0, transform: isM() ? 'translateY(100%)' : 'translateX(28px)' }], { duration: 260, easing: 'ease-in', fill: 'both' }),
      mapFig.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }),
      win.animate([{ clipPath: poly(scaled(P, c, s)) }, { clipPath: poly(P) }], { duration: D, delay: 120, easing: EASE, fill: 'both' }),
      isM() ? box.animate([{ transform: `scale(${fillScale()})` }], { duration: 420, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' })
        : box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: D, delay: 120, easing: EASE, fill: 'both' }),
      media.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: D + 120, delay: 60, easing: EASE, fill: 'both' }),
      dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D, delay: 200, easing: 'ease', fill: 'both' }),
      rimPath.animate([{ transform: `scale(${s})`, opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: 'scale(1)', opacity: 0.9 }, ], { duration: D, delay: 120, easing: EASE, fill: 'both' }),
    ];
    anims = a;
    // as etiquetas e o título voltam enquanto a janela termina de fechar
    setTimeout(() => {
      if (st.trigger) st.trigger.classList.remove('is-picked');
      stop.classList.add('is-return'); stop.classList.remove('is-away');
      setTimeout(() => stop.classList.remove('is-return'), 700);
    }, D * 0.7);
    await a[2].finished.catch(() => {});
    await new Promise((r) => setTimeout(r, 90));
    done();
  }

  // rolar (rodinha ou deslizar na imagem) volta ao passeio; com o foco dentro da ficha, as setas do teclado não fecham
  function onIntent(dir, kind) {
    if (kind === 'key' && dlg.contains(document.activeElement)) return;
    shut(false);
  }

  // ---------- teclado e gestos dentro da ficha ----------
  dlg.addEventListener('keydown', (e) => {
    if (!state) return;
    if (e.key === 'Escape') { e.preventDefault(); shut(false); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const n = LUGARES[state.id].media.length;
      e.preventDefault();
      show((state.i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n);
      return;
    }
    if (e.key === 'Tab') {
      // o foco fica dentro da ficha
      const f = [...dlg.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === T.title)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // celular: deslizar para o lado na imagem troca a foto; puxar a folha para baixo fecha
  let sx = null, sy = null;
  win.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  win.addEventListener('pointerup', (e) => {
    if (!state || sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = sy = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const n = LUGARES[state.id].media.length;
      show((state.i + (dx < 0 ? 1 : n - 1)) % n);
    }
  });
  const grip = dlg.querySelector('.lugar__grip');
  let gy = null, gdy = 0, gS = 1, gRoom = 1;
  grip.addEventListener('pointerdown', (e) => {
    if (!state || state.closing) return;
    gy = e.clientY; gdy = 0; grip.setPointerCapture(e.pointerId);
    [panel, box].forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
    anims = anims.filter((a) => a.effect && a.effect.target !== panel && a.effect.target !== box);
    gS = fillScale(); gRoom = Math.max(1, win.clientHeight - panel.offsetTop);
    panel.style.transition = 'none'; box.style.transition = 'none'; box.style.transformOrigin = '50% 0';
  });
  grip.addEventListener('pointermove', (e) => {
    if (gy === null) return;
    gdy = Math.max(0, e.clientY - gy);
    panel.style.transform = `translateY(${gdy}px)`;
    box.style.transform = `scale(${(1 + (gS - 1) * Math.min(1, gdy / gRoom)).toFixed(4)})`;
  });
  const gripEnd = () => {
    if (gy === null) return;
    gy = null;
    if (gdy > 90) { shut(false); return; }
    panel.style.transition = box.style.transition = 'transform .3s cubic-bezier(.16, 1, .3, 1)';
    panel.style.transform = box.style.transform = '';
  };
  grip.addEventListener('pointerup', gripEnd);
  grip.addEventListener('pointercancel', gripEnd);

  return { open, close: () => shut(false), isOpen: () => !!state };
}
