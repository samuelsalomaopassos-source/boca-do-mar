// O projeto, em detalhes (no modelo do fim do Ardmere): no computador a faixa de painéis corre para o lado, presa na
// tela, enquanto a página desce; cada desenho se faz quando o painel chega. No celular os painéis ficam empilhados.

export function initDossie({ reduce }) {
  const sec = document.querySelector('.dossie');
  if (!sec) return { update() {}, measure() {} };
  const strip = sec.querySelector('.dossie__strip');
  const panels = [...sec.querySelectorAll('.painel')];

  // a implantação vem em SVG separado (arquivo do próprio site) e entra no documento para as linhas se desenharem
  const fig = sec.querySelector('.painel__axo[data-src]');
  if (fig) {
    fetch(fig.dataset.src)
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((t) => {
        const doc = new DOMParser().parseFromString(t, 'image/svg+xml');
        const svg = doc.documentElement;
        if (!svg || svg.nodeName.toLowerCase() !== 'svg') return;
        const el = document.importNode(svg, true);
        el.setAttribute('aria-hidden', 'true');
        el.setAttribute('focusable', 'false');
        el.querySelectorAll('.dl').forEach((p, i) => { p.setAttribute('pathLength', '1'); p.style.setProperty('--i', String(i)); });
        fig.appendChild(el);
      })
      .catch(() => {});
  }

  const mq = window.matchMedia('(min-width: 1000px) and (min-aspect-ratio: 1/1)');
  let pinned = false, top = 0, dist = 0, vw = 0, lastX = -1;
  function measure() {
    pinned = mq.matches && !reduce;
    sec.classList.toggle('is-pinned', pinned);
    if (pinned) {
      vw = window.innerWidth;
      dist = Math.max(0, strip.scrollWidth - vw);
      sec.style.height = `${window.innerHeight + dist}px`;
    } else {
      sec.style.height = '';
      strip.style.transform = '';
    }
    top = sec.getBoundingClientRect().top + window.scrollY;
    lastX = -1;
  }
  function update(y) {
    if (!pinned) return;
    const x = Math.min(dist, Math.max(0, y - top));
    if (Math.abs(x - lastX) < 0.4) return;
    lastX = x;
    strip.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    for (const p of panels) {
      if (p.classList.contains('is-in')) continue;
      if (p.getBoundingClientRect().left < vw * 0.6) p.classList.add('is-in');
    }
  }
  // empilhados (celular): cada painel se desenha quando aparece
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !pinned) e.target.classList.add('is-in'); }), { threshold: 0.22 });
  panels.forEach((p) => io.observe(p));
  if (reduce) panels.forEach((p) => p.classList.add('is-in'));

  measure();
  return { update, measure };
}
