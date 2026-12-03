// O mapa dos lotes: 573 polígonos (571 residenciais + 2 comerciais) desenhados por
// cima do mapa oficial. Arrastar, aproximar, filtrar e escolher.

const MAP_W = 5458, MAP_H = 4426;
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export async function initMap({ lead, lenis }) {
  const view = document.getElementById('mapa-view');
  const pan = document.getElementById('mapa-pan');
  const img = document.getElementById('mapa-img');
  const svg = document.getElementById('mapa-svg');
  const tip = document.getElementById('mapa-tip');
  const card = document.getElementById('lote-card');
  const empty = document.getElementById('lote-empty');
  const tools = document.querySelector('.mapa__tools');

  const count = document.createElement('p');
  count.className = 'mapa__count';
  count.setAttribute('aria-live', 'polite');
  tools.insertBefore(count, tools.querySelector('.busca'));

  let lots = [];
  try {
    lots = await (await fetch('data/lotes.json')).json();
  } catch (e) { count.textContent = 'Não foi possível carregar os lotes.'; return; }

  const byId = new Map();
  const perQ = {};
  const NS = 'http://www.w3.org/2000/svg';
  const frag = document.createDocumentFragment();
  lots.forEach((l) => {
    perQ[l.q] = (perQ[l.q] || 0) + (l.comercial ? 0 : 1);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M' + l.p.map((c) => c.join(' ')).join('L') + 'Z');
    p.setAttribute('class', 'lot' + (l.comercial ? ' is-com' : ''));
    p.dataset.id = l.id;
    frag.appendChild(p);
    l.el = p;
    byId.set(l.id, l);
  });
  svg.appendChild(frag);

  // ----- pan / zoom -----
  let s = 1, x = 0, y = 0, baseW = 0, baseH = 0, vw = 0, vh = 0, hi = false, active = false;
  const MAX = 9;
  function layout() {
    const r = view.getBoundingClientRect();
    vw = r.width; vh = r.height;
    const fit = Math.min(vw / MAP_W, vh / MAP_H);
    baseW = MAP_W * fit; baseH = MAP_H * fit;
    pan.style.width = `${baseW}px`; pan.style.height = `${baseH}px`;
    apply();
  }
  function clampXY() {
    const cw = baseW * s, ch = baseH * s;
    x = cw <= vw ? (vw - cw) / 2 : Math.min(0, Math.max(vw - cw, x));
    y = ch <= vh ? (vh - ch) / 2 : Math.min(0, Math.max(vh - ch, y));
  }
  function apply() {
    clampXY();
    pan.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    view.style.touchAction = s > 1.02 ? 'none' : 'pan-y';
    if (!hi && s > 1.6) { hi = true; const hiSrc = img.dataset.hi; const pre = new Image(); pre.onload = () => { img.src = hiSrc; }; pre.src = hiSrc; }
    if (s > 1.02) view.setAttribute('data-lenis-prevent', ''); else if (!active) view.removeAttribute('data-lenis-prevent');
  }
  function zoomAt(ns, px, py, animate = false) {
    ns = Math.min(MAX, Math.max(1, ns));
    // ponto do conteúdo sob o cursor fica parado
    const cx = (px - x) / s, cy = (py - y) / s;
    s = ns; x = px - cx * s; y = py - cy * s;
    pan.style.transition = animate ? 'transform .45s cubic-bezier(.2,.7,.1,1)' : 'none';
    apply();
  }
  function zoomToLot(l, scale = 4.5) {
    const fit = baseW / MAP_W;
    const [mx, my] = l.c;
    s = Math.min(MAX, scale);
    x = vw / 2 - mx * fit * s; y = vh / 2 - my * fit * s;
    pan.style.transition = 'transform .7s cubic-bezier(.2,.7,.1,1)';
    apply();
  }
  new ResizeObserver(layout).observe(view);
  layout();
  { const cover = Math.max(vw / baseW, vh / baseH); zoomAt(Math.min(window.innerWidth < 720 ? 2.2 : 1.35, cover), vw / 2, vh / 2); }

  const pointers = new Map();
  let start = null, moved = 0, downTarget = null;
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pan.style.transition = 'none';
    active = true; view.setAttribute('data-lenis-prevent', '');
    downTarget = e.target;
    moved = 0;
    if (pointers.size === 1) start = { px: e.clientX, py: e.clientY, x, y };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      start = { d: Math.hypot(a.x - b.x, a.y - b.y), s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x, y };
    }
  });
  view.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = view.getBoundingClientRect();
      if (pointers.size === 1 && start && start.px !== undefined) {
        const dx = e.clientX - start.px, dy = e.clientY - start.py;
        moved = Math.max(moved, Math.hypot(dx, dy));
        if (s > 1.02 || e.pointerType === 'mouse') { x = start.x + dx; y = start.y + dy; apply(); }
      } else if (pointers.size === 2 && start && start.d) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        moved = 99;
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        const ns = Math.min(MAX, Math.max(1, start.s * (d / start.d)));
        const cx = (start.mx - r.left - start.x) / start.s, cy = (start.my - r.top - start.y) / start.s;
        s = ns; x = mx - cx * s; y = my - cy * s; apply();
      }
    }
    // dica ao passar o mouse
    if (e.pointerType === 'mouse' && pointers.size === 0) {
      const t = e.target;
      if (t.classList && t.classList.contains('lot')) {
        const l = byId.get(t.dataset.id);
        const r = view.getBoundingClientRect();
        tip.textContent = `Quadra ${l.q} · Lote ${l.n} · ${fmt.format(l.area)} m²`;
        tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
        tip.classList.add('is-on');
      } else tip.classList.remove('is-on');
    }
  });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      if (moved < 7 && downTarget && downTarget.classList && downTarget.classList.contains('lot')) select(byId.get(downTarget.dataset.id));
      start = null;
    } else if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      start = { px: p.x, py: p.y, x, y };
    }
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('pointerleave', () => { tip.classList.remove('is-on'); if (pointers.size === 0) { active = false; if (s <= 1.02) view.removeAttribute('data-lenis-prevent'); } });
  view.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey || active)) return;
    e.preventDefault();
    const r = view.getBoundingClientRect();
    zoomAt(s * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  view.addEventListener('dblclick', (e) => { const r = view.getBoundingClientRect(); zoomAt(s * 2, e.clientX - r.left, e.clientY - r.top, true); });
  view.addEventListener('keydown', (e) => {
    const step = 60;
    if (e.key === '+' || e.key === '=') zoomAt(s * 1.5, vw / 2, vh / 2, true);
    else if (e.key === '-') zoomAt(s / 1.5, vw / 2, vh / 2, true);
    else if (e.key === 'ArrowLeft' && s > 1.02) { x += step; apply(); }
    else if (e.key === 'ArrowRight' && s > 1.02) { x -= step; apply(); }
    else if (e.key === 'ArrowUp' && s > 1.02) { y += step; apply(); }
    else if (e.key === 'ArrowDown' && s > 1.02) { y -= step; apply(); }
    else return;
    e.preventDefault();
  });
  view.querySelectorAll('[data-zoom]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const z = b.dataset.zoom;
      if (z === 'in') zoomAt(s * 1.6, vw / 2, vh / 2, true);
      if (z === 'out') zoomAt(s / 1.6, vw / 2, vh / 2, true);
      if (z === 'reset') zoomAt(1, vw / 2, vh / 2, true);
    });
  });

  // ----- filtros -----
  const chips = [...document.querySelectorAll('.chip[data-filter]')];
  const tests = {
    todos: () => true,
    mar: (l) => l.frenteMar && !l.comercial,
    p: (l) => !l.comercial && l.area <= 250,
    m: (l) => !l.comercial && l.area > 250 && l.area <= 400,
    g: (l) => !l.comercial && l.area > 400,
  };
  const residential = lots.filter((l) => !l.comercial).length;
  function setFilter(key) {
    chips.forEach((c) => { const on = c.dataset.filter === key; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    if (key === 'todos') {
      svg.classList.remove('is-filtered');
      lots.forEach((l) => l.el.classList.remove('is-match'));
      count.textContent = `${residential} lotes`;
      return;
    }
    let n = 0;
    lots.forEach((l) => { const m = tests[key](l); l.el.classList.toggle('is-match', m); if (m) n++; });
    svg.classList.add('is-filtered');
    count.textContent = `${n} ${n === 1 ? 'lote' : 'lotes'} neste filtro`;
  }
  chips.forEach((c) => c.addEventListener('click', () => setFilter(c.dataset.filter)));
  setFilter('todos');

  // ----- busca -----
  const selQ = document.getElementById('busca-q');
  const inN = document.getElementById('busca-n');
  Object.keys(perQ).sort().forEach((q) => { const o = document.createElement('option'); o.value = q; o.textContent = q; selQ.appendChild(o); });
  const maxN = (q) => Math.max(...lots.filter((l) => l.q === q).map((l) => +l.n));
  selQ.addEventListener('change', () => { inN.max = String(maxN(selQ.value)); });
  inN.max = String(maxN(selQ.value));
  document.getElementById('busca').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = String(parseInt(inN.value, 10) || 0).padStart(2, '0');
    const l = byId.get(`${selQ.value}-${n}`);
    if (!l) { count.textContent = `A quadra ${selQ.value} vai do lote 01 ao ${String(maxN(selQ.value)).padStart(2, '0')}.`; inN.focus(); return; }
    select(l, true);
  });

  // ----- cartão do lote -----
  let current = null;
  const $ = (id) => document.getElementById(id);
  function select(l, zoom = false) {
    if (!l) return;
    if (current) current.el.classList.remove('is-sel');
    current = l;
    l.el.classList.add('is-sel');
    // traz para frente
    svg.appendChild(l.el);
    $('lote-q').textContent = `Quadra ${l.q} · Lote ${l.n}`;
    $('lote-area').textContent = fmt.format(l.area);
    $('lote-med').textContent = `aprox. ${fmt1.format(l.w)} × ${fmt1.format(l.l)} m`;
    $('lote-st').textContent = l.comercial ? 'Lote comercial' : 'Disponível';
    $('lote-onde').textContent = `${l.q}${l.frenteMar ? ', na beira-mar' : ''} · ${perQ[l.q]} lotes`;
    empty.hidden = true; card.hidden = false;
    if (zoom) zoomToLot(l);
    if (window.innerWidth < 1100) {
      const r = card.getBoundingClientRect();
      if (r.top > window.innerHeight - 120) {
        const yTo = window.scrollY + r.top - window.innerHeight + Math.min(r.height + 24, window.innerHeight * 0.6);
        if (lenis) lenis.scrollTo(yTo, { duration: 0.8 }); else window.scrollTo({ top: yTo, behavior: 'smooth' });
      }
    }
  }
  card.querySelector('[data-action="fechar"]').addEventListener('click', () => {
    if (current) current.el.classList.remove('is-sel');
    current = null; card.hidden = true; empty.hidden = false;
  });
  card.querySelector('[data-action="quero"]').addEventListener('click', () => {
    if (current) lead.open({ lot: current });
  });

  return { select: (id) => select(byId.get(id), true), lots };
}
