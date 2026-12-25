// A escolha do lote, no fim do passeio B, em tela cheia.
// Entrada: a câmera termina olhando reto para baixo (cena "mapa"); o mapa oficial assume no mesmo
// enquadramento, gira até o norte, os 573 lotes se desenham como uma onda que vem da praia e o painel entra.
// Depois: arrastar move, pinça ou Ctrl + rolagem aproxima, clique na quadra aproxima sozinho e clique no
// lote abre a ficha. A rolagem normal continua descendo a página.

import { LEVE } from './leve.js';
import { VP, measureViewport } from './viewport.js';
import { EMITIDA, precoDe, planosDe, reais, reaisCurto } from './precos.js';

const MAP_W = 5458, MAP_H = 4426;
const BOX_W = 2048, K = BOX_W / MAP_W;
// mapa -> quadro do voo (1920 x 1080), por 3 rotatórias e a piscina do lazer (entrada sem a cena "mapa")
const HA = [[0.424411826, 0.1625756014, -324.1683561], [-0.2251041658, 0.2073729484, 581.0750198], [0.0001130987356, -0.0001034290735, 1]];
// mapa -> último quadro da cena "mapa" (1920 x 1080): visto de cima, girado como o voo
const S_END = [[0.3623413998, 0.319000125, -561.3641731], [-0.319000125, 0.3623413998, 455.5305148], [0, 0, 1]];
const PIVOT = [1910, 1870]; // rotatória do meio
const ZMAX = 5;
// fundo estendido (media/map/mapa-ext.webp): meio mapa de cada lado, espelhado e desfocado,
// para o enquadramento caber todos os lotes e a tela continuar coberta
const EX = { x0: -0.5 * MAP_W, y0: -0.5 * MAP_H, x1: 1.5 * MAP_W, y1: 1.5 * MAP_H };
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

export async function initMap({ lead, lenis }) {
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
  // navegação: caminho (mapa › quadra › lote), lista dos lotes da quadra e setas na ficha
  const listBox = document.getElementById('lote-list');
  const rowsEl = document.getElementById('lote-rows');
  const crumbs = root.querySelector('.esc__crumbs');
  const crumbQ = crumbs.querySelector('[data-crumb="quadra"]');
  const crumbL = crumbs.querySelector('[data-crumb="lote"]');
  const seps = [...crumbs.querySelectorAll('.crumb__sep')];
  // as variáveis da montagem vão direto em quem as usa: na raiz, cada mudança recalculava os 573 lotes do SVG
  const zoomBox = root.querySelector('.esc__zoom');
  const shade = document.createElement('div');
  shade.className = 'esc__shade';
  shade.setAttribute('aria-hidden', 'true');
  root.insertBefore(shade, root.firstChild);
  const VARS = { '--hd': [shade], '--panel': [panel], '--ui': [zoomBox, hint] };
  const varLast = {};
  function setVar(k, v) {
    if (varLast[k] === v) return;
    varLast[k] = v;
    for (const el of VARS[k]) if (el) el.style.setProperty(k, v);
  }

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
    const q = quadras[l.q] || (quadras[l.q] = { q: l.q, lots: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, n: 0, amin: Infinity, amax: 0, vmin: Infinity, mar: false });
    l.v = precoDe(l);
    q.lots.push(l);
    l.p.forEach(([x, y]) => { q.x0 = Math.min(q.x0, x); q.y0 = Math.min(q.y0, y); q.x1 = Math.max(q.x1, x); q.y1 = Math.max(q.y1, y); });
    if (!l.comercial) { q.n++; q.amin = Math.min(q.amin, l.area); q.amax = Math.max(q.amax, l.area); if (l.v) q.vmin = Math.min(q.vmin, l.v); }
    if (l.frenteMar) q.mar = true;
    byId.set(l.id, l);
  });
  const desde = (Q) => (Q.vmin < Infinity ? ` · a partir de ${reaisCurto(Q.vmin)}` : '');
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
      l.d = 0.62 * (maxX - l.c[0]) / (maxX - minX);
      l.k = -1;
      p.style.setProperty('--d', l.d.toFixed(3));
      p.dataset.id = l.id;
      g.appendChild(p);
      l.el = p;
    });
    const cx = Q.lots.reduce((a, l) => a + l.c[0], 0) / Q.lots.length, cy = Q.lots.reduce((a, l) => a + l.c[1], 0) / Q.lots.length;
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', cx.toFixed(0)); t.setAttribute('y', cy.toFixed(0));
    t.setAttribute('class', 'quadra__lbl');
    Q.d = 0.62 * (maxX - cx) / (maxX - minX) + 0.3; Q.k = -1;
    t.style.setProperty('--d', Q.d.toFixed(3));
    t.textContent = Q.q;
    g.appendChild(t);
    Q.g = g; Q.lbl = t;
    frag.appendChild(g);
  });
  svg.appendChild(frag);

  // botões das quadras no painel (teclado e toque, sem precisar acertar no mapa)
  const qWrap = root.querySelector('.esc__quadras');
  Object.keys(quadras).sort().forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qbtn'; b.textContent = q; b.dataset.q = q;
    const bn = document.createElement('span'); bn.className = 'qbtn__n'; bn.setAttribute('aria-hidden', 'true'); b.appendChild(bn);
    b.setAttribute('aria-label', `Quadra ${q}, ${quadras[q].n} lotes`);
    b.addEventListener('click', () => focusQuadra(q));
    qWrap.appendChild(b);
  });

  // ---------- o véu: o render visto de cima (último quadro da cena) por cima da planta ----------
  // a planta chega numa onda que vem do mar: o render se apaga da praia para dentro e os lotes se desenham logo atrás
  const veil = document.createElement('canvas');
  veil.className = 'esc__veil';
  veil.setAttribute('aria-hidden', 'true');
  stage.after(veil);
  const vctx = veil.getContext('2d');
  let veilOn = false, veilT = -1, veilImg = null;
  const WAVE = { soft: 420, amp: 70, len: 1500, lag: 520 };
  // frente da onda em x do mapa (o mar fica no x maior): corre sobre o mar, desacelera ao chegar nos lotes
  // e atravessa a terra num passo constante, até sair da tela pelo oeste
  const WX0 = MAP_W + WAVE.soft, WX1 = -WAVE.soft - 60;
  const WLUT = (() => {
    const N = 320, v = (x) => 1 + 1.3 * smooth(LB.x1 + 100, LB.x1 + 800, x) + 0.6 * smooth(LB.x0 - 100, LB.x0 - 800, x);
    const ts = [0], xs = [WX0];
    let acc = 0;
    for (let i = 1; i <= N; i++) {
      const x = WX0 + ((WX1 - WX0) * i) / N;
      acc += Math.abs(WX1 - WX0) / N / v(x);
      ts.push(acc); xs.push(x);
    }
    return { ts: ts.map((t) => t / acc), xs };
  })();
  function waveX(q) {
    if (q <= 0) return WX0;
    if (q >= 1) return WX1;
    const { ts, xs } = WLUT;
    let i = 1;
    while (ts[i] < q) i++;
    return lerp(xs[i - 1], xs[i], (q - ts[i - 1]) / (ts[i] - ts[i - 1] || 1));
  }
  // a onda já sai andando (antes ela começava devagar, ainda fora da tela, sobre o mar: a descida parecia parar)
  const waveQ = (t) => { const q = clamp(t / 0.37); return 1 - Math.pow(1 - q, 1.6); };
  function hideVeil() { if (veilOn) { veil.style.display = 'none'; veilOn = false; } veilT = -1; veilImg = null; }

  // borda da onda: uma faixa suave e ondulada, feita uma vez só e alta o bastante para a frente inteira
  // (com um período a mais, para a ondulação correr ao longo da frente). Apagar com ela é uma imagem só,
  // sem caminhos a cada quadro: leve até no iPhone.
  const Y0 = -0.7 * MAP_H, Y1 = 1.7 * MAP_H, FAR = 4 * MAP_W;
  const STRIP = { w: 96, per: 256, hU: Y1 - Y0 + WAVE.len };
  STRIP.h = Math.ceil((STRIP.hU / WAVE.len) * STRIP.per);
  let stripE = null, stripW = null;
  function makeStrips() {
    if (stripE) return;
    const mk = (inv) => {
      const c = document.createElement('canvas');
      c.width = STRIP.w; c.height = STRIP.h;
      const g = c.getContext('2d');
      const im = g.createImageData(STRIP.w, STRIP.h), d = im.data;
      for (let y = 0; y < STRIP.h; y++) {
        const v = (y + 0.5) / STRIP.per;
        const ub = 0.5 + (WAVE.amp * Math.sin(2 * Math.PI * v) + 0.4 * WAVE.amp * Math.sin(4 * Math.PI * v + 1.3)) / WAVE.soft;
        for (let x = 0; x < STRIP.w; x++) {
          let a = clamp(((x + 0.5) / STRIP.w - (ub - 0.25)) / 0.5);
          a = a * a * (3 - 2 * a);
          d[(y * STRIP.w + x) * 4 + 3] = Math.round((inv ? 1 - a : a) * 255);
        }
      }
      g.putImageData(im, 0, 0);
      return c;
    };
    stripE = mk(false); stripW = mk(true);
  }
  // apaga a faixa da borda ondulada logo a leste (east: de x a x+soft) ou a oeste (west: de x-soft a x) da frente;
  // g já está em coordenadas do mapa. Quem chama desenha cada camada só até onde ela aparece, então basta a faixa.
  function eraseBand(g, side, x, phase) {
    makeStrips();
    const off = ((phase % WAVE.len) + WAVE.len) % WAVE.len;
    const x0 = side === 'east' ? x : x - WAVE.soft;
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(side === 'east' ? stripE : stripW, x0, Y0 - off, WAVE.soft, STRIP.hU);
    g.globalCompositeOperation = 'source-over';
  }
  // desenha a camada c (do tamanho do mapa) só na faixa x0..x1 do mapa: menos pixels, sem máscara
  function band(g, c, x0, x1) {
    x0 = clamp(x0, 0, MAP_W); x1 = clamp(x1, 0, MAP_W);
    if (x1 - x0 < 1) return;
    const k = c.width / MAP_W;
    g.drawImage(c, x0 * k, 0, (x1 - x0) * k, c.height, x0, 0, x1 - x0, MAP_H);
  }
  // os canvases da montagem vão até 1,5x: as imagens de origem não têm mais detalhe que isso na tela
  // (e cada pixel a menos é tempo a menos no iPhone, que pinta canvas na CPU)
  const dprOf = () => Math.min(window.devicePixelRatio || 1, LEVE.on ? 1 : 1.5);
  function sizeCanvas(c, dpr) {
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  }
  const setT = (g, M, dpr) => { const T = mul([[dpr, 0, 0], [0, dpr, 0], [0, 0, 1]], M); g.setTransform(T[0][0], T[1][0], T[0][1], T[1][1], T[0][2], T[1][2]); };
  // o véu: o último quadro da cena (o render visto de cima), apagado da praia para dentro
  function drawVeil(frameImg, t) {
    const q = waveQ(t);
    if (!frameImg || q >= 1) { hideVeil(); return; }
    const dpr = dprOf();
    sizeCanvas(veil, dpr);
    if (!veilOn) { veil.style.display = 'block'; veilOn = true; }
    const g = vctx, cw = veil.width, ch = veil.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    const iw = frameImg.width || frameImg.displayWidth, ih = frameImg.height || frameImg.displayHeight;
    const sc = Math.max(cw / iw, ch / ih);
    const A = mul(coverOf(1), S_END), X = waveX(q);
    if (q > 0) {
      // só o que ainda está coberto: o quadro recortado a oeste da frente (o resto da tela fica livre)
      g.clearRect(0, 0, cw, ch);
      g.save();
      setT(g, A, dpr);
      g.beginPath();
      g.rect(-FAR, Y0, X + WAVE.soft + 2 + FAR, Y1 - Y0);
      g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.drawImage(frameImg, (cw - iw * sc) / 2, (ch - ih * sc) / 2, iw * sc, ih * sc);
    if (q > 0) {
      g.restore();
      setT(g, A, dpr);
      eraseBand(g, 'east', X, t * 2600);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- a montagem desenhada num canvas ----------
  // Girar e afastar a camada do mapa no DOM (imagem + fundo estendido + 573 lotes em SVG) obrigava o celular
  // a redesenhar uma camada enorme a cada quadro. Durante a montagem tudo vai para este canvas, só com imagens
  // prontas (a planta limpa, a planta com os lotes "desenhados" e a planta com os lotes "montados", feitas uma
  // vez); a camada do DOM fica parada no enquadramento final, já montada, e assume no fim, num cruzamento.
  const fxc = document.createElement('canvas');
  fxc.className = 'esc__fx';
  fxc.setAttribute('aria-hidden', 'true');
  veil.before(fxc);
  const fctx = fxc.getContext('2d');
  const extImg = document.getElementById('mapa-ext');
  const AREIA = '#FFF0DA', NOITE = '#0A2E36';
  let fxOn = false, fxOp = '';
  const allLots = new Path2D(), comLots = new Path2D(), resLots = new Path2D();
  lots.forEach((l) => {
    const P = new Path2D();
    l.p.forEach(([x, y], i) => { if (i) P.lineTo(x, y); else P.moveTo(x, y); });
    P.closePath();
    allLots.addPath(P);
    (l.comercial ? comLots : resLots).addPath(P);
  });
  // as imagens da planta para as camadas: cópias próprias (a <img> da escolha troca de tamanho com o zoom),
  // decodificadas fora da thread principal antes de entrar num canvas (desenhar uma imagem ainda não decodificada
  // trava a página). No computador, a de 4096 (a cena começa bem perto); no celular, a de 2048
  let srcLo = null, srcHi = null, loOk = false, hiOk = false, extOk = false;
  const decode = (im) => (im.decode ? im.decode() : new Promise((res, rej) => {
    if (im.complete && im.naturalWidth) res();
    else { im.addEventListener('load', res, { once: true }); im.addEventListener('error', rej, { once: true }); }
  }));
  // as imagens da escolha vêm no HTML como data-src: só entram depois que a capa abre (não disputam a abertura)
  const attachSrc = (el) => { if (el && !el.getAttribute('src') && el.dataset.src) el.src = el.dataset.src; };
  function startSources() {
    attachSrc(img); attachSrc(extImg);
    if (!srcLo) { srcLo = new Image(); srcLo.decoding = 'async'; srcLo.src = img.getAttribute('src'); decode(srcLo).then(() => { loOk = true; refreshLayers(); }, () => {}); }
    if (!srcHi && !mobile && !LEVE.on && img.dataset.hi) { srcHi = new Image(); srcHi.decoding = 'async'; srcHi.src = img.dataset.hi; decode(srcHi).then(() => { hiOk = true; refreshLayers(); }, () => {}); }
    if (extImg && !extOk) decode(extImg).then(() => { if (!extOk) { extOk = true; refreshLayers(); } }, () => {});
  }
  function mapSource() {
    if (hiOk) return srcHi;
    if (loOk) return srcLo;
    return img.complete && img.naturalWidth ? img : null; // só para a montagem feita na hora (raro)
  }
  // a planta com a borda suave (a mesma máscara do <img>), no tamanho das camadas
  function featherMap(src, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const edge = (x1, y1, f) => {
      const gr = g.createLinearGradient(0, 0, x1, y1);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(f, '#000'); gr.addColorStop(1 - f, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    };
    edge(w, 0, 0.014); edge(0, h, 0.017);
    return c;
  }
  // as camadas, em coordenadas do mapa e do mesmo tamanho: a planta limpa, a planta com os lotes "desenhados"
  // (traço de 1,4 px no começo da montagem) e com os lotes "montados" (igual ao SVG da escolha: 1 px a 60%
  // no enquadramento final); mais o fundo estendido reduzido (ele já é desfocado)
  let layers = null, layersKey = '', buildTimer = 0, building = false, again = false;
  // a espessura entra na chave em degraus de 30%: a barra do Safari abrindo e fechando não refaz as camadas
  const qz = (v) => Math.round(Math.log(v) / Math.log(1.3));
  function layersWant() {
    if (!W) layout();
    const src = mapSource();
    if (!src) return null;
    const ME = mul(coverOf(1), S_END), sE = Math.hypot(ME[0][0], ME[1][0]);
    return { src, sE, bs: base.s, key: `${src === srcHi ? 'hi' : 'lo'}|${qz(1.4 / sE)}|${qz(1 / base.s)}|${mobile}` };
  }
  function layerSize() {
    const WL = mobile || LEVE.on ? 2048 : 3072, kL = WL / MAP_W;
    return { WL, kL, HL: Math.round(MAP_H * kL) };
  }
  // os lotes pintados por cima da planta (preenchimento)
  function lotsLayer(plain, z, fill) {
    const c = document.createElement('canvas');
    c.width = z.WL; c.height = z.HL;
    const g = c.getContext('2d');
    g.drawImage(plain, 0, 0);
    g.setTransform(z.kL, 0, 0, z.kL, 0, 0);
    g.fillStyle = AREIA; g.globalAlpha = fill; g.fill(resLots);
    g.fillStyle = NOITE; g.globalAlpha = 0.4; g.fill(comLots);
    g.globalAlpha = 1;
    return c;
  }
  // o traço dos lotes e as letras das quadras
  function linesOn(c, z, alpha, lw, font) {
    const g = c.getContext('2d');
    g.setTransform(z.kL, 0, 0, z.kL, 0, 0);
    g.lineJoin = 'round';
    g.strokeStyle = AREIA; g.globalAlpha = alpha; g.lineWidth = lw; g.stroke(allLots);
    g.globalAlpha = 1;
    g.font = `300 132px ${font}`;   // 300, o peso do .quadra__lbl do SVG (sem isso o canvas desenha em 400 e a letra emagrece na troca)
    g.textAlign = 'center';
    g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,46,54,.55)'; g.fillStyle = AREIA;
    // a letra no mesmo lugar do SVG: a base calculada pela caixa do <text> (o "central" do SVG e o "middle"
    // do canvas não caem exatamente no mesmo ponto)
    const asc = g.measureText('A').fontBoundingBoxAscent;
    for (const Q of qList) {
      let x = +Q.lbl.getAttribute('x'), y = +Q.lbl.getAttribute('y');
      let bb = null;
      try { bb = Q.lbl.getBBox(); } catch (e) { /* sem caixa: usa o meio */ }
      if (bb && bb.height && asc) { x = bb.x + bb.width / 2; y = bb.y + asc; g.textBaseline = 'alphabetic'; }
      else g.textBaseline = 'middle';
      g.strokeText(Q.q, x, y); g.fillText(Q.q, x, y);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  function extLayer() {
    if (!(extImg && extImg.complete && extImg.naturalWidth)) return null;
    const ext = document.createElement('canvas');
    ext.width = 1024; ext.height = Math.round((1024 * (EX.y1 - EX.y0)) / (EX.x1 - EX.x0));
    const ge = ext.getContext('2d');
    ge.imageSmoothingQuality = 'high';
    ge.drawImage(extImg, 0, 0, ext.width, ext.height);
    return ext;
  }
  // tudo de uma vez: só quando a montagem começa sem as camadas prontas (rolagem muito rápida logo na chegada)
  function buildLayers(want) {
    const z = layerSize(), font = getComputedStyle(title).fontFamily || 'serif';
    const plain = featherMap(want.src, z.WL, z.HL);
    const drawn = lotsLayer(plain, z, 0.1); linesOn(drawn, z, 0.9, 1.4 / want.sE, font);
    const built = lotsLayer(plain, z, 0.05); linesOn(built, z, 0.6, 1 / want.bs, font);
    const ext = extLayer();
    layers = { plain, drawn, built, ext };
    layersKey = want.key + (ext ? '|e' : '');
    return layers;
  }
  // o normal: em passos pequenos, um logo depois de cada quadro da tela, para nenhum passo segurar a página
  const slot = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
  async function buildLayersSliced(want) {
    const z = layerSize();
    await decode(want.src).catch(() => {});
    // uma cópia já decodificada (o canvas não decodifica de novo na hora de desenhar)
    let src = want.src;
    try { if (window.createImageBitmap) src = await createImageBitmap(want.src); } catch (e) { src = want.src; }
    await slot(); const plain = featherMap(src, z.WL, z.HL);
    const font = getComputedStyle(title).fontFamily || 'serif';
    await slot(); const drawn = lotsLayer(plain, z, 0.1);
    await slot(); linesOn(drawn, z, 0.9, 1.4 / want.sE, font);
    await slot(); const built = lotsLayer(plain, z, 0.05);
    await slot(); linesOn(built, z, 0.6, 1 / want.bs, font);
    let ext = null;
    if (extOk) { await slot(); ext = extLayer(); }
    // a cópia decodificada só é solta depois que os canvases já a usaram
    if (src !== want.src && src.close) { await slot(); src.close(); }
    return { layers: { plain, drawn, built, ext }, key: want.key + (ext ? '|e' : '') };
  }
  // devolve as camadas prontas (só faz na hora se ainda não existir nenhuma)
  function mapLayers() {
    if (layers) return layers;
    const want = layersWant();
    return want ? buildLayers(want) : null;
  }
  // faz ou refaz quando algo mudou (a imagem chegou, a tela mudou muito de tamanho); para refazer, espera a
  // montagem e a descida até o mapa passarem
  function refreshLayers() {
    if (building) { again = true; return; }
    if (buildTimer) return;
    const run = () => {
      buildTimer = 0;
      if (layers && (fxOn || lastT === -3)) { buildTimer = setTimeout(run, 1500); return; }
      const want = layersWant();
      if (!want) return;
      if (layers && layersKey === want.key + (extOk ? '|e' : '')) return;
      building = true;
      buildLayersSliced(want).then((r) => { layers = r.layers; layersKey = r.key; }, () => {}).finally(() => {
        building = false;
        if (again) { again = false; refreshLayers(); }
      });
    };
    buildTimer = setTimeout(run, 200);
  }
  // a tela está toda dentro da parte nítida da planta? (aí o fundo estendido nem precisa ser desenhado)
  function insidePlan(M) {
    const I = inv(M), mx = 0.02 * MAP_W, my = 0.025 * MAP_H;
    return [[0, 0], [W, 0], [0, H], [W, H]].every((c) => {
      const p = ap(I, c);
      return p[0] > mx && p[0] < MAP_W - mx && p[1] > my && p[1] < MAP_H - my;
    });
  }
  function hideFx() { if (fxOn) { fxc.style.display = 'none'; fxOn = false; } }
  // o fundo estendido: só as quatro faixas em volta da planta (e só a leste de xMin), por trás do que já está lá
  function drawExt(g, L, xMin) {
    const fw = 0.02 * MAP_W, fh = 0.025 * MAP_H;
    const parts = [
      [EX.x0, EX.y0, fw, EX.y1], [MAP_W - fw, EX.y0, EX.x1, EX.y1],
      [fw, EX.y0, MAP_W - fw, fh], [fw, MAP_H - fh, MAP_W - fw, EX.y1],
    ];
    g.globalCompositeOperation = 'destination-over';
    const kx = L.ext ? L.ext.width / (EX.x1 - EX.x0) : 0, ky = L.ext ? L.ext.height / (EX.y1 - EX.y0) : 0;
    if (!L.ext) g.fillStyle = NOITE;
    for (const [x0r, y0, x1, y1] of parts) {
      const x0 = Math.max(x0r, xMin);
      if (x1 - x0 < 1) continue;
      if (L.ext) g.drawImage(L.ext, (x0 - EX.x0) * kx, (y0 - EX.y0) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
      else g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
  function drawFx(M, t, alpha, veilUp) {
    const L = mapLayers();
    if (!L) { hideFx(); return; }
    const q = waveQ(t);
    // antes da onda, o véu cobre tudo: nada a desenhar por baixo
    if (veilUp && q <= 0) { hideFx(); return; }
    const dpr = dprOf();
    sizeCanvas(fxc, dpr);
    if (!fxOn) { fxc.style.display = 'block'; fxOn = true; }
    const op = alpha >= 1 ? '' : alpha.toFixed(3);
    if (op !== fxOp) { fxc.style.opacity = op; fxOp = op; }
    const g = fctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, fxc.width, fxc.height);
    setT(g, M, dpr);
    let xMin = EX.x0;
    if (q < 1) {
      // durante a onda só se desenha o que o véu já descobriu (a leste da frente). Os lotes aparecem logo atrás:
      // a planta com os lotes a leste de f2 (a borda oeste apagada com a mesma onda) e a planta limpa entre
      // a frente e f2, por baixo (destination-over só pinta onde ficou vazio)
      const X = waveX(q), f2 = X + WAVE.lag;
      xMin = veilUp ? X - 20 : EX.x0;
      const xd = Math.max(f2 - WAVE.soft, xMin);
      if (xd < MAP_W) {
        band(g, L.drawn, xd, MAP_W);
        if (f2 > xMin) eraseBand(g, 'west', f2, t * 2600);
        g.globalCompositeOperation = 'destination-over';
      }
      band(g, L.plain, xMin, Math.min(f2, MAP_W));
    } else {
      // enquanto a câmera gira e sobe, o traço vai da camada "desenhada" para a "montada" (igual à escolha)
      const a = smooth(0.46, 0.68, t);
      g.drawImage(a < 1 ? L.drawn : L.built, 0, 0, MAP_W, MAP_H);
      if (a > 0 && a < 1) { g.globalAlpha = a; g.drawImage(L.built, 0, 0, MAP_W, MAP_H); g.globalAlpha = 1; }
    }
    // o fundo estendido, só quando a tela passa da borda da planta
    if (!insidePlan(M)) drawExt(g, L, xMin);
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  let parked = false;
  // a camada do DOM espera no enquadramento final, já montada e quase invisível (o navegador a desenha uma vez só)
  function park() {
    if (parked) return;
    parked = true;
    pan.style.transition = 'none';
    pan.style.transform = css2d(asM(base));
    pan.style.opacity = '0.002';
    root.classList.add('is-flat');
    strokeFor(base.s);
    waveLots(1);
  }
  // os lotes se desenham com a onda: estilo só nos lotes que mudaram (sem recalcular os 573 a cada quadro)
  let waveP = -1;
  const lotList = lots, qList = Object.values(quadras);
  function waveLots(p) {
    if (p === waveP) return;
    waveP = p;
    const built = p >= 1;
    for (const l of lotList) {
      const k = built ? 2 : Math.round(clamp((p - l.d) * 3.2) * 400) / 400;
      if (k === l.k) continue;
      l.k = k;
      if (built || k <= 0) { l.el.style.strokeDashoffset = ''; l.el.style.fillOpacity = ''; }
      else { l.el.style.strokeDashoffset = (1 - k).toFixed(4); if (!l.comercial) l.el.style.fillOpacity = (k * 0.1).toFixed(4); }
    }
    for (const Q of qList) {
      const k = built ? 2 : Math.round(clamp((p - Q.d) * 3) * 200) / 200;
      if (k === Q.k) continue;
      Q.k = k;
      Q.lbl.style.opacity = built ? '' : k.toFixed(3);
    }
    svg.classList.toggle('is-built', built);
  }
  let swLast = 0;
  function strokeFor(scale) {
    // espessura do traço constante na tela; só muda quando a escala muda bastante (evita recalcular os lotes)
    const sw = 1.4 / scale;
    if (!swLast || Math.abs(sw / swLast - 1) > 0.08) { swLast = sw; svg.style.setProperty('--sw', sw.toFixed(2)); }
  }

  // prepara as camadas da montagem cedo, com a página parada: depois que a tela de carregamento vira a capa
  // (ela também usa a thread principal) e das fontes
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  let prepped = false;
  const prep = () => {
    if (prepped) return;
    prepped = true;
    attachSrc(img); attachSrc(extImg);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => idle(() => { try { startSources(); makeStrips(); refreshLayers(); } catch (e) { /* tenta de novo na hora */ } }));
  };
  if (document.documentElement.classList.contains('is-loading')) { window.addEventListener('bdm:capa', prep, { once: true }); setTimeout(prep, 10000); }
  else prep();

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
      // no Safari a barra de baixo cobre a diferença entre a tela grande e a pequena: a folha fica acima dela
      measureViewport();
      const sheet = panel.offsetHeight, vis = H - Math.min(VP.tb, H * 0.25);
      cov = { x0: 0, y0: 0, x1: W, y1: vis - sheet + 8 };
      free = { x0: 8, y0: hb + 8, x1: W - 8, y1: vis - sheet - 4 };
      // os botões + e − ficam logo acima da folha (ela cresce com a lista e com a ficha)
      if (zoomBox) zoomBox.style.bottom = `${Math.round(H - (vis - sheet) + 12)}px`;
    } else {
      // posição de repouso do painel (offsetLeft ignora o translate da entrada)
      cov = { x0: 0, y0: 0, x1: W, y1: H };
      free = { x0: 16, y0: hb + 4, x1: Math.max(W * 0.5, panel.offsetLeft - 16), y1: H - 16 };
      if (zoomBox) zoomBox.style.bottom = '';
    }
    base = baseView();
    hint.textContent = state.view === 'quadra' ? (touch ? 'Toque num lote, no mapa ou na lista.' : 'Clique num lote, no mapa ou na lista.')
      : (touch ? 'Toque numa quadra. Use dois dedos para aproximar.' : 'Clique numa quadra. Arraste para mover; Ctrl + rolagem aproxima.');
    title.style.transform = 'none';
    const r = title.getBoundingClientRect();
    titleBox = { x: r.left - rr.left, y: r.top - rr.top, w: r.width, h: r.height };
    lastT = -1;
    if (apply && state.view !== 'fx') { state.v = clampView(state.v || base); applyView(false); }
  }
  // escalas: o fundo estendido sempre cobre a tela; aproximar vai até 5x o mapa cobrindo a tela
  const sMap = () => Math.max((cov.x1 - cov.x0) / MAP_W, (cov.y1 - cov.y0) / MAP_H);
  const sExt = () => Math.max((cov.x1 - cov.x0) / (EX.x1 - EX.x0), (cov.y1 - cov.y0) / (EX.y1 - EX.y0));
  const sLo = () => Math.max(sExt(), (base ? base.s : sMap()) * 0.85);
  const sHi = () => sMap() * ZMAX;
  function clampView(v) {
    const s = clamp(v.s, sLo(), sHi());
    // a tela fica dentro do fundo estendido e o centro da área livre não sai de perto dos lotes
    const fcx = (free.x0 + free.x1) / 2, fcy = (free.y0 + free.y1) / 2;
    const mx = (LB.x1 - LB.x0) * 0.12, my = (LB.y1 - LB.y0) * 0.12;
    const tx0 = Math.max(cov.x1 - EX.x1 * s, fcx - (LB.x1 + mx) * s), tx1 = Math.min(cov.x0 - EX.x0 * s, fcx - (LB.x0 - mx) * s);
    const ty0 = Math.max(cov.y1 - EX.y1 * s, fcy - (LB.y1 + my) * s), ty1 = Math.min(cov.y0 - EX.y0 * s, fcy - (LB.y0 - my) * s);
    const tx = tx0 <= tx1 ? clamp(v.tx, tx0, tx1) : (tx0 + tx1) / 2;
    const ty = ty0 <= ty1 ? clamp(v.ty, ty0, ty1) : (ty0 + ty1) / 2;
    return { s, tx, ty };
  }
  // enquadramento inicial: todos os lotes no meio da área livre; em volta, o fundo estendido cobre a tela
  function baseView() {
    const fw = free.x1 - free.x0, fh = free.y1 - free.y0;
    const sl = Math.min(fw / ((LB.x1 - LB.x0) * 1.06), fh / ((LB.y1 - LB.y0) * 1.05));
    const sb = clamp(sl, sExt(), sHi());
    const cx = (LB.x0 + LB.x1) / 2, cy = (LB.y0 + LB.y1) / 2;
    const v = { s: sb, tx: (free.x0 + free.x1) / 2 - cx * sb, ty: (free.y0 + free.y1) / 2 - cy * sb };
    const ex = { tx: clamp(v.tx, cov.x1 - EX.x1 * sb, cov.x0 - EX.x0 * sb), ty: clamp(v.ty, cov.y1 - EX.y1 * sb, cov.y0 - EX.y0 * sb) };
    return { s: sb, tx: ex.tx, ty: ex.ty };
  }
  // durante o giro, garante que o mapa cubra a tela: aproxima em torno do centro se um canto ficar de fora
  function cover(M) {
    const pts = [[cov.x0, cov.y0], [cov.x1, cov.y0], [cov.x1, cov.y1], [cov.x0, cov.y1]];
    let k = 1;
    for (let it = 0; it < 60; it++) {
      const Z = [[k, 0, (1 - k) * W / 2], [0, k, (1 - k) * H / 2], [0, 0, 1]];
      const Mz = mul(Z, M), Mi = inv(Mz);
      const ok = pts.every((p) => { const m = ap(Mi, p); return m[0] >= EX.x0 && m[0] <= EX.x1 && m[1] >= EX.y0 && m[1] <= EX.y1; });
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
    const z = state.v.s / base.s;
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
    const s = Math.min(Math.max(fitS, (touch ? 26 : 15) / Q.narrow), sHi());
    const c = at || [(x0 + x1) / 2, (y0 + y1) / 2];
    return { s, tx: (free.x0 + free.x1) / 2 - c[0] * s, ty: (free.y0 + free.y1) / 2 - c[1] * s };
  }

  // no celular, o mapa na tela esconde o botão do som (o painel do lote ocupa o pé). Só com o mapa mesmo na tela: quem
  // saía dele rolando para baixo ficava sem o botão até o fim da página
  let naTela = true;
  const syncTela = () => document.documentElement.classList.toggle('esc-live', mobile && naTela && root.classList.contains('is-live'));
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { naTela = es[es.length - 1].intersectionRatio >= 0.5; syncTela(); }, { threshold: [0, 0.5, 1] }).observe(root);

  // ---------- a montagem, presa à rolagem ----------
  // t: 0 a 1 ao longo do trecho final do passeio B (negativo = fora do trecho)
  // mode: 'top' (a cena "mapa" termina olhando reto para baixo) ou 'persp' (entrada sobre o voo, sem a cena)
  function frame(t, ps = 1, mode = 'persp', img = null) {
    if (!W) layout();
    if (t < 0) {
      if (lastT !== -2) { root.style.visibility = 'hidden'; root.classList.remove('is-live'); syncTela(); lastT = -2; hideVeil(); hideFx(); parked = false; }
      return;
    }
    // o véu só é redesenhado quando a posição ou o quadro mudam
    if (mode === 'top') { if (t !== veilT || img !== veilImg) { drawVeil(img, t); veilT = t; veilImg = img; } } else hideVeil();
    if (Math.abs(t - lastT) < 0.0004 && mode === lastMode) return;
    lastT = t; lastMode = mode;
    if (mode !== 'top') hideFx();
    root.style.visibility = 'visible';
    root.classList.toggle('is-top', mode === 'top');
    root.classList.toggle('is-persp', mode === 'persp');
    const live = t >= 0.82;
    root.classList.toggle('is-live', live);
    root.setAttribute('aria-hidden', live ? 'false' : 'true');
    syncTela();
    if (!live) {
      if (state.view !== 'fx') { resetInteraction(); state.view = 'fx'; }
      let M;
      if (mode === 'top') {
        // a planta assume exatamente o último quadro da cena (debaixo do véu), gira até o norte e sobe;
        // tudo desenhado no canvas da montagem (sem o quadro decodificado, ela entra por cima do canvas do passeio)
        const A = mul(coverOf(1), S_END);
        // a câmera só se mexe depois que a onda passou (o véu está preso ao último quadro da cena)
        M = cover(blend(A, asM(base), easeInOut(clamp((t - 0.38) / 0.34))));
        park();
        // no fim a câmera já parou no enquadramento da escolha: a camada do DOM (o mesmo quadro, com o traço
        // nítido) acende por baixo e o canvas some por cima, num cruzamento
        const po = t >= 0.72 ? '1' : '0.002';
        if (pan.style.opacity !== po) pan.style.opacity = po;
        const fade = 1 - smooth(0.74, 0.8, t);
        if (fade > 0) drawFx(M, t, (img || t > 0.37 ? 1 : smooth(0, 0.04, t)) * fade, veilOn);
        else hideFx();
        root.classList.remove('is-zoomed');
      } else {
        pan.style.opacity = smooth(0, 0.1, t).toFixed(3);
        const A = mul(coverOf(ps), HA);
        M = blend(A, asM(base), easeInOut(clamp((t - 0.14) / 0.28)));
        if (t > 0.42) M = cover(M);
      }
      if (mode !== 'top') {
        parked = false;
        pan.style.transition = 'none';
        const proj = isProj(M);
        pan.style.transform = proj ? css3d(M) : css2d(M);
        root.classList.toggle('is-flat', !proj);
        strokeFor(Math.hypot(M[0][0], M[1][0]));
        root.classList.remove('is-zoomed');
      }
    } else if (state.view === 'fx') {
      state.view = 'overview';
      parked = false;
      hideFx();
      pan.style.opacity = '1';
      root.classList.add('is-flat');
      setView(base, false);
    }
    // os lotes se desenham como uma onda que vem do mar
    // com a onda: cada lote começa a se desenhar quando a frente passa por ele
    // no modo 'top' a onda é desenhada no canvas; o SVG já está montado
    if (mode !== 'top') waveLots(clamp((t - 0.42) / 0.22));
    else if (live) waveLots(1);
    // o título nasce no centro e vai para o canto; o painel entra
    const ta = smooth(0.4, 0.52, t), tm = easeInOut(clamp((t - 0.6) / 0.14));
    if (titleBox) {
      const s0 = mobile ? 1.35 : 2.1;
      const dx = (W - titleBox.w * s0) / 2 - titleBox.x, dy = (H - titleBox.h * s0) / 2 - titleBox.y;
      title.style.transform = `translate(${(dx * (1 - tm)).toFixed(1)}px, ${(dy * (1 - tm)).toFixed(1)}px) scale(${lerp(s0, 1, tm).toFixed(4)})`;
      title.style.opacity = ta.toFixed(3);
    }
    setVar('--hd', tm.toFixed(3));
    setVar('--panel', easeInOut(clamp((t - 0.68) / 0.14)).toFixed(4));
    setVar('--ui', smooth(0.74, 0.82, t).toFixed(3));
  }

  // a camada do mapa é grande: deixa o navegador desenhá-la antes da hora, invisível, enquanto a câmera desce
  function prewarm(local) {
    if (!W) layout();
    if (local < 0.35 || lastT === -3) return;
    lastT = -3; lastMode = '';
    root.style.visibility = 'visible';
    root.classList.add('is-top', 'is-flat');
    root.classList.remove('is-persp', 'is-live');
    parked = false;
    park();
    startSources();
    if (!layers) refreshLayers();
    title.style.opacity = '0';
    ['--panel', '--ui', '--hd'].forEach((k) => setVar(k, '0'));
  }

  // ---------- quadra e lote ----------
  function resetInteraction() {
    svg.querySelectorAll('.quadra.is-hover, .quadra.is-cur').forEach((g) => g.classList.remove('is-hover', 'is-cur'));
    root.querySelectorAll('.qbtn.is-on').forEach((b) => b.classList.remove('is-on'));
    tip.classList.remove('is-on');
    state.q = null; state.v = null;
    root.classList.remove('is-quadra');
    back.hidden = true;
    closeLot(false); showPane('empty');
  }
  function focusQuadra(q, at) {
    if (!quadras[q]) return;
    if (state.lot && state.lot.q !== q) closeLot(false);
    state.view = 'quadra'; state.q = q;
    root.classList.add('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.toggle('is-on', b.dataset.q === q));
    svg.querySelectorAll('.quadra').forEach((g) => g.classList.toggle('is-cur', g.dataset.q === q));
    renderList(q);
    showPane(state.lot ? 'card' : 'list');
    layout(false);
    applyView(true, at);
  }
  function overview() {
    closeLot(false);
    state.view = 'overview'; state.q = null;
    root.classList.remove('is-quadra');
    root.querySelectorAll('.qbtn').forEach((b) => b.classList.remove('is-on'));
    svg.querySelectorAll('.quadra.is-cur').forEach((g) => g.classList.remove('is-cur'));
    showPane('empty');
    layout(false);
    setView(base, true);
  }
  back.addEventListener('click', overview);

  // ---------- mover e aproximar ----------
  function zoomAt(f, px, py, animate = false) {
    const v = state.v || base;
    const s = clamp(v.s * f, sLo(), sHi());
    const k = s / v.s;
    setView({ s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }, animate);
  }
  const lotOf = (el) => (el && el.classList && el.classList.contains('lot') ? byId.get(el.dataset.id) : null);
  const pointers = new Map();
  let drag = null, moved = 0, downAt = null;
  // toque: o mapa fica com o gesto inteiro (touch-action: none). Antes, sem zoom, o navegador assumia o arrasto
  // vertical e, se um dedo se mexia antes do outro, a pinça virava rolagem e a página descia para a próxima seção.
  // Agora dois dedos sempre aproximam; um dedo sem zoom rola a página por aqui (para dar para sair do mapa);
  // e depois de uma pinça a página não anda até todos os dedos saírem (17/12/2026)
  let pinched = false, page = null;
  const pageY = () => (lenis ? lenis.targetScroll : window.scrollY);
  const pageTo = (y, fling) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    y = Math.max(0, Math.min(max, y));
    if (lenis) lenis.scrollTo(y, fling ? { duration: 0.9, force: true } : { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: fling ? 'smooth' : 'auto' });
  };
  const live = () => root.classList.contains('is-live');
  stage.addEventListener('pointerdown', (e) => {
    if (!live()) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { t: e.target };
    moved = 0;
    const v = state.v || base;
    if (pointers.size === 1) { drag = { x: e.clientX, y: e.clientY, v: { ...v }, t0: performance.now() }; pinched = false; page = null; }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: { ...v } };
      pinched = true; page = null;
    }
    try { stage.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = root.getBoundingClientRect();
      if (pointers.size === 1 && drag && drag.d === undefined) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        moved = Math.max(moved, Math.hypot(dx, dy));
        const canPan = e.pointerType === 'mouse' || drag.v.s > base.s * 1.03;
        if (canPan && moved > 3) {
          stage.classList.add('is-dragging');
          setView({ s: drag.v.s, tx: drag.v.tx + dx, ty: drag.v.ty + dy }, false);
          tip.classList.remove('is-on');
        } else if (!canPan && !pinched && (page || (moved > 14 && performance.now() - drag.t0 > 140))) {
          // (espera ~0,14 s: na pinça, o 2º dedo costuma encostar logo depois do 1º)
          // um dedo, sem zoom: a página segue o dedo
          const t = performance.now();
          if (!page) page = { y0: pageY(), fy: e.clientY, t, v: 0 };
          else { const dt = Math.max(1, t - page.t); page.v = 0.7 * page.v + 0.3 * ((e.clientY - page.ly) / dt); page.t = t; }
          page.ly = e.clientY;
          pageTo(page.y0 - (e.clientY - page.fy), false);
          tip.classList.remove('is-on');
        }
      } else if (pointers.size === 2 && drag && drag.d) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        moved = 99;
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        const s = clamp(drag.v.s * (d / drag.d), sLo(), sHi());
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
      // soltou o dedo rolando a página: ela continua um pouco, como na rolagem normal
      if (page && performance.now() - page.t < 120 && Math.abs(page.v) > 0.2) pageTo(pageY() - page.v * 380, true);
      drag = null; page = null; pinched = false;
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
      showTip(e, `Quadra ${l.q} · ${Q.n} lotes · ${fmt0.format(Q.amin)} a ${fmt0.format(Q.amax)} m²${Q.mar ? ' · beira-mar' : ''}${desde(Q)}`);
    } else {
      clearHover();
      showTip(e, l.comercial ? `Quadra ${l.q} · lote comercial` : `Quadra ${l.q} · Lote ${l.n} · ${fmt.format(l.area)} m²${l.v ? ` · ${reaisCurto(l.v)}` : ''}`);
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
  let fkey = 'todos';
  // quantos lotes cada filtro tem, no próprio botão
  chips.forEach((c) => {
    const k = c.dataset.filter, n = k === 'todos' ? residential : lots.filter(tests[k]).length;
    const sp = document.createElement('span'); sp.className = 'chip__n'; sp.textContent = String(n); c.appendChild(sp);
  });
  function setFilter(key) {
    fkey = key;
    chips.forEach((c) => { const on = c.dataset.filter === key; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    let n = 0;
    lots.forEach((l) => { const m = key !== 'todos' && tests[key](l); l.el.classList.toggle('is-match', m); if (m) n++; });
    svg.classList.toggle('is-filtered', key !== 'todos');
    count.textContent = key === 'todos' ? `${residential} lotes em 19 quadras` : `${n} ${n === 1 ? 'lote' : 'lotes'} neste filtro`;
    // cada quadra mostra quantos lotes dela entram no filtro; as que não têm nenhum ficam apagadas
    qWrap.querySelectorAll('.qbtn').forEach((b) => {
      const Q = quadras[b.dataset.q];
      const k = key === 'todos' ? Q.n : Q.lots.filter(tests[key]).length;
      b.querySelector('.qbtn__n').textContent = key === 'todos' || !k ? '' : String(k);
      b.classList.toggle('is-none', key !== 'todos' && k === 0);
      b.setAttribute('aria-label', key === 'todos' ? `Quadra ${Q.q}, ${Q.n} lotes` : `Quadra ${Q.q}, ${k} ${k === 1 ? 'lote' : 'lotes'} neste filtro`);
    });
    const q = state.q || (state.lot && state.lot.q);
    if (q) renderList(q);
    if (state.lot) updateSteps();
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
    renderList(l.q);
    // espaço que não quebra: a linha só quebra no ponto ("Quadra A ·" / "Lote 02"), nunca deixa o número sozinho
    $('lote-q').textContent = `Quadra\u00a0${l.q}\u00a0· Lote\u00a0${l.n}`;
    renderPreco(l);
    $('lote-area').textContent = `${fmt.format(l.area)} m²`;
    $('lote-med').textContent = `aprox. ${fmt1.format(l.w)} × ${fmt1.format(l.l)} m`;
    $('lote-st').textContent = l.comercial ? 'Lote comercial' : 'Disponível';
    $('lote-onde').textContent = `${l.q}${l.frenteMar ? ', na beira-mar' : ''} · ${quadras[l.q].n} lotes`;
    showPane('card');
    updateSteps();
    reveal(l);
  }
  // o valor de tabela e os planos de pagamento do lote
  const pag = $('lote-pag');
  $('lote-tabela').textContent = `Tabela de ${EMITIDA}, sujeita a confirmação.`;
  function renderPreco(l) {
    $('lote-valor').hidden = pag.hidden = !l.v;
    if (!l.v) return;
    const [int, cents] = reais(l.v).slice(3).split(',');
    $('lote-preco').textContent = int;
    $('lote-cents').textContent = `,${cents}`;
    $('lote-m2').textContent = `${reais(l.v / l.area)} por m²`;
    $('lote-planos').replaceChildren(...planosDe(l.v).map((p) => {
      const li = document.createElement('li');
      const linha = (tag, txt) => { const e = document.createElement(tag); e.textContent = txt; li.appendChild(e); };
      linha('b', `${p.vezes}× de ${reais(p.parcela)}`);
      linha('span', `Entrada de ${p.entrada}%: ${reais(p.valorEntrada)}`);
      linha('span', p.juros ? `Juros de ${p.juros}% ao mês · total ${reais(p.total)}` : 'Sem juros');
      return li;
    }));
  }
  // no celular a folha muda de altura ao abrir os planos: o mapa se ajusta ao espaço que sobra
  pag.addEventListener('toggle', () => { if (state.lot) reveal(state.lot); });
  // o lote escolhido fica na área livre do mapa (no celular, acima da folha)
  function reveal(l) {
    requestAnimationFrame(() => {
      if (mobile) layout(false);
      const v = state.v || base, c = l.c;
      const px = v.tx + c[0] * v.s, py = v.ty + c[1] * v.s;
      const fx = (free.x0 + free.x1) / 2, fy = (free.y0 + free.y1) / 2;
      if (py > free.y1 - 24 || py < free.y0 + 24 || px < free.x0 + 24 || px > free.x1 - 24) setView({ ...v, tx: v.tx + fx - px, ty: v.ty + fy - py }, true);
    });
  }
  function closeLot(show = true) {
    if (state.lot) state.lot.el.classList.remove('is-sel');
    const q = state.lot && state.lot.q, was = state.lot && state.lot.id;
    state.lot = null;
    if (!show) return;
    if (q && state.q !== q) focusQuadra(q);
    else if (state.q) { renderList(state.q); showPane('list'); } else showPane('empty');
    // de volta à lista, ela abre no lote que estava na ficha
    const row = was && rowsEl.querySelector(`.lrow[data-id="${was}"]`);
    // (rola só a lista: scrollIntoView rolaria a página junto)
    if (row) {
      row.classList.add('is-was');
      requestAnimationFrame(() => {
        const r1 = row.getBoundingClientRect(), r0 = rowsEl.getBoundingClientRect();
        rowsEl.scrollTop += (r1.top - r0.top) - (r0.height - r1.height) / 2;
      });
    }
  }
  card.querySelector('[data-action="fechar"]').addEventListener('click', () => closeLot(true));

  // ---------- painel: o que mostrar (geral, lista da quadra ou ficha) e o caminho ----------
  function showPane(which) {
    empty.hidden = which !== 'empty';
    listBox.hidden = which !== 'list';
    card.hidden = which !== 'card';
    root.classList.toggle('has-lot', which === 'card');
    root.classList.toggle('has-list', which === 'list');
    const q = state.q || (state.lot && state.lot.q);
    crumbQ.hidden = seps[0].hidden = !q;
    if (q) crumbQ.textContent = `Quadra ${q}`;
    crumbL.hidden = seps[1].hidden = !state.lot;
    if (state.lot) crumbL.textContent = `Lote ${state.lot.n}`;
    crumbs.classList.toggle('is-deep', !!q);
    if (mobile) requestAnimationFrame(() => layout(false));
  }
  crumbs.querySelector('[data-crumb="mapa"]').addEventListener('click', () => { if (state.q || state.lot || (state.v && state.v.s > base.s * 1.03)) overview(); });
  crumbQ.addEventListener('click', () => { const q = state.q || (state.lot && state.lot.q); closeLot(false); if (q) focusQuadra(q); });

  // a lista dos lotes da quadra (só dados do próprio site: lotes.json)
  const lotOk = (l) => !l.comercial && (fkey === 'todos' || tests[fkey](l));
  let listQ = null;
  function renderList(q) {
    const Q = quadras[q];
    if (!Q) return;
    if (q !== listQ) { rowsEl.scrollTop = 0; listQ = q; }
    const nOk = Q.lots.filter(lotOk).length;
    document.getElementById('lote-qh').textContent = `Quadra ${q}`;
    document.getElementById('lote-qs').textContent = `${Q.n} lotes · ${fmt0.format(Q.amin)} a ${fmt0.format(Q.amax)} m²${Q.mar ? ' · beira-mar' : ''}${desde(Q)}`
      + (fkey !== 'todos' ? ` · ${nOk} ${nOk === 1 ? 'entra' : 'entram'} no filtro` : '');
    const span = (cls, txt) => { const e = document.createElement('span'); e.className = cls; e.textContent = txt; return e; };
    const frag = document.createDocumentFragment();
    [...Q.lots].sort((a, b) => (+a.n) - (+b.n)).forEach((l) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lrow' + (l.comercial ? ' is-com' : '') + (fkey !== 'todos' && !lotOk(l) ? ' is-dim' : '') + (state.lot === l ? ' is-sel' : '');
      b.dataset.id = l.id;
      b.disabled = !!l.comercial;
      b.append(span('lrow__n', l.n), span('lrow__a', `${fmt0.format(l.area)} m²`), span('lrow__v', l.v ? reaisCurto(l.v) : ''),
        span('lrow__m', l.comercial ? 'comercial' : `${fmt1.format(l.w)} × ${fmt1.format(l.l)} m`));
      if (l.frenteMar && !l.comercial) b.append(span('lrow__t', 'beira-mar'));
      b.setAttribute('aria-label', l.comercial ? `Lote ${l.n}, comercial` : `Lote ${l.n}, ${fmt0.format(l.area)} metros quadrados${l.frenteMar ? ', beira-mar' : ''}${l.v ? `, ${reaisCurto(l.v)}` : ''}`);
      li.appendChild(b); frag.appendChild(li);
    });
    rowsEl.replaceChildren(frag);
  }
  rowsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.lrow');
    if (!b || b.disabled) return;
    const l = byId.get(b.dataset.id);
    if (l) select(l);
  });
  // passar o mouse (ou o foco do teclado) numa linha acende o lote no mapa
  const light = (e, on) => {
    const b = e.target.closest && e.target.closest('.lrow');
    const l = b && byId.get(b.dataset.id);
    if (l) l.el.classList.toggle('is-hl', on);
  };
  rowsEl.addEventListener('pointerover', (e) => light(e, true));
  rowsEl.addEventListener('pointerout', (e) => light(e, false));
  rowsEl.addEventListener('focusin', (e) => light(e, true));
  rowsEl.addEventListener('focusout', (e) => light(e, false));

  // setas da ficha: lote anterior e próximo da mesma quadra (dentro do filtro, se houver)
  function stepList() {
    const l = state.lot;
    if (!l) return [];
    return quadras[l.q].lots.filter((x) => x === l || lotOk(x)).sort((a, b) => (+a.n) - (+b.n));
  }
  function updateSteps() {
    const arr = stepList(), i = arr.indexOf(state.lot);
    card.querySelectorAll('.lote__step').forEach((b) => {
      const t = arr[i + (+b.dataset.step)];
      b.disabled = !t;
      b.setAttribute('aria-label', t ? `Ir para o lote ${t.n}` : (+b.dataset.step < 0 ? 'Este é o primeiro lote' : 'Este é o último lote'));
      b.title = t ? `Lote ${t.n}` : '';
    });
  }
  card.querySelectorAll('.lote__step').forEach((b) => b.addEventListener('click', () => {
    const arr = stepList(), t = arr[arr.indexOf(state.lot) + (+b.dataset.step)];
    if (t) select(t);
  }));
  card.querySelector('[data-action="quero"]').addEventListener('click', () => {
    if (state.lot) lead.open({ lot: state.lot });
  });

  // tela que mudou muito de tamanho: refaz as camadas (com calma, fora da montagem)
  let rzT = 0;
  new ResizeObserver(() => { layout(); clearTimeout(rzT); rzT = setTimeout(() => { if (layers) refreshLayers(); }, 900); }).observe(root);
  layout();
  return {
    frame,
    prewarm,
    lots,
    select: (id) => { const l = byId.get(id); if (l) { focusQuadra(l.q); select(l); } },
  };
}
