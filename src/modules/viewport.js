// Alturas estáveis da tela no celular.
// No Safari do iPhone a barra de baixo aparece e some durante a rolagem e muda o innerHeight;
// usar o innerHeight faria o passeio pular e o canvas ser recriado. Aqui medimos as unidades do CSS:
//   s = 100svh (tela com as barras visíveis): unidade da rolagem e área sempre visível
//   l = 100lvh (tela com as barras escondidas): tamanho da cena, para ela nunca deixar faixa vazia
//   st = altura da cena do passeio: no celular (toque) a tela visível agora (dvh), no computador a grande
export const VP = { s: 0, l: 0, tb: 0, st: 0, touch: false };

let probeS = null, probeL = null, probeD = null;
function probe(h) {
  const d = document.createElement('div');
  d.setAttribute('aria-hidden', 'true');
  d.style.cssText = `position:absolute;left:-20px;top:0;width:1px;height:100vh;height:${h};visibility:hidden;pointer-events:none;`;
  document.body.appendChild(d);
  return d;
}

export function measureViewport() {
  if (!probeS) { probeS = probe('100svh'); probeL = probe('100lvh'); probeD = probe('100dvh'); }
  const s = probeS.getBoundingClientRect().height || window.innerHeight;
  const l = probeL.getBoundingClientRect().height || s;
  VP.s = Math.round(s);
  VP.l = Math.round(Math.max(l, s));
  VP.touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  VP.st = VP.touch ? Math.round(probeD.getBoundingClientRect().height || VP.s) : VP.l;
  VP.tb = VP.touch ? 0 : VP.l - VP.s;
  return VP;
}
