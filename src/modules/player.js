// O som do site e o modo "Fazer o passeio".
// Desde 25/12/2026 (pedido do Samuel) "Entrar com música" já toca "Verão 073"; o som do mar (mar.js) e "Sem som" são as
// outras duas escolhas do tocador. A música só é baixada quando alguém entra com ela ou pede para ouvir.
// O controle é discreto: um botão redondo com barras que dançam com o som, que abre as três escolhas e o volume.
// Depois que a pessoa escolhe como entrar, ele fica sempre à vista (com "Sem som", as barras param).
import { createSea } from './mar.js';

export function initPlayer({ reduce }) {
  const root = document.documentElement;
  const som = document.getElementById('som');
  const btn = som.querySelector('[data-action="sound"]');
  const opts = [...som.querySelectorAll('[data-som]')];
  const volBox = som.querySelector('.som__vol');
  const vol = document.getElementById('som-vol');
  const bars = [...som.querySelectorAll('.bars i')];
  const btnOn = document.querySelector('[data-action="sound-on"]');
  const songBtns = [...document.querySelectorAll('[data-action="song"]')];
  const btnTour = document.querySelector('[data-action="tour"]');
  const tourLabel = btnTour ? btnTour.querySelector('.bar__tour-label') : null;
  // o último toque foi com o dedo? (há celular Android que diz ter mouse, então não basta o "hover: none")
  let touch = window.matchMedia('(hover: none)').matches;

  // escolha do visitante: 'unset' (ainda não decidiu), 'on' ou 'off' (sem som)
  let choice = 'unset';
  let playing = false;
  let song = true;    // true: "Verão 073" (o padrão); false: o mar

  const saved = Number(localStorage.getItem('bdm-vol'));
  // um volume quase no zero, guardado de outra visita, parecia defeito: "entrei com música e não tocou"
  if (Number.isFinite(saved) && saved >= 15 && saved <= 100) vol.value = String(saved);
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
    if (audio) { if (audio.error) audio.load(); return; }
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
  // o iPhone cala o som da página com a chave no silencioso: como "playback", ele toca como um vídeo ou uma música
  function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* segue */ } }
  // liga o que deve tocar agora (mar ou música), com troca cruzada
  let turn = 0, waitT = 0;
  function route(ms) {
    const me = ++turn;
    clearTimeout(waitT);
    if (song) {
      ensureSong();
      const mine = () => me === turn && playing && song;
      const p = audio.play();
      // internet lenta: enquanto a música não chega, o mar segura o silêncio
      waitT = setTimeout(() => { if (mine()) { sea.start(); ramp(seaGain.gain, 1, 600); } }, 1200);
      Promise.resolve(p).then(() => {
        if (!mine()) return;
        clearTimeout(waitT);
        ramp(songGain.gain, 1, ms); ramp(seaGain.gain, 0, Math.max(ms, 400));
        setTimeout(() => { if (mine()) sea.stop(); }, Math.max(ms, 400) + 50);
      }).catch((err) => {
        // bloqueada pelo navegador: o próximo toque na tela tenta de novo (wake). Sem a música (rede), fica o mar
        if (!mine() || (err && (err.name === 'NotAllowedError' || err.name === 'AbortError'))) return;
        song = false; route(600); render();
      });
    } else {
      sea.start();
      ramp(seaGain.gain, 1, ms);
      if (audio) { ramp(songGain.gain, 0, ms); setTimeout(() => { if (!song) audio.pause(); }, ms + 50); }
    }
  }

  function render() {
    root.classList.toggle('is-music', playing);
    root.classList.toggle('is-som', choice !== 'unset');
    root.classList.toggle('is-song', playing && song);
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute('aria-label', touch ? 'Som do site: escolher e ajustar o volume' : playing ? 'Pausar o som' : 'Tocar o som');
    const now = !playing ? 'off' : song ? 'song' : 'sea';
    opts.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.som === now)));
    songBtns.forEach((b) => {
      const on = playing && song;
      b.setAttribute('aria-pressed', String(on));
      const l = b.querySelector('.song__label');
      if (l) l.textContent = on ? (b.dataset.off || 'Voltar ao mar') : (b.dataset.on || 'Ouvir Verão 073');
    });
  }

  function soundOn() {
    if (!ensureCtx()) return;
    session('playback');
    // no iPhone o estado também pode ser 'interrupted' (ligação, outro app)
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    choice = 'on';
    playing = true;
    route(10);
    fadeTo(volume(), 600);
    render();
    tick();
  }
  function stopAll() {
    if (sea) sea.stop();
    if (audio) audio.pause();
    if (ctx && ctx.state === 'running' && !playing) ctx.suspend();
    session('auto');
  }
  function pause() {
    if (!ctx || !playing) return;
    playing = false;
    fadeTo(0, 500, () => { if (!playing) stopAll(); });
    render();
  }
  // "Sem som": para, e o controle continua à vista para quem mudar de ideia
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

  // as três escolhas do tocador: a música, o mar ou sem som
  function pick(what) {
    if (what === 'off') { noMusic(); return; }
    const to = what === 'song';
    if (playing && song === to) return;
    song = to;
    if (!playing) { soundOn(); return; }
    route(1200);
    render();
  }

  const setOpen = (on) => som.classList.toggle('is-open', on);
  btn.addEventListener('click', () => {
    // no toque, o botão abre e fecha o controle; com o mouse (que abre ao passar por cima) ele pausa e volta a tocar
    if (touch) { setOpen(!som.classList.contains('is-open')); return; }
    if (playing) pause(); else soundOn();
  });
  opts.forEach((o) => o.addEventListener('click', () => pick(o.dataset.som)));
  // pelo teclado, o controle abre com o foco e fecha quando o foco sai
  som.addEventListener('focusin', (e) => { try { if (e.target.matches(':focus-visible') && !touch) setOpen(true); } catch (err) { /* segue */ } });
  som.addEventListener('focusout', (e) => { if (!touch && !som.contains(e.relatedTarget)) setOpen(false); });
  if (btnOn) btnOn.addEventListener('click', soundOn);
  songBtns.forEach((b) => b.addEventListener('click', toggleSong));
  document.addEventListener('pointerdown', (e) => {
    const t = e.pointerType !== 'mouse';
    if (t !== touch) { touch = t; render(); }
    if (!som.contains(e.target)) setOpen(false);
  }, true);
  // o navegador pode calar o som sozinho (ligação, outro app, bloqueio): o próximo toque na tela traz de volta
  function wake() {
    if (!ctx || !playing) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (song && audio && audio.paused) route(300);
  }
  document.addEventListener('click', wake);
  document.addEventListener('touchend', wake, { passive: true });
  // o volume segue o dedo na faixa inteira (no iPhone, a barra do navegador só anda se a pessoa acertar a bolinha)
  let drag = null;
  const follow = (e) => {
    const r = vol.getBoundingClientRect(), half = 11;
    const v = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left - half) / (r.width - half * 2))) * 100);
    if (String(v) === vol.value) return;
    vol.value = String(v);
    vol.dispatchEvent(new Event('input'));
  };
  volBox.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = e.pointerId;
    try { volBox.setPointerCapture(drag); } catch (err) { /* segue */ }
    follow(e);
  });
  volBox.addEventListener('pointermove', (e) => { if (e.pointerId === drag) follow(e); });
  const drop = (e) => { if (e.pointerId === drag) drag = null; };
  volBox.addEventListener('pointerup', drop);
  volBox.addEventListener('pointercancel', drop);
  vol.addEventListener('input', () => {
    paintVol();
    try { localStorage.setItem('bdm-vol', vol.value); } catch (e) { /* segue */ }
    // mexer no volume sem som é pedir som
    if (!playing && Number(vol.value) > 0) { soundOn(); return; }
    if (playing && master) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume(), t, 0.04); }
  });
  // aba escondida ou app em segundo plano: o som descansa e volta junto com a pessoa
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !playing) return;
    if (document.hidden) { sea.stop(); if (audio && song) audio.pause(); ctx.suspend(); }
    else { ctx.resume().catch(() => {}); route(10); }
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
