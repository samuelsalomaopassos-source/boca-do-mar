// "Onde fica" (10/12/2026): o mapa da região, desenhado a partir do OpenStreetMap.
// - --k: quantas unidades do mapa cabem em 1 px da tela, para os nomes, os pontos e as linhas ficarem do mesmo tamanho
//   no celular e na TV (o mapa encolhe, a letra não);
// - a rosácea marca o condomínio na costa e as ondas saem dela para o mar;
// - ao aparecer, as estradas saem do condomínio para cada cidade; tocar ou passar sobre uma distância acende o caminho.
import rosacea from '../assets/svg/rosacea.svg?raw';

const NS = 'http://www.w3.org/2000/svg';

export function initOnde() {
  const sec = document.getElementById('onde-fica');
  const svg = sec && sec.querySelector('.onde__svg');
  if (!svg) return;

  // o mapa cobre a caixa (slice): a escala é a maior das duas
  const vb = svg.viewBox.baseVal;
  const setK = () => {
    const r = svg.getBoundingClientRect();
    if (r.width) svg.style.setProperty('--k', (1 / Math.max(r.width / vb.width, r.height / vb.height)).toFixed(4));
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

  // a distância acende o caminho e a cidade no mapa
  const rows = [...sec.querySelectorAll('.onde__row')];
  let pinned = null;
  function show(r) {
    svg.classList.toggle('has-act', !!r);
    svg.querySelectorAll('[data-r]').forEach((n) => n.classList.toggle('is-act', !!r && n.dataset.r === r));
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
