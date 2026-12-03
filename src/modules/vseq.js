// Cenas em vídeo de verdade: H.264 decodificado quadro a quadro com WebCodecs.
// Cada cena vem num .bin (amostras AVCC em ordem de decodificação) + índice no manifesto.
// Decodifica um GOP por vez (12 quadros) e guarda só os GOPs perto da posição atual.

const US = 1e6;

// solta a memória de um quadro guardado (ImageBitmap ou canvas)
function free(x) {
  if (!x) return;
  if (x.close) x.close();
  else if (x.getContext) { x.width = 0; x.height = 0; }
}

// quando createImageBitmap não aceita VideoFrame: copia para um canvas e devolve o quadro
function toCanvas(frame) {
  const c = document.createElement('canvas');
  c.width = frame.displayWidth; c.height = frame.displayHeight;
  c.getContext('2d').drawImage(frame, 0, 0);
  return c;
}

function b64(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function videoSupport(sample) {
  if (!('VideoDecoder' in window) || !('EncodedVideoChunk' in window)) return false;
  try {
    const r = await VideoDecoder.isConfigSupported({ codec: sample.codec, codedWidth: sample.w, codedHeight: sample.h, description: b64(sample.avcc) });
    return !!r.supported;
  } catch (e) { return false; }
}

export class VSeq {
  constructor(name, meta) {
    this.name = name;
    this.meta = meta;
    this.n = meta.n;
    this.dur = Math.round(US / meta.fps);
    this.desc = b64(meta.avcc);
    this.buf = null;
    this.cache = new Map(); // quadro -> ImageBitmap
    this.done = new Set(); // GOPs decodificados (todos os quadros no cache)
    this.want = 0; this.dir = 1;
    this.busy = false; this.dec = null; this.failed = false; this.onError = null; this.onFrame = null;
    // GOPs: faixas de amostras (ordem de decodificação) e de quadros (ordem de exibição)
    const s = meta.s;
    this.gops = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i][2]) this.gops.push({ a: i, b: s.length, f0: Infinity, f1: -1 });
      const g = this.gops[this.gops.length - 1];
      g.f0 = Math.min(g.f0, s[i][3]); g.f1 = Math.max(g.f1, s[i][3]);
    }
    for (let i = 0; i < this.gops.length - 1; i++) this.gops[i].b = this.gops[i + 1].a;
    this.gopOfFrame = new Int16Array(this.n);
    this.gops.forEach((g, gi) => { for (let f = g.f0; f <= g.f1; f++) this.gopOfFrame[f] = gi; });
  }
  async load(onBytes) {
    if (this.buf) return this;
    const res = await fetch(this.meta.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = +res.headers.get('content-length') || 0;
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const parts = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        onBytes && onBytes(value.length, total);
      }
      const out = new Uint8Array(got); let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      this.buf = out.buffer;
    } else {
      this.buf = await res.arrayBuffer();
      onBytes && onBytes(this.buf.byteLength, this.buf.byteLength);
    }
    this.request(0, 1);
    return this;
  }
  ensureDecoder() {
    if (this.dec && this.dec.state !== 'closed') return this.dec;
    this.pending = [];
    this.dec = new VideoDecoder({
      output: (frame) => {
        const i = Math.round(frame.timestamp / this.dur);
        const put = (img) => {
          const old = this.cache.get(i);
          if (old && old !== img) free(old);
          this.cache.set(i, img);
          this.onFrame && this.onFrame(this, i);
        };
        // copia para ImageBitmap e devolve o quadro ao decodificador; se o navegador não deixar, copia para um canvas
        const p = (this.noBitmap ? Promise.reject() : createImageBitmap(frame))
          .then((bm) => { frame.close(); put(bm); })
          .catch(() => {
            this.noBitmap = true;
            try { put(toCanvas(frame)); } catch (e) { /* sem quadro */ }
            frame.close();
          });
        this.pending.push(p);
      },
      error: (e) => { this.failed = true; this.onError && this.onError(e); },
    });
    this.dec.configure({ codec: this.meta.codec, codedWidth: this.meta.w, codedHeight: this.meta.h, description: this.desc, optimizeForLatency: true });
    return this.dec;
  }
  get(i) { return this.cache.get(i) || null; }
  nearest(i) {
    if (this.cache.has(i)) return this.cache.get(i);
    for (let d = 1; d < this.n; d++) {
      if (this.cache.has(i - d)) return this.cache.get(i - d);
      if (this.cache.has(i + d)) return this.cache.get(i + d);
    }
    return null;
  }
  gopOf(i) { return this.gopOfFrame[Math.max(0, Math.min(this.n - 1, i | 0))]; }
  request(i, dir = 1) {
    this.want = Math.max(0, Math.min(this.n - 1, i | 0));
    if (dir) this.dir = dir > 0 ? 1 : -1;
    if (this.buf && !this.failed) this.pump();
  }
  next() {
    const cg = this.gopOf(this.want);
    for (const g of [cg, cg + this.dir, cg - this.dir]) {
      if (g >= 0 && g < this.gops.length && !this.done.has(g)) return g;
    }
    return -1;
  }
  async pump() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (let g = this.next(); g >= 0 && !this.failed; g = this.next()) {
        await this.decodeGop(g);
        this.evict();
      }
    } catch (e) {
      this.failed = true; this.onError && this.onError(e);
    } finally { this.busy = false; }
  }
  async decodeGop(g) {
    const dec = this.ensureDecoder();
    const G = this.gops[g];
    const s = this.meta.s;
    for (let k = G.a; k < G.b; k++) {
      const [off, size, key, f] = s[k];
      dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: f * this.dur, duration: this.dur, data: new Uint8Array(this.buf, off, size) }));
    }
    await dec.flush();
    const p = this.pending; this.pending = [];
    await Promise.all(p);
    this.done.add(g);
  }
  evict() {
    const cg = this.gopOf(this.want);
    for (const g of [...this.done]) {
      if (Math.abs(g - cg) <= 1) continue;
      const G = this.gops[g];
      for (let f = G.f0; f <= G.f1; f++) { const bm = this.cache.get(f); if (bm) { free(bm); this.cache.delete(f); } }
      this.done.delete(g);
    }
  }
  // longe da tela: solta a memória e o decodificador (o .bin continua baixado)
  release() {
    if (this.busy) return;
    for (const bm of this.cache.values()) free(bm);
    this.cache.clear(); this.done.clear();
    if (this.dec && this.dec.state !== 'closed') { try { this.dec.close(); } catch (e) { /* já fechado */ } }
    this.dec = null;
  }
}
