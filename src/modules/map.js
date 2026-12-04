// A escolha do lote, no fim do passeio B, em tela cheia.
// Entrada: a câmera termina olhando reto para baixo (cena "mapa"); o mapa oficial assume no mesmo
// enquadramento, gira até o norte, os 573 lotes se desenham como uma onda que vem da praia e o painel entra.
// Depois: arrastar move, pinça ou Ctrl + rolagem aproxima, clique na quadra aproxima sozinho e clique no
// lote abre a ficha. A rolagem normal continua descendo a página.

const MAP_W = 5458, MAP_H = 4426;
const BOX_W = 2048, K = BOX_W / MAP_W;
// mapa -> quadro do voo (1920 x 1080), por 3 rotatórias e a piscina do lazer (entrada sem a cena "mapa")
const HA = [[0.424411826, 0.1625756014, -324.1683561], [-0.2251041658, 0.2073729484, 581.0750198], [0.0001130987356, -0.0001034290735, 1]];
// mapa -> último quadro da cena "mapa" (1920 x 1080): visto de cima, girado como o voo
const S_END = [[0.3623413998, 0.319000125, -561.3641731], [-0.319000125, 0.3623413998, 455.5305148], [0, 0, 1]];
const PIVOT = [1910, 1870]; // rotatória do meio
const ZMAX = 5;
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- matrizes 3x3 ----------
const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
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
// de uma transformação de partida (homografia ou semelhança) para a semelhança final, em torno do pivô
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
const asM = (v) => [[v.s, 0, v.tx], [0, v.s, v.ty], [0, 0, 1]];
const isProj = (M) => Math.abs(M[2][0]) > 1e-12 || Math.abs(M[2][1]) > 1e-12;

export async function initMap({ lead }) {
  const root = document.getElementById('escolha');
  const stage = root.querySelector('.esc__stage');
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
  const head = root.querySelector('.esc__head');

  let lots = [];
  try {
    lots = await (await fetch('data/lotes.json')).json();
  } catch (e) { if (count) count.textContent = 'Não foi possível carregar os lotes.'; return null; }

  const NS = 'http://www.w3.org/2000/svg';
  const byId = new Map();
  const quadras = {};
  let minX = Infinity, maxX = -Infinity;
  const LB = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  lots.forEach((l) => {
    minX = Math.min(minX, l.c[0]); maxX = Math.max(maxX, l.c[0]);
    l.p.forEach(([x, y]) => { LB.x0 = Math.min(LB.x0, x); LB.y0 = Math.min(LB.y0, y); LB.x1 = Math.max(LB.x1, x); LB.y1 = Math.max(LB.y1, y); });
  });
  lots.forEach((l) => {
    const q = quadras[l.q] || (quadras[l.q] = { q: l.q, lots: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, n: 0, amin: Infinity, amax: 0, mar: false });
    q.lots.push(l);
    l.p.forEach(([x, y]) => { q.x0 = Math.min(q.x0, x); q.y0 = Math.min(q.y0, y); q.x1 = Math.max(q.x1, x); q.y1 = Math.max(q.y1, y); });
    if (!l.comercial) { q.n++; q.amin = Math.min(q.amin, l.area); q.amax = Math.max(q.amax, l.area); }
    if (l.frenteMar) q.mar = true;
    byId.set(l.id, l);
  });
  const residential = lots.filter((l) => !l.comercial).length;
  const narrowOf = (l) => {
    const p = l.p, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (p.length === 4) return Math.min((d(p[0], p[1]) + d(p[2], p[3])) / 2, (d(p[1], p[2]) + d(p[3], p[0])) / 2);
    return Math.min(...p.map((q, i) => d(q, p[(i + 1) % p.length])));
  };
  Object.values(quadras).forEach((Q) => {
    const ns = Q.lots.map(narrowOf).sort((a, b) => a - b);
    Q.narrow = ns[Math.floor(ns.length / 2)];
  });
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
    Q.g = g;
    frag.appendChild(g);
  });
  svg.appendChild(frag);

  // botões das quadras no painel (teclado e toque, sem precisar acertar no mapa)
  const qWrap = root.querySelector('.esc__quadras');
  Object.keys(quadras).sort().forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qbtn'; b.textContent = q; b.dataset.q = q;
    b.setAttribute('aria-label', `Quadra ${q}, ${quadras[q].n} lotes`);
    b.addEventListener('click', () => focusQuadra(q));
    qWrap.appendChild(b);
  });

  // ---------- estado ----------
  const state = { view: 'fx', q: null, lot: null, v: null };
  let lastT = -1, lastMode = '';
  const hi = { 4096: false, full: false };

  // ---------- geometria da tela ----------
  // cov: área que o mapa cobre sempre (a tela toda; no celular, acima da folha do painel)
  // free: área livre para enquadrar os lotes (sem o título e sem o painel)
  let W = 0, H = 0, mobile = false, touch = false, cov = null, free = null, base = null, titleBox = null;
  function layout(apply = true) {
    W = root.clientWidth; H = root.clientHeight;
    mobile = W < 900;
    touch = window.matchMedia('(pointer: coarse)').matches;
    root.classList.toggle('is-mobile', mobile);
    const rr = root.getBoundingClientRect();
    const hb = head.getBoundingClientRect().bottom - rr.top;
    if (mobile) {
      const sheet = panel.getBoundingClientRect().height;
      cov = { x0: 0, y0: 0, x1: W, y1: H - sheet + 8 };
      free = { x0: 8, y0: hb + 8, x1: W - 8, y1: H - sheet - 4 };
    } else {
      const pr = panel.getBoundingClientRect();
      cov = { x0: 0, y0: 0, x1: W, y1: H };
      free = { x0: 16, y0: hb + 4, x1: Math.max(W * 0.5, pr.left - rr.left - 16), y1: H - 16 };
    }
    base = baseView();
    hint.textContent = state.view === 'quadra' ? (touch ? 'Toque num lote para ver a ficha.' : 'Clique num lote para ver a ficha.')
      : (touch ? 'Toque numa quadra. Use dois dedos para aproximar.' : 'Clique numa quadra. Arraste para mover; Ctrl + rolagem aproxima.');
    title.style.transform = 'none';
    const r = title.getBoundingClientRect();
    titleBox = { x: r.left - rr.left, y: r.top - rr.top, w: r.width, h: r.height };
    lastT = -1;
    if (apply && state.view !== 'fx') { state.v = clampView(state.v || base); applyView(false); }
  }
  const sMin = () => Math.max((cov.x1 - cov.x0) / MAP_W, (cov.y1 - cov.y0) / MAP_H);
  function clampView(v) {
    const s = clamp(v.s, sMin(), sMin() * ZMAX);
    const tx = clamp(v.tx, cov.x1 - MAP_W * s, cov.x0);
    const ty = clamp(v.ty, cov.y1 - MAP_H * s, cov.y0);
    return { s, tx, ty };
  }
  // enquadramento inicial: o mapa cobre a tela e os lotes ficam no meio da área livre
  function baseView() {
    const s = sMin();
    const fw = free.x1 - free.x0, fh = free.y1 - free.y0;
    const sl = Math.min(fw / ((LB.x1 - LB.x0) * 1.06), fh / ((LB.y1 - LB.y0) * 1.04));
    const sb = Math.max(s, Math.min(sl, s * 1.6));
    const cx = (LB.x0 + LB.x1) / 2, cy = (LB.y0 + LB.y1) / 2;
    return clampView({ s: sb, tx: (free.x0 + free.x1) / 2 - cx * sb, ty: (free.y0 + free.y1) / 2 - cy * sb });
  }
  // durante o giro, garante que o mapa cubra a tela: aproxima em torno do centro se um canto ficar de fora
  function cover(M) {
    const pts = [[cov.x0, cov.y0], [cov.x1, cov.y0], [cov.x1, cov.y1], [cov.x0, cov.y1]];
    let k = 1;
    for (let it = 0; it < 60; it++) {
      const Z = [[k, 0, (1 - k) * W / 2], [0, k, (1 - k) * H / 2], [0, 0, 1]];
      const Mz = mul(Z, M), Mi = inv(Mz);
      const ok = pts.every((p) => { const m = ap(Mi, p); return m[0] >= -1 && m[0] <= MAP_W + 1 && m[1] >= -1 && m[1] <= MAP_H + 1; });
      if (ok) return Mz;
      k *= 1.02;
    }
    return M;
  }
  // cobertura do quadro do vídeo na tela (o mesmo "cover" do canvas), com o avanço lento da câmera
  function coverOf(ps) {
    const m = W / H < 0.9;
    const iw = m ? 608 : 1920, ih = 1080, cropX = m ? 656 : 0;
    const s = Math.max(W / iw, H / ih);
    const ox = (W - iw * s) / 2, oy = (H - ih * s) / 2;
    const C = [[s, 0, ox - cropX * s], [0, s, oy], [0, 0, 1]];
    const P = [[ps, 0, (1 - ps) * W / 2], [0, ps, (1 - ps) * H / 2], [0, 0, 1]];
    return mul(P, C);
  }

  function setView(v, animate) {
    state.v = clampView(v);
    pan.style.transition = animate ? 'transform .85s cubic-bezier(.2,.7,.1,1)' : 'none';
    pan.style.transform = css2d(asM(state.v));
    const z = state.v.s / sMin();
    root.classList.toggle('is-zoomed', z > 1.9);
    stage.classList.toggle('is-pannable', z > 1.03);
    if (z > 1.03) stage.setAttribute('data-lenis-prevent', ''); else stage.removeAttribute('data-lenis-prevent');
    back.hidden = !(state.v.s > base.s * 1.03 || state.view === 'quadra');
    // imagem mais nítida conforme aproxima
    const pxPerBox = state.v.s / K;
    if (!hi[4096] && pxPerBox > 0.9) { hi[4096] = true; swap(img.dataset.hi); }
    if (!hi.full && pxPerBox > 1.7) { hi.full = true; swap(img.dataset.full); }
  }
  function swap(src) {
    if (!src) return;
    const pre = new Image();
    pre.onload = () => { img.src = src; };
    pre.src = src;
  }
  function applyView(animate = true, at) {
    if (state.view === 'quadra' && state.q) setView(quadraView(state.q, at), animate);
    else setView(state.v || base, animate);
  }
  // a quadra inteira na área livre, mas perto o bastante para acertar o lote com o dedo
  function quadraView(q, at) {
    const Q = quadras[q];
    const mw = (Q.x1 - Q.x0) * 0.22, mh = (Q.y1 - Q.y0) * 0.22;
    const x0 = Q.x0 - mw, x1 = Q.x1 + mw, y0 = Q.y0 - mh, y1 = Q.y1 + mh;
    const fitS = Math.min((free.x1 - free.x0) / (x1 - x0), (free.y1 - free.y0) / (y1 - y0));
    const s = Math.min(Math.max(fitS, (touch ? 26 : 15) / Q.narrow), sMin() * ZMAX);
    const c = at || [(x0 + x1) / 2, (y0 + y1) / 2];
    return { s, tx: (free.x0 + free.x1) / 2 - c[0] * s, ty: (free.y0 + free.y1) / 2 - c[1] * s };
  }

  // ---------- a montagem, presa à rolagem ----------
  // t: 0 a 1 ao longo do trecho final do passeio B (negativo = fora do trecho)
  // mode: 'top' (a cena "mapa" termina olhando reto para baixo) ou 'persp' (entrada sobre o voo, sem a cena)
  function frame(t, ps = 1, mode = 'persp') {
    if (!W) layout();
    if (t < 0) {
      if (lastT !== -2) { root.style.visibility = 'hidden'; root.classList.remove('is-live'); document.documentElement.classList.remove('esc-live'); lastT = -2; }
      return;
    }
    if (Math.abs(t - lastT) < 0.0004 && mode === lastMode) return;
    lastT = t; lastMode = mode;
    root.style.visibility = 'visible';
    root.classList.toggle('is-top', mode === 'top');
    root.classList.toggle('is-persp', mode === 'persp');
    const live = t >= 0.72;
    root.classList.toggle('is-live', live);
    root.setAttribute('aria-hidden', live ? 'false' : 'true');
    document.documentElement.classList.toggle('esc-live', live && mobile);
    if (!live) {
      if (state.view !== 'fx') { resetInteraction(); state.view = 'fx'; }
      let M;
      if (mode === 'top') {
        // o mapa assume exatamente o último quadro da cena e gira até o norte
        pan.style.opacity = smooth(0, 0.04, t).toFixed(3);
        const A = mul(coverOf(1), S_END);
        M = cover(blend(A, asM(base), easeInOut(clamp((t - 0.06) / 0.34))));
      } else {
        pan.style.opacity = smooth(0, 0.1, t).toFixed(3);
        const A = mul(coverOf(ps), HA);
        M = blend(A, asM(base), easeInOut(clamp((t - 0.14) / 0.28)));
        if (t > 0.42) M = cover(M);
      }
      pan.style.transition = 'none';
      const proj = isProj(M);
      pan.style.transform = proj ? css3d(M) : css2d(M);
      root.classList.toggle('is-flat', !proj);
      svg.style.setProperty('--sw', (1.4 / Math.hypot(M[0][0], M[1][0])).toFixed(2));
      root.classList.remove('is-zoomed');
    } else if (state.view === 'fx') {
      state.view = 'overview';
      pan.style.opacity = '1';
      root.classList.add('is-flat');
      setView(base, false);
    }
    // os lotes se desenham como uma onda que vem do mar
    const p = clamp((t - 0.42) / 0.22);
    svg.style.setProperty('--p', p.toFixed(4));
    svg.classList.toggle('is-built', p >= 1);
    // o título nasce no centro e vai para o canto; o painel entra
    const ta = smooth(0.28, 0.4, t), tm = easeInOut(clamp((t - 0.5) / 0.14));
    if (titleBox) {
      const s0 = mobile ? 1.35 : 2.1;
      const dx = (W - titleBox.w * s0) / 2 - titleBox.x, dy = (H - titleBox.h * s0) / 2 - titleBox.y;
      title.style.transform = `translate(${(dx * (1 - tm)).toFixed(1)}px, ${(dy * (1 - tm)).toFixed(1)}px) scale(${lerp(s0, 1, tm).toFixed(4)})`;
      title.style.opacity = ta.toFixed(3);
    }
    root.style.setProperty('--hd', tm.toFixed(3));
    root.style.setProperty('--panel', easeInOut(clamp((t - 0.58) / 0.14)).toFixed(4));
    root.style.setProperty('--ui', smooth(0.64, 0.72, t).toFixed(3));
  }

  // a camada do mapa é grande: deixa o navegador desenhá-la antes da hora, invisível, enquanto a câmera desce
  function prewarm(local) {
    if (!W) layout();
    if (local < 0.35 || lastT === -3) return;
    lastT = -3; lastMode = '';
    root.style.visibility = 'visible';
    root.classList.add('is-top', 'is-flat');
    root.classList.remove('is-persp', 'is-live');
    pan.style.transition = 'none';
    pan.style.opacity = '0.002';
    pan.style.transform = css2d(mul(coverOf(1), S_END));
    title.style.opacity = '0';
    svg.style.setProperty('--p', '0');
    ['--panel', '--ui', '--hd'].forEach((k) => root.style.setProperty(k, '0'));
  }

  // ---------- quadra e lote ----------
  function resetInteraction() {
    svg.querySelectorAll('.quadra.is-hover, .quadra.is-cur').forEach((g) => g.classList.remove('is-hover', 'is-cur'));
    root.querySelectorAll('.qbtn.is-on').forEach((b) => b.classList.remove('is-on'));
    tip.classList.remove('is-on');
    state.q = null; state.v = null;
    root.classList.remove('is-quadra');
    back.hidden = true;
  }
  function focusQuadra(q, at) {
    if (!quadras[q]) return;
    state.view = 'quadra'; state.q = q;
    root.classList.add('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.toggle('is-on', b.dataset.q === q));
    svg.querySelectorAll('.quadra').forEach((g) => g.classList.toggle('is-cur', g.dataset.q === q));
    layout(false);
    applyView(true, at);
  }
  function overview() {
    state.view = 'overview'; state.q = null;
    root.classList.remove('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.remove('is-on'));
    svg.querySelectorAll('.quadra.is-cur').forEach((g) => g.classList.remove('is-cur'));
    layout(false);
    setView(base, true);
  }
  back.addEventListener('click', overview);

  // ---------- mover e aproximar ----------
  function zoomAt(f, px, py, animate = false) {
    const v = state.v || base;
    const s = clamp(v.s * f, sMin(), sMin() * ZMAX);
    const k = s / v.s;
    setView({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }, animate);
  }
  const lotOf = (el) => (el && el.classList && el.classList.contains('lot') ? byId.get(el.dataset.id) : null);
  const pointers = new Map();
  let drag = null, moved = 0, downAt = null;
  const live = () => root.classList.contains('is-live');
  stage.addEventListener('pointerdown', (e) => {
    if (!live()) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { t: e.target };
    moved = 0;
    const v = state.v || base;
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, v: { ...v } };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: { ...v } };
    }
    const canPan = e.pointerType === 'mouse' || pointers.size === 2 || v.s > sMin() * 1.03;
    if (canPan) { try { stage.setPointerCapture(e.pointerId); } catch (er) { /* nada */ } }
  });
  stage.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = root.getBoundingClientRect();
      if (pointers.size === 1 && drag && drag.d === undefined) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        moved = Math.max(moved, Math.hypot(dx, dy));
        const canPan = e.pointerType === 'mouse' || drag.v.s > sMin() * 1.03;
        if (canPan && moved > 3) {
          stage.classList.add('is-dragging');
          setView({ s: drag.v.s, tx: drag.v.tx + dx, ty: drag.v.ty + dy }, false);
          tip.classList.remove('is-on');
        }
      } else if (pointers.size === 2 && drag && drag.d) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        moved = 99;
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        const s = clamp(drag.v.s * (d / drag.d), sMin(), sMin() * ZMAX);
        const cx = (drag.mx - r.left - drag.v.tx) / drag.v.s, cy = (drag.my - r.top - drag.v.ty) / drag.v.s;
        setView({ s, tx: mx - cx * s, ty: my - cy * s }, false);
      }
    }
    if (e.pointerType === 'mouse' && pointers.size === 0 && live()) hover(e);
  });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    stage.classList.remove('is-dragging');
    if (pointers.size === 0) {
      if (moved < 8 && downAt && e.type === 'pointerup') tap(downAt.t, e);
      drag = null;
    } else if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      drag = { x: p.x, y: p.y, v: { ...(state.v || base) } };
      moved = 99;
    }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerleave', () => { if (!pointers.size) { tip.classList.remove('is-on'); clearHover(); } });
  // rolagem normal desce a página; Ctrl/⌘ + rolagem (e a pinça do trackpad) aproxima o mapa
  stage.addEventListener('wheel', (e) => {
    if (!live() || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); e.stopPropagation();
    const r = root.getBoundingClientRect();
    zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  // Safari no Mac: pinça do trackpad
  let g0 = null;
  stage.addEventListener('gesturestart', (e) => { if (live()) { e.preventDefault(); g0 = { s: (state.v || base).s }; } });
  stage.addEventListener('gesturechange', (e) => {
    if (!g0) return;
    e.preventDefault();
    const r = root.getBoundingClientRect(), v = state.v || base;
    zoomAt((g0.s * e.scale) / v.s, e.clientX - r.left, e.clientY - r.top);
  });
  stage.addEventListener('gestureend', () => { g0 = null; });
  stage.addEventListener('dblclick', (e) => {
    if (!live()) return;
    const r = root.getBoundingClientRect();
    zoomAt(2, e.clientX - r.left, e.clientY - r.top, true);
  });
  root.querySelectorAll('[data-zoom]').forEach((b) => {
    b.addEventListener('click', () => {
      const cx = (free.x0 + free.x1) / 2, cy = (free.y0 + free.y1) / 2;
      if (b.dataset.zoom === 'in') zoomAt(1.6, cx, cy, true);
      if (b.dataset.zoom === 'out') zoomAt(1 / 1.6, cx, cy, true);
    });
  });
  stage.addEventListener('keydown', (e) => {
    const v = state.v || base, step = 80;
    const cx = (free.x0 + free.x1) / 2, cy = (free.y0 + free.y1) / 2;
    if (e.key === '+' || e.key === '=') zoomAt(1.5, cx, cy, true);
    else if (e.key === '-') zoomAt(1 / 1.5, cx, cy, true);
    else if (e.key === 'ArrowLeft') setView({ ...v, tx: v.tx + step }, true);
    else if (e.key === 'ArrowRight') setView({ ...v, tx: v.tx - step }, true);
    else if (e.key === 'ArrowUp') setView({ ...v, ty: v.ty + step }, true);
    else if (e.key === 'ArrowDown') setView({ ...v, ty: v.ty - step }, true);
    else return;
    e.preventDefault();
  });

  // clique: lote grande o bastante na tela abre a ficha; pequeno, aproxima a quadra
  function tap(target, e) {
    const l = lotOf(target);
    if (!l) return;
    const b = l.el.getBoundingClientRect();
    const big = Math.min(b.width, b.height) >= (e.pointerType === 'mouse' ? 13 : 20);
    if (!big) {
      if (state.view === 'quadra' && state.q === l.q) { const r = root.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top, true); }
      else focusQuadra(l.q, l.c);
      return;
    }
    if (l.comercial) { showTip(e, `Quadra ${l.q} · lote comercial`); return; }
    select(l);
  }
  function showTip(e, text) {
    const r = root.getBoundingClientRect();
    tip.textContent = text;
    tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
    tip.classList.add('is-on');
  }
  function clearHover() { svg.querySelectorAll('.quadra.is-hover').forEach((g) => g.classList.remove('is-hover')); }
  function hover(e) {
    const l = lotOf(e.target);
    if (!l) { tip.classList.remove('is-on'); clearHover(); return; }
    const b = l.el.getBoundingClientRect();
    if (Math.min(b.width, b.height) < 13) {
      const Q = quadras[l.q];
      svg.querySelectorAll('.quadra.is-hover').forEach((g) => { if (g !== Q.g) g.classList.remove('is-hover'); });
      Q.g.classList.add('is-hover');
      showTip(e, `Quadra ${l.q} · ${Q.n} lotes · ${fmt0.format(Q.amin)} a ${fmt0.format(Q.amax)} m²${Q.mar ? ' · beira-mar' : ''}`);
    } else {
      clearHover();
      showTip(e, l.comercial ? `Quadra ${l.q} · lote comercial` : `Quadra ${l.q} · Lote ${l.n} · ${fmt.format(l.area)} m²`);
    }
  }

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
    // no celular a ficha cobre parte do mapa: o lote vai para a área que sobra
    if (mobile) requestAnimationFrame(() => {
      layout(false);
      const v = state.v || base, c = l.c;
      const px = v.tx + c[0] * v.s, py = v.ty + c[1] * v.s;
      const fx = (free.x0 + free.x1) / 2, fy = (free.y0 + free.y1) / 2;
      if (py > free.y1 - 20 || py < free.y0 + 20 || px < free.x0 || px > free.x1) setView({ ...v, tx: v.tx + fx - px, ty: v.ty + fy - py }, true);
    });
  }
  card.querySelector('[data-action="fechar"]').addEventListener('click', () => {
    if (state.lot) state.lot.el.classList.remove('is-sel');
    state.lot = null; card.hidden = true; empty.hidden = false;
    root.classList.remove('has-lot');
    if (mobile) requestAnimationFrame(() => layout());
  });
  card.querySelector('[data-action="quero"]').addEventListener('click', () => {
    if (state.lot) lead.open({ lot: state.lot });
  });

  new ResizeObserver(() => layout()).observe(root);
  layout();
  return {
    frame,
    prewarm,
    lots,
    select: (id) => { const l = byId.get(id); if (l) { focusQuadra(l.q); select(l); } },
  };
}
