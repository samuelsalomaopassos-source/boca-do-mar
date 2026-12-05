// Títulos que entram como se fossem escritos (pedido do Samuel em 04/12): a tinta aparece da esquerda para a direita,
// palavra por palavra e linha por linha, no ritmo de uma mão escrevendo.
//  - texto comum: cada palavra ganha uma máscara com a borda macia (a ponta da caneta) que corre sobre ela;
//  - texto num caminho de SVG (a estrada, a rotatória): um traço largo corre pelo próprio caminho e revela as letras;
//  - a escrita na areia (imagem): a mesma máscara correndo dentro da caixa deitada no chão.
// As animações são da Web Animations API: o filme da abertura (document.getAnimations) consegue pausar e avançar.

const NS = 'http://www.w3.org/2000/svg';
const live = new WeakMap();      // elemento -> animações em curso
const reduceQ = window.matchMedia('(prefers-reduced-motion: reduce)');

const maskImg = (e) => `linear-gradient(90deg, #000 calc(100% - ${e.toFixed(1)}px), transparent)`;
function setMask(el, img, size, pos) {
  const s = el.style;
  s.webkitMaskImage = s.maskImage = img;
  s.webkitMaskSize = s.maskSize = size;
  s.webkitMaskRepeat = s.maskRepeat = 'no-repeat';
  s.webkitMaskPosition = s.maskPosition = pos;
}
function clearMask(el) { setMask(el, '', '', ''); }
const sweep = (a, b) => [{ maskPosition: a, webkitMaskPosition: a }, { maskPosition: b, webkitMaskPosition: b }];

// troca cada palavra por <span class="ww">, mantendo <br>, os elementos de dentro e o texto só para leitores de tela
function wrapWords(node) {
  for (const ch of [...node.childNodes]) {
    if (ch.nodeType === 3) {
      if (!ch.textContent.trim()) continue;
      const frag = document.createDocumentFragment();
      for (const p of ch.textContent.split(/(\s+)/)) {
        if (!p) continue;
        if (!p.trim()) { frag.appendChild(document.createTextNode(p)); continue; }
        const s = document.createElement('span');
        s.className = 'ww';
        s.textContent = p;
        frag.appendChild(s);
      }
      node.replaceChild(frag, ch);
    } else if (ch.nodeType === 1 && ch.tagName !== 'BR' && !ch.classList.contains('sr-only') && !ch.classList.contains('ww')) {
      wrapWords(ch);
    }
  }
}

// duração da escrita: uns 55 ms por letra, entre 0,9 e 2,3 s
const totalFor = (n) => Math.min(2300, Math.max(900, n * 55));
const easeInk = (p) => 1 - Math.pow(1 - p, 1.35);   // a mão sai rápida e chega devagar

function words(el, delay, total) {
  if (el.dataset.wsplit !== '1') { wrapWords(el); el.dataset.wsplit = '1'; }
  const ws = [...el.querySelectorAll('.ww')];
  if (!ws.length) return [];
  const fs = parseFloat(getComputedStyle(el).fontSize) || 40;
  const E = fs * 0.6;
  // a linha da caneta: largura das palavras + espaços + a volta ao começo de cada linha nova
  let ink = 0, lastY = null;
  const segs = ws.map((w) => {
    const y = w.offsetTop, wd = Math.max(1, w.offsetWidth);
    if (lastY !== null) ink += Math.abs(y - lastY) > fs * 0.3 ? fs * 1.1 : fs * 0.22;
    const seg = { w, a: ink, wd };
    ink += wd; lastY = y;
    return seg;
  });
  const T = total || totalFor(el.textContent.trim().length);
  return segs.map(({ w, a, wd }) => {
    const t0 = delay + easeInk(a / ink) * T, t1 = delay + easeInk((a + wd) / ink) * T;
    const W = wd + E;
    setMask(w, maskImg(E), `${W.toFixed(1)}px 100%`, `${(-W).toFixed(1)}px 0px`);
    return w.animate(sweep(`${(-W).toFixed(1)}px 0px`, '0px 0px'),
      { duration: Math.max(90, (t1 - t0) * W / wd), delay: t0, easing: 'linear', fill: 'both' });
  });
}

function svgPath(el, tp, delay, total) {
  const svg = tp.ownerSVGElement, text = tp.closest('text');
  const ref = tp.getAttribute('href') || tp.getAttribute('xlink:href');
  const path = ref && svg.querySelector(ref);
  if (!path) return [];
  const L = path.getTotalLength();
  const tl = text.getComputedTextLength();
  const off = tp.getAttribute('startOffset') || '0';
  const at = off.endsWith('%') ? parseFloat(off) / 100 * L : parseFloat(off);
  const anc = tp.getAttribute('text-anchor') || 'start';
  const s0 = anc === 'middle' ? at - tl / 2 : anc === 'end' ? at - tl : at;
  const fsz = parseFloat(text.getAttribute('font-size')) || 60;
  const id = 'wm-' + ref.slice(1);
  let mask = svg.querySelector('#' + id);
  if (!mask) {
    const vb = svg.viewBox.baseVal;
    mask = document.createElementNS(NS, 'mask');
    mask.id = id;
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.setAttribute('x', vb.x - vb.width); mask.setAttribute('y', vb.y - vb.height);
    mask.setAttribute('width', vb.width * 3); mask.setAttribute('height', vb.height * 3);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', path.getAttribute('d'));
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#fff');
    p.setAttribute('stroke-width', (fsz * 2.4).toFixed(1)); p.setAttribute('stroke-linecap', 'round');
    mask.appendChild(p);
    (svg.querySelector('defs') || svg).appendChild(mask);
  }
  text.setAttribute('mask', `url(#${id})`);
  const p = mask.querySelector('path');
  const cap = fsz * 1.2;                     // a ponta redonda passa um pouco à frente do traço
  const from = Math.min(L, L - (s0 - cap)), to = Math.max(0, L - (s0 + tl + cap));
  p.style.strokeDasharray = `${L.toFixed(1)} ${L.toFixed(1)}`;
  p.style.strokeDashoffset = from.toFixed(1);
  const T = total || totalFor(text.textContent.trim().length);
  return [p.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], { duration: T, delay, easing: 'cubic-bezier(.25,.1,.35,1)', fill: 'both' })];
}

function carve(el, im, delay, total, span) {
  const bw = el.offsetWidth || 1000;
  const [x0, x1] = span || [0, 1];
  const E = bw * 0.09;
  const W = bw + E;
  // a máscara começa com a borda macia antes do começo da escrita e termina passando do fim dela
  const a = -W + x0 * bw, b = Math.min(0, -W + x1 * bw + E);
  setMask(im, maskImg(E), `${W.toFixed(1)}px 100%`, `${a.toFixed(1)}px 0px`);
  return [im.animate(sweep(`${a.toFixed(1)}px 0px`, `${b.toFixed(1)}px 0px`),
    { duration: total || 2100, delay, easing: 'cubic-bezier(.4,.08,.42,1)', fill: 'both' })];
}

// escreve o título; delay e total em ms. Com movimento reduzido, aparece inteiro.
export function writeOn(el, { delay = 0, total = 0, span = null } = {}) {
  if (!el) return;
  writeOff(el);
  if (reduceQ.matches) return;
  const im = el.querySelector('img.stop__carve');
  const tp = el.querySelector('textPath');
  let anims;
  if (im) anims = carve(el, im, delay, total, span);
  else if (tp) anims = svgPath(el, tp, delay, total);
  else anims = words(el, delay, total);
  live.set(el, anims);
}

// para a escrita e deixa tudo à vista
export function writeOff(el) {
  if (!el) return;
  (live.get(el) || []).forEach((a) => a.cancel());
  live.delete(el);
  el.querySelectorAll('.ww, img.stop__carve').forEach(clearMask);
  el.querySelectorAll('text[mask]').forEach((t) => t.removeAttribute('mask'));
}
