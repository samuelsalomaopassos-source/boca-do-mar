// "Onde fica" (10/12/2026): o mapa da região, desenhado a partir do OpenStreetMap.
// - --k: quantas unidades do mapa cabem em 1 px da tela, para os nomes, os pontos e as linhas ficarem do mesmo tamanho
//   no celular e na TV (o mapa encolhe, a letra não);
// - a janela do mapa (17/12/2026): no computador a caixa do mapa acompanha a altura do texto ao lado e fica mais alta que
//   o desenho; o corte "slice" tirava as laterais, e Teixeira de Freitas e o aeródromo sumiam (tablet deitado e notebook).
//   Agora a largura inteira (x de 0 a 1000) fica na tela e a altura acompanha a caixa, centrada no condomínio, até onde a
//   costa foi desenhada (y de -120 a 1095). Só numa caixa mais alta que isso o lado do mar (Abrolhos) começa a sair;
//   no celular e no tablet em pé a janela é a de sempre (0 0 1000 923);
// - as capitais ficam fora do mapa: a seta de cada uma fica onde a estrada dela sai da janela (BR-101 no alto,
//   BR-418 a oeste), e anda junto quando a janela muda. No alto, os nomes ficam um embaixo do outro, à direita da
//   estrada; a oeste, abaixo da saída mais baixa, porque ali a estrada chega subindo da direita e não passa por eles.
//   No celular o mapa é pequeno: cada seta só aparece com a distância dela escolhida (styles.css), sempre na 1ª linha.
//   Abrolhos, no mar a leste, sai da janela estreita do notebook: aí o nome fica na borda, com a seta;
// - a rosácea marca o condomínio na costa e as ondas saem dela para o mar;
// - ao aparecer, as estradas saem do condomínio para cada cidade; tocar ou passar sobre uma distância acende o caminho.
import rosacea from '../assets/svg/rosacea.svg?raw';

const NS = 'http://www.w3.org/2000/svg';
const VB = { w: 1000, h: 923, cy: 461.5, top: -120, bot: 1095, oeste: 60 };
const SETA = { topo: '↑', base: '↓', oeste: '←', leste: '→' };
const ABR = { x: 916, y: 858 };   // o centro do arquipélago de Abrolhos no mapa

// a janela (viewBox) que enche a caixa w x h sem cortar o oeste do mapa
export function janela(w, h) {
  const a = h / w;
  let vw = VB.w, vh = VB.w * a;
  if (vh > VB.bot - VB.top) { vh = VB.bot - VB.top; vw = vh / a; }
  const y = Math.max(VB.top, Math.min(VB.bot - vh, VB.cy - vh / 2));
  const x = vw < VB.w ? Math.min(VB.oeste, VB.w - vw) : 0;
  return { x, y, w: vw, h: vh };
}

// os pontos de um caminho feito só de M e L
const pontos = (d) => {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const p = [];
  for (let i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]);
  return p;
};

// onde a estrada (que sai do condomínio, dentro da janela) cruza a borda da janela pela primeira vez
function saida(P, j) {
  const dentro = ([x, y]) => x >= j.x && x <= j.x + j.w && y >= j.y && y <= j.y + j.h;
  for (let i = 1; i < P.length; i++) {
    if (!dentro(P[i - 1]) || dentro(P[i])) continue;
    const [x0, y0] = P[i - 1], [x1, y1] = P[i];
    let t = 1, borda = 'topo';
    const corta = [
      ['topo', y1 < j.y, (j.y - y0) / (y1 - y0)],
      ['base', y1 > j.y + j.h, (j.y + j.h - y0) / (y1 - y0)],
      ['oeste', x1 < j.x, (j.x - x0) / (x1 - x0)],
      ['leste', x1 > j.x + j.w, (j.x + j.w - x0) / (x1 - x0)],
    ];
    for (const [b, fora, tt] of corta) if (fora && tt < t) { t = tt; borda = b; }
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, borda };
  }
  return null;
}

export function initOnde() {
  const sec = document.getElementById('onde-fica');
  const svg = sec && sec.querySelector('.onde__svg');
  if (!svg) return;

  // as setas das capitais e o caminho de cada uma
  const far = [...svg.querySelectorAll('.onde__lugar.is-far')].map((g) => {
    const path = svg.querySelector(`.onde__rotas path[data-r~="${g.dataset.r}"]`);
    return { g, P: path ? pontos(path.getAttribute('d')) : [], txt: g.querySelector('text'), seta: g.querySelector('.onde__seta') };
  });
  // j: a janela; k: unidades do mapa por px; alto: altura da caixa em px; mini: celular (uma seta por vez)
  function setas(j, k, alto, mini) {
    const vis = [];
    far.forEach((f) => {
      const s = f.P.length ? saida(f.P, j) : null;
      f.g.style.display = s ? '' : 'none';
      if (s) vis.push({ f, s });
    });
    const poe = (f, s, tx, ty, anchor) => {
      f.g.style.setProperty('--x', `${s.x.toFixed(1)}px`);
      f.g.style.setProperty('--y', `${s.y.toFixed(1)}px`);
      f.txt.setAttribute('x', tx);
      f.txt.setAttribute('y', ty.toFixed(1));
      f.txt.setAttribute('text-anchor', anchor);
      if (f.seta) f.seta.textContent = SETA[s.borda];
    };
    const linha = (i) => (mini ? 0 : 18 * i);
    // no alto: à direita da estrada, um nome por linha
    vis.filter((v) => v.s.borda === 'topo').forEach(({ f, s }, i) => poe(f, s, 10, 22 + linha(i), 'start'));
    // a oeste: todos abaixo da saída mais baixa; no celular, se não couber, o bloco sobe até caber na caixa
    const oeste = vis.filter((v) => v.s.borda === 'oeste').sort((a, b) => a.s.y - b.s.y);
    if (oeste.length) {
      const base = oeste[oeste.length - 1].s;
      let ty = 19;
      const fim = (base.y - j.y) / k + ty + linha(oeste.length - 1);
      if (fim > alto - 6) ty -= fim - (alto - 6);
      oeste.forEach(({ f }, i) => poe(f, base, 8, ty + linha(i), 'start'));
    }
    // embaixo ou a leste (só numa caixa fora do comum): perto da saída
    vis.filter((v) => v.s.borda === 'base').forEach(({ f, s }, i) => poe(f, s, 10, -10 - linha(i), 'start'));
    vis.filter((v) => v.s.borda === 'leste').forEach(({ f, s }, i) => poe(f, s, -8, 19 + linha(i), 'end'));
  }

  // Abrolhos: com as ilhas na janela, o nome fica ao lado delas; senão, na borda leste, na altura delas, com a seta
  const abr = svg.querySelector('.onde__lugar.is-abr');
  function abrolhos(j) {
    const t = abr && abr.querySelector('text');
    if (!t) return;
    const fora = j.x + j.w < ABR.x;
    abr.style.setProperty('--x', `${fora ? (j.x + j.w).toFixed(1) : ABR.x}px`);
    t.setAttribute('x', fora ? -8 : -12);
    t.setAttribute('y', fora ? 5 : -38);
    const s = t.querySelector('.onde__seta');
    if (s) s.textContent = fora ? ' →' : '';
  }

  // a janela e o --k acompanham o tamanho da caixa do mapa
  let ultima = '';
  const celular = window.matchMedia('(max-width: 720px)');
  const setK = () => {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const j = janela(r.width, r.height);
    const k = j.w / r.width;
    const vb = `${j.x.toFixed(1)} ${j.y.toFixed(1)} ${j.w.toFixed(1)} ${j.h.toFixed(1)}`;
    svg.style.setProperty('--k', k.toFixed(4));
    const chave = `${vb} ${Math.round(r.height)} ${celular.matches}`;
    if (chave === ultima) return;
    ultima = chave;
    svg.setAttribute('viewBox', vb);
    setas(j, k, r.height, celular.matches);
    abrolhos(j);
  };
  setK();
  if ('ResizeObserver' in window) new ResizeObserver(setK).observe(svg);
  else window.addEventListener('resize', setK, { passive: true });

  // a rosácea no ponto do condomínio (40 px na tela)
  const slot = svg.querySelector('.onde__rosa');
  const doc = new DOMParser().parseFromString(rosacea, 'image/svg+xml').documentElement;
  if (slot && doc && doc.getAttribute('viewBox')) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'onde__giro');
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', doc.getAttribute('viewBox'));
    s.setAttribute('x', '-20'); s.setAttribute('y', '-20'); s.setAttribute('width', '40'); s.setAttribute('height', '40');
    [...doc.childNodes].forEach((n) => s.appendChild(document.importNode(n, true)));
    g.appendChild(s);
    slot.appendChild(g);
  }

  // entra quando o mapa aparece
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { sec.classList.add('is-on'); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(svg);
  } else sec.classList.add('is-on');

  // a distância acende o caminho e a cidade no mapa. Um caminho pode servir a mais de uma cidade (data-r="aeroBPS salvador":
  // até sair do mapa, a estrada de Porto Seguro e a de Salvador são a mesma). O caminho aceso passa para cima dos outros,
  // porque Vitória e BH, e Teixeira e o aeródromo, dividem a maior parte da estrada.
  const rows = [...sec.querySelectorAll('.onde__row')];
  const rotas = svg.querySelector('.onde__rotas');
  let pinned = null;
  function show(r) {
    // mover um elemento tira o estilo dele: o estilo é lido de novo antes de acender, para a rota do aeródromo se
    // desenhar e a cor mudar com transição (moveBefore, onde existe, já mantém tudo)
    const p = r && rotas && rotas.querySelector(`path[data-r~="${r}"]`);
    if (p && p !== rotas.lastElementChild) {
      if (rotas.moveBefore) rotas.moveBefore(p, null); else rotas.appendChild(p);
      void getComputedStyle(p).strokeDashoffset;
    }
    svg.classList.toggle('has-act', !!r);
    svg.querySelectorAll('[data-r]').forEach((n) => n.classList.toggle('is-act', !!r && n.dataset.r.split(' ').includes(r)));
  }
  rows.forEach((b) => {
    const r = b.dataset.r;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(r); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(pinned); });
    b.addEventListener('focus', () => show(r));
    b.addEventListener('blur', () => show(pinned));
    b.addEventListener('click', () => {
      pinned = pinned === r ? null : r;
      rows.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.r === pinned)));
      sec.classList.add('is-on');
      show(pinned);
    });
  });
}
