import Lenis from 'lenis';
import { LEVE } from './modules/leve.js';
import { initSvgs } from './modules/svgs.js';
import { initTour } from './modules/tour.js';
import { initPlayer } from './modules/player.js';
import { initMap } from './modules/map.js';
import { initLead } from './modules/lead.js';
import { initReveal } from './modules/reveal.js';
import { initLoader } from './modules/loader.js';
import { initCapa } from './modules/capa.js';
import { initTourUI } from './modules/tourui.js';
import { initDossie } from './modules/dossie.js';
import { LAYOUT } from './modules/layout.js';
import { writeOn } from './modules/write.js';
import { initLugares } from './modules/lugares.js';
import { initMenu } from './modules/menu.js';
import { initApp } from './modules/app.js';
import { initOnde } from './modules/onde.js';
import { initZap } from './modules/zap.js';
import { initVideo } from './modules/video.js';
import { initTotem } from './modules/totem.js';

const root = document.documentElement;
root.classList.add('js');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduce) root.classList.add('reduce');

initSvgs();
// no totem do stand: a barra ganha "Registrar cliente" e os contatos vão para a página totem/
initTotem();

const lenis = reduce ? null : new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
const barEl = document.getElementById('topo');
const barH = () => barEl.getBoundingClientRect().height;

const player = initPlayer({ lenis, reduce, barH });
const lead = initLead();
// a rosácea em 3D (Three.js) vem num arquivo à parte: junto com o resto, ela segurava o 1º desenho da página no celular.
// Quem usa a rosácea (capa e tela de carregamento) fala com este intermediário, que passa o recado quando ela chega.
const rosacea = (() => {
  let r3d = null, coberta = false;
  const doisQuadros = new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
  const ready = Promise.all([import('./modules/rosacea3d.js'), doisQuadros]).then(([m]) => {
    r3d = m.initRosacea({ canvas: document.getElementById('rosacea-canvas'), getLevel: player.getLevel, reduce, formed: root.classList.contains('intro-visto') });
    if (coberta && r3d.cover) r3d.cover(true);
  }).catch(() => { root.classList.add('no-webgl'); });   // sem ela, fica o símbolo desenhado
  return {
    ready,
    resize() { if (r3d && r3d.resize) r3d.resize(); },
    cover(v) { coberta = !!v; if (r3d && r3d.cover) r3d.cover(v); },
  };
})();
const capa = initCapa({ reduce, rosacea });
// o dossiê muda a altura da página (faixa presa no computador)
const dossie = initDossie({ reduce });
window.__TOUR_LAYOUT = LAYOUT;
// o passeio em planos: cada rolada leva à próxima parada e o trecho toca sozinho
const tour = initTour({ reduce, lenis, capa, barH });
player.bindTour(tour);
initLoader({ rosacea, lenis, reels: tour });
const tourUI = initTourUI({ tour });
// os lugares da parada 04 (piscinas, quadras, rotatória): contorno, janela e ficha
const lugares = initLugares({ tour, reduce });
initMenu({ tour });
// o app na tela de início: funciona sem internet (sw.js) e, aberto pelo ícone, guarda o passeio deste aparelho
initApp({ tour });
// o WhatsApp fixo (etapa 3): abre o formulário do lead.js; some na abertura, na capa, no menu, nas fichas, no formulário e no mapa
initZap({ tour, lead });
// o clipe e o filme do lançamento (etapa 6): uma janela só, com o YouTube carregado só no clique
initVideo({ player, tour });
// gancho para os testes (?film): só existe quando pedido
const film = new URLSearchParams(location.search).has('film');
if (film) window.__bdm = { tour, lenis, lugares, planta: null, write: (el, o) => writeOn(el, o) };
// a implantação: a maquete 3D (GSAP ScrollTrigger + Three.js, planta3d.js) vem num arquivo à parte, que só chega depois
// que a página abriu (ou quando a seção se aproxima); a maquete em si só é montada perto da seção
let planta = null;
const plantaSec = document.querySelector('.planta');
if (plantaSec) {
  if (reduce) plantaSec.classList.add('is-static');
  let asked = false;
  const loadPlanta = () => {
    if (asked) return; asked = true;
    import('./modules/planta3d.js').then((m) => {
      planta = m.initPlanta3D({ lenis, reduce });
      if (window.__bdm) window.__bdm.planta = planta;
    }).catch(() => { plantaSec.classList.add('is-static', 'is-flat'); window.dispatchEvent(new Event('resize')); });
  };
  if (film) loadPlanta();
  else {
    // a montagem trava a página em pedaços de até 0,3 s: melhor que aconteça com a pessoa parada lendo uma parada do
    // passeio (o vídeo do mar segue tocando) do que na rolagem logo depois dele. Começa após 3 s parada numa parada.
    let still = 0;
    const watch = setInterval(() => {
      if (planta && planta.ready) { clearInterval(watch); return; }
      const pr = tour.progress();
      still = pr && !pr.busy && pr.step >= 1 && !document.hidden ? still + 1 : 0;
      if (still >= 3 && planta && planta.start) { clearInterval(watch); planta.start(); }
    }, 1000);
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(loadPlanta, { timeout: 2500 }) : setTimeout(loadPlanta, 600));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
    new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); loadPlanta(); } }, { rootMargin: '400% 0px' }).observe(plantaSec);
  }
}
initReveal({ reduce });
// onde fica: o mapa da região
initOnde();
initMap({ lead, lenis }).then((map) => {
  if (!map) return;
  tour.setMap(map);
  if (window.__bdm) window.__bdm.map = map;
  // chegou direto nos lotes (link com #lotes): o mapa já montado
  if (location.hash === '#lotes') tour.ready.then(() => tour.goMap());
}).catch(() => {});

// links internos
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const el = id && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    tour.stopAuto();
    if (id === 'inicio') { tour.goStart(false); history.replaceState(null, '', location.pathname + location.search); return; }
    if (id === 'passeio') { tour.goStart(true); history.replaceState(null, '', '#passeio'); return; }
    if (id === 'lotes') { tour.goMap(); history.replaceState(null, '', '#lotes'); return; }
    // as outras seções param logo abaixo da barra; a barra fica à vista durante o salto
    holdBar = performance.now() + 2200;
    tour.leaveFor(el.getBoundingClientRect().top + window.scrollY - barH(), 1.6, el);
    history.replaceState(null, '', `#${id}`);
  });
});

// entrada com e sem som: o passeio começa (a capa se desfaz e a câmera anda até a praia)
document.querySelector('[data-action="enter-sound"]').addEventListener('click', () => {
  player.soundOn();
  tour.goStart(true);
});
document.querySelector('[data-action="enter-silent"]').addEventListener('click', (e) => {
  e.preventDefault();
  e.stopImmediatePropagation();
  player.noMusic();
  tour.goStart(true);
});

// contato geral
document.querySelector('[data-action="visita"]').addEventListener('click', () => lead.open({}));

// as capas dos vídeos (obra e lançamento) só baixam perto da vez delas: antes disputavam a rede com a abertura
const poe = (el) => {
  if (el.dataset.poster) { el.poster = el.dataset.poster; delete el.dataset.poster; }
  if (el.dataset.srcset) { el.srcset = el.dataset.srcset; delete el.dataset.srcset; }
  if (el.dataset.src) { el.src = el.dataset.src; delete el.dataset.src; }
};
const tardias = document.querySelectorAll('[data-poster], .video__capa[data-src]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); poe(e.target); } }), { rootMargin: '150% 0px' });
  // o passeio preso na capa deixa a página parada: só observa depois que ela abre
  const observa = () => tardias.forEach((el) => io.observe(el));
  if (root.classList.contains('is-loading')) window.addEventListener('bdm:capa', observa, { once: true }); else observa();
} else tardias.forEach(poe);

// vídeo da obra só toca quando aparece
const vid = document.querySelector('.obra__video');
if (vid) {
  if (reduce) { vid.removeAttribute('loop'); }
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !reduce) { vid.preload = 'auto'; vid.play().catch(() => {}); } else vid.pause();
  }, { threshold: 0.25 }).observe(vid);
}

// barra: some ao descer, volta ao subir (dentro do passeio ela fica, transparente)
let lastY = window.scrollY, accum = 0, holdBar = 0;
function onScroll(y) {
  const d = y - lastY; lastY = y;
  if (tour.isActive() || (holdBar && performance.now() < holdBar)) { barEl.classList.remove('is-hidden'); accum = 0; return; }
  if (y < 80) { barEl.classList.remove('is-hidden'); accum = 0; return; }
  accum = Math.sign(d) === Math.sign(accum) ? accum + d : d;
  if (accum > 60) barEl.classList.add('is-hidden');
  if (accum < -40) barEl.classList.remove('is-hidden');
}

function loop(t) {
  if (lenis) lenis.raf(t);
  const y = window.scrollY;
  tour.tick(t);
  tour.watchScroll(y);
  tourUI.update();
  dossie.update(y);
  onScroll(y);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// remede depois que as fontes e imagens assentarem (o dossiê muda a altura da página)
const remeasure = () => { dossie.measure(); if (lenis) lenis.resize(); if (planta && planta.st) planta.st.refresh(); };
document.fonts && document.fonts.ready.then(remeasure);
window.addEventListener('load', remeasure);
window.addEventListener('resize', () => { dossie.measure(); }, { passive: true });
