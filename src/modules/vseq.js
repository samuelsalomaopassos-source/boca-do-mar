// Cenas em vídeo de verdade: H.264 decodificado quadro a quadro com WebCodecs.
// Cada cena vem num .bin (amostras AVCC em ordem de decodificação) + índice no manifesto.
// Decodifica GOPs de 12 quadros (dois ao mesmo tempo na cena atual) e guarda só os GOPs perto da posição,
// com mais GOPs à frente quando a rolagem está rápida.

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

// ---------- decodificação em workers (a thread principal só desenha) ----------
// dois workers compartilhados por todas as cenas: a pista 0 de cada cena vai para um, a pista 1 para o outro
const pool = { state: 'off', ws: [], seqs: new Map(), waits: new Map(), id: 0 };
function startPool() {
  if (pool.state !== 'off') return;
  if (typeof Worker !== 'function') { pool.state = 'failed'; return; }
  pool.state = 'pending';
  let hello = 0;
  const fail = () => { if (pool.state !== 'ready') { pool.state = 'failed'; pool.ws.forEach((w) => w.terminate()); pool.ws = []; } };
  const timer = setTimeout(fail, 2500);
  try {
    for (let k = 0; k < 2; k++) {
      const w = new Worker(new URL('./vdec.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (ev) => {
        const m = ev.data;
        if (m.t === 'hello') {
          if (!m.ok) { clearTimeout(timer); fail(); return; }
          if (++hello === 2) { clearTimeout(timer); pool.state = 'ready'; }
        } else if (m.t === 'frame') {
          const s = pool.seqs.get(m.seq);
          if (s) s.put(m.i, m.bm); else m.bm.close();
        } else if (m.t === 'done') {
          const r = pool.waits.get(m.id);
          if (r) { pool.waits.delete(m.id); r(m); }
        } else if (m.t === 'error') {
          const s = pool.seqs.get(m.seq);
          if (s && !s.failed) { s.failed = true; s.onError && s.onError(new Error(m.msg)); }
        }
      };
      w.onerror = () => { clearTimeout(timer); fail(); };
      pool.ws.push(w);
    }
  } catch (e) { clearTimeout(timer); fail(); }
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
    this.flying = new Set(); // GOPs sendo decodificados agora
    this.want = 0; this.dir = 1; this.fps = 0; this.lanes = 1; this.pins = [];
    this.decs = []; this.failed = false; this.onError = null; this.onFrame = null;
    this.cfg = { codec: meta.codec, w: meta.w, h: meta.h, dur: this.dur, desc: this.desc };
    pool.seqs.set(name, this);
    startPool();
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
  // guarda um quadro decodificado (do worker ou da thread principal)
  put(i, img) {
    const old = this.cache.get(i);
    if (old && old !== img) free(old);
    // chegou depois de o GOP ter sido solto: não guarda
    if (!this.keepFrame(i)) { free(img); this.cache.delete(i); return; }
    this.cache.set(i, img);
    this.onFrame && this.onFrame(this, i);
  }
  // um decodificador por "pista": a cena atual decodifica dois GOPs ao mesmo tempo
  makeDecoder() {
    const lane = { pending: [], busy: false };
    lane.dec = new VideoDecoder({
      output: (frame) => {
        const i = Math.round(frame.timestamp / this.dur);
        const put = (img) => this.put(i, img);
        // copia para ImageBitmap e devolve o quadro ao decodificador; se o navegador não deixar, copia para um canvas
        const p = (this.noBitmap ? Promise.reject() : createImageBitmap(frame))
          .then((bm) => { frame.close(); put(bm); })
          .catch(() => {
            this.noBitmap = true;
            try { put(toCanvas(frame)); } catch (e) { /* sem quadro */ }
            frame.close();
          });
        lane.pending.push(p);
      },
      error: (e) => { this.failed = true; this.onError && this.onError(e); },
    });
    lane.dec.configure({ codec: this.meta.codec, codedWidth: this.meta.w, codedHeight: this.meta.h, description: this.desc, optimizeForLatency: true });
    return lane;
  }
  freeLane() {
    for (const l of this.decs) if (!l.busy && (l.remote || l.dec.state !== 'closed')) return l;
    if (this.decs.length >= this.lanes) return null;
    if (pool.state === 'pending') return null; // espera os workers responderem
    let l;
    if (pool.state === 'ready') l = { remote: true, idx: this.decs.length, w: pool.ws[this.decs.length % pool.ws.length], busy: false };
    else l = this.makeDecoder();
    this.decs.push(l);
    return l;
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
  // fps: quadros por segundo que a rolagem está pedindo; lanes: 2 na cena atual, 1 nas vizinhas
  // (um pedido novo apaga os quadros extras do ciclo anterior: quem precisar deles pede de novo com pin)
  request(i, dir = 1, fps = 0, lanes = 1) {
    this.want = Math.max(0, Math.min(this.n - 1, i | 0));
    if (dir) this.dir = dir > 0 ? 1 : -1;
    this.fps = fps; this.lanes = lanes;
    this.pins.length = 0;
    if (this.buf && !this.failed) this.pump();
  }
  // guarda também o GOP de outro quadro desta cena, sem tirar a janela de onde ela está. Antes, no fim da cena
  // "mapa", o pedido do último quadro (para a montagem do mapa) movia a janela para o fim: os quadros da posição
  // atual eram soltos logo depois de prontos e a tela pulava entre eles e o último quadro (a "travada")
  pin(i) {
    const g = this.gopOf(i);
    if (!this.pins.includes(g)) this.pins.push(g);
    if (this.buf && !this.failed) this.pump();
  }
  // a janela: o GOP atual, os próximos no sentido da rolagem (mais quando ela está rápida), um para trás
  // e, por último, os GOPs guardados com pin
  windowGops() {
    const cg = this.gopOf(this.want), d = this.dir;
    const per = this.gops.length ? this.n / this.gops.length : 12;
    const ahead = Math.min(4, Math.max(2, Math.ceil((this.fps * 0.14) / per) + 1));
    const list = [cg];
    for (let k = 1; k <= ahead; k++) list.push(cg + d * k);
    list.push(cg - d);
    for (const g of this.pins) if (!list.includes(g)) list.push(g);
    return list.filter((g) => g >= 0 && g < this.gops.length);
  }
  keepFrame(f) {
    const g = this.gopOfFrame[f];
    return this.flying.has(g) || this.windowGops().includes(g);
  }
  pump() {
    if (this.failed || !this.buf) return;
    for (const g of this.windowGops()) {
      if (this.done.has(g) || this.flying.has(g)) continue;
      const lane = this.freeLane();
      if (!lane) break;
      this.run(lane, g);
    }
  }
  async run(lane, g) {
    lane.busy = true;
    this.flying.add(g);
    try {
      await this.decodeGop(lane, g);
      if (this.cache.has(this.gops[g].f0)) this.done.add(g);
    } catch (e) {
      this.failed = true; this.onError && this.onError(e);
    } finally {
      this.flying.delete(g);
      lane.busy = false;
      this.evict();
      this.pump();
    }
  }
  async decodeGop(lane, g) {
    if (lane.remote) return this.decodeRemote(lane, g);
    const dec = lane.dec;
    if (dec.state === 'closed') return;
    const G = this.gops[g];
    const s = this.meta.s;
    for (let k = G.a; k < G.b; k++) {
      const [off, size, key, f] = s[k];
      dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: f * this.dur, duration: this.dur, data: new Uint8Array(this.buf, off, size) }));
    }
    await dec.flush();
    const p = lane.pending; lane.pending = [];
    await Promise.all(p);
  }
  // manda só os bytes do GOP (cópia pequena) e espera o worker devolver os quadros
  async decodeRemote(lane, g) {
    const G = this.gops[g];
    const s = this.meta.s;
    const a = s[G.a][0], z = s[G.b - 1][0] + s[G.b - 1][1];
    const data = this.buf.slice(a, z);
    const chunks = [];
    for (let k = G.a; k < G.b; k++) { const [off, size, key, f] = s[k]; chunks.push([key, f, off - a, size]); }
    const id = ++pool.id;
    const done = new Promise((res) => pool.waits.set(id, res));
    lane.w.postMessage({ t: 'gop', id, seq: this.name, key: `${this.name}:${lane.idx}`, g, cfg: this.cfg, chunks, data }, [data]);
    const r = await done;
    if (r.err) throw new Error(r.err);
  }
  evict() {
    const keep = new Set(this.windowGops());
    for (const g of [...this.done]) {
      if (keep.has(g) || this.flying.has(g)) continue;
      const G = this.gops[g];
      for (let f = G.f0; f <= G.f1; f++) { const bm = this.cache.get(f); if (bm) { free(bm); this.cache.delete(f); } }
      this.done.delete(g);
    }
  }
  // longe da tela: solta a memória e os decodificadores (o .bin continua baixado)
  release() {
    if (this.flying.size) return;
    for (const bm of this.cache.values()) free(bm);
    this.cache.clear(); this.done.clear();
    for (const l of this.decs) {
      if (l.remote) continue;
      if (l.dec.state !== 'closed') { try { l.dec.close(); } catch (e) { /* já fechado */ } }
    }
    if (this.decs.some((l) => l.remote)) pool.ws.forEach((w) => w.postMessage({ t: 'close', seq: this.name }));
    this.decs = [];
  }
}
