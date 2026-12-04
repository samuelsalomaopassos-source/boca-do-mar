import Lenis from 'lenis';
import { initSvgs } from './modules/svgs.js';
import { initRosacea } from './modules/rosacea3d.js';
import { initReels } from './modules/reels.js';
import { initPlayer } from './modules/player.js';
import { initMap } from './modules/map.js';
import { initLead } from './modules/lead.js';
import { initReveal } from './modules/reveal.js';
import { initLoader } from './modules/loader.js';
import { initCapa } from './modules/capa.js';
import { initTourUI } from './modules/tourui.js';
import { initDossie } from './modules/dossie.js';

const root = document.documentElement;
root.classList.add('js');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduce) root.classList.add('reduce');

initSvgs();

const lenis = reduce ? null : new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
const barEl = document.getElementById('topo');
const barH = () => barEl.getBoundingClientRect().height;

const player = initPlayer({ lenis, reduce, barH });
const lead = initLead();
const rosacea = initRosacea({ canvas: document.getElementById('rosacea-canvas'), getLevel: player.getLevel, reduce, formed: root.classList.contains('intro-visto') });
const capa = initCapa({ reduce, rosacea });
// o dossiê muda a altura da página (faixa presa no computador): mede antes dos passeios
const dossie = initDossie({ reduce });
const reels = initReels({ reduce });
initLoader({ rosacea, lenis, reels });
const tourUI = initTourUI({ reels, capaLen: capa.len, lenis, barH, player });
// fim da capa: onde o passeio começa a andar
const tourStart = () => {
  const ra = reels.reels[0];
  return ra ? ra.top + capa.len * ra.vh + 4 : (document.getElementById('frase') || document.body).offsetTop;
};
const goTour = (duration = 2.2) => {
  const y = tourStart();
  if (lenis) lenis.scrollTo(y, { duration }); else window.scrollTo({ top: y, behavior: 'smooth' });
};
// gancho para gravar o passeio quadro a quadro (?film): só existe quando pedido
if (new URLSearchParams(location.search).has('film')) { window.__bdm = { reels, lenis }; window.__bdmStats = { draws: 0, miss: 0, empty: 0 }; }
initReveal({ reduce });
initMap({ lead, lenis }).then((map) => {
  if (!map) return;
  const rb = reels.reels.find((r) => r.key === 'b');
  if (rb) { rb.onMapFx = (t, ps, mode, img) => map.frame(t, ps, mode, img); rb.onMapPre = (l) => map.prewarm(l); rb.lastDrawn = -1; }
  else map.frame(1, 1);
}).catch(() => {});

// links internos com rolagem suave
const reelIds = new Set(['passeio', 'vista', 'lotes']);
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const el = id && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    player.stopTour();
    if (id === 'passeio') { goTour(1.6); history.replaceState(null, '', '#passeio'); return; }
    // a capa some (display: none) depois que o passeio começa: o início é sempre o topo da página
    if (id === 'inicio') { if (lenis) lenis.scrollTo(0, { duration: 1.6 }); else window.scrollTo({ top: 0 }); history.replaceState(null, '', location.pathname + location.search); return; }
    const off = reelIds.has(id) || id === 'inicio' ? 0 : -barH();
    // a seção para logo abaixo da barra: a barra fica à vista durante o salto (senão sobra uma faixa da seção anterior)
    if (off) holdBar = performance.now() + 2200;
    if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.6 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + off });
    if (id !== 'inicio') history.replaceState(null, '', `#${id}`);
  });
});

// entrada com e sem som
document.querySelector('[data-action="enter-sound"]').addEventListener('click', () => {
  player.soundOn();
  goTour(2.4);
});

document.querySelector('[data-action="enter-silent"]').addEventListener('click', (e) => {
  e.preventDefault();
  e.stopImmediatePropagation();
  player.noMusic();
  goTour(2.4);
});

// contato geral
document.querySelector('[data-action="visita"]').addEventListener('click', () => lead.open({}));

// vídeo da obra só toca quando aparece
const vid = document.querySelector('.obra__video');
if (vid) {
  if (reduce) { vid.removeAttribute('loop'); }
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !reduce) { vid.preload = 'auto'; vid.play().catch(() => {}); } else vid.pause();
  }, { threshold: 0.25 }).observe(vid);
}

// barra: some ao descer, volta ao subir
let lastY = window.scrollY, accum = 0, holdBar = 0;
function onScroll(y) {
  const d = y - lastY; lastY = y;
  if (holdBar && performance.now() < holdBar) { barEl.classList.remove('is-hidden'); accum = 0; return; }
  if (y < 80) { barEl.classList.remove('is-hidden'); accum = 0; return; }
  accum = Math.sign(d) === Math.sign(accum) ? accum + d : d;
  if (accum > 60) barEl.classList.add('is-hidden');
  if (accum < -40) barEl.classList.remove('is-hidden');
}

function loop(t) {
  if (lenis) lenis.raf(t);
  const y = window.scrollY;
  reels.update(y);
  const ra = reels.reels[0];
  capa.update(ra ? ra.su / capa.len : 0);
  tourUI.update(y);
  dossie.update(y);
  onScroll(y);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// remede depois que as fontes e imagens assentarem (o dossiê primeiro: ele muda a altura da página)
const remeasure = () => { dossie.measure(); reels.measure(); if (lenis) lenis.resize(); };
document.fonts && document.fonts.ready.then(remeasure);
window.addEventListener('load', remeasure);
window.addEventListener('resize', () => { dossie.measure(); reels.measure(); }, { passive: true });
