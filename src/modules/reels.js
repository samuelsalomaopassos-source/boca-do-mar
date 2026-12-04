// Cenas de scroll: o passeio tocado pela rolagem, desenhado num canvas.
// Cada unidade de "len" equivale a uma altura de tela de rolagem.
// As cenas tocam como vídeo de verdade (H.264 + WebCodecs, 24 quadros por segundo);
// navegadores sem WebCodecs recebem as fotos WebP (12 por segundo).
import { VSeq, videoSupport } from './vseq.js';
import { VP, measureViewport } from './viewport.js';
import { CAPA_LEN } from './capa.js';

// Ritmo no modelo do Ardmere: em cada parada a câmera anda e depois fica parada (cerca de 70% andando, 30% parada);
// a fala do corretor só aparece com a câmera parada. Os trechos andando chegam e saem das paradas desacelerando
// (ein/eout, em telas), sem mudar a velocidade no meio (as emendas entre as cenas continuam casadas).
// Os trechos andando ficaram 15% mais curtos para o passeio não crescer demais com as paradas.
const TRAVEL = 0.85;
const T = (x) => Math.round(x * TRAVEL * 1000) / 1000;
const CONFIG = {
  a: [
    // a capa: o 1º quadro do mar parado, com o céu, o nome, a terra e o reflexo por cima (capa.js)
    { id: 'capa', seq: 'mar', at: 0, len: CAPA_LEN },
    { id: 'mar', seq: 'mar', len: T(1.6), ein: 0.35, eout: 0.35 },
    { id: 'p1', seq: 'mar', at: 1, len: 1.0, stop: '01' },
    { id: 't1', seq: 't1', len: T(2.6), ein: 0.35 },
    { id: 'portal', seq: 'portal', len: T(1.0), eout: 0.3 },
    { id: 'p2', seq: 'portal', at: 1, len: 1.0, stop: '02' },
    { id: 'arco', seq: 'arco', len: T(2.2), ein: 0.3 },
    // a rotatória para no ponto marcado pelo Samuel (movimento leve) e dali o passeio já sobe
    { id: 'rotatoria', seq: 'rotatoria', len: T(1.1), eout: 0.3 },
    { id: 'p3', seq: 'rotatoria', at: 1, len: 1.0, stop: '03' },
    // da rotatória o passeio sobe, mostra o lazer de cima (a cena real do cliente) e desce até a piscina
    { id: 't2a', seq: 't2a', len: T(1.6), ein: 0.3 },
    { id: 'aereo', seq: 'aereo', len: T(1.2), eout: 0.3 },
    { id: 'p4', seq: 'aereo', at: 1, len: 1.0, stop: '04' },
    { id: 't2b', seq: 't2b', len: T(1.3), ein: 0.3 },
    { id: 'piscina', seq: 'piscina', len: T(1.6), eout: 0.35 },
    { id: 'p5', seq: 'piscina', at: 1, len: 1.0, stop: '05' },
  ],
  b: [
    { id: 'lazer', seq: 'lazer', len: T(1.6), eout: 0.3 },
    { id: 'p6', seq: 'lazer', at: 1, len: 1.0, stop: '06' },
    { id: 't3', seq: 't3', len: T(2.2), ein: 0.3 },
    { id: 'voo', seq: 'voo', len: T(1.7), gradeOut: true, eout: 0.3 },
    { id: 'p7', seq: 'voo', at: 1, len: 1.0, grade: false, stop: '07' },
    // a câmera desce até olhar reto para baixo e termina no mapa oficial (o mapa do site assume dali)
    { id: 'mapa', seq: 'mapa', len: T(1.6), grade: false, ein: 0.3 },
    // a planta chega numa onda vinda do mar, os lotes se desenham, a câmera gira até o norte e sobe
    { id: 'map', fx: 'map', from: 'mapa', len: 3.2 },
  ],
};

// arco do portal no último quadro da sequência "portal" (coordenadas 0–1 do quadro 16:9)
const ARCH = { l: 0.295, r: 0.79, base: 0.745, apex: { x: 0.545, y: 0.245 }, cx: 0.545, cy: 0.56 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function variant() {
  return window.innerWidth / window.innerHeight < 0.9 ? 'm' : 'd';
}

// fotos WebP (reserva): mesma interface da VSeq
class ImgSeq {
  constructor(name, n, v) {
    this.name = name; this.n = n; this.v = v;
    this.imgs = new Array(n); this.ok = new Array(n).fill(false);
    this.bytes = n * (v === 'm' ? 42000 : 140000);
  }
  load(onBytes) {
    if (this.promise) return this.promise;
    this.promise = new Promise((resolve) => {
      let i = 0, active = 0, count = 0;
      const per = this.bytes / this.n;
      const next = () => {
        while (active < 6 && i < this.n) {
          const idx = i++;
          active++;
          const img = new Image();
          img.decoding = 'async';
          img.src = `media/seq/${this.name}/${this.v}/${String(idx + 1).padStart(3, '0')}.webp`;
          const done = () => { active--; count++; onBytes && onBytes(per); this.onFrame && this.onFrame(this, idx); if (count >= this.n) resolve(this); else next(); };
          img.onload = () => {
            (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { this.imgs[idx] = img; this.ok[idx] = true; done(); });
          };
          img.onerror = done;
        }
      };
      next();
    });
    return this.promise;
  }
  get(i) { return this.ok[i] ? this.imgs[i] : null; }
  nearest(idx) {
    if (this.ok[idx]) return this.imgs[idx];
    for (let d = 1; d < this.n; d++) {
      if (idx - d >= 0 && this.ok[idx - d]) return this.imgs[idx - d];
      if (idx + d < this.n && this.ok[idx + d]) return this.imgs[idx + d];
    }
    return null;
  }
  request() {}
  pin() {}
  release() {}
}

const store = { mode: 'img', v: 'd', man: {}, seqs: new Map() };

function seqFor(name) {
  if (store.seqs.has(name)) return store.seqs.get(name);
  const m = store.man[name];
  if (!m) return null;
  let s;
  if (store.mode === 'video' && m.codec) {
    s = new VSeq(name, { ...m, url: `media/vid/${name}/${store.v}.bin` });
    s.bytes = m.s.reduce((a, x) => a + x[1], 0);
    s.onError = () => fallback(name);
  } else {
    s = new ImgSeq(name, m.ni || m.n, store.v);
  }
  store.seqs.set(name, s);
  return s;
}

// se o decodificador falhar numa cena, ela passa para as fotos
function fallback(name) {
  const old = store.seqs.get(name);
  if (!old || old instanceof ImgSeq) return;
  const m = store.man[name];
  const s = new ImgSeq(name, m.ni || m.n, store.v);
  s.onFrame = old.onFrame;
  store.seqs.set(name, s);
  try { old.release(); } catch (e) { /* nada */ }
  s.load();
}

// iPhone (Safari 26 em diante): o que é fixo ou sticky não é desenhado atrás da barra flutuante do Safari nem da
// barra de status; ali aparece o que rola normalmente. Por isso, atrás da cena presa, duas faixas comuns (que rolam)
// seguem a tela com a cor da borda de baixo e da borda de cima do quadro atual: a cena parece ocupar a tela inteira.
// A cor é igual em toda a altura da faixa, então se a faixa chegar um quadro atrasado ninguém percebe.
const AMBIENT = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function makeAmbient(section) {
  const wrap = document.createElement('div');
  wrap.className = 'reel__amb';
  wrap.setAttribute('aria-hidden', 'true');
  const band = (cls) => {
    const c = document.createElement('canvas');
    // poucas cores na largura: manchas largas e suaves, esticadas pelo navegador
    c.width = 8; c.height = 1;
    c.className = `reel__band ${cls}`;
    wrap.appendChild(c);
    const g = c.getContext('2d');
    g.fillStyle = '#0A2E36'; g.fillRect(0, 0, 8, 1);
    return { c, g, img: g.createImageData(8, 1), y: NaN };
  };
  const a = { wrap, b: band('reel__band--b'), t: band('reel__band--t'), col: new Float32Array(48), top: 1 };
  section.insertBefore(wrap, section.firstChild);
  return a;
}
// as cores das bordas de cada cena vêm prontas no manifesto (vpack.py: 8 cores em cima e 8 embaixo por foto de reserva)
const edgeCache = new Map();
function edgesOf(name) {
  if (edgeCache.has(name)) return edgeCache.get(name);
  const m = store.man[name];
  let e = null;
  if (m && m.edge && m.edge.c) {
    const bin = atob(m.edge.c), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    e = { step: m.edge.step, k: m.edge.k, cols: m.edge.cols, u };
  }
  edgeCache.set(name, e);
  return e;
}
function edgeAt(name, f, out) {
  const e = edgesOf(name);
  if (!e || e.cols !== 8) return false;
  const per = 48, x = clamp(f / e.step, 0, e.k - 1), i0 = Math.floor(x), i1 = Math.min(e.k - 1, i0 + 1), t = x - i0;
  for (let j = 0; j < per; j++) out[j] = e.u[i0 * per + j] * (1 - t) + e.u[i1 * per + j] * t;
  return true;
}
const SHADE = [7, 30, 36];
function paintBand(band, col, off, o) {
  const d = band.img.data;
  for (let i = 0; i < 8; i++) {
    for (let c = 0; c < 3; c++) d[i * 4 + c] = col[off + i * 3 + c] * (1 - o) + SHADE[c] * o;
    d[i * 4 + 3] = 255;
  }
  band.g.putImageData(band.img, 0, 0);
}
const barEl = typeof document !== 'undefined' ? document.getElementById('topo') : null;

function sourceSize(img) {
  if (img.naturalWidth) return [img.naturalWidth, img.naturalHeight];
  if (img.displayWidth) return [img.displayWidth, img.displayHeight]; // VideoFrame
  return [img.width, img.height];
}

class Reel {
  constructor(section) {
    this.section = section;
    this.key = section.dataset.reel;
    this.segs = CONFIG[this.key].map((s) => {
      const sg = { ...s, base: s.len };
      sg.len = s.len + (s.ein || 0) / 2 + (s.eout || 0) / 2;
      return sg;
    });
    this.total = this.segs.reduce((a, s) => a + s.len, 0);
    let acc = 0;
    this.segs.forEach((s, i) => { s.i = i; s.start = acc; acc += s.len; s.end = acc; });
    this.canvas = section.querySelector('.reel__canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    const byId = Object.fromEntries(this.segs.map((sg) => [sg.id, sg]));
    // as legendas são as falas do corretor: cada parada entra por partes (número, título, texto, dados)
    this.caps = [...section.querySelectorAll('.cap')].map((el) => {
      const sg = byId[el.dataset.seg];
      const a = sg ? sg.start + sg.len * +el.dataset.a : +el.dataset.in;
      const b = sg ? sg.start + sg.len * +el.dataset.b : +el.dataset.out;
      const parts = el.classList.contains('cap--small') ? [] : [...el.children].map((ch) => ({ el: ch, o: -1 }));
      return { el, a, b, o: -1, parts };
    });
    this.scrim = section.querySelector('.reel__scrim');
    this.scrimO = -1;
    this.amb = AMBIENT ? makeAmbient(section) : null;
    this.bar = section.querySelector('.reel__loading span');
    this.started = false;
    this.loaded = 0;
    // a primeira cena baixada (a tela de carregamento acompanha o progresso dela)
    this.firstCbs = [];
    this.firstP = new Promise((res) => { this.firstDone = res; });
    this.u = 0; this.su = 0; this.lastDrawn = -1; this.dir = 1; this.cur = 0; this.vel = 0; this.t = 0;
    // a cena fica presa por total telas pequenas de rolagem; a altura dela é a tela grande
    section.style.height = `${(this.total + 1) * 100}vh`;
    section.style.height = `calc(${this.total} * 100svh + 100lvh)`;
    this.measure();
  }
  measure() {
    const r = this.section.getBoundingClientRect();
    this.top = r.top + window.scrollY;
    // unidade da rolagem = tela pequena (estável no Safari); o canvas cobre a tela grande
    measureViewport();
    this.vh = VP.s;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(window.innerWidth * dpr), h = Math.round(VP.l * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.lastDrawn = -1; }
    const an = this.section.querySelector('[data-anchor-end]');
    if (an) an.style.top = `${((this.total - +an.dataset.anchorEnd) * this.vh).toFixed(0)}px`;
    this.secH = r.height;
    if (this.amb) {
      // a de baixo cobre da linha da tela pequena até bem abaixo da tela grande (barra aberta ou recolhida)
      this.amb.b.c.style.height = `${VP.l - VP.s + 420}px`;
      this.amb.t.c.style.height = '340px';
      this.amb.b.y = this.amb.t.y = NaN;
    }
  }
  // as faixas acompanham a cena presa (mesma conta do sticky: entre o topo e o fim da seção)
  placeAmbient(scrollY) {
    const a = this.amb;
    const st = clamp(scrollY - this.top, 0, Math.max(0, this.secH - VP.l));
    const yb = Math.round(st + VP.s - 220), yt = Math.round(st - 200);
    if (yb !== a.b.y) { a.b.y = yb; a.b.c.style.transform = `translate3d(0,${yb}px,0)`; }
    if (yt !== a.t.y) { a.t.y = yt; a.t.c.style.transform = `translate3d(0,${yt}px,0)`; }
  }
  // cor das bordas do quadro que está na tela, com as mesmas sombras que a cena põe por cima
  ambient(seg, local, ga) {
    const a = this.amb;
    // posição em quadros do vídeo (o manifesto tem o total, também quando a cena toca pelas fotos de reserva)
    let name = seg.seq, at = local;
    if (!name && seg.fx === 'map') { name = seg.from; at = 1; }
    const m = name && store.man[name];
    const f = m ? at * (m.n - 1) : 0;
    if (!name || !edgeAt(name, f, a.col)) return;
    // no fim do passeio B o painel escuro da escolha ocupa a base da tela
    const dark = seg.fx === 'map' ? smooth(0.55, 0.8, local) : 0;
    // em cima, com a barra do site à mostra, a faixa fica da cor dela
    a.top += ((barEl && !barEl.classList.contains('is-hidden') ? 1 : 0) - a.top) * 0.3;
    // embaixo: a faixa escura da legenda (grade) e a sombra das falas, como na base da cena
    const ob = 1 - (1 - 0.74 * ga) * (1 - 0.6 * Math.max(0, this.scrimO)) * (1 - dark) * 0.92;
    paintBand(a.b, a.col, 24, Math.min(1, ob));
    paintBand(a.t, a.col, 0, Math.min(1, Math.max(a.top, dark, 0.1)));
  }
  load() {
    if (this.started) return;
    this.started = true;
    const seqs = [...new Set(this.segs.filter((s) => s.seq).map((s) => seqFor(s.seq)).filter(Boolean))];
    const total = seqs.reduce((a, s) => a + s.bytes, 0) || 1;
    let got = 0;
    const tick = (b) => {
      got += b;
      this.loaded = Math.min(1, got / total);
      if (this.bar) this.bar.style.transform = `scaleX(${this.loaded})`;
    };
    const fTotal = (seqs[0] && seqs[0].bytes) || 1;
    let fGot = 0;
    const tickFirst = (b) => {
      tick(b);
      fGot += b;
      const f = Math.min(1, fGot / fTotal);
      for (const cb of this.firstCbs) cb(f);
    };
    if (!seqs.length) this.firstDone();
    // carrega em ordem: a primeira cena antes das outras
    const all = seqs.reduce((p, s, i) => p.then(() => s.load(i ? tick : tickFirst).catch(() => fallback(s.name)).then(() => { if (!i) this.firstDone(); })), Promise.resolve());
    all.then(() => {
      this.loaded = 1;
      if (this.bar) this.bar.style.transform = 'scaleX(1)';
      this.section.classList.add('is-loaded');
      this.lastDrawn = -1;
      this.onLoaded && this.onLoaded();
    });
  }
  // progresso no vídeo (0 a 1) na posição u: parado (at), linear, ou desacelerando nas pontas sem mudar a velocidade do meio
  pos(seg, u) {
    if (seg.at != null) return seg.at;
    const x = clamp(u - seg.start, 0, seg.len);
    const ei = seg.ein || 0, eo = seg.eout || 0;
    if (!ei && !eo) return seg.len ? x / seg.len : 0;
    let p;
    if (ei && x < ei) p = (x * x) / (2 * ei);
    else if (eo && x > seg.len - eo) { const y = x - (seg.len - eo); p = seg.len - eo - ei / 2 + y - (y * y) / (2 * eo); }
    else p = x - ei / 2;
    return clamp(p / seg.base);
  }
  progress(scrollY) {
    return clamp((scrollY - this.top) / this.vh, -1, this.total + 1);
  }
  near(scrollY) {
    const u = this.progress(scrollY);
    return u > -2.5 && u < this.total + 1.2;
  }
  seg(u) {
    return this.segs.find((s) => u >= s.start && u <= s.end) || this.segs[this.segs.length - 1];
  }
  update(scrollY) {
    const u = clamp(this.progress(scrollY), 0, this.total);
    if (Math.abs(u - this.u) > 1e-5) this.dir = u > this.u ? 1 : -1;
    this.u = u;
    // suaviza o avanço do quadro para não pular (pelo tempo, igual em telas de 60 e de 120 Hz)
    const now = performance.now();
    const dt = this.t ? Math.min(0.1, Math.max(0.001, (now - this.t) / 1000)) : 1 / 60;
    this.t = now;
    const prev = this.su;
    this.su += (u - this.su) * (1 - Math.exp(-dt / 0.06));
    if (Math.abs(u - this.su) < 0.0005) this.su = u;
    const su = this.su;
    // velocidade da rolagem em telas por segundo: decide quantos GOPs decodificar à frente
    this.vel += (Math.abs(su - prev) / dt - this.vel) * Math.min(1, dt * 8);
    this.schedule(su);
    if (Math.abs(su - this.lastDrawn) > 0.0004 || this.dirty) { this.dirty = false; this.draw(su); this.lastDrawn = su; }
    if (this.amb) this.placeAmbient(scrollY);
    let scrim = 0;
    for (const c of this.caps) {
      const n = c.parts.length;
      // com partes: a entrada é mais longa e cada parte sobe um pouco depois da anterior
      const win = n ? 0.36 : 0.22;
      const r = clamp((u - c.a) / win);
      const fadeIn = n ? (r > 0 ? 1 : 0) : smooth(c.a, c.a + win, u);
      const fadeOut = 1 - smooth(c.b - 0.22, c.b, u);
      const o = Math.min(fadeIn, fadeOut);
      if (!n) scrim = Math.max(scrim, o * 0.6);
      else scrim = Math.max(scrim, Math.min(smooth(0, 0.5, r), fadeOut));
      if (Math.abs(o - c.o) > 0.002 || (n && r !== c.r)) {
        c.o = o; c.r = r;
        const y = n ? -(1 - fadeOut) * 18 : (1 - fadeIn) * 26 - (1 - fadeOut) * 18;
        c.el.style.opacity = o.toFixed(3);
        c.el.style.transform = `translateY(${y.toFixed(1)}px)`;
        c.el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        for (let i = 0; i < n; i++) {
          const p = c.parts[i];
          const k = smooth(0, 1, clamp((r - i * 0.16) / 0.5));
          if (Math.abs(k - p.o) < 0.002) continue;
          p.o = k;
          p.el.style.opacity = k.toFixed(3);
          p.el.style.transform = k >= 1 ? '' : `translateY(${((1 - k) * 22).toFixed(1)}px)`;
        }
      }
    }
    // a sombra por baixo das falas acompanha a legenda que está na tela (fica legível sobre qualquer quadro)
    if (this.scrim && Math.abs(scrim - this.scrimO) > 0.004) { this.scrimO = scrim; this.scrim.style.opacity = scrim.toFixed(3); }
  }
  // pede ao decodificador os quadros de agora e das pontas das cenas vizinhas; solta as distantes
  schedule(u) {
    const seg = this.seg(u);
    this.cur = seg.i;
    const local = seg.seq ? this.pos(seg, u) : seg.len ? clamp((u - seg.start) / seg.len) : 0;
    const want = new Set();
    const ask = (sg, at, dir, main = false) => {
      if (!sg) return;
      if (sg.fx === 'arch') { ask(this.segs.find((x) => x.id === sg.from), 1, -1); ask(this.segs.find((x) => x.id === sg.to), 0, 1); return; }
      if (sg.fx === 'map') { ask(this.segs.find((x) => x.id === sg.from), 1, -1); return; }
      const s = seqFor(sg.seq);
      if (!s) return;
      // a mesma cena pedida de novo neste ciclo (o fim da "mapa" para a montagem, enquanto ela ainda toca):
      // guarda o quadro sem mexer na janela da posição atual
      if (want.has(s)) { s.pin(Math.round(at * (s.n - 1))); return; }
      want.add(s);
      // a cena atual decodifica em duas pistas e olha mais longe quando a rolagem acelera
      const fps = main ? (this.vel * (s.n - 1)) / sg.len : 0;
      s.request(Math.round(at * (s.n - 1)), dir, fps, main ? 2 : 1);
    };
    ask(seg, local, this.dir, true);
    if (local > 0.6) ask(this.segs[seg.i + 1], 0, 1);
    if (local < 0.4) ask(this.segs[seg.i - 1], 1, -1);
    for (const sg of this.segs) {
      if (!sg.seq) continue;
      const s = seqFor(sg.seq);
      if (s && !want.has(s) && Math.abs(sg.i - seg.i) > 1) s.release();
    }
  }
  releaseAll() {
    for (const sg of this.segs) { const s = sg.seq && seqFor(sg.seq); if (s) s.release(); }
    this.lastDrawn = -1;
  }
  // a cena atual já tem os quadros decodificados? (usado na gravação do passeio)
  ready() {
    const u = this.su;
    const seg = this.seg(u);
    if (seg.fx === 'arch') {
      const a = seqFor(seg.from), b = seqFor(seg.to);
      return !!(a && b && a.get(a.n - 1) && b.get(0));
    }
    if (seg.fx === 'map') { const a = seqFor(seg.from); return !!(a && a.get(a.n - 1)); }
    const s = seqFor(seg.seq);
    if (!s) return true;
    const f = this.pos(seg, u) * (s.n - 1);
    const i0 = Math.floor(f), i1 = Math.min(s.n - 1, i0 + 1);
    return !!(s.get(i0) && (f - i0 < 0.02 || s.get(i1)));
  }
  cover(img, scale = 1, fx = 0.5, fy = 0.5) {
    const W = this.canvas.width, H = this.canvas.height;
    const [iw, ih] = sourceSize(img);
    const ir = iw / ih, cr = W / H;
    let dw, dh;
    if (cr > ir) { dw = W; dh = W / ir; } else { dh = H; dw = H * ir; }
    const bx = (W - dw) / 2, by = (H - dh) / 2;
    // escala em torno do ponto (fx, fy) do quadro
    const px = bx + dw * fx, py = by + dh * fy;
    const x = px - (px - bx) * scale, y = py - (py - by) * scale;
    return { x, y, w: dw * scale, h: dh * scale };
  }
  drawImg(img, alpha = 1, scale = 1, fx = 0.5, fy = 0.5) {
    if (!img) return null;
    const r = this.cover(img, scale, fx, fy);
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(img, r.x, r.y, r.w, r.h);
    this.ctx.globalAlpha = 1;
    return r;
  }
  drawSeq(name, local, opts = {}) {
    const s = seqFor(name);
    if (!s) return null;
    const ff = clamp(local, 0, 1) * (s.n - 1);
    const i0 = Math.floor(ff), i1 = Math.min(s.n - 1, i0 + 1), t = ff - i0;
    const a = s.nearest(i0);
    const r = this.drawImg(a, 1, opts.scale, opts.fx, opts.fy);
    const b = s.get(i1);
    // contadores da gravação de teste (?film): quadro exato que faltou na hora de desenhar
    const st = window.__bdmStats;
    if (st) { st.draws++; if (a !== s.get(i0)) st.miss++; if (!a) st.empty++; }
    if (t > 0.02 && b && a === s.get(i0)) this.drawImg(b, t, opts.scale, opts.fx, opts.fy);
    return r;
  }
  grade(a = 1) {
    // escurece a base do quadro para a legenda (faz parte do filme)
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    if (!this.g || this.gH !== H) {
      this.g = ctx.createLinearGradient(0, H, 0, H * 0.4);
      this.g.addColorStop(0, 'rgba(6,26,31,0.74)');
      this.g.addColorStop(0.45, 'rgba(6,26,31,0.3)');
      this.g.addColorStop(1, 'rgba(6,26,31,0)');
      this.gH = H;
    }
    ctx.fillStyle = this.g;
    ctx.globalAlpha = a;
    ctx.fillRect(0, H * 0.4, W, H * 0.6);
    ctx.globalAlpha = 1;
  }
  draw(u) {
    const ctx = this.ctx;
    const seg = this.seg(u);
    const local = seg.seq ? this.pos(seg, u) : seg.len ? clamp((u - seg.start) / seg.len) : 0;
    ctx.fillStyle = '#0A2E36';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (seg.seq) {
      const r = this.drawSeq(seg.seq, local);
      if (r && !this.section.classList.contains('is-live')) this.section.classList.add('is-live');
      if (seg.veil) {
        // véu para a frase final ler bem sobre o mapa claro
        ctx.fillStyle = `rgba(6,26,31,${(0.42 * smooth(0.3, 0.9, local)).toFixed(3)})`;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    } else if (seg.fx === 'arch') {
      this.drawArch(seg, local);
    } else if (seg.fx === 'map') {
      this.drawMap(seg, local);
    }
    // durante a descida (cena "mapa") a escolha fica preparada por baixo; só sai dela fora das duas cenas.
    // (antes ela era escondida e preparada de novo a cada quadro da descida, recalculando o mapa inteiro)
    const pre = seg.id === 'mapa';
    if (seg.fx !== 'map' && this.mapOn && (!pre || this.mapFx)) {
      // voltando da montagem para a descida: esconde as camadas dela uma vez (a descida prepara de novo)
      this.mapFx = false;
      if (!pre) this.mapOn = false;
      this.onMapFx && this.onMapFx(-1);
    }
    if (pre && this.onMapPre) { this.onMapPre(local); this.mapOn = true; }
    // a faixa escura da legenda some antes da câmera olhar para baixo (o mapa assume sem diferença de tom)
    let ga = 1;
    if (seg.grade === false || (seg.fx === 'map' && seg.from === 'mapa')) ga = 0;
    else if (seg.gradeOut) ga = 1 - smooth(0.7, 1, local);
    if (ga > 0.001) this.grade(ga);
    if (this.amb) this.ambient(seg, local, ga);
  }
  // fim do passeio B: o voo para devagar, o fundo escurece e o mapa (no DOM, ver map.js) toma conta
  drawMap(seg, t) {
    // com a cena "mapa" a câmera já termina olhando reto para baixo: o mapa assume sem empurrão
    const top = seg.from === 'mapa';
    const ps = top ? 1 : 1 + 0.045 * smooth(0, 0.22, t);
    this.drawSeq(seg.from, 1, { scale: ps });
    const dk = top ? smooth(0.05, 0.12, t) : smooth(0.08, 0.3, t);
    if (dk > 0) {
      this.ctx.fillStyle = `rgba(10,46,54,${dk.toFixed(3)})`;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    this.mapOn = true; this.mapFx = true;
    // o último quadro da cena vai para o véu do mapa (a planta aparece numa onda por baixo dele)
    const src = seqFor(seg.from);
    const last = src ? src.get(src.n - 1) || src.nearest(src.n - 1) : null;
    this.onMapFx && this.onMapFx(t, ps, top ? 'top' : 'persp', last);
  }
  drawArch(seg, t) {
    const ctx = this.ctx;
    const e = easeInOut(t);
    // o portal se aproxima do arco
    const zoom = 1 + 0.55 * e;
    const m = variant() === 'm';
    const fxc = m ? (ARCH.cx - 0.3417) / 0.3167 : ARCH.cx;
    const r = this.drawSeq(seg.from, 1, { scale: zoom, fx: fxc, fy: ARCH.cy });
    if (!r) return;
    // no celular os quadros são um recorte vertical do centro (608 de 1920 px)
    const mx = m ? (x) => (x - 0.3417) / 0.3167 : (x) => x;
    const P = (x, y) => [r.x + r.w * mx(x), r.y + r.h * y];
    const grow = 1 + 11 * Math.pow(e, 3);
    const [cx, cy] = P(ARCH.cx, ARCH.base);
    const pts = (fn) => fn.map(([x, y]) => { const [px, py] = P(x, y); return [cx + (px - cx) * grow, cy + (py - cy) * grow]; });
    const L = ARCH.l, R = ARCH.r, B = ARCH.base, A = ARCH.apex;
    const p = pts([[L, B], [L + 0.015, B - 0.29], [A.x - 0.12, A.y + 0.025], [A.x, A.y], [A.x + 0.12, A.y + 0.025], [R - 0.015, B - 0.29], [R, B]]);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]);
    ctx.bezierCurveTo(p[4][0], p[4][1], p[5][0], p[5][1], p[6][0], p[6][1]);
    ctx.lineTo(p[6][0], this.canvas.height * 4);
    ctx.lineTo(p[0][0], this.canvas.height * 4);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    this.drawSeq(seg.to, 0, { scale: 1.3 - 0.3 * e });
    ctx.restore();
    ctx.lineWidth = Math.max(2, 7 * grow * (this.canvas.width / 1600));
    ctx.strokeStyle = `rgba(217,152,74,${(1 - e) * 0.9})`;
    ctx.stroke();
    ctx.restore();
  }
}

export function initReels({ reduce }) {
  if (reduce) {
    document.documentElement.classList.add('reduce');
    return { update() {}, measure() {}, reels: [], ready: () => true };
  }
  const reels = [...document.querySelectorAll('[data-reel]')].map((s) => new Reel(s));
  const measure = () => reels.forEach((r) => r.measure());
  window.addEventListener('resize', () => { measure(); }, { passive: true });
  window.addEventListener('load', measure);
  store.v = variant();
  const conn = navigator.connection || {};
  const light = store.v === 'm' || conn.saveData || /2g|3g/.test(conn.effectiveType || '');
  let go = false;
  // um quadro novo decodificado pede um novo desenho da cena
  const kick = () => reels.forEach((r) => { r.dirty = true; });
  const boot = (async () => {
    try {
      store.man = await (await fetch(`media/vid/manifest-${store.v}.json`)).json();
    } catch (e) { store.man = {}; }
    const sample = Object.values(store.man).find((m) => m.codec);
    store.mode = sample && (await videoSupport(sample)) ? 'video' : 'img';
    document.documentElement.dataset.reelMode = store.mode;
    go = true;
    // no computador o passeio B já vem logo depois do A; no celular ou com economia de dados, só quando chegar perto
    if (!light) reels.forEach((r, i) => { r.onLoaded = () => reels[i + 1] && reels[i + 1].load(); });
    reels.forEach((r) => r.segs.forEach((sg) => { const s = sg.seq && seqFor(sg.seq); if (s) s.onFrame = kick; }));
    // com a tela de carregamento na frente, a primeira cena já começa a baixar; sem ela, depois da capa aparecer
    setTimeout(() => reels[0] && reels[0].load(), document.documentElement.classList.contains('is-loading') ? 0 : 400);
  })();
  return {
    reels,
    measure,
    boot,
    // progresso (0 a 1) da primeira cena do passeio; a promessa resolve quando ela está toda na memória
    firstScene(cb) {
      const r = reels[0];
      if (!r) return Promise.resolve();
      if (cb) r.firstCbs.push(cb);
      return boot.then(() => r.firstP);
    },
    ready: () => reels.every((r) => !r.near(window.scrollY) || r.ready()),
    update(scrollY) {
      if (!go) return;
      for (const r of reels) {
        const u = r.progress(scrollY);
        if (u > -3.5) r.load();
        if (r.near(scrollY)) r.update(scrollY);
        else if (r.u !== -9) { r.releaseAll(); r.u = -9; }
      }
    },
  };
}
