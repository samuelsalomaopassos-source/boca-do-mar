// A entrada de cada título tem a cara do lugar onde ele está (pedido do Samuel em 04/12: "deixe uma diferente da
// outra, mas com sentido de estar ali"). O estilo vem do data-anim do título. Tudo com a Web Animations API (o filme
// pausa e avança document.getAnimations); com "reduzir movimento" o título aparece inteiro, sem animação.
//  sand    "Onde o mar beija a cidade": escrito com o dedo na areia molhada (a imagem do sulco é revelada no plano do chão)
//  gate    "Um arco na chegada": o título corre por fora do arco, seguindo a linha dele, e as letras saem de trás do arco
//  sprout  "A rosácea virou jardim": as letras brotam do anel da rotatória como plantas, verdes, e ficam da cor do texto
//  drive   "19.475 m² de lazer": o texto chega andando pela estrada e freia no lugar
//  ripple  "Piscina lago": as letras sobem da água e boiam até parar
//  climb   "Agora, de cima": a câmera sobe, e as letras encolhem e ganham foco, como o chão visto do drone
//  survey  "A vista de cima" (as quadras): o contorno de cada letra é riscado como um lote na planta, depois preenchido
//  speech  as falas do passeio: palavra por palavra, no ritmo de quem fala
//  song    "Onde o mar beija a cidade / e a vida vira canção": as palavras entram no compasso, em alturas de nota
//  bounce  "O lazer": as letras caem e quicam como bola
//  build   "A obra já começou": cada letra sobe em fiadas, como parede
//  street  "As ruas": a faixa da rua é pintada embaixo e as letras sobem quando ela passa
//  stamp   "Pajé" (quem faz): as letras descem como um carimbo, a assinatura de quem faz a obra
//          desde 19/12/2026 o "Pajé" é o logo em SVG: descem as peças dele (<g class="wl">), sem o desfoque
//  write   o padrão: a tinta corre da esquerda para a direita, palavra por palavra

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
const endOf = (a) => { try { return a.effect.getComputedTiming().endTime || 0; } catch (e) { return 0; } };

// ---------------------------------------------------------------- palavras e letras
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
function words(el) {
  if (el.dataset.wsplit !== '1') { wrapWords(el); el.dataset.wsplit = '1'; }
  return [...el.querySelectorAll('.ww')];
}
// cada letra num <span class="wl">
function letters(el) {
  const ws = words(el);
  if (el.dataset.lsplit !== '1') {
    ws.forEach((w) => {
      const t = w.textContent;
      w.textContent = '';
      for (const c of t) { const s = document.createElement('span'); s.className = 'wl'; s.textContent = c; w.appendChild(s); }
    });
    el.dataset.lsplit = '1';
  }
  return [...el.querySelectorAll('.wl')];
}
// posição de cada peça no título, sem as transformações da cena (offsetLeft/Top)
function offs(n) { let x = 0, y = 0; while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; }
function measure(items, el) {
  const fs = parseFloat(getComputedStyle(el).fontSize) || 40;
  const [ex, ey] = offs(el);
  const m = items.map((it) => { const [x, y] = offs(it); return { it, x: x - ex + it.offsetWidth / 2, y: y - ey + it.offsetHeight / 2, w: it.offsetWidth, h: it.offsetHeight }; });
  let line = -1, lastY = null;
  m.forEach((p) => { if (lastY === null || Math.abs(p.y - lastY) > fs * 0.4) { line++; lastY = p.y; } p.line = line; });
  const lines = [];
  m.forEach((p) => { (lines[p.line] = lines[p.line] || []).push(p); });
  lines.forEach((L) => {
    const a = Math.min(...L.map((p) => p.x)), b = Math.max(...L.map((p) => p.x));
    L.forEach((p) => { p.u = b > a ? (p.x - a) / (b - a) : 0.5; p.mid = (a + b) / 2; p.half = Math.max(1, (b - a) / 2); });
  });
  const xs = m.map((p) => p.x);
  const cx = m.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;
  const cy = m.length ? m.reduce((s, p) => s + p.y, 0) / m.length : 0;
  const rmax = Math.max(1, ...m.map((p) => Math.hypot(p.x - cx, p.y - cy)));
  m.forEach((p) => { p.cx = cx; p.cy = cy; p.rad = Math.hypot(p.x - cx, p.y - cy) / rmax; });
  return { m, fs, nLines: lines.length };
}
const totalFor = (n) => Math.min(2300, Math.max(900, n * 55));
const easeInk = (p) => 1 - Math.pow(1 - p, 1.35);

// ---------------------------------------------------------------- padrão: tinta da esquerda para a direita
function write(el, delay, total) {
  const ws = words(el);
  if (!ws.length) return [];
  const fs = parseFloat(getComputedStyle(el).fontSize) || 40;
  const E = fs * 0.6;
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
    const Wd = wd + E;
    setMask(w, maskImg(E), `${Wd.toFixed(1)}px 100%`, `${(-Wd).toFixed(1)}px 0px`);
    return w.animate(sweep(`${(-Wd).toFixed(1)}px 0px`, '0px 0px'),
      { duration: Math.max(90, (t1 - t0) * Wd / wd), delay: t0, easing: 'linear', fill: 'both' });
  });
}

// ---------------------------------------------------------------- letras com movimento próprio (títulos em HTML)
// cada estilo devolve, para uma letra p: quadros, atraso, duração, curva e o ponto de giro
const KF = {
  sprout: (p, i, c) => ({
    frames: [{ transform: 'scaleY(0) skewX(-10deg)', opacity: 0, color: '#8FBF6A' },
      { transform: 'scaleY(1.14) skewX(4deg)', opacity: 1, color: '#B9D88E', offset: 0.5 },
      { transform: 'scaleY(.95) skewX(-2deg)', offset: 0.74 }, { transform: 'scaleY(1) skewX(0deg)', opacity: 1, color: c.color }],
    delay: 80 + i * 48, dur: 1050, ease: 'cubic-bezier(.3,.7,.3,1)', origin: '50% 86%' }),
  drive: (p, i) => {
    const x0 = -(1.2 + 0.7 * (1 - p.u));      // a traseira vem de mais longe: o texto chega esticado e encolhe ao frear
    return {
      frames: [{ transform: `translateX(${x0.toFixed(2)}em)`, opacity: 0, filter: 'blur(5px)' },
        { transform: 'translateX(.06em)', opacity: 1, filter: 'blur(0px)', offset: 0.72 },
        { transform: 'translateX(0em)', opacity: 1, filter: 'blur(0px)' }],
      delay: 60 + p.line * 180, dur: 980, ease: 'cubic-bezier(.16,.8,.24,1)' };
  },
  ripple: (p) => ({
    frames: [{ transform: 'translateY(.5em) scaleY(.55)', opacity: 0, filter: 'blur(6px)' },
      { transform: 'translateY(-.12em) scaleY(1.06)', opacity: 1, filter: 'blur(0px)', offset: 0.4 },
      { transform: 'translateY(.06em) scaleY(.98)', offset: 0.62 }, { transform: 'translateY(-.025em) scaleY(1)', offset: 0.82 },
      { transform: 'translateY(0em) scaleY(1)', opacity: 1, filter: 'blur(0px)' }],
    delay: 80 + p.u * 760 + p.line * 260, dur: 1500, ease: 'cubic-bezier(.35,.6,.35,1)', origin: '50% 100%' }),
  climb: (p) => {
    const k = 1.9, tx = (p.x - p.cx) * (k - 1), ty = (p.y - p.cy) * (k - 1);
    return {
      frames: [{ transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k})`, opacity: 0, filter: 'blur(10px)' },
        { opacity: 1, offset: 0.35 }, { transform: 'translate(0px, 0px) scale(1)', opacity: 1, filter: 'blur(0px)' }],
      delay: 40 + (1 - p.rad) * 150, dur: 1500, ease: 'cubic-bezier(.16,.84,.3,1)' };
  },
  bounce: (p, i) => ({
    frames: [{ transform: 'translateY(-1.2em)', opacity: 0, easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: 'translateY(0em)', opacity: 1, offset: 0.42, easing: 'cubic-bezier(0,.55,.45,1)' },
      { transform: 'translateY(-.26em)', offset: 0.62, easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: 'translateY(0em)', offset: 0.8, easing: 'cubic-bezier(0,.55,.45,1)' },
      { transform: 'translateY(-.06em)', offset: 0.9, easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: 'translateY(0em)', opacity: 1 }],
    delay: 60 + i * 75, dur: 1150, ease: 'linear' }),
  build: (p, i) => ({
    frames: [{ clipPath: 'inset(100% 0 0 0)', webkitClipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', webkitClipPath: 'inset(0% 0 0 0)' }],
    delay: 160 + i * 85, dur: 600, ease: 'steps(5, end)' }),
  stamp: (p, i) => ({
    frames: [{ transform: 'scale(2.3) rotate(-5deg)', opacity: 0, filter: 'blur(8px)' },
      { transform: 'scale(.95) rotate(0deg)', opacity: 1, filter: 'blur(0px)', offset: 0.6 },
      { transform: 'scale(1.02) rotate(0deg)', offset: 0.8 }, { transform: 'scale(1) rotate(0deg)', opacity: 1, filter: 'blur(0px)' }],
    delay: 140 + i * 95, dur: 820, ease: 'cubic-bezier(.55,0,.25,1)', origin: '50% 70%' }),
  street: (p) => ({
    frames: [{ transform: 'translateY(.55em)', opacity: 0 }, { transform: 'translateY(-.05em)', opacity: 1, offset: 0.7 },
      { transform: 'translateY(0em)', opacity: 1 }],
    delay: 220 + p.u * 900 + p.line * 300, dur: 620, ease: 'cubic-bezier(.2,.8,.2,1)' }),
};

function perLetter(el, style, delay) {
  const ls = letters(el);
  if (!ls.length) return [];
  el.classList.toggle('is-build', style === 'build');
  const { m } = measure(ls, el);
  const ctx = { color: getComputedStyle(el).color };
  const anims = m.map((p, i) => {
    const k = KF[style](p, i, ctx);
    if (k.origin) p.it.style.transformOrigin = k.origin;
    return p.it.animate(k.frames, { duration: k.dur, delay: delay + k.delay, easing: k.ease, fill: 'both' });
  });
  if (style === 'street') anims.push(road(el, m, delay));
  return anims;
}
// a faixa tracejada da rua, embaixo das letras, pintada da esquerda para a direita
function road(el, m, delay) {
  el.classList.add('is-street');
  let r = el.querySelector('.wroad');
  if (!r) { r = document.createElement('span'); r.className = 'wroad'; r.setAttribute('aria-hidden', 'true'); el.appendChild(r); }
  const last = m.filter((p) => p.line === m[m.length - 1].line);
  const a = Math.min(...last.map((p) => p.x - p.w / 2)), b = Math.max(...last.map((p) => p.x + p.w / 2));
  const bottom = Math.max(...last.map((p) => p.y + p.h / 2));
  r.style.left = a.toFixed(1) + 'px';
  r.style.width = (b - a).toFixed(1) + 'px';
  r.style.top = bottom.toFixed(1) + 'px';
  return r.animate([{ clipPath: 'inset(0 100% 0 0)', webkitClipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', webkitClipPath: 'inset(0 0% 0 0)' }],
    { duration: 1100, delay: delay + 80, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
}

// um logo em SVG (o da Pajé): as peças (<g class="wl">) entram como as letras, na ordem do desenho. O desfoque sai,
// porque filtro do CSS em peça de SVG não vale em todo navegador
function perPiece(el, style, delay) {
  return [...el.querySelectorAll('svg .wl')].map((it, i) => {
    const k = KF[style]({}, i, {});
    if (k.origin) it.style.transformOrigin = k.origin;
    const frames = k.frames.map(({ filter, ...f }) => f);
    return it.animate(frames, { duration: k.dur, delay: delay + k.delay, easing: k.ease, fill: 'both' });
  });
}

// palavra por palavra: a fala (ritmo de quem fala, pausa nas vírgulas) e a canção (no compasso, em alturas de nota)
function perWord(el, style, delay, total) {
  const ws = words(el);
  if (!ws.length) return [];
  if (style === 'song') {
    const beat = 260;
    const notes = [-0.16, 0.08, -0.06, 0.12, -0.1, 0.04];
    return ws.map((w, i) => {
      const up = notes[i % notes.length];
      return w.animate([{ transform: 'translateY(.7em)', opacity: 0 }, { transform: `translateY(${up}em)`, opacity: 1, offset: 0.5 },
        { transform: `translateY(${(-up * 0.35).toFixed(3)}em)`, offset: 0.78 }, { transform: 'translateY(0em)', opacity: 1 }],
      { duration: 980, delay: delay + i * beat, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
    });
  }
  // a fala: cada palavra pesa pelo tamanho, e a vírgula e os dois-pontos são uma respiração
  const wt = ws.map((w) => 3 + w.textContent.length + (/[,:;.]$/.test(w.textContent) ? 7 : 0));
  const sum = wt.reduce((a, b) => a + b, 0) - wt[wt.length - 1];
  const T = total || Math.min(1500, 90 * ws.length);
  let acc = 0;
  return ws.map((w, i) => {
    const t = sum > 0 ? acc / sum * T : 0;
    acc += wt[i];
    return w.animate([{ transform: 'translateY(.32em)', opacity: 0, filter: 'blur(3px)' }, { transform: 'translateY(0em)', opacity: 1, filter: 'blur(0px)' }],
      { duration: 480, delay: delay + t, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
  });
}

// ---------------------------------------------------------------- títulos em SVG (estrada e rotatória)
function pathInfo(tp) {
  const svg = tp.ownerSVGElement, text = tp.closest('text');
  const ref = tp.getAttribute('href') || tp.getAttribute('xlink:href');
  const path = ref ? svg.querySelector(ref) : null;
  return { svg, text, ref, path };
}
// padrão em caminho: um traço largo corre pelo próprio caminho e revela as letras
function svgWrite(tp, delay, total) {
  const { svg, text, ref, path } = pathInfo(tp);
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
  const cap = fsz * 1.2;
  const from = Math.min(L, L - (s0 - cap)), to = Math.max(0, L - (s0 + tl + cap));
  p.style.strokeDasharray = `${L.toFixed(1)} ${L.toFixed(1)}`;
  p.style.strokeDashoffset = from.toFixed(1);
  const T = total || totalFor(text.textContent.trim().length);
  return [p.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], { duration: T, delay, easing: 'cubic-bezier(.25,.1,.35,1)', fill: 'both' })];
}
// cada letra vira um <text> no lugar exato dela no caminho (posição e giro medidos), para ganhar movimento próprio
function svgChars(text) {
  const svg = text.ownerSVGElement;
  svg.querySelectorAll('g.wchars').forEach((g) => g.remove());
  if (document.fonts && document.fonts.status !== 'loaded') return [];
  const n = text.getNumberOfChars();
  const str = text.textContent;
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'wchars');
  const out = [];
  for (let i = 0; i < n; i++) {
    const chr = str[i];
    if (!chr || !chr.trim()) continue;
    let P, r;
    try { P = text.getStartPositionOfChar(i); r = text.getRotationOfChar(i); } catch (e) { continue; }
    const t = document.createElementNS(NS, 'text');
    for (const a of ['font-size', 'dominant-baseline']) if (text.hasAttribute(a)) t.setAttribute(a, text.getAttribute(a));
    t.textContent = chr;
    const tf = `translate(${P.x.toFixed(2)}px, ${P.y.toFixed(2)}px) rotate(${r.toFixed(2)}deg)`;
    t.style.transformBox = 'view-box';
    t.style.transformOrigin = '0 0';
    t.style.transform = tf;
    g.appendChild(t);
    out.push({ el: t, x: P.x, y: P.y, r, tf });
  }
  if (!out.length) return out;
  text.parentNode.insertBefore(g, text.nextSibling);
  text.style.visibility = 'hidden';
  return out;
}
// o caminho amostrado: ponto e direção a uma distância s (reto além das pontas) e a distância do ponto mais perto
function sampler(path) {
  const L = path.getTotalLength();
  const N = Math.max(200, Math.min(1500, Math.round(L / 2)));
  const pts = [];
  for (let k = 0; k <= N; k++) { const q = path.getPointAtLength(L * k / N); pts.push([q.x, q.y]); }
  const at = (s) => {
    const c = Math.min(L, Math.max(0, s));
    const f = c / L * N, k = Math.min(N - 1, Math.floor(f)), t = f - k;
    const a = pts[k], b = pts[k + 1];
    const A = pts[Math.max(0, k - 2)], B = pts[Math.min(N, k + 3)];
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
    let x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    if (s !== c) { x += Math.cos(ang) * (s - c); y += Math.sin(ang) * (s - c); }
    return { x, y, ang };
  };
  const near = (x, y) => {
    let best = 0, bd = Infinity;
    for (let k = 0; k <= N; k++) { const d = (pts[k][0] - x) ** 2 + (pts[k][1] - y) ** 2; if (d < bd) { bd = d; best = k; } }
    return best / N * L;
  };
  return { L, at, near };
}
// drive: as letras chegam andando pela estrada, presas a ela (giram nas curvas), e freiam no lugar
function svgDrive(tp, delay) {
  const { text, path } = pathInfo(tp);
  const ch = path ? svgChars(text) : [];
  if (!ch.length) return svgWrite(tp, delay, 0);
  const S = sampler(path);
  const D = S.L * 0.36, N = 16, n = ch.length;
  return ch.map((c, j) => {
    const s0 = S.near(c.x, c.y), q0 = S.at(s0);
    const dx = c.x - q0.x, dy = c.y - q0.y, ca = Math.cos(-q0.ang), sa = Math.sin(-q0.ang);
    const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;            // a letra no referencial da estrada
    const Dj = D * (1 + 0.3 * (1 - j / Math.max(1, n - 1)));        // a traseira vem de mais longe
    const frames = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, e = 1 - Math.pow(1 - t, 3);
      const q = S.at(s0 - Dj * (1 - e));
      let da = q.ang - q0.ang;
      if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      const cb = Math.cos(q.ang), sb = Math.sin(q.ang);
      const x = q.x + lx * cb - ly * sb, y = q.y + lx * sb + ly * cb;
      frames.push({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(c.r + da * 180 / Math.PI).toFixed(2)}deg)`,
        opacity: Math.min(1, t * 2.6) });
    }
    return c.el.animate(frames, { duration: 1750, delay: delay + 40, easing: 'linear', fill: 'both' });
  });
}
// sprout no anel: cada letra cresce da linha do anel para dentro, como planta, verde, e fica da cor do texto
function svgSprout(tp, delay) {
  const { text } = pathInfo(tp);
  const fill = getComputedStyle(text).fill;
  const ch = svgChars(text);
  if (!ch.length) return svgWrite(tp, delay, 0);
  return ch.map((c, j) => c.el.animate([
    { transform: `${c.tf} scale(1, 0) skewX(-12deg)`, opacity: 0, fill: '#8FBF6A' },
    { transform: `${c.tf} scale(1, 1.18) skewX(5deg)`, opacity: 1, fill: '#B9D88E', offset: 0.5 },
    { transform: `${c.tf} scale(1, .94) skewX(-2deg)`, offset: 0.74 },
    { transform: `${c.tf} scale(1, 1) skewX(0deg)`, opacity: 1, fill }],
  { duration: 1100, delay: delay + 60 + j * 52, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' }));
}
// survey: o contorno de cada letra é riscado como um lote na planta, e depois a letra é preenchida
function svgSurvey(tp, delay) {
  const { text } = pathInfo(tp);
  const fsz = parseFloat(text.getAttribute('font-size')) || 60;
  const ch = svgChars(text);
  if (!ch.length) return svgWrite(tp, delay, 0);
  const D = fsz * 6;
  return ch.map((c, j) => {
    const s = c.el.style;
    s.stroke = '#FFF8EC';
    s.strokeWidth = (fsz * 0.03).toFixed(2);
    s.strokeLinejoin = 'round';
    s.strokeDasharray = `${D.toFixed(1)} ${D.toFixed(1)}`;
    return c.el.animate([{ strokeDashoffset: D, fillOpacity: 0, strokeOpacity: 1 },
      { strokeDashoffset: 0, fillOpacity: 0, strokeOpacity: 1, offset: 0.6 },
      { strokeDashoffset: 0, fillOpacity: 1, strokeOpacity: 0 }],
    { duration: 1600, delay: delay + 40 + j * 70, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' });
  });
}
// gate: as letras saem de trás do arco, uma a uma pela linha dele (da esquerda para a direita), e param por fora
// dele. Começam do lado de dentro (a camada da frente, o próprio arco, as cobre) e andam para fora pela normal.
function svgGate(tp, delay) {
  const { text } = pathInfo(tp);
  const fsz = parseFloat(text.getAttribute('font-size')) || 60;
  const ch = svgChars(text);
  if (!ch.length) return svgWrite(tp, delay, 0);
  const d = fsz * 1.15;
  return ch.map((c, j) => {
    const a = c.r * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);     // o "para cima" da letra: para fora do arco
    const at = (k) => `translate(${(c.x + ux * d * k).toFixed(2)}px, ${(c.y + uy * d * k).toFixed(2)}px) rotate(${c.r.toFixed(2)}deg)`;
    return c.el.animate([{ transform: at(-1), opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: at(0.045), offset: 0.72 },
      { transform: at(0), opacity: 1 }], { duration: 1050, delay: delay + 80 + j * 62, easing: 'cubic-bezier(.22,.7,.3,1)', fill: 'both' });
  });
}
const SVG = { drive: svgDrive, sprout: svgSprout, survey: svgSurvey, gate: svgGate };

// ---------------------------------------------------------------- escrita na areia (imagem no plano do chão)
function carve(el, im, delay, total, span) {
  const bw = el.offsetWidth || 1000;
  const [x0, x1] = span || [0, 1];
  const E = bw * 0.09;
  const Wd = bw + E;
  const a = -Wd + x0 * bw, b = Math.min(0, -Wd + x1 * bw + E);
  setMask(im, maskImg(E), `${Wd.toFixed(1)}px 100%`, `${a.toFixed(1)}px 0px`);
  return [im.animate(sweep(`${a.toFixed(1)}px 0px`, `${b.toFixed(1)}px 0px`),
    { duration: total || 2100, delay, easing: 'cubic-bezier(.4,.08,.42,1)', fill: 'both' })];
}

// entra o título; delay e total em ms; o estilo vem de style, do data-anim do título ou é o padrão.
// Devolve quando a entrada termina (ms a partir de agora), para quem encadeia títulos.
export function writeOn(el, { delay = 0, total = 0, span = null, style = '' } = {}) {
  if (!el) return 0;
  writeOff(el);
  if (reduceQ.matches) return 0;
  const st = style || el.dataset.anim || 'write';
  const im = el.querySelector('img.stop__carve');
  const tp = el.querySelector('textPath');
  let anims;
  if (im) anims = carve(el, im, delay, total, span);
  else if (tp) anims = SVG[st] ? SVG[st](tp, delay) : svgWrite(tp, delay, total);
  else if (st === 'speech' || st === 'song') anims = perWord(el, st, delay, total);
  else if (KF[st] && el.querySelector('svg .wl')) anims = perPiece(el, st, delay);
  else if (KF[st]) anims = perLetter(el, st, delay);
  else anims = write(el, delay, total);
  live.set(el, anims);
  return anims.reduce((m, a) => Math.max(m, endOf(a)), 0);
}

// para a animação e deixa tudo à vista
export function writeOff(el) {
  if (!el) return;
  (live.get(el) || []).forEach((a) => a.cancel());
  live.delete(el);
  el.querySelectorAll('.ww, img.stop__carve').forEach(clearMask);
  el.querySelectorAll('text[mask]').forEach((t) => t.removeAttribute('mask'));
  el.querySelectorAll('g.wchars').forEach((g) => g.remove());
  el.querySelectorAll('text').forEach((t) => { t.style.visibility = ''; });
}
