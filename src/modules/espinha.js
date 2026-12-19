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
// espessura no quadro (o dono, 19/12/2026: "engrossar para ficar mais cara de espinha de peixe").
// Os ossos afinam como os de um peixe: cada espinha (rua) nasce grossa na coluna e termina em ponta, e a coluna
// engrossa da cauda para a cabeça. AFINA: [largura no começo do traço, no fim].
const AFINA = (e) => e.id === 'coluna' ? [7, 15] : e.id.startsWith('espinha-') ? [11, 2.5] : null;
const PESO = (e) => e.id.startsWith('cauda') ? 7 : e.id === 'rabo-de-sereia' ? 5 : e.id === 'guelra-2' ? 5 : e.w * 2;
let uid = 0;
// o contorno de um traço que afina (pontos do caminho M/L, largura de w0 a w1, pontas redondas), engordado por mais
function osso(d, [w0, w1], mais = 0) {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number), P = [];
  for (let i = 0; i < n.length; i += 2) P.push([n[i], n[i + 1]]);
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const T = L[L.length - 1] || 1, esq = [], dir = [];
  const half = (i) => (w0 + (w1 - w0) * Math.pow(L[i] / T, 0.8)) / 2 + mais;
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const k = Math.hypot(nx, ny) || 1; nx /= k; ny /= k;
    const h = half(i);
    esq.push([p[0] + nx * h, p[1] + ny * h]); dir.push([p[0] - nx * h, p[1] - ny * h]);
  });
  // meia-volta nas pontas, por fora (do lado esquerdo para o direito na ponta final, e ao contrário no começo)
  const tampa = (c, from, h) => { const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]), out = [];
    for (let j = 1; j < 8; j++) { const t = a0 - Math.PI * j / 8; out.push([c[0] + Math.cos(t) * h, c[1] + Math.sin(t) * h]); } return out; };
  const k = P.length - 1;
  const pts = [...esq, ...tampa(P[k], esq[k], half(k)), ...dir.slice().reverse(), ...tampa(P[0], dir[0], half(0))];
  return 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z';
}

export function initEspinha({ stop, reduce, stillD }) {
  // a caixa que cobre o desenho (do traço mais grosso, com folga)
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
  ESPINHA.forEach((e) => {
    if (e.d) { const n = e.d.match(/-?\d+(\.\d+)?/g).map(Number); for (let i = 0; i < n.length; i += 2) grow(n[i], n[i + 1]); }
    else { grow(e.cx - e.r, e.cy - e.r); grow(e.cx + e.r, e.cy + e.r); }
  });
  box[0] -= 24; box[1] -= 24; box[2] += 24; box[3] += 24;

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
  // cada traço, de baixo para cima: um contorno noite (separa o osso da foto), um brilho largo e fraco e a linha.
  const tracos = [];
  let pupila = null;
  const ossos = document.createElementNS(NS, 'g'), luz = document.createElementNS(NS, 'g'), linhas = document.createElementNS(NS, 'g');
  ossos.setAttribute('stroke', '#0A2E36'); ossos.setAttribute('opacity', '0.5');
  const defs = document.createElementNS(NS, 'defs');
  svg.append(defs, ossos, luz, linhas);
  ESPINHA.forEach((e) => {
    const w = PESO(e);
    const mk = (cor, width, op, dash = '1 1') => {
      const el = document.createElementNS(NS, e.d ? 'path' : 'circle');
      if (e.d) el.setAttribute('d', e.d);
      else { el.setAttribute('cx', e.cx); el.setAttribute('cy', e.cy); el.setAttribute('r', e.r); }
      if (e.fill) { el.setAttribute('fill', COR.sol); el.setAttribute('r', e.r * 1.5); el.style.transformOrigin = `${e.cx}px ${e.cy}px`; return el; }
      if (cor) el.setAttribute('stroke', cor);
      el.setAttribute('stroke-width', width);
      if (op !== 1) el.setAttribute('opacity', op);
      el.setAttribute('pathLength', '1');
      el.setAttribute('stroke-dasharray', dash);
      return el;
    };
    if (e.fill) { pupila = mk(); linhas.appendChild(pupila); pupila._e = e; return; }
    const af = e.d && AFINA(e);
    if (af) {
      // o osso que afina: a linha larga se desenha como as outras, recortada no contorno afinado
      const W = Math.max(...af);
      const clip = (mais) => {
        const c = document.createElementNS(NS, 'clipPath'), id = 'bdm-osso-' + (++uid);
        c.id = id; const p = document.createElementNS(NS, 'path'); p.setAttribute('d', osso(e.d, af, mais)); c.appendChild(p); defs.appendChild(c);
        return `url(#${id})`;
      };
      const o = mk(null, W + 6, 1), g = mk(COR[e.c], W * 1.9, 0.14), l = mk(COR[e.c], W + 2, 1);
      o.setAttribute('clip-path', clip(2.5)); l.setAttribute('clip-path', clip(0));
      ossos.appendChild(o); luz.appendChild(g); linhas.appendChild(l);
      tracos.push({ e, els: [o, g, l] });
      return;
    }
    const o = mk(null, w + 5, 1), g = mk(COR[e.c], w * 2.6, 0.14), l = mk(COR[e.c], w, e.o || 1);
    ossos.appendChild(o); luz.appendChild(g); linhas.appendChild(l);
    tracos.push({ e, els: [o, g, l] });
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
