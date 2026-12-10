// O som do mar, feito na hora pelo navegador (nenhum arquivo para baixar).
// Pedido do Rodrigo (Pajé, 10/12/2026): entrar só com a trilha do mar batendo; a música "Verão 073" fica para quem quiser.
// Três camadas do mesmo ruído: o fundo (o mar ao longe), a onda que cresce (grave) e a espuma que quebra e volta (o chiado,
// que vai ficando abafado enquanto a água recua). Cada onda vem num intervalo diferente, de um lado um pouco diferente.

// ruído rosa (filtro de Paul Kellet), em laço sem emenda: o fim se mistura com o começo
function pinkBuffer(ctx, seconds) {
  const sr = ctx.sampleRate, n = Math.round(sr * seconds), k = Math.round(sr * 0.25);
  const b = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + k);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n + k; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    const out = b.getChannelData(ch);
    for (let i = 0; i < n; i++) out[i] = raw[i];
    for (let i = 0; i < k; i++) { const u = i / k; out[i] = raw[i] * u + raw[n + i] * (1 - u); }
  }
  return b;
}

export function createSea(ctx) {
  const buf = pinkBuffer(ctx, 9);
  // medido em 45 s: cerca de -19 LUFS no volume padrão (a música está em -10), pico abaixo de -2 dB
  const out = ctx.createGain();
  out.gain.value = 1.3;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const srcs = [];
  function layer(offset, rate) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
    srcs.push([s, offset]);
    return s;
  }
  const biq = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };

  // o fundo: o mar ao longe, sempre lá
  const bedLp = biq('lowpass', 420, 0.5), bed = ctx.createGain();
  bed.gain.value = 0.42;
  layer(0, 1).connect(bedLp); bedLp.connect(bed); bed.connect(out);
  // a onda que cresce
  const swLp = biq('lowpass', 520, 0.6), sw = ctx.createGain();
  sw.gain.value = 0.12;
  layer(3.1, 0.93).connect(swLp); swLp.connect(sw); sw.connect(out);
  // a espuma: quebra clara e recua abafada
  const waHp = biq('highpass', 650, 0.5), waLp = biq('lowpass', 1400, 0.4), wa = ctx.createGain();
  wa.gain.value = 0;
  layer(5.7, 1.07).connect(waHp); waHp.connect(waLp); waLp.connect(wa);
  if (pan) { wa.connect(pan); pan.connect(out); } else wa.connect(out);

  const rnd = (a, b) => a + Math.random() * (b - a);
  // uma onda: cresce por ~2 s, quebra e a espuma recua por ~4 s
  function wave(t, size = 1) {
    const peak = rnd(0.6, 0.95) * size, foam = rnd(0.55, 0.85) * size, hit = t + rnd(1.8, 2.6);
    sw.gain.setTargetAtTime(peak, t, 0.9);
    swLp.frequency.setTargetAtTime(1000, t, 1.1);
    sw.gain.setTargetAtTime(0.12, hit + 0.3, 1.5);
    swLp.frequency.setTargetAtTime(520, hit + 0.3, 1.8);
    if (pan) pan.pan.setTargetAtTime(rnd(-0.35, 0.35), t, 0.5);
    wa.gain.setTargetAtTime(foam, hit, 0.16);
    waLp.frequency.setTargetAtTime(rnd(4200, 6000), hit, 0.2);
    wa.gain.setTargetAtTime(0.0001, hit + 0.55, rnd(1.2, 1.7));
    waLp.frequency.setTargetAtTime(1200, hit + 0.55, 1.7);
  }

  let next = 0, timer = 0, started = false;
  // agenda as ondas com folga (o relógio do áudio não para quando a aba demora a responder)
  function plan() {
    while (next < ctx.currentTime + 2.5) {
      wave(next);
      // às vezes vem uma marola logo atrás
      if (Math.random() < 0.28) wave(next + rnd(3.2, 4.2), 0.55);
      next += rnd(7, 11.5);
    }
  }
  return {
    output: out,
    start() {
      if (!started) { started = true; srcs.forEach(([s, o]) => s.start(0, o)); next = ctx.currentTime + 0.4; }
      if (next < ctx.currentTime) next = ctx.currentTime + 0.4;
      plan();
      clearInterval(timer); timer = setInterval(plan, 1000);
    },
    stop() { clearInterval(timer); timer = 0; },
    // para testar fora do tempo real (OfflineAudioContext): agenda as ondas de 0 a s segundos
    render(s) { started = true; srcs.forEach(([src, o]) => src.start(0, o)); next = 0.4; while (next < s) { wave(next); if (Math.random() < 0.28) wave(next + rnd(3.2, 4.2), 0.55); next += rnd(7, 11.5); } },
  };
}
