// Cenas de scroll: sequências de quadros tocadas pela rolagem, desenhadas num canvas.
// Cada unidade de "len" equivale a uma altura de tela de rolagem.

const CONFIG = {
  a: [
    { id: 'mar', seq: 'mar', n: 61, len: 1.6 },
    { id: 't1', seq: 't1', n: 77, len: 2.027 },
    { id: 'portal', seq: 'portal', n: 61, len: 1.0 },
    { id: 'arch', fx: 'arch', from: 'portal', to: 'rotatoria', len: 0.55 },
    { id: 'rotatoria', seq: 'rotatoria', n: 61, len: 1.8 },
    { id: 't2', seq: 't2', n: 81, len: 2.4 },
    { id: 'piscina', seq: 'piscina', n: 61, len: 1.6 },
  ],
  b: [
    { id: 'lazer', seq: 'lazer', n: 61, len: 1.6 },
    { id: 't3', seq: 't3', n: 83, len: 2.187 },
    { id: 'voo', seq: 'voo', n: 61, len: 1.7 },
    { id: 'map', seq: 'fusao', n: 41, len: 1.1, veil: true },
  ],
};

// arco do portal no último quadro da sequência "portal" (coordenadas 0–1 do quadro 16:9)
const ARCH = { l: 0.295, r: 0.79, base: 0.745, apex: { x: 0.545, y: 0.245 }, cx: 0.545, cy: 0.56 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const loaded = new Map(); // nome -> { imgs: [], ready: Set }

function variant() {
  return window.innerWidth / window.innerHeight < 0.9 ? 'm' : 'd';
}

function loadSeq(name, n, onProgress) {
  if (loaded.has(name)) return loaded.get(name);
  const v = variant();
  const s = { imgs: new Array(n), ok: new Array(n).fill(false), count: 0, n, promise: null };
  loaded.set(name, s);
  s.promise = new Promise((resolve) => {
    let i = 0, active = 0;
    const MAX = 6;
    const next = () => {
      while (active < MAX && i < n) {
        const idx = i++;
        active++;
        const img = new Image();
        img.decoding = 'async';
        img.src = `media/seq/${name}/${v}/${String(idx + 1).padStart(3, '0')}.webp`;
        const done = () => {
          active--; s.count++;
          onProgress && onProgress();
          if (s.count >= n) resolve(s); else next();
        };
        img.onload = () => {
          (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { s.imgs[idx] = img; s.ok[idx] = true; done(); });
        };
        img.onerror = done;
      }
    };
    next();
  });
  return s;
}

function nearest(s, idx) {
  if (!s) return null;
  if (s.ok[idx]) return s.imgs[idx];
  for (let d = 1; d < s.n; d++) {
    if (idx - d >= 0 && s.ok[idx - d]) return s.imgs[idx - d];
    if (idx + d < s.n && s.ok[idx + d]) return s.imgs[idx + d];
  }
  return null;
}

let mapImg = null;
function getMapImg() {
  if (!mapImg) { mapImg = new Image(); mapImg.src = 'media/map/mapa-2048.webp'; }
  return mapImg.complete && mapImg.naturalWidth ? mapImg : null;
}

class Reel {
  constructor(section) {
    this.section = section;
    this.key = section.dataset.reel;
    this.segs = CONFIG[this.key];
    this.total = this.segs.reduce((a, s) => a + s.len, 0);
    let acc = 0;
    this.segs.forEach((s) => { s.start = acc; acc += s.len; s.end = acc; });
    this.canvas = section.querySelector('.reel__canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    const byId = Object.fromEntries(this.segs.map((sg) => [sg.id, sg]));
    this.caps = [...section.querySelectorAll('.cap')].map((el) => {
      const sg = byId[el.dataset.seg];
      if (sg) return { el, a: sg.start + sg.len * +el.dataset.a, b: sg.start + sg.len * +el.dataset.b, o: -1 };
      return { el, a: +el.dataset.in, b: +el.dataset.out, o: -1 };
    });
    this.bar = section.querySelector('.reel__loading span');
    this.started = false;
    this.u = 0; this.su = 0; this.lastDrawn = -1;
    section.style.height = `${(this.total + 1) * 100}svh`;
    this.measure();
  }
  measure() {
    const r = this.section.getBoundingClientRect();
    this.top = r.top + window.scrollY;
    this.vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(window.innerWidth * dpr), h = Math.round(this.vh * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.lastDrawn = -1; }
  }
  load() {
    if (this.started) return;
    this.started = true;
    const seqs = this.segs.filter((s) => s.seq);
    const totalFrames = seqs.reduce((a, s) => a + s.n, 0);
    let done = 0;
    const tick = () => { done++; if (this.bar) this.bar.style.transform = `scaleX(${done / totalFrames})`; if (done >= totalFrames) this.section.classList.add('is-loaded'); };
    // carrega em ordem: a primeira sequência antes das outras
    const all = seqs.reduce((p, s) => p.then(() => loadSeq(s.seq, s.n, tick).promise), Promise.resolve());
    if (this.key === 'b') getMapImg();
    all.then(() => this.onLoaded && this.onLoaded());
  }
  // posição da cena em unidades
  progress(scrollY) {
    return clamp((scrollY - this.top) / this.vh, -1, this.total + 1);
  }
  near(scrollY) {
    const u = this.progress(scrollY);
    return u > -2.5 && u < this.total + 1.2;
  }
  update(scrollY) {
    const u = clamp(this.progress(scrollY), 0, this.total);
    this.u = u;
    // suaviza o avanço do quadro para não pular
    this.su += (u - this.su) * 0.22;
    if (Math.abs(u - this.su) < 0.0005) this.su = u;
    const su = this.su;
    if (Math.abs(su - this.lastDrawn) > 0.0004) { this.draw(su); this.lastDrawn = su; }
    for (const c of this.caps) {
      const fadeIn = smooth(c.a, c.a + 0.22, u);
      const fadeOut = 1 - smooth(c.b - 0.22, c.b, u);
      const o = Math.min(fadeIn, fadeOut);
      if (Math.abs(o - c.o) > 0.002) {
        c.o = o;
        const y = (1 - fadeIn) * 26 - (1 - fadeOut) * 18;
        c.el.style.opacity = o.toFixed(3);
        c.el.style.transform = `translateY(${y.toFixed(1)}px)`;
        c.el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      }
    }
  }
  cover(img, scale = 1, fx = 0.5, fy = 0.5) {
    const W = this.canvas.width, H = this.canvas.height;
    const ir = img.naturalWidth / img.naturalHeight, cr = W / H;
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
  drawSeq(name, f, opts = {}) {
    const s = loaded.get(name);
    if (!s) return null;
    const n = s.n;
    const ff = clamp(f, 0, n - 1);
    const i0 = Math.floor(ff), i1 = Math.min(n - 1, i0 + 1), t = ff - i0;
    const a = nearest(s, i0);
    const r = this.drawImg(a, 1, opts.scale, opts.fx, opts.fy);
    if (t > 0.02 && s.ok[i1]) this.drawImg(s.imgs[i1], t, opts.scale, opts.fx, opts.fy);
    return r;
  }
  grade() {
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
    ctx.fillRect(0, H * 0.4, W, H * 0.6);
  }
  draw(u) {
    const ctx = this.ctx;
    const seg = this.segs.find((s) => u >= s.start && u <= s.end) || this.segs[this.segs.length - 1];
    const local = seg.len ? clamp((u - seg.start) / seg.len) : 0;
    ctx.fillStyle = '#0A2E36';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (seg.seq) {
      if (!this.section.classList.contains('is-live') && loaded.get(seg.seq)?.count) this.section.classList.add('is-live');
      this.drawSeq(seg.seq, local * (seg.n - 1));
      if (seg.veil) {
        // véu para a frase final ler bem sobre o mapa claro
        ctx.fillStyle = `rgba(6,26,31,${(0.42 * smooth(0.3, 0.9, local)).toFixed(3)})`;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    } else if (seg.fx === 'arch') {
      this.drawArch(seg, local);
    }
    this.grade();
  }
  drawArch(seg, t) {
    const ctx = this.ctx;
    const e = easeInOut(t);
    const from = loaded.get(seg.from), to = loaded.get(seg.to);
    // o portal se aproxima do arco
    const zoom = 1 + 0.55 * e;
    const fxc = variant() === 'm' ? (ARCH.cx - 0.3417) / 0.3167 : ARCH.cx;
    const r = this.drawSeq(seg.from, (from?.n || 61) - 1, { scale: zoom, fx: fxc, fy: ARCH.cy });
    if (!r) return;
    // no celular os quadros são um recorte vertical do centro (608 de 1920 px)
    const mx = variant() === 'm' ? (x) => (x - 0.3417) / 0.3167 : (x) => x;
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
    if (to) this.drawSeq(seg.to, 0, { scale: 1.3 - 0.3 * e });
    ctx.restore();
    // a madeira do arco acompanha a abertura
    ctx.lineWidth = Math.max(2, 7 * grow * (this.canvas.width / 1600));
    ctx.strokeStyle = `rgba(217,152,74,${(1 - e) * 0.9})`;
    ctx.stroke();
    ctx.restore();
  }

}

export function initReels({ reduce }) {
  if (reduce) {
    document.documentElement.classList.add('reduce');
    return { update() {}, measure() {}, reels: [] };
  }
  const reels = [...document.querySelectorAll('[data-reel]')].map((s) => new Reel(s));
  const measure = () => reels.forEach((r) => r.measure());
  window.addEventListener('resize', () => { measure(); }, { passive: true });
  window.addEventListener('load', measure);
  // começa a carregar a primeira cena logo; a segunda assim que a primeira termina (ou quando chegar perto)
  // no computador o passeio B já vem logo depois do A; no celular ou com economia de dados, só quando chegar perto
  const conn = navigator.connection || {};
  const light = variant() === 'm' || conn.saveData || /2g|3g/.test(conn.effectiveType || '');
  if (!light) reels.forEach((r, i) => { r.onLoaded = () => reels[i + 1] && reels[i + 1].load(); });
  setTimeout(() => reels[0] && reels[0].load(), 600);
  return {
    reels,
    measure,
    update(scrollY) {
      for (const r of reels) {
        const u = r.progress(scrollY);
        if (u > -3.5) r.load();
        if (r.near(scrollY)) r.update(scrollY);
      }
    },
  };
}
