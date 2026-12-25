// O modo leve (25/12/2026): para o totem da Pajé, uma tela grande com um Android antigo e fraco, e aparelhos parecidos.
// As fotos ficam na mesma qualidade. Muda só o que pesa: os trechos do passeio em Full HD a 30 quadros (os arquivos
// "-mt" e "-dt", em H.264, que todo Android decodifica na placa), sempre a 1x, as cenas em 3D com menos pixels e sem desfoque de fundo.
// Liga sozinho em Android de tela grande com pouca memória ou poucos núcleos, ou se a capa rodar devagar num Android.
// Para forçar num aparelho, abrir uma vez com ?leve=1 (fica guardado nele); ?leve=0 desliga.
const CHAVE = 'bdm-leve';
function decide() {
  let q = new URLSearchParams(location.search).get('leve');
  try {
    if (q === '1' || q === '0') localStorage.setItem(CHAVE, q); else q = localStorage.getItem(CHAVE);
  } catch (e) { /* sem armazenamento: vale só nesta visita */ }
  if (q === '1') return { on: true, fixo: true };
  if (q === '0') return { on: false, fixo: true };
  const grande = Math.min(window.screen.width, window.screen.height) >= 600;
  // Android em tela grande de TV, 16:9 (totem, lousa): sempre leve. O tablet, que é 16:10 ou 4:3, só se for fraco
  const lados = [window.screen.width, window.screen.height].sort((a, b) => a - b);
  const painel = Math.abs(lados[1] / lados[0] - 16 / 9) < 0.02;
  const fraco = painel || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  return { on: ANDROID && grande && fraco, fixo: false };
}
// o navegador de totem às vezes se apresenta como computador: o processador (arm) entrega
const ANDROID = /Android/i.test(navigator.userAgent) || /Linux (arm|aarch)/i.test(navigator.platform || '');
const ini = decide();
export const LEVE = { on: ini.on };
const marca = () => document.documentElement.classList.toggle('is-leve', LEVE.on);
marca();

// mede a capa por ~2 s depois que ela abre: abaixo de ~33 quadros por segundo num Android, o modo leve entra
if (ANDROID && !ini.fixo && !LEVE.on) {
  window.addEventListener('bdm:capa', () => setTimeout(() => {
    let n = 0, t0 = 0;
    const passo = (t) => {
      if (document.hidden) return;
      if (!t0) t0 = t; else n++;
      if (t - t0 < 2000) { requestAnimationFrame(passo); return; }
      if (n / ((t - t0) / 1000) < 33) { LEVE.on = true; marca(); window.dispatchEvent(new Event('bdm:leve')); }
    };
    requestAnimationFrame(passo);
  }, 3500), { once: true });
}
