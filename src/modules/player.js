// A música "Verão 073" e o modo "Fazer o passeio".
// O controle de som é discreto: um botão redondo com barras que dançam com a música,
// que abre volume e "Sem música". Sem música, nada fica na tela.

export function initPlayer({ lenis, reduce, barH }) {
  const root = document.documentElement;
  const som = document.getElementById('som');
  const btn = som.querySelector('[data-action="sound"]');
  const btnOff = som.querySelector('[data-action="no-music"]');
  const vol = document.getElementById('som-vol');
  const bars = [...som.querySelectorAll('.bars i')];
  const btnOn = document.querySelector('[data-action="sound-on"]');
  const btnTour = document.querySelector('[data-action="tour"]');
  const tourLabel = btnTour ? btnTour.querySelector('.bar__tour-label') : null;
  const touch = window.matchMedia('(hover: none)').matches;

  // escolha do visitante: 'unset' (ainda não decidiu), 'on' ou 'off' (sem música)
  let choice = 'unset';
  let playing = false;

  const saved = Number(localStorage.getItem('bdm-vol'));
  if (Number.isFinite(saved) && saved > 0 && saved <= 100) vol.value = String(saved);
  const volume = () => Number(vol.value) / 100;
  const paintVol = () => vol.style.setProperty('--v', `${vol.value}%`);
  paintVol();

  // áudio: elemento -> analisador (antes do volume, para as barras e a rosácea) -> ganho -> saída
  let audio = null, ctx = null, analyser = null, gain = null, buf = null, level = 0, fadeT = null;
  function ensureAudio() {
    if (audio) return;
    audio = new Audio('media/audio/verao-073.mp3');
    audio.loop = true;
    audio.preload = 'auto';
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      buf = new Uint8Array(analyser.frequencyBinCount);
      gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(analyser); analyser.connect(gain); gain.connect(ctx.destination);
    } catch (e) {
      ctx = null; analyser = null; gain = null;
      audio.volume = 0;
    }
  }
  function fadeTo(target, ms, then) {
    if (gain) {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(target, t + ms / 1000);
      clearTimeout(fadeT);
      fadeT = setTimeout(() => then && then(), ms + 30);
      return;
    }
    clearInterval(fadeT);
    const start = audio.volume, t0 = performance.now();
    fadeT = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = start + (target - start) * k;
      if (k >= 1) { clearInterval(fadeT); then && then(); }
    }, 30);
  }

  function render() {
    root.classList.toggle('is-music', playing);
    root.classList.toggle('is-som', choice === 'on');
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute('aria-label', playing ? 'Pausar a música' : 'Tocar a música');
    if (choice !== 'on') som.classList.remove('is-open');
  }

  function soundOn() {
    ensureAudio();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    const p = audio.play();
    if (p && p.catch) p.catch(() => {});
    choice = 'on';
    playing = true;
    fadeTo(volume(), 1400);
    render();
    tick();
  }
  function pause() {
    if (!audio || !playing) return;
    playing = false;
    fadeTo(0, 500, () => { if (!playing) audio.pause(); });
    render();
  }
  // "Sem música": para, e o controle sai da tela
  function noMusic() {
    choice = 'off';
    if (audio && playing) { playing = false; fadeTo(0, 500, () => { if (!playing) audio.pause(); }); }
    playing = false;
    render();
  }

  btn.addEventListener('click', () => {
    // no toque, o primeiro toque abre o controle; depois ele pausa e volta a tocar
    if (touch && !som.classList.contains('is-open')) { som.classList.add('is-open'); return; }
    if (playing) pause(); else soundOn();
  });
  btnOff.addEventListener('click', noMusic);
  if (btnOn) btnOn.addEventListener('click', soundOn);
  document.addEventListener('pointerdown', (e) => { if (!som.contains(e.target)) som.classList.remove('is-open'); });
  vol.addEventListener('input', () => {
    paintVol();
    localStorage.setItem('bdm-vol', vol.value);
    if (playing) {
      if (gain) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(volume(), t, 0.04); }
      else audio.volume = volume();
    }
  });

  // barras que dançam com a música (e a rosácea da capa pulsa junto)
  function bands() {
    if (!analyser || !playing) return null;
    analyser.getByteFrequencyData(buf);
    const ranges = [[2, 6], [6, 14], [14, 30], [30, 60]];
    return ranges.map(([a, b]) => { let s = 0; for (let i = a; i < b; i++) s += buf[i]; return s / ((b - a) * 255); });
  }
  let raf = 0;
  const avg = [0.5, 0.5, 0.5, 0.5];
  function tick() {
    cancelAnimationFrame(raf);
    const step = () => {
      const v = bands();
      // cada barra mostra o quanto a faixa sobe acima da própria média: o pulso da música
      if (v) bars.forEach((b, i) => {
        avg[i] += (v[i] - avg[i]) * 0.04;
        const k = Math.min(1.05, Math.max(0.16, 0.52 + (v[i] - avg[i]) * 5));
        b.style.transform = `scaleY(${k.toFixed(3)})`;
      });
      if (playing) raf = requestAnimationFrame(step);
      else bars.forEach((b) => { b.style.transform = ''; });
    };
    if (!reduce) raf = requestAnimationFrame(step);
  }
  function getLevel() {
    if (!analyser || !playing) { level += (0 - level) * 0.1; return level; }
    analyser.getByteFrequencyData(buf);
    let s = 0; const n = 24;
    for (let i = 2; i < n; i++) s += buf[i];
    const v = s / ((n - 2) * 255);
    level += (v - level) * 0.25;
    return level;
  }

  // modo passeio: rola sozinho até o mapa
  let touring = false;
  const target = () => {
    const el = document.getElementById('lotes');
    return el.getBoundingClientRect().top + window.scrollY - barH();
  };
  function startTour() {
    let from = window.scrollY;
    const passeio = document.getElementById('passeio');
    const start = passeio.getBoundingClientRect().top + window.scrollY;
    if (from >= target() - 10 || from < start - 10) { from = start; window.scrollTo(0, start); if (lenis) lenis.scrollTo(start, { immediate: true }); }
    const dist = target() - from;
    const secs = Math.max(6, (dist / window.innerHeight) * 4.2);
    touring = true;
    if (btnTour) btnTour.setAttribute('aria-pressed', 'true');
    if (tourLabel) tourLabel.textContent = 'Pausar o passeio';
    // respeita quem escolheu ficar sem música
    if (choice !== 'off' && !playing) soundOn();
    if (lenis) {
      lenis.scrollTo(target(), { duration: secs, easing: (t) => t, lock: false, force: true, onComplete: () => stopTour() });
    } else {
      window.scrollTo({ top: target(), behavior: 'smooth' });
      setTimeout(stopTour, 1500);
    }
  }
  function stopTour() {
    if (!touring) return;
    touring = false;
    if (btnTour) btnTour.setAttribute('aria-pressed', 'false');
    if (tourLabel) tourLabel.textContent = 'Fazer o passeio';
    if (lenis) lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  }
  if (btnTour) btnTour.addEventListener('click', () => (touring ? stopTour() : startTour()));
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, (e) => {
    if (!touring) return;
    if (ev === 'keydown' && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) return;
    stopTour();
  }, { passive: true }));

  render();
  return {
    soundOn, noMusic, getLevel, stopTour,
    isTouring: () => touring,
  };
}
