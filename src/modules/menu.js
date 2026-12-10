// Menu do celular e do tablet: as seções, "Fazer o passeio", o som do mar e "Escolher meu lote".
// Os links usam o mesmo caminho dos links da barra (main.js); o menu só abre, fecha e cuida do foco.
export function initMenu({ tour }) {
  const btn = document.querySelector('.bar__menu');
  const menu = document.getElementById('menu');
  if (!btn || !menu) return { close() {} };
  const root = document.documentElement;
  const items = () => [...menu.querySelectorAll('a, button')].filter((n) => n.offsetParent !== null);
  const tourBtn = document.querySelector('[data-action="tour"]');
  const tourLabel = menu.querySelector('.menu__tour-label');
  let open = false;
  menu.setAttribute('inert', '');

  function set(on, back = true) {
    if (on === open) return;
    open = on;
    menu.classList.toggle('is-open', on);
    root.classList.toggle('menu-on', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Fechar o menu' : 'Abrir o menu');
    if (on) {
      menu.removeAttribute('inert');
      if (tourLabel && tourBtn) tourLabel.textContent = tourBtn.getAttribute('aria-pressed') === 'true' ? 'Parar o passeio' : 'Fazer o passeio';
      tour.hold(() => {});   // com o menu aberto, rolar e as setas não andam o passeio por trás
      setTimeout(() => { const f = items()[0]; if (f && open) f.focus({ preventScroll: true }); }, 120);
    } else {
      menu.setAttribute('inert', '');
      tour.hold(null);
      if (back) btn.focus({ preventScroll: true });
    }
  }

  btn.addEventListener('click', () => set(!open));
  // os links fazem o salto (main.js) e o menu sai junto
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => set(false, false)));
  const act = (name, fn) => { const b = menu.querySelector(`[data-menu="${name}"]`); if (b) b.addEventListener('click', () => { set(false, false); fn(); }); };
  act('tour', () => { if (tourBtn) tourBtn.click(); });
  act('som', () => { const b = document.querySelector('[data-action="sound-on"]'); if (b) b.click(); });

  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); set(false); return; }
    if (e.key !== 'Tab') return;
    const list = [btn, ...items()];
    const i = list.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
    else if (!e.shiftKey && i === list.length - 1) { e.preventDefault(); list[0].focus(); }
  });
  // passou para a tela larga com o menu aberto: fecha
  window.matchMedia('(min-width: 1280px)').addEventListener('change', (m) => { if (m.matches) set(false, false); });
  return { close: () => set(false, false) };
}
