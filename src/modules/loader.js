// Tela de carregamento: a página abre só com a rosácea se montando no meio da tela (a mesma animação 3D da capa).
// Quando ela termina de formar, sobe para o lugar dela na capa e o resto da capa aparece em volta.
// O <head> liga a classe is-loading (sem âncora na URL e sem "reduzir movimento") e a desliga sozinho em 9 s,
// mesmo se este código não carregar.
export function initLoader({ rosacea, lenis }) {
  const root = document.documentElement;
  if (!root.classList.contains('is-loading')) return;
  const stage = document.querySelector('.hero__stage');
  if (!stage) { root.classList.remove('is-loading'); return; }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  if (lenis) lenis.stop();

  // leva a rosácea para o centro da tela, um pouco maior (o desenho 3D é refeito nesse tamanho, sem borrar)
  function place() {
    root.style.setProperty('--lx', '0px');
    root.style.setProperty('--ly', '0px');
    root.style.setProperty('--ls', '1');
    const r = stage.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const phone = vw < 700;
    const target = Math.min(vw * (phone ? 0.82 : 0.46), vh * (phone ? 0.46 : 0.58));
    const s = Math.max(1, target / Math.max(1, r.width));
    root.style.setProperty('--lx', `${(vw / 2 - (r.left + r.width / 2)).toFixed(1)}px`);
    root.style.setProperty('--ly', `${(vh / 2 - (r.top + r.height / 2)).toFixed(1)}px`);
    root.style.setProperty('--ls', s.toFixed(3));
    if (rosacea && rosacea.resize) rosacea.resize();
  }
  place();
  root.classList.add('is-placed');
  window.addEventListener('resize', place);

  let opened = false;
  function open() {
    if (opened || !root.classList.contains('is-loading')) return;
    opened = true;
    window.removeEventListener('resize', place);
    root.classList.add('is-opening');
    root.classList.remove('is-loading');
    if (lenis) lenis.start();
    setTimeout(() => {
      root.classList.remove('is-opening', 'is-placed');
      ['--lx', '--ly', '--ls'].forEach((k) => root.style.removeProperty(k));
      if (rosacea && rosacea.resize) rosacea.resize();
    }, 1900);
  }
  // as 20 pétalas chegam em cerca de 2,7 s; espera também as fontes, para a capa já abrir com a letra certa
  const formed = new Promise((res) => setTimeout(res, root.classList.contains('no-webgl') ? 900 : 2900));
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.all([formed, fonts]).then(open);
  setTimeout(open, 7000);
}
