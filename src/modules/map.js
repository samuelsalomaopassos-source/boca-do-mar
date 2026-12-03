// A escolha do lote, no fim do passeio B.
// O mapa oficial aparece por cima do voo já em perspectiva (alinhado ao render), gira até ficar
// de frente, os 573 lotes se desenham como uma onda que vem da praia e o painel entra.
// Depois é só clicar: na quadra (aproxima sozinho) e no lote (abre a ficha). Nada de arrastar.

const MAP_W = 5458, MAP_H = 4426;
const BOX_W = 2048, K = BOX_W / MAP_W, BOX_H = Math.round(MAP_H * K);
// mapa -> quadro do voo (1920 x 1080), por 3 rotatórias e a piscina do lazer
const HA = [[0.424411826, 0.1625756014, -324.1683561], [-0.2251041658, 0.2073729484, 581.0750198], [0.0001130987356, -0.0001034290735, 1]];
const ROI = { x0: 650, y0: 430, x1: 4320, y1: 3860 }; // condomínio + lazer + praia
const PIVOT = [1910, 1870]; // rotatória do meio
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- matrizes 3x3 ----------
const mul = (A, B) => A.map((r, i) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
function inv(m) {
  const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
const norm = (m) => m.map((r) => r.map((v) => v / m[2][2]));
function ap(H, p) { const w = H[2][0] * p[0] + H[2][1] * p[1] + H[2][2]; return [(H[0][0] * p[0] + H[0][1] * p[1] + H[0][2]) / w, (H[1][0] * p[0] + H[1][1] * p[1] + H[1][2]) / w]; }
function simAt(H, c) {
  const d = 20;
  const px = ap(H, [c[0] + d, c[1]]), mx = ap(H, [c[0] - d, c[1]]), py = ap(H, [c[0], c[1] + d]), my = ap(H, [c[0], c[1] - d]);
  const j00 = (px[0] - mx[0]) / (2 * d), j01 = (py[0] - my[0]) / (2 * d), j10 = (px[1] - mx[1]) / (2 * d), j11 = (py[1] - my[1]) / (2 * d);
  return { th: Math.atan2(j10 - j01, j00 + j11), sg: Math.sqrt(Math.abs(j00 * j11 - j01 * j10)), q: ap(H, c) };
}
function S(th, sg, q, c) {
  const a = Math.cos(th) * sg, b = Math.sin(th) * sg;
  return [[a, -b, q[0] - (a * c[0] - b * c[1])], [b, a, q[1] - (b * c[0] + a * c[1])], [0, 0, 1]];
}
// de uma homografia (mapa alinhado ao render) para uma semelhança (mapa de frente)
function blend(A, F, s) {
  if (s <= 0) return A;
  if (s >= 1) return F;
  const sa = simAt(A, PIVOT), sf = simAt(F, PIVOT);
  const Pa = norm(mul(inv(S(sa.th, sa.sg, sa.q, PIVOT)), A));
  const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const P = Pa.map((r, i) => r.map((v, j) => lerp(v, I[i][j], s)));
  let dth = sf.th - sa.th;
  while (dth > Math.PI) dth -= 2 * Math.PI;
  while (dth < -Math.PI) dth += 2 * Math.PI;
  const Sm = S(sa.th + dth * s, Math.exp(lerp(Math.log(sa.sg), Math.log(sf.sg), s)), [lerp(sa.q[0], sf.q[0], s), lerp(sa.q[1], sf.q[1], s)], PIVOT);
  return mul(Sm, P);
}
function css3d(H) {
  const M = norm(mul(H, [[1 / K, 0, 0], [0, 1 / K, 0], [0, 0, 1]]));
  const f = (v) => +v.toFixed(8);
  return `matrix3d(${f(M[0][0])},${f(M[1][0])},0,${f(M[2][0])},${f(M[0][1])},${f(M[1][1])},0,${f(M[2][1])},0,0,1,0,${f(M[0][2])},${f(M[1][2])},0,1)`;
}
function css2d(H) {
  const M = mul(H, [[1 / K, 0, 0], [0, 1 / K, 0], [0, 0, 1]]);
  const f = (v) => +v.toFixed(6);
  return `matrix(${f(M[0][0])},${f(M[1][0])},${f(M[0][1])},${f(M[1][1])},${f(M[0][2])},${f(M[1][2])})`;
}
const fit = (r, rect, pad = 0) => {
  const w = r.x1 - r.x0, h = r.y1 - r.y0;
  const s = Math.min((rect.w - pad * 2) / w, (rect.h - pad * 2) / h);
  const tx = rect.x + (rect.w - w * s) / 2 - r.x0 * s, ty = rect.y + (rect.h - h * s) / 2 - r.y0 * s;
  return [[s, 0, tx], [0, s, ty], [0, 0, 1]];
};

export async function initMap({ lead, lenis }) {
  const root = document.getElementById('escolha');
  const pan = document.getElementById('mapa-pan');
  const img = document.getElementById('mapa-img');
  const svg = document.getElementById('mapa-svg');
  const tip = document.getElementById('mapa-tip');
  const card = document.getElementById('lote-card');
  const empty = document.getElementById('lote-empty');
  const back = root.querySelector('[data-action="todas"]');
  const title = root.querySelector('.esc__title');
  const hint = root.querySelector('.esc__hint');
  const count = root.querySelector('.esc__count');
  const panel = root.querySelector('.esc__panel');

  let lots = [];
  try {
    lots = await (await fetch('data/lotes.json')).json();
  } catch (e) { if (count) count.textContent = 'Não foi possível carregar os lotes.'; return null; }

  const NS = 'http://www.w3.org/2000/svg';
  const byId = new Map();
  const quadras = {};
  let minX = Infinity, maxX = -Infinity;
  lots.forEach((l) => { minX = Math.min(minX, l.c[0]); maxX = Math.max(maxX, l.c[0]); });
  lots.forEach((l) => {
    const q = quadras[l.q] || (quadras[l.q] = { q: l.q, lots: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, n: 0, amin: Infinity, amax: 0, mar: false });
    q.lots.push(l);
    l.p.forEach(([x, y]) => { q.x0 = Math.min(q.x0, x); q.y0 = Math.min(q.y0, y); q.x1 = Math.max(q.x1, x); q.y1 = Math.max(q.y1, y); });
    if (!l.comercial) { q.n++; q.amin = Math.min(q.amin, l.area); q.amax = Math.max(q.amax, l.area); }
    if (l.frenteMar) q.mar = true;
    byId.set(l.id, l);
  });
  const residential = lots.filter((l) => !l.comercial).length;
  // a onda: os lotes aparecem da praia (leste) para o lado de dentro
  const frag = document.createDocumentFragment();
  Object.values(quadras).sort((a, b) => a.q.localeCompare(b.q)).forEach((Q) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'quadra');
    g.dataset.q = Q.q;
    Q.lots.forEach((l) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + l.p.map((c) => c.join(' ')).join('L') + 'Z');
      p.setAttribute('pathLength', '1');
      p.setAttribute('class', 'lot' + (l.comercial ? ' is-com' : ''));
      p.style.setProperty('--d', (0.62 * (maxX - l.c[0]) / (maxX - minX)).toFixed(3));
      p.dataset.id = l.id;
      g.appendChild(p);
      l.el = p;
    });
    const cx = Q.lots.reduce((a, l) => a + l.c[0], 0) / Q.lots.length, cy = Q.lots.reduce((a, l) => a + l.c[1], 0) / Q.lots.length;
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', cx.toFixed(0)); t.setAttribute('y', cy.toFixed(0));
    t.setAttribute('class', 'quadra__lbl');
    t.style.setProperty('--d', (0.62 * (maxX - cx) / (maxX - minX) + 0.3).toFixed(3));
    t.textContent = Q.q;
    g.appendChild(t);
    Q.g = g; Q.cx = cx; Q.cy = cy;
    frag.appendChild(g);
  });
  svg.appendChild(frag);

  // botões das quadras no painel (chega por teclado e por toque, sem precisar acertar no mapa)
  const qWrap = root.querySelector('.esc__quadras');
  Object.keys(quadras).sort().forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qbtn'; b.textContent = q; b.dataset.q = q;
    b.setAttribute('aria-label', `Quadra ${q}, ${quadras[q].n} lotes`);
    b.addEventListener('click', () => focusQuadra(q));
    qWrap.appendChild(b);
  });

  // ---------- geometria da tela ----------
  let W = 0, H = 0, mobile = false, rect = null, Ffit = null, Fwide = null, titleBox = null;
  const panelW = () => (mobile ? 0 : panel.getBoundingClientRect().width);
  function layout(apply = true) {
    W = root.clientWidth; H = root.clientHeight;
    mobile = W < 900;
    root.classList.toggle('is-mobile', mobile);
    const head = root.querySelector('.esc__head').getBoundingClientRect();
    const top = head.height + (mobile ? 18 : 28);
    if (mobile) {
      const sheet = panel.getBoundingClientRect().height;
      rect = { x: 8, y: top, w: W - 16, h: Math.max(160, H - top - sheet - 8) };
    } else {
      const m = Math.max(16, Math.min(32, W * 0.024));
      const y0 = head.bottom - root.getBoundingClientRect().top + 6;
      rect = { x: m, y: y0, w: W - panelW() - m * 3, h: H - y0 - m };
    }
    Ffit = fit(ROI, rect, mobile ? 4 : 12);
    // antes do painel entrar, o mapa fica centralizado na tela inteira
    const top0 = rect.y;
    Fwide = fit(ROI, { x: 8, y: top0, w: W - 16, h: H - top0 - 8 }, mobile ? 4 : 24);
    if (state.view !== 'quadra') hint.textContent = mobile ? 'Toque numa quadra para ver os lotes.' : 'Clique numa quadra para ver os lotes.';
    // título: posição final (no canto) e de onde ele sai (centro da tela, maior)
    title.style.transform = 'none';
    const r = title.getBoundingClientRect(), rr = root.getBoundingClientRect();
    titleBox = { x: r.left - rr.left, y: r.top - rr.top, w: r.width, h: r.height };
    lastT = -1;
    if (apply && state.view !== 'fx') applyView(false);
  }

  // cobertura do quadro do voo na tela (o mesmo "cover" do canvas), com o avanço lento da câmera
  function coverOf(ps) {
    const m = W / H < 0.9;
    const iw = m ? 608 : 1920, ih = 1080, cropX = m ? 656 : 0;
    const s = Math.max(W / iw, H / ih);
    const ox = (W - iw * s) / 2, oy = (H - ih * s) / 2;
    const C = [[s, 0, ox - cropX * s], [0, s, oy], [0, 0, 1]];
    const P = [[ps, 0, (1 - ps) * W / 2], [0, ps, (1 - ps) * H / 2], [0, 0, 1]];
    return mul(P, C);
  }

  // ---------- estado ----------
  const state = { view: 'fx', q: null, lot: null, M: null };
  let lastT = -1, hiLoaded = false;

  function setMatrix(M, animate) {
    state.M = M;
    pan.style.transition = animate ? 'transform .9s cubic-bezier(.2,.7,.1,1)' : 'none';
    pan.style.transform = css2d(M);
    const sc = M[0][0];
    if (!hiLoaded && sc > 0.5) {
      hiLoaded = true;
      const pre = new Image();
      pre.onload = () => { img.src = img.dataset.hi; };
      pre.src = img.dataset.hi;
    }
    // o traço dos lotes fica fino em qualquer aproximação
    svg.style.setProperty('--sw', (1.4 / (sc * 1)).toFixed(2));
  }
  function quadraMatrix(q) {
    const Q = quadras[q];
    const mw = (Q.x1 - Q.x0) * 0.2, mh = (Q.y1 - Q.y0) * 0.2;
    return fit({ x0: Q.x0 - mw, y0: Q.y0 - mh, x1: Q.x1 + mw, y1: Q.y1 + mh }, rect, mobile ? 8 : 24);
  }
  function applyView(animate = true) {
    if (state.view === 'quadra' && state.q) setMatrix(quadraMatrix(state.q), animate);
    else setMatrix(Ffit, animate);
  }

  // ---------- a montagem, presa à rolagem ----------
  // t: 0 a 1 ao longo do trecho final do passeio B (negativo = fora do trecho)
  function frame(t, ps) {
    if (!W) layout();
    if (t < 0) {
      if (lastT !== -2) { root.style.visibility = 'hidden'; root.classList.remove('is-live'); document.documentElement.classList.remove('esc-live'); lastT = -2; }
      return;
    }
    if (Math.abs(t - lastT) < 0.0004) return;
    lastT = t;
    root.style.visibility = 'visible';
    const live = t >= 0.74;
    root.classList.toggle('is-live', live);
    document.documentElement.classList.toggle('esc-live', live && mobile);
    root.setAttribute('aria-hidden', live ? 'false' : 'true');
    // 1. o mapa aparece sobre o render, alinhado; 2. gira e fica de frente, encaixado na tela
    const fade = smooth(0.0, 0.1, t);
    const s = easeInOut(clamp((t - 0.14) / 0.28));
    pan.style.opacity = fade.toFixed(3);
    root.style.setProperty('--feather', (1 - smooth(0.2, 0.42, t)).toFixed(3));
    if (!live) {
      if (state.view !== 'fx') { resetInteraction(); state.view = 'fx'; }
      const A = mul(coverOf(ps), HA);
      const pa0 = easeInOut(clamp((t - 0.6) / 0.14));
      const Ft = Fwide.map((r, i) => r.map((v, j) => lerp(v, Ffit[i][j], pa0)));
      const M = blend(A, Ft, s);
      state.M = M;
      pan.style.transition = 'none';
      pan.style.transform = s >= 1 ? css2d(M) : css3d(M);
      svg.style.setProperty('--sw', (1.4 / M[0][0]).toFixed(2));
    } else if (state.view === 'fx') {
      state.view = 'overview';
      applyView(false);
    }
    // 3. os lotes se desenham como uma onda que vem do mar
    const p = clamp((t - 0.44) / 0.24);
    svg.style.setProperty('--p', p.toFixed(4));
    svg.classList.toggle('is-built', p >= 1);
    // 4. o título nasce no centro e vai para o canto; o painel entra
    const ta = smooth(0.3, 0.42, t), tm = easeInOut(clamp((t - 0.52) / 0.14));
    if (titleBox) {
      const s0 = mobile ? 1.35 : 2.1;
      const dx = (W - titleBox.w * s0) / 2 - titleBox.x, dy = (H - titleBox.h * s0) / 2 - titleBox.y;
      title.style.transform = `translate(${(dx * (1 - tm)).toFixed(1)}px, ${(dy * (1 - tm)).toFixed(1)}px) scale(${lerp(s0, 1, tm).toFixed(4)})`;
      title.style.opacity = ta.toFixed(3);
    }
    const pa = easeInOut(clamp((t - 0.6) / 0.14));
    root.style.setProperty('--panel', pa.toFixed(4));
    hint.style.opacity = smooth(0.66, 0.74, t).toFixed(3);
  }

  // ---------- clique e toque ----------
  function resetInteraction() {
    svg.querySelectorAll('.quadra.is-hover').forEach((g) => g.classList.remove('is-hover'));
    tip.classList.remove('is-on');
    state.q = null;
    root.classList.remove('is-quadra');
    back.hidden = true;
  }
  function focusQuadra(q) {
    if (!quadras[q]) return;
    state.view = 'quadra'; state.q = q;
    root.classList.add('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.toggle('is-on', b.dataset.q === q));
    svg.querySelectorAll('.quadra').forEach((g) => g.classList.toggle('is-cur', g.dataset.q === q));
    back.hidden = false;
    hint.textContent = mobile ? 'Toque num lote para ver a ficha.' : 'Clique num lote para ver a ficha.';
    layout(false);
    applyView(true);
  }
  function overview() {
    state.view = 'overview'; state.q = null;
    root.classList.remove('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.remove('is-on'));
    svg.querySelectorAll('.quadra.is-cur').forEach((g) => g.classList.remove('is-cur'));
    back.hidden = true;
    hint.textContent = mobile ? 'Toque numa quadra para ver os lotes.' : 'Clique numa quadra para ver os lotes.';
    layout(false);
    applyView(true);
  }
  back.addEventListener('click', overview);

  const lotOf = (el) => (el && el.classList && el.classList.contains('lot') ? byId.get(el.dataset.id) : null);
  let down = null;
  svg.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: e.target }; });
  svg.addEventListener('pointerup', (e) => {
    if (!down || !root.classList.contains('is-live')) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const l = lotOf(down.t);
    down = null;
    if (moved > 10 || !l) return;
    if (state.view !== 'quadra') { focusQuadra(l.q); return; }
    if (l.comercial) { showTip(e, `Quadra ${l.q} · lote comercial`); return; }
    select(l);
  });
  function showTip(e, text) {
    const r = root.getBoundingClientRect();
    tip.textContent = text;
    tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
    tip.classList.add('is-on');
  }
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !root.classList.contains('is-live')) return;
    const l = lotOf(e.target);
    svg.querySelectorAll('.quadra.is-hover').forEach((g) => { if (!l || g.dataset.q !== l.q) g.classList.remove('is-hover'); });
    if (!l) { tip.classList.remove('is-on'); return; }
    if (state.view !== 'quadra') {
      const Q = quadras[l.q];
      Q.g.classList.add('is-hover');
      showTip(e, `Quadra ${l.q} · ${Q.n} lotes · ${fmt0.format(Q.amin)} a ${fmt0.format(Q.amax)} m²${Q.mar ? ' · beira-mar' : ''}`);
    } else {
      showTip(e, l.comercial ? `Quadra ${l.q} · lote comercial` : `Quadra ${l.q} · Lote ${l.n} · ${fmt.format(l.area)} m²`);
    }
  });
  svg.addEventListener('pointerleave', () => { tip.classList.remove('is-on'); svg.querySelectorAll('.quadra.is-hover').forEach((g) => g.classList.remove('is-hover')); });

  // ---------- filtros ----------
  const chips = [...root.querySelectorAll('.chip[data-filter]')];
  const tests = {
    todos: () => true,
    mar: (l) => l.frenteMar && !l.comercial,
    p: (l) => !l.comercial && l.area <= 250,
    m: (l) => !l.comercial && l.area > 250 && l.area <= 400,
    g: (l) => !l.comercial && l.area > 400,
  };
  function setFilter(key) {
    chips.forEach((c) => { const on = c.dataset.filter === key; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    if (key === 'todos') {
      svg.classList.remove('is-filtered');
      lots.forEach((l) => l.el.classList.remove('is-match'));
      count.textContent = `${residential} lotes em 19 quadras`;
      return;
    }
    let n = 0;
    lots.forEach((l) => { const m = tests[key](l); l.el.classList.toggle('is-match', m); if (m) n++; });
    svg.classList.add('is-filtered');
    count.textContent = `${n} ${n === 1 ? 'lote' : 'lotes'} neste filtro`;
  }
  chips.forEach((c) => c.addEventListener('click', () => setFilter(c.dataset.filter)));
  setFilter('todos');

  // ---------- busca ----------
  const selQ = document.getElementById('busca-q');
  const inN = document.getElementById('busca-n');
  Object.keys(quadras).sort().forEach((q) => { const o = document.createElement('option'); o.value = q; o.textContent = q; selQ.appendChild(o); });
  const maxN = (q) => Math.max(...quadras[q].lots.map((l) => +l.n));
  selQ.addEventListener('change', () => { inN.max = String(maxN(selQ.value)); });
  inN.max = String(maxN(selQ.value));
  document.getElementById('busca').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = String(parseInt(inN.value, 10) || 0).padStart(2, '0');
    const l = byId.get(`${selQ.value}-${n}`);
    if (!l) { count.textContent = `A quadra ${selQ.value} vai do lote 01 ao ${String(maxN(selQ.value)).padStart(2, '0')}.`; inN.focus(); return; }
    if (state.view !== 'quadra' || state.q !== l.q) focusQuadra(l.q);
    select(l);
  });

  // ---------- ficha do lote ----------
  const $ = (id) => document.getElementById(id);
  function select(l) {
    if (!l) return;
    if (state.lot) state.lot.el.classList.remove('is-sel');
    state.lot = l;
    l.el.classList.add('is-sel');
    l.el.parentNode.appendChild(l.el);
    $('lote-q').textContent = `Quadra ${l.q} · Lote ${l.n}`;
    $('lote-area').textContent = fmt.format(l.area);
    $('lote-med').textContent = `aprox. ${fmt1.format(l.w)} × ${fmt1.format(l.l)} m`;
    $('lote-st').textContent = l.comercial ? 'Lote comercial' : 'Disponível';
    $('lote-onde').textContent = `${l.q}${l.frenteMar ? ', na beira-mar' : ''} · ${quadras[l.q].n} lotes`;
    empty.hidden = true; card.hidden = false;
    root.classList.add('has-lot');
    if (mobile) requestAnimationFrame(() => { layout(false); applyView(true); });
  }
  card.querySelector('[data-action="fechar"]').addEventListener('click', () => {
    if (state.lot) state.lot.el.classList.remove('is-sel');
    state.lot = null; card.hidden = true; empty.hidden = false;
    root.classList.remove('has-lot');
    if (mobile) requestAnimationFrame(() => { layout(false); applyView(true); });
  });
  card.querySelector('[data-action="quero"]').addEventListener('click', () => {
    if (state.lot) lead.open({ lot: state.lot });
  });

  new ResizeObserver(() => layout()).observe(root);
  layout();
  return {
    frame,
    lots,
    select: (id) => { const l = byId.get(id); if (l) { focusQuadra(l.q); select(l); } },
  };
}
