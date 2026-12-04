import Lenis from 'lenis';
import { initSvgs } from './modules/svgs.js';
import { initRosacea } from './modules/rosacea3d.js';
import { initReels } from './modules/reels.js';
import { initPlayer } from './modules/player.js';
import { initMap } from './modules/map.js';
import { initLead } from './modules/lead.js';
import { initReveal } from './modules/reveal.js';
import { initLoader } from './modules/loader.js';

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
const reels = initReels({ reduce });
initLoader({ rosacea, lenis, reels });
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
    const off = reelIds.has(id) || id === 'inicio' ? 0 : -barH();
    if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.6 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + off });
    if (id !== 'inicio') history.replaceState(null, '', `#${id}`);
  });
});

// entrada com e sem som
document.querySelector('[data-action="enter-sound"]').addEventListener('click', () => {
  player.soundOn();
  const el = document.getElementById('frase');
  if (lenis) lenis.scrollTo(el, { duration: 2.2 }); else el.scrollIntoView();
});

document.querySelector('[data-action="enter-silent"]').addEventListener('click', () => player.noMusic());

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
let lastY = window.scrollY, accum = 0;
function onScroll(y) {
  const d = y - lastY; lastY = y;
  if (y < 80) { barEl.classList.remove('is-hidden'); accum = 0; return; }
  accum = Math.sign(d) === Math.sign(accum) ? accum + d : d;
  if (accum > 60) barEl.classList.add('is-hidden');
  if (accum < -40) barEl.classList.remove('is-hidden');
}

function loop(t) {
  if (lenis) lenis.raf(t);
  const y = window.scrollY;
  reels.update(y);
  onScroll(y);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// remede depois que as fontes e imagens assentarem
document.fonts && document.fonts.ready.then(() => reels.measure());
window.addEventListener('load', () => { reels.measure(); if (lenis) lenis.resize(); });
