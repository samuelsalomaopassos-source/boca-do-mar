// O site no totem do stand da Pajé (30/12/2026, pedido do Thiago): o corretor registra o cliente em totem/.
// Aqui, os botões de contato ("Quero este lote", "Quero visitar") levam para essa página em vez de abrir o WhatsApp,
// que no totem não serve (o aparelho é de todos). A barra ganha "Registrar cliente".
// Liga sozinho no app instalado num Android de tela grande 16:9 (o totem) ou depois de abrir /totem/ uma vez nele.
// Para forçar: ?totem=1; para desligar: ?totem=0 (fica guardado no aparelho).
const CHAVE = 'bdm-totem';
function decide() {
  let q = new URLSearchParams(location.search).get('totem');
  try {
    if (q === '1' || q === '0') localStorage.setItem(CHAVE, q); else q = localStorage.getItem(CHAVE);
  } catch (e) { /* sem armazenamento: vale só nesta visita */ }
  if (q === '1' || q === '0') return q === '1';
  const android = /Android/i.test(navigator.userAgent) || /Linux (arm|aarch)/i.test(navigator.platform || '');
  const app = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const [a, b] = [window.screen.width, window.screen.height].sort((x, y) => x - y);
  return android && app && a >= 600 && Math.abs(b / a - 16 / 9) < 0.02;
}
export const TOTEM = decide();

export function vaiRegistrar(lot) {
  const u = new URL('totem/', document.baseURI);
  if (lot) u.search = new URLSearchParams({ q: lot.q, l: lot.n, a: lot.area });
  location.assign(u.href);
}

export function initTotem() {
  if (!TOTEM) return;
  document.documentElement.classList.add('is-totem');
  const a = document.createElement('a');
  a.className = 'btn bar__reg';
  a.href = 'totem/';
  a.textContent = 'Registrar cliente';
  document.querySelector('.bar__cta').before(a);
  import(/* @vite-ignore */ new URL('totem/fila.js', document.baseURI).href).then((m) => m.vigia()).catch(() => {});
  // as duas imagens da página do corretor ficam guardadas no aparelho (sw.js), para ela abrir inteira sem internet
  window.addEventListener('bdm:capa', () => ['p1-d', 'p2-d'].forEach((n) => fetch(`media/tour/stops/${n}.webp`).catch(() => {})), { once: true });
}
