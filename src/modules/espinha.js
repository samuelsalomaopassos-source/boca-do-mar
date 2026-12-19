// A espinha de peixe desenhada na parada 7 (etapa 8, opção 1b, aprovada pelo Samuel em 19/12/2026).
// Um traço sol se desenha sobre a vista aérea seguindo as ruas de verdade: a cauda na praia, a avenida (coluna), as ruas
// (espinhas) e a cabeça no lazer, com a piscina rabo de sereia em traço areia dentro dela. Um véu noite leve por baixo.
// O desenho fica no quadro 1920x1080 da imagem p7-d. No computador ele cabe na tela e fica parado sobre a imagem.
// Onde não cabe (celular em pé, que mostra só o recorte do meio, ou tela muito baixa), a camada leva a própria imagem
// p7-d e a câmera anda: começa no mesmo enquadramento da imagem da parada, vai até a cauda e segue o traço até a cabeça.
import { gsap } from 'gsap';
import { ESPINHA } from './espinha-dados.js';

const NS = 'http://www.w3.org/2000/svg';
const COR = { sol: '#FCCE58', areia: '#FCF0DA' };
// o recorte do celular (p7-m): o meio da imagem 4K, 1215 de 3840 px de largura, no quadro de 1920
const M_X0 = (3840 - 1215) / 4, M_W = 1215 / 2;
const FIM = Math.max(...ESPINHA.map((e) => e.t1));
// onde a câmera passa (no quadro): a cauda e a cabeça
const CAUDA = [1340, 190], CABECA = [500, 700];

export function initEspinha({ stop, reduce, stillD }) {
  // a caixa que cobre o desenho (do traço mais grosso, com folga)
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
  ESPINHA.forEach((e) => {
    if (e.d) { const n = e.d.match(/-?\d+(\.\d+)?/g).map(Number); for (let i = 0; i < n.length; i += 2) grow(n[i], n[i + 1]); }
    else { grow(e.cx - e.r, e.cy - e.r); grow(e.cx + e.r, e.cy + e.r); }
  });
  box[0] -= 16; box[1] -= 16; box[2] += 16; box[3] += 16;

  const wrap = document.createElement('div');
  wrap.className = 'stop__peixe';
  wrap.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.className = 'stop__peixe-img';
  img.alt = ''; img.decoding = 'async';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1920 1080');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const veu = document.createElementNS(NS, 'rect');
  veu.setAttribute('width', '1920'); veu.setAttribute('height', '1080'); veu.setAttribute('fill', '#0A2E36');
  svg.appendChild(veu);
  // cada traço: um brilho largo e fraco por baixo e a linha por cima, desenhados juntos
  const tracos = [];
  let pupila = null;
  ESPINHA.forEach((e) => {
    const mk = (glow) => {
      const el = document.createElementNS(NS, e.d ? 'path' : 'circle');
      if (e.d) el.setAttribute('d', e.d);
      else { el.setAttribute('cx', e.cx); el.setAttribute('cy', e.cy); el.setAttribute('r', e.r); }
      if (e.fill) { el.setAttribute('fill', COR.sol); el.style.transformOrigin = `${e.cx}px ${e.cy}px`; return el; }
      el.setAttribute('stroke', COR[e.c]);
      el.setAttribute('stroke-width', glow ? (e.c === 'areia' ? 8 : 11) : e.w);
      el.setAttribute('opacity', glow ? 0.16 : (e.o || 1));
      el.setAttribute('pathLength', '1');
      el.setAttribute('stroke-dasharray', '1 1');
      return el;
    };
    if (e.fill) { pupila = mk(false); svg.appendChild(pupila); pupila._e = e; return; }
    const g = mk(true), l = mk(false);
    svg.appendChild(g); svg.appendChild(l);
    tracos.push({ e, els: [g, l] });
  });
  wrap.appendChild(img);
  wrap.appendChild(svg);
  stop.insertBefore(wrap, stop.firstChild);

  let tl = null, on = false, tok = 0;
  // a geometria da última arrumação: base (a camada alinhada à imagem da parada) e o modo
  let G = null;
  const reset = () => {
    tracos.forEach((t) => t.els.forEach((el) => el.setAttribute('stroke-dashoffset', '1')));
    if (pupila) gsap.set(pupila, { opacity: 0, scale: 0.3 });
    veu.setAttribute('opacity', '0');
  };
  reset();

  // fr: o quadro da parada (tour.js); V: 'd' ou 'm'; top0: onde termina a barra do topo
  function layout(fr, V, top0) {
    const ss = V === 'm' ? fr.w / M_W : fr.w / 1920;
    const left = V === 'm' ? fr.x - M_X0 * ss : fr.x, top = fr.y;
    const W = fr.W, H = Math.min(fr.H, window.innerHeight);
    // cabe? (a caixa do desenho dentro da tela; a ponta da cauda pode passar por baixo da barra, que é transparente na vista)
    const x0 = left + box[0] * ss, x1 = left + box[2] * ss, y0 = top + box[1] * ss, y1 = top + box[3] * ss;
    const fits = x0 >= 0 && x1 <= W && y0 >= 0 && y1 <= H;
    G = { ss, left, top, W, H, top0, pan: !fits || V === 'm' };
    wrap.style.left = left.toFixed(1) + 'px'; wrap.style.top = top.toFixed(1) + 'px';
    wrap.style.width = (1920 * ss).toFixed(1) + 'px'; wrap.style.height = (1080 * ss).toFixed(1) + 'px';
    wrap.classList.toggle('is-pan', G.pan);
    stop.classList.toggle('peixe-pan', G.pan);
    if (!on) gsap.set(wrap, { x: 0, y: 0 });
    else if (G.pan) gsap.set(wrap, camAt(tl ? tl.progress() : 1));
    else gsap.set(wrap, { x: 0, y: 0 });
  }
  // o deslocamento da camada para a câmera olhar o ponto [cx, cy] do quadro, sem a imagem sair da tela
  function camTo(cx, cy) {
    const { ss, left, top, W, H, top0 } = G;
    // o desenho cabe (ou quase cabe) de lado, ou de alto, na tela: a câmera fica no meio dele, sem correr da cauda à cabeça
    if ((box[2] - box[0] - 32) * ss <= W * 1.06) cx = (box[0] + box[2]) / 2;
    if ((box[3] - box[1] - 32) * ss <= H - top0 / 2) cy = (box[1] + box[3]) / 2;
    let L = (W / 2) - cx * ss, T = ((top0 / 2 + H) / 2) - cy * ss;
    L = Math.min(0, Math.max(W - 1920 * ss, L));
    T = Math.min(0, Math.max(H - 1080 * ss, T));
    return { x: L - left, y: T - top };
  }
  // a câmera ao longo do desenho (p de 0 a 1): parada, cauda, cabeça
  function camAt(p) {
    const t = p * FIM, a = { x: 0, y: 0 }, b = camTo(...CAUDA), c = camTo(...CABECA);
    const ease = (u) => u * u * (3 - 2 * u);
    if (t <= 0.8) { const u = ease(t / 0.8); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
    const u = ease(Math.min(1, (t - 0.8) / 2.9));
    return { x: b.x + (c.x - b.x) * u, y: b.y + (c.y - b.y) * u };
  }

  function show() {
    if (on) return;
    on = true;
    const my = ++tok;
    if (tl) { tl.kill(); tl = null; }
    gsap.killTweensOf(wrap);
    reset();
    stop.classList.add('is-peixe');
    const pan = G && G.pan;
    const go = () => {
      if (my !== tok) return;
      gsap.set(wrap, { opacity: 1, x: 0, y: 0 });
      wrap.classList.add('is-on');
      if (reduce) {
        // pronto, sem movimento: o desenho inteiro (no celular, já enquadrado na cabeça), entrando por transparência
        tracos.forEach((t) => t.els.forEach((el) => el.setAttribute('stroke-dashoffset', '0')));
        if (pupila) gsap.set(pupila, { opacity: 1, scale: 1 });
        veu.setAttribute('opacity', '0.3');
        if (pan) gsap.set(wrap, camAt(1));
        gsap.fromTo(wrap, { opacity: 0 }, { opacity: 1, duration: 0.4 });
        return;
      }
      tl = gsap.timeline({ delay: 0.3 });
      tl.to(veu, { attr: { opacity: 0.3 }, duration: 0.6, ease: 'power1.out' }, 0);
      tracos.forEach(({ e, els }) => tl.to(els, { attr: { 'stroke-dashoffset': 0 }, duration: e.t1 - e.t0, ease: 'power1.inOut' }, e.t0));
      if (pupila) tl.to(pupila, { opacity: 1, scale: 1, duration: pupila._e.t1 - pupila._e.t0, ease: 'back.out(2)' }, pupila._e.t0);
      if (pan) {
        const cam = { p: 0 };
        tl.to(cam, { p: 1, duration: FIM, ease: 'none', onUpdate: () => { if (G && G.pan) gsap.set(wrap, camAt(cam.p)); } }, 0);
      }
    };
    if (pan) {
      // a camada leva a imagem inteira (a mesma da parada no computador): só começa com ela decodificada
      const urls = stillD();
      const tenta = (i) => {
        const url = urls[i];
        if (img.dataset.src !== url) { img.dataset.src = url; img.src = url; }
        return (img.decode ? img.decode() : Promise.resolve()).catch((err) => (i + 1 < urls.length && my === tok ? tenta(i + 1) : Promise.reject(err)));
      };
      tenta(0).then(go, () => {
        // sem a imagem (sem internet no app do celular): o desenho fica só sobre o que a parada mostra
        if (my !== tok) return;
        if (G) { G.pan = false; wrap.classList.remove('is-pan'); stop.classList.remove('peixe-pan'); }
        go();
      });
    } else go();
  }
  function hide() {
    if (!on) return;
    on = false;
    const my = ++tok;
    stop.classList.remove('is-peixe');
    if (tl) { tl.pause(); }
    gsap.to(wrap, { opacity: 0, duration: 0.3, ease: 'power1.out', onComplete: () => {
      if (my !== tok) return;
      if (tl) { tl.kill(); tl = null; }
      wrap.classList.remove('is-on');
      gsap.set(wrap, { x: 0, y: 0 });
      reset();
    } });
  }
  return { layout, show, hide };
}
