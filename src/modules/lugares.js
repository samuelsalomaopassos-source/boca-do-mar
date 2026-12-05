// Lugares da parada 04 (O lazer): ao passar o mouse, a área se contorna na imagem, como na planta; ao clicar, o próprio
// contorno se abre como uma janela para o lugar (as imagens do cliente) e a ficha aparece ao lado. No celular, as piscinas e
// as quadras ficam fora do recorte da cena: entram atalhos embaixo e a ficha sobe por baixo, como a do lote.
// Contornos em pixels do quadro 4K da parada (3840 x 2160); o celular mostra a faixa x 1312..2527 (bdm/compo/lugares_areas.json).

import { avifOK } from './tour.js';

const BASE = 'media/lugares/';
const MX0 = 1312, MW = 1215;   // recorte do celular dentro do quadro 4K
const NS = 'http://www.w3.org/2000/svg';
const SRC = ['av1', 'video/mp4; codecs="av01.0.08M.08"'], SRC2 = ['hevc', 'video/mp4; codecs="hvc1.1.6.L120.90"'], SRC3 = ['h264', 'video/mp4; codecs="avc1.640028"'];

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
    title: 'Piscinas e prainha', num: '2', numText: 'piscinas e uma prainha',
    line: 'A prainha desce para a água como uma praia, com a piscina adulto e a infantil no mesmo conjunto.',
    facts: [['Piscinas', 'adulto e infantil'], ['Prainha', 'entrada rasa, como na praia'], ['Em volta', 'espreguiçadeiras, guarda-sóis e coqueiros']],
    media: [
      { kind: 'img', alt: 'A prainha: a areia desce até a água', pos: '42% 62%', posM: '66% 72%' },
      { kind: 'vid', alt: 'A piscina adulto, com guarda-sóis e coqueiros', pos: '45% 55%', posM: '52% 60%' },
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
  const loaded = new Map();
  function preload(url) {
    if (!loaded.has(url)) {
      loaded.set(url, new Promise((res) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(true)); i.onerror = () => res(false); i.src = url; }));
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
    if (on && !wasOn) setTimeout(() => { if (stop.classList.contains('is-on')) ORDER.forEach((id) => preload(firstURL(id))); }, 1800);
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
      vid.replaceChildren(...[SRC, SRC2, SRC3].map(([c, type]) => { const s = el('source'); s.src = `${BASE}${id}-${n}-${v}.${c}.mp4`; s.type = type; return s; }));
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
    await avifOK;
    fill(id);
    // a primeira imagem pronta antes da janela abrir (no máximo 1,2 s)
    await Promise.race([preload(firstURL(id)), new Promise((r) => setTimeout(r, 1200))]);
    if (!state) return;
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
