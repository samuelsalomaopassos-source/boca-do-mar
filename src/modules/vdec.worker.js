// Decodificação fora da thread principal: recebe os bytes de um GOP, decodifica com WebCodecs,
// converte cada quadro em ImageBitmap e devolve (transferido, sem cópia). Assim a rolagem e o desenho
// nunca esperam a conversão de cor dos quadros.

const decs = new Map(); // `${cena}:${pista}` -> { dec, pending, seq, cfgKey }
let noBitmap = false;

self.postMessage({ t: 'hello', ok: typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function' });

async function toBitmap(frame) {
  if (!noBitmap) {
    try { return await createImageBitmap(frame); } catch (e) { noBitmap = true; }
  }
  try {
    const c = new OffscreenCanvas(frame.displayWidth, frame.displayHeight);
    c.getContext('2d').drawImage(frame, 0, 0);
    return c.transferToImageBitmap();
  } catch (e) { return null; }
}

function decoder(key, seq, cfg) {
  const cfgKey = `${cfg.codec}|${cfg.w}|${cfg.h}`;
  let d = decs.get(key);
  if (d && d.dec.state !== 'closed' && d.cfgKey === cfgKey) return d;
  if (d) { try { d.dec.close(); } catch (e) { /* já fechado */ } }
  d = { pending: [], seq, cfgKey };
  d.dec = new VideoDecoder({
    output: (frame) => {
      const i = Math.round(frame.timestamp / cfg.dur);
      const p = toBitmap(frame)
        .then((bm) => { if (bm) self.postMessage({ t: 'frame', seq, i, bm }, [bm]); })
        .finally(() => frame.close());
      d.pending.push(p);
    },
    error: (e) => self.postMessage({ t: 'error', seq, msg: String((e && e.message) || e) }),
  });
  d.dec.configure({ codec: cfg.codec, codedWidth: cfg.w, codedHeight: cfg.h, description: cfg.desc, optimizeForLatency: true });
  decs.set(key, d);
  return d;
}

self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.t === 'gop') {
    try {
      const d = decoder(m.key, m.seq, m.cfg);
      const data = new Uint8Array(m.data);
      for (const [key, f, off, size] of m.chunks) {
        d.dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: f * m.cfg.dur, duration: m.cfg.dur, data: data.subarray(off, off + size) }));
      }
      await d.dec.flush();
      const p = d.pending; d.pending = [];
      await Promise.all(p);
      self.postMessage({ t: 'done', id: m.id });
    } catch (e) {
      self.postMessage({ t: 'done', id: m.id, err: String((e && e.message) || e) });
    }
  } else if (m.t === 'close') {
    for (const [k, d] of decs) {
      if (d.seq !== m.seq) continue;
      try { d.dec.close(); } catch (e) { /* já fechado */ }
      decs.delete(k);
    }
  }
};
