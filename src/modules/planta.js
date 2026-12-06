// A implantação (prévia com GSAP ScrollTrigger): a planta oficial se desenha conforme a pessoa rola.
// A seção é alta e a cena fica presa (sticky, sem espaçador do GSAP: a altura da página não muda e o passeio, o dossiê e
// as âncoras continuam medindo igual). Uma linha do tempo com rótulos anda presa à rolagem (scrub):
//   01 o terreno (o perímetro se risca e a área conta), 02 a avenida (as ruas abrem a partir da portaria, o caminho do
//   passeio corre pelas 3 rotatórias e a rosácea abre na do lazer), 03 as quadras (a planta deita em perspectiva e as
//   quadras se fecham a partir do mar), 04 os lotes (chegam numa onda vinda do mar; o número conta os que já
//   apareceram), 05 o lazer e o verde (e a divisão da área total).
// No computador o Lenis alisa a rolagem e o ScrollTrigger acompanha pelo evento dele; no toque a rolagem é a nativa e
// o scrub alisa meio passo.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const NS = 'http://www.w3.org/2000/svg';
const BR = new Intl.NumberFormat('pt-BR');

export function initPlanta({ lenis, reduce }) {
  const sec = document.querySelector('.planta');
  if (!sec) return null;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (lenis) lenis.on('scroll', ScrollTrigger.update);

  const cam = sec.querySelector('.planta__cam');
  const head = sec.querySelector('.planta__head');
  const steps = [...sec.querySelectorAll('.planta__step')];
  const rail = [...sec.querySelectorAll('.planta__rail li')];
  const nums = steps.map((s) => s.querySelector('[data-num]'));
  // o número e a palavra concordam (1 lote, 2 lotes)
  const say = (i, n) => {
    nums[i].textContent = BR.format(n);
    const u = steps[i].querySelector('[data-unit]');
    if (u) { const [one, many] = u.dataset.unit.split(' '); u.textContent = n === 1 ? one : many; }
  };
  const api = { tl: null, st: null, ready: null };
  const base = cam.dataset.src.replace(/\.svg$/, '');

  api.ready = Promise.all([
    fetch(`${base}.svg`).then((r) => (r.ok ? r.text() : Promise.reject(r.status))),
    fetch(`${base}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
  ]).then(([txt, meta]) => {
    const src = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
    if (!src || src.nodeName.toLowerCase() !== 'svg') return;
    const vb = meta.viewBox;
    // quatro camadas (um <svg> cada) na câmera 3D: o chão (terreno, ruas, avenida, verde e as sombras), as quadras com
    // os lotes, o lazer e as letras; cada uma na sua altura (translateZ) e só a que muda é redesenhada
    const layer = (ids, withDefs) => {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', vb.join(' '));
      s.setAttribute('focusable', 'false');
      if (withDefs) s.appendChild(document.importNode(src.querySelector('defs'), true));
      ids.forEach((id) => { const g = src.querySelector(`#${id}`); if (g) s.appendChild(document.importNode(g, true)); });
      cam.appendChild(s);
      return s;
    };
    // as quadras e o lazer sobem um pouco quando a planta deita; no chão fica a marca escura (lê como volume)
    const shadow = (id) => {
      const g = document.importNode(src.querySelector(`#${id}`), true);
      g.removeAttribute('id'); g.setAttribute('class', 'pl-s');
      g.querySelectorAll('[class]').forEach((e) => { if (/pl-(q|lazer)$/.test(e.getAttribute('class'))) e.setAttribute('class', 'pl-sombra'); else e.remove(); });
      return g;
    };
    const L = { base: layer(['pl-base', 'pl-ruas'], true) };
    L.sQ = L.base.appendChild(shadow('pl-quadras'));
    L.sZ = L.base.appendChild(shadow('pl-lazer'));
    ['pl-verde', 'pl-av'].forEach((id) => L.base.appendChild(document.importNode(src.querySelector(`#${id}`), true)));
    Object.assign(L, { quadras: layer(['pl-quadras', 'pl-lotes']), lazer: layer(['pl-lazer']), letras: layer(['pl-letras']) });
    L.ruas = L.av = L.verde = L.base; L.lotes = L.quadras;
    const $ = (s, sel) => [...s.querySelectorAll(sel)];

    // máscara: as ruas abrem num círculo a partir da portaria
    const [px, py] = meta.portaria;
    const R = Math.hypot(vb[2], vb[3]) * 1.05;
    const mask = (s, id, inner) => {
      const m = document.createElementNS(NS, 'mask');
      m.setAttribute('id', id); m.setAttribute('maskUnits', 'userSpaceOnUse');
      m.setAttribute('x', vb[0] - vb[2]); m.setAttribute('y', vb[1] - vb[3]); m.setAttribute('width', vb[2] * 3); m.setAttribute('height', vb[3] * 3);
      m.innerHTML = inner; // marcação fixa, montada aqui com números
      s.insertBefore(m, s.firstChild);
      return m;
    };
    mask(L.ruas, 'pl-m-ruas', `<radialGradient id="pl-g-ruas"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><circle cx="${px}" cy="${py}" r="1" fill="url(#pl-g-ruas)"/>`);
    L.ruas.querySelector('#pl-ruas').setAttribute('mask', 'url(#pl-m-ruas)');
    const ruasC = L.ruas.querySelector('mask circle');
    // os lotes chegam numa onda vinda do mar: cada lote acende quando a frente passa pelo seu centro
    const lots = $(L.quadras, '.pl-l');
    const lx = lots.map((e) => +e.dataset.x);
    const ox1 = Math.max(...lx) + 40, ox0 = Math.min(...lx) - 40, span = ox1 - ox0;
    const xs = meta.lotesX;                         // centros dos lotes residenciais, em ordem
    const lotsPast = (front) => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < front) lo = m + 1; else hi = m; } return xs.length - lo; };

    const perim = L.base.querySelector('.pl-perim');
    const terra = L.base.querySelector('.pl-terra');
    const orla = $(L.base, '.pl-orla, .pl-mar');
    const rota = L.av.querySelector('.pl-rota');
    const dot = L.av.querySelector('.pl-dot');
    const rots = $(L.av, '.pl-rot');
    const cant = $(L.av, '.pl-cant');
    const rosa = L.av.querySelector('.pl-rosa');
    const port = $(L.av, '.pl-port, .pl-lab--port');
    const quads = $(L.quadras, '.pl-q').sort((a, b) => a.dataset.o - b.dataset.o);
    quads.forEach((q) => q.setAttribute('pathLength', '1'));
    const letras = $(L.letras, '.pl-qt').sort((a, b) => a.dataset.o - b.dataset.o);
    const lazer = $(L.lazer, '.pl-lazer, .pl-lab--laz');
    const verde = $(L.verde, '.pl-verde');
    const bar = [...sec.querySelectorAll('.planta__bar i')];
    const legend = sec.querySelector('.planta__legend');
    const fonte = sec.querySelector('.planta__src');
    const rotaLen = rota.getTotalLength();

    // enquadramento: o contorno do terreno projetado (rotação, inclinação e perspectiva calculadas aqui, como o
    // navegador faz) cabe na área da planta, de pé e deitada; --k deixa traços e letras do mesmo tamanho em pixels
    const mqMobile = window.matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)');
    const pin = sec.querySelector('.planta__pin');
    const P = 2600;
    const outline = (perim.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    const pts = []; for (let n = 0; n + 1 < outline.length; n += 2) pts.push([outline[n], outline[n + 1]]);
    // deitada: no computador o mesmo ângulo do desenho que estava no dossiê; no celular gira menos (cabe maior em pé)
    const TILT = { rx: 46, rz: -30 };
    const tiltFor = () => (mqMobile.matches ? { rx: 40, rz: -14 } : { rx: 46, rz: -30 });
    const fit = { flat: { s: 1, x: 0, y: 0 }, tilt: { s: 0.85, x: 0, y: 0 } };
    function bounds(pose, d, C, O) {
      const k = d / vb[2], rx = pose.rx * Math.PI / 180, rz = pose.rz * Math.PI / 180;
      const cX = Math.cos(rx), sX = Math.sin(rx), cZ = Math.cos(rz), sZ = Math.sin(rz);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [vx, vy] of pts) {
        const X = (vx - vb[0] - vb[2] / 2) * k * pose.s, Y = (vy - vb[1] - vb[3] / 2) * k * pose.s;
        const Y1 = Y * cX, Z = Y * sX;
        const px = C[0] + pose.x + X * cZ - Y1 * sZ, py = C[1] + pose.y + X * sZ + Y1 * cZ;
        const f = P / (P - Z), sx = O[0] + (px - O[0]) * f, sy = O[1] + (py - O[1]) * f;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return [x0, y0, x1, y1];
    }
    function solve(rot, box, d, C, O) {
      const pose = { ...rot, s: 1, x: 0, y: 0 };
      for (let it = 0; it < 4; it++) {
        let b = bounds(pose, d, C, O);
        pose.s *= Math.min(box[2] / (b[2] - b[0]), box[3] / (b[3] - b[1]));
        b = bounds(pose, d, C, O);
        pose.x += box[0] + box[2] / 2 - (b[0] + b[2]) / 2;
        pose.y += box[1] + box[3] / 2 - (b[1] + b[3]) / 2;
      }
      return pose;
    }
    function frame() {
      const vw = pin.clientWidth, vh = pin.clientHeight, barH = 64, mob = mqMobile.matches;
      // área da planta: à direita do texto no computador; embaixo do texto no celular (pode passar um pouco dos lados)
      const box = mob ? [12, barH + 14 + Math.min(196, vh * 0.29), vw - 24, 0] : [vw * 0.37, barH + 26, vw * 0.59, vh - barH - 70];
      if (mob) box[3] = vh - box[1] - 58;
      const d = Math.min(box[2], box[3]);
      const C = [box[0] + box[2] / 2, box[1] + box[3] / 2], O = [vw / 2, vh / 2];
      fit.flat = solve({ rx: 0, rz: 0 }, [box[0] + box[2] * 0.04, box[1] + box[3] * 0.02, box[2] * 0.92, box[3] * 0.96], d, C, O);
      Object.assign(TILT, tiltFor());
      fit.tilt = solve(TILT, box, d, C, O);
      const k = (d / vb[2]) * fit.tilt.s;
      cam.style.setProperty('--d', `${d.toFixed(1)}px`);
      cam.style.setProperty('--k', k.toFixed(5));
      cam.style.setProperty('--cx', `${C[0].toFixed(1)}px`);
      cam.style.setProperty('--cy', `${C[1].toFixed(1)}px`);
      dot.setAttribute('r', (5 / k).toFixed(1));
    }
    gsap.set(cam, { xPercent: -50, yPercent: -50, transformOrigin: '50% 50%' });
    frame();
    gsap.set(cam, { rotationX: 0, rotationZ: 0, scale: fit.flat.s, x: fit.flat.x, y: fit.flat.y });
    ScrollTrigger.addEventListener('refreshInit', frame);

    // números que contam
    const counter = (el, to, from = 0) => {
      const o = { v: from };
      return { o, set: () => { el.textContent = BR.format(Math.round(o.v)); }, to };
    };

    if (reduce) {
      sec.classList.add('is-static');
      gsap.set(cam, { rotationX: TILT.rx, rotationZ: TILT.rz, scale: fit.tilt.s, x: fit.tilt.x, y: fit.tilt.y });
      gsap.set([perim, ...rots, rota, ...quads], { strokeDashoffset: 0 });
      ruasC.setAttribute('r', R);
      return api;
    }

    gsap.set(perim, { strokeDashoffset: 1 });
    gsap.set([terra, ...orla, ...port, dot, ...cant, ...letras, ...lazer, ...verde, ...lots, legend, fonte], { opacity: 0 });
    gsap.set([...rots, ...quads], { strokeDashoffset: 1, fillOpacity: 0 });
    gsap.set(rosa, { scale: 0, rotation: -120, opacity: 0, svgOrigin: rosaOrigin(rosa) });
    gsap.set(bar, { scaleX: 0 });
    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    // legendas: a anterior sai para cima, a próxima entra de baixo; a trilha embaixo marca a etapa
    const show = (i, at) => {
      if (i > 0) tl.fromTo(steps[i - 1], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -16, duration: 0.14, ease: 'power1.in', immediateRender: false }, at - 0.15);
      tl.fromTo(steps[i], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out', immediateRender: false }, at);
    };
    // a legenda de cada etapa troca um pouco depois de o desenho dela terminar (dá para parar e ler com tudo pronto)
    const T = [0.04, 1.12, 2.2, 3.25, 4.42];
    gsap.set(steps, { autoAlpha: 0 });

    // 01 o terreno
    show(0, T[0]);
    if (mqMobile.matches) tl.to(head, { autoAlpha: 0, y: -12, duration: 0.14 }, 0);
    tl.fromTo(perim, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8, ease: 'power1.inOut' }, 0.05);
    const cA = counter(nums[0], 276388);
    tl.fromTo(cA.o, { v: 0 }, { v: cA.to, duration: 0.8, ease: 'power1.inOut', onUpdate: cA.set }, 0.05);
    tl.fromTo(terra, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.55);
    tl.fromTo(orla, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.6);

    // 02 a avenida: as ruas abrem da portaria, o caminho do passeio corre pelas rotatórias, a rosácea abre
    show(1, T[1]);
    tl.fromTo(port, { opacity: 0 }, { opacity: 1, duration: 0.15 }, 1.0);
    tl.fromTo(ruasC, { attr: { r: 1 } }, { attr: { r: R }, duration: 0.75, ease: 'power1.in' }, 1.02);
    tl.fromTo(cant, { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.04 }, 1.3);
    tl.fromTo(rots, { strokeDashoffset: 1, fillOpacity: 0 }, { strokeDashoffset: 0, fillOpacity: 1, duration: 0.3, stagger: 0.12 }, 1.32);
    tl.fromTo(rota, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power1.inOut' }, 1.15);
    const run = { t: 0 };
    tl.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.05 }, 1.15);
    tl.fromTo(run, { t: 0 }, { t: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: () => { const p = rota.getPointAtLength(run.t * rotaLen); dot.setAttribute('cx', p.x.toFixed(1)); dot.setAttribute('cy', p.y.toFixed(1)); } }, 1.15);
    tl.fromTo(rosa, { scale: 0, rotation: -120, svgOrigin: rosaOrigin(rosa), opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' }, 1.72);
    tl.to(dot, { opacity: 0, duration: 0.15 }, 1.9);

    // 03 as quadras: a planta deita em perspectiva e as quadras se fecham a partir do mar
    show(2, T[2]);
    tl.fromTo(cam, { rotationX: 0, rotationZ: 0, scale: () => fit.flat.s, x: () => fit.flat.x, y: () => fit.flat.y },
      { rotationX: () => TILT.rx, rotationZ: () => TILT.rz, scale: () => fit.tilt.s, x: () => fit.tilt.x, y: () => fit.tilt.y, duration: 1.05, ease: 'power2.inOut' }, 2.0);
    const cQ = counter(nums[2], 19);
    tl.fromTo(quads, { strokeDashoffset: 1, fillOpacity: 0 }, { strokeDashoffset: 0, fillOpacity: 1, duration: 0.32, stagger: 0.035 }, 2.08);
    tl.fromTo(letras, { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 0.035 }, 2.2);
    tl.fromTo(cQ.o, { v: 0 }, { v: 19, duration: 0.32 + 18 * 0.035, onUpdate: () => say(2, Math.round(cQ.o.v)) }, 2.08);
    tl.fromTo(L.quadras, { z: 0 }, { z: 6, duration: 0.8, ease: 'power1.inOut' }, 2.3);
    tl.fromTo(L.sQ, { opacity: 0 }, { opacity: 1, duration: 0.6 }, 2.3);
    tl.fromTo(L.letras, { z: 0 }, { z: 16, duration: 0.8, ease: 'power1.inOut' }, 2.3);

    // 04 os lotes chegam numa onda vinda do mar; o número conta os que já passaram da borda
    show(3, T[3]);
    const T4 = 3.12, D4 = 1.15, FD = 0.14;
    lots.forEach((e, n) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: FD, immediateRender: false }, T4 + ((ox1 - lx[n]) / span) * (D4 - FD)));
    const wave = { t: 0 };
    const setWave = () => say(3, lotsPast(ox1 - ((wave.t - FD / 2) / (D4 - FD)) * span));
    say(3, 0);
    tl.fromTo(wave, { t: 0 }, { t: D4, duration: D4, onUpdate: setWave }, T4);

    // 05 o lazer e o verde, depois a divisão da área total
    show(4, T[4]);
    tl.fromTo(lazer, { opacity: 0 }, { opacity: 1, duration: 0.45 }, 4.4);
    tl.fromTo(L.lazer, { z: 0 }, { z: 10, duration: 0.5, ease: 'power2.out' }, 4.4);
    tl.fromTo(L.sZ, { opacity: 0 }, { opacity: 1, duration: 0.45 }, 4.4);
    tl.fromTo(verde, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 4.56);
    const cL = counter(nums[4], 19475);
    tl.fromTo(cL.o, { v: 0 }, { v: cL.to, duration: 0.45, ease: 'power1.out', onUpdate: cL.set }, 4.4);
    tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.3, stagger: 0.06, ease: 'power2.out' }, 5.0);
    tl.fromTo([legend, fonte], { opacity: 0 }, { opacity: 1, duration: 0.25, stagger: 0.08 }, 5.1);
    tl.to({}, { duration: 0.6 }, 5.4);     // um respiro antes de a seção soltar

    // a trilha (Terreno · Avenida · Quadras · Lotes · Lazer)
    let lastStage = -1;
    tl.eventCallback('onUpdate', () => {
      const t = tl.time();
      let k = -1; T.forEach((v, i) => { if (t >= v - 0.02) k = i; });
      if (k === lastStage) return;
      lastStage = k;
      rail.forEach((li, i) => { li.classList.toggle('is-on', i === k); li.classList.toggle('is-done', i < k); });
    });

    api.tl = tl;
    api.st = ScrollTrigger.create({
      trigger: sec, start: 'top top', end: 'bottom bottom', animation: tl,
      scrub: lenis ? true : 0.45, invalidateOnRefresh: true,
    });
    ScrollTrigger.refresh();
  }).catch((e) => { if (window.__bdm) window.__bdm.plantaErr = String(e && e.stack || e); });

  return api;
}

// a rosácea gira em volta do próprio centro (em unidades da planta)
function rosaOrigin(use) {
  const x = +use.getAttribute('x'), y = +use.getAttribute('y'), w = +use.getAttribute('width'), h = +use.getAttribute('height');
  return `${x + w / 2} ${y + h / 2}`;
}
