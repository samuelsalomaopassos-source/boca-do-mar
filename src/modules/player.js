// O som do site e o modo "Fazer o passeio".
// Desde 10/12/2026 (pedido do Rodrigo, da Pajé) o site entra só com o som do mar (mar.js). A música "Verão 073"
// virou escolha: os botões "Ouvir Verão 073" (na frase, nas ruas e no tocador) trocam o mar pela música e voltam.
// A música só é baixada quando alguém pede para ouvir.
// O controle é discreto: um botão redondo com barras que dançam com o som, que abre o nome do que toca, a troca,
// o volume e "Sem som". Sem som, nada fica na tela.
import { createSea } from './mar.js';

export function initPlayer({ reduce }) {
  const root = document.documentElement;
  const som = document.getElementById('som');
  const btn = som.querySelector('[data-action="sound"]');
  const btnOff = som.querySelector('[data-action="no-music"]');
  const name = som.querySelector('.som__song');
  const vol = document.getElementById('som-vol');
  const bars = [...som.querySelectorAll('.bars i')];
  const btnOn = document.querySelector('[data-action="sound-on"]');
  const songBtns = [...document.querySelectorAll('[data-action="song"]')];
  const btnTour = document.querySelector('[data-action="tour"]');
  const tourLabel = btnTour ? btnTour.querySelector('.bar__tour-label') : null;
  const touch = window.matchMedia('(hover: none)').matches;

  // escolha do visitante: 'unset' (ainda não decidiu), 'on' ou 'off' (sem som)
  let choice = 'unset';
  let playing = false;
  let song = false;   // false: o mar; true: "Verão 073"

  const saved = Number(localStorage.getItem('bdm-vol'));
  if (Number.isFinite(saved) && saved > 0 && saved <= 100) vol.value = String(saved);
  const volume = () => Number(vol.value) / 100;
  const paintVol = () => vol.style.setProperty('--v', `${vol.value}%`);
  paintVol();

  // mar e música -> cada um no seu ganho (para a troca suave) -> analisador (barras e rosácea) -> volume -> saída
  let ctx = null, analyser = null, master = null, buf = null, level = 0, fadeT = null;
  let sea = null, seaGain = null, audio = null, songGain = null;
  function ensureCtx() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      buf = new Uint8Array(analyser.frequencyBinCount);
      master = ctx.createGain();
      master.gain.value = 0;
      analyser.connect(master); master.connect(ctx.destination);
      sea = createSea(ctx);
      seaGain = ctx.createGain();
      seaGain.gain.value = 1;
      sea.output.connect(seaGain); seaGain.connect(analyser);
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function ensureSong() {
    if (audio) return;
    audio = new Audio('media/audio/verao-073.mp3');
    audio.loop = true;
    audio.preload = 'auto';
    songGain = ctx.createGain();
    songGain.gain.value = 0;
    ctx.createMediaElementSource(audio).connect(songGain);
    songGain.connect(analyser);
  }
  const ramp = (p, v, ms) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + ms / 1000); };
  function fadeTo(target, ms, then) {
    ramp(master.gain, target, ms);
    clearTimeout(fadeT);
    fadeT = setTimeout(() => then && then(), ms + 30);
  }
  // liga o que deve tocar agora (mar ou música), com troca cruzada
  function route(ms) {
    if (song) {
      ensureSong();
      const p = audio.play(); if (p && p.catch) p.catch(() => {});
      ramp(songGain.gain, 1, ms); ramp(seaGain.gain, 0, ms);
      setTimeout(() => { if (song) sea.stop(); }, ms + 50);
    } else {
      sea.start();
      ramp(seaGain.gain, 1, ms);
      if (audio) { ramp(songGain.gain, 0, ms); setTimeout(() => { if (!song) audio.pause(); }, ms + 50); }
    }
  }

  function render() {
    root.classList.toggle('is-music', playing);
    root.classList.toggle('is-som', choice === 'on');
    root.classList.toggle('is-song', playing && song);
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute('aria-label', playing ? 'Pausar o som' : 'Tocar o som');
    if (name) name.textContent = song ? 'Verão 073' : 'Som do mar';
    songBtns.forEach((b) => {
      const on = playing && song;
      b.setAttribute('aria-pressed', String(on));
      const l = b.querySelector('.song__label');
      if (l) l.textContent = on ? (b.dataset.off || 'Voltar ao mar') : (b.dataset.on || 'Ouvir Verão 073');
    });
    if (choice !== 'on') som.classList.remove('is-open');
  }

  function soundOn() {
    if (!ensureCtx()) return;
    if (ctx.state === 'suspended') ctx.resume();
    choice = 'on';
    playing = true;
    route(10);
    fadeTo(volume(), 1400);
    render();
    tick();
  }
  function stopAll() {
    if (sea) sea.stop();
    if (audio) audio.pause();
    if (ctx && ctx.state === 'running' && !playing) ctx.suspend();
  }
  function pause() {
    if (!ctx || !playing) return;
    playing = false;
    fadeTo(0, 500, () => { if (!playing) stopAll(); });
    render();
  }
  // "Sem som": para, e o controle sai da tela
  function noMusic() {
    choice = 'off';
    if (ctx && playing) { playing = false; fadeTo(0, 500, () => { if (!playing) stopAll(); }); }
    playing = false;
    render();
  }
  // a janela do vídeo (video.js): pausa o que toca e, ao fechar, volta só se estava tocando (e a pessoa não escolheu "Sem som")
  let held = false;
  function hold() {
    held = !!(ctx && playing);
    if (held) pause();
    return held;
  }
  function release() {
    if (!held) return;
    held = false;
    if (choice === 'on' && !playing) soundOn();
  }
  // "Ouvir Verão 073" / "Voltar ao mar"
  function toggleSong() {
    const wasOn = playing;
    song = !(playing && song);
    if (!wasOn) { soundOn(); return; }
    route(1600);
    render();
  }

  btn.addEventListener('click', () => {
    // no toque, o primeiro toque abre o controle; depois ele pausa e volta a tocar
    if (touch && !som.classList.contains('is-open')) { som.classList.add('is-open'); return; }
    if (playing) pause(); else soundOn();
  });
  btnOff.addEventListener('click', noMusic);
  if (btnOn) btnOn.addEventListener('click', soundOn);
  songBtns.forEach((b) => b.addEventListener('click', toggleSong));
  document.addEventListener('pointerdown', (e) => { if (!som.contains(e.target)) som.classList.remove('is-open'); });
  vol.addEventListener('input', () => {
    paintVol();
    localStorage.setItem('bdm-vol', vol.value);
    if (playing && master) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume(), t, 0.04); }
  });
  // aba escondida ou app em segundo plano: o som descansa e volta junto com a pessoa
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !playing) return;
    if (document.hidden) { sea.stop(); if (audio && song) audio.pause(); ctx.suspend(); }
    else { ctx.resume(); route(10); }
  });

  // barras que dançam com o som (e a rosácea da capa gira junto)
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
      // cada barra mostra o quanto a faixa sobe acima da própria média: o pulso do som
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

  // modo passeio: o botão "Fazer o passeio" liga o passeio automático do tour.js (que avisa quando para)
  let touring = false, tourApi = null;
  function setTouring(on) {
    touring = on;
    if (btnTour) btnTour.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (tourLabel) tourLabel.textContent = on ? 'Pausar o passeio' : 'Fazer o passeio';
  }
  function startTour() {
    if (!tourApi) return;
    // respeita quem escolheu ficar sem som
    if (choice !== 'off' && !playing) soundOn();
    tourApi.startAuto();
  }
  function stopTour() { if (tourApi) tourApi.stopAuto(); }
  if (btnTour) btnTour.addEventListener('click', () => (touring ? stopTour() : startTour()));
  function bindTour(t) {
    tourApi = t;
    t.onChange(() => { if (t.isAuto() !== touring) setTouring(t.isAuto()); });
  }

  render();
  return {
    soundOn, noMusic, getLevel, stopTour, bindTour, hold, release,
    isTouring: () => touring,
  };
}
