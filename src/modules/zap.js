// O WhatsApp fixo (etapa 3 dos pedidos do dono, 17/12/2026): o botão redondo do canto de baixo, no eixo do tocador,
// que abre a conversa direto, sem formulário, com uma mensagem curta e sem preço.
// O endereço sai do lead.js (zapLink): o número fica num lugar só, e o rodízio dos 5 vendedores entra lá.
//
// Ele some quando atrapalha:
// - na abertura e com a capa na tela (os botões de entrar ocupam o pé da tela);
// - com o menu, a ficha de um lugar, o formulário ou a janela do vídeo abertos;
// - no passeio com o celular deitado (as etiquetas e os controles ocupam os cantos);
// - no passeio, numa parada com algo embaixo do botão (a escrita na areia da p1, que não muda de lugar, ou uma
//   etiqueta sem lugar livre para sair do canto): o tour.js mede e liga o tour-dock (embaixo do botão erguido, vale
//   com o tocador à vista) e o tour-dock-baixo (embaixo do botão no canto, vale sem ele);
// - com o mapa dos lotes na tela, desde o começo do passo do mapa (no celular, o painel do lote ocupa o pé; no
//   computador, o canto do painel);
// - com o "Quero visitar" do contato na tela (seriam dois botões de falar lado a lado).
// Os dois últimos casos não tiram o botão de quem está nele pelo teclado: o foco não pode sumir no meio do caminho.
// Nos outros, se o foco do teclado estava nele, vai para o conteúdo (não cai no body); o do clique só sai do botão.
// A região do botão (aside) some junto com ele: o leitor de tela não acha uma região vazia.
// Sobre "As ruas" (fundo sol), as cores invertem. Tudo sai de uma função só (decide), chamada pelos observadores
// e só quando algum estado muda: nada roda a cada quadro.
import { zapLink } from './lead.js';

const MSG = 'Olá! Vim pelo site do Boca do Mar.';

export function initZap({ tour } = {}) {
  const el = document.getElementById('zap-fixo');
  if (!el) return null;
  const dock = el.parentElement && el.parentElement.classList.contains('zap-dock') ? el.parentElement : null;
  const root = document.documentElement;
  const esc = document.getElementById('escolha');
  const vista = document.getElementById('vista');
  const stageB = vista && vista.querySelector('.reel__stage');
  const go = document.querySelector('.contato__go');
  const dlg = document.getElementById('lead');
  const vdl = document.getElementById('video');   // a janela do clipe e do filme (video.js)
  const ruas = document.querySelector('.ruas');
  const main = document.getElementById('conteudo');
  const deitado = window.matchMedia('(pointer: coarse) and (max-height: 500px) and (orientation: landscape)');
  const hasIO = 'IntersectionObserver' in window;
  const has = (c) => root.classList.contains(c);
  // quanto o botão sobe com o tocador à vista: 46 do tocador + 10 (--zap-sobe, no styles.css; o tour.js lê o mesmo)
  const sobe = () => parseFloat(getComputedStyle(el).getPropertyValue('--zap-sobe')) || 56;

  el.href = zapLink(MSG);

  let vistaOn = false, goOn = false, born = false, subiu = null, pronto = false;
  let escLive = !!(esc && esc.classList.contains('is-live'));
  let noMapa = !!(stageB && stageB.classList.contains('is-map'));

  // o foco do teclado está no botão (o do clique do mouse não conta)
  function teclado() {
    if (document.activeElement !== el) return false;
    try { return el.matches(':focus-visible'); } catch (e) { return true; }
  }

  // As ruas: a faixa observada é uma linha de 1 px na altura do centro do botão. Ela só é refeita quando a altura
  // da tela muda ou quando o botão sobe ou desce com o tocador
  let io = null, chave = '';
  function faixa() {
    if (!ruas || !hasIO) return;
    const H = window.innerHeight;
    const y = Math.round(H - (parseFloat(getComputedStyle(el).bottom) || 22) - 23 - (subiu ? sobe() : 0));
    const k = `${H}/${y}`;
    if (k === chave || y < 1 || y > H - 2) return;
    chave = k;
    if (io) io.disconnect();
    io = new IntersectionObserver((es) => { el.classList.toggle('is-inv', es[es.length - 1].isIntersecting); },
      { rootMargin: `${-y}px 0px ${-(H - y - 1)}px 0px` });
    io.observe(ruas);
  }

  function decide() {
    if (!pronto) return;
    const som = has('is-som') && !has('esc-live');
    const fora = has('is-loading') || has('is-opening') || has('capa-on')
      || has('menu-on') || has('lugar-on')
      || !!(dlg && dlg.hasAttribute('open')) || !!(vdl && vdl.hasAttribute('open'))
      || (has('tour-on') && (deitado.matches || has(som ? 'tour-dock' : 'tour-dock-baixo')));
    const cede = !teclado() && ((vistaOn && (escLive || noMapa)) || goOn);
    const off = fora || cede;
    el.classList.toggle('is-off', off);
    if (dock) dock.classList.toggle('is-off', off);
    if (!off && !born) { born = true; el.classList.add('is-born'); }
    // escondido com o foco dentro. Do teclado: o foco vai para o conteúdo, sem rolar a página, e o main perde o
    // tabindex assim que o foco sai dele (senão todo clique no conteúdo focaria o main). Do clique: só sai do botão
    if (off && document.activeElement === el) {
      if (main && teclado()) {
        if (!main.hasAttribute('tabindex')) {
          main.setAttribute('tabindex', '-1');
          main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
        }
        main.focus({ preventScroll: true });
      } else el.blur();
    }
    // o tocador à vista empurra o botão para cima (o mapa do celular esconde o tocador: aí o botão fica no canto)
    if (som !== subiu) { subiu = som; faixa(); }
  }

  const mo = new MutationObserver(decide);
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  if (dlg) mo.observe(dlg, { attributes: true, attributeFilter: ['open'] });
  if (vdl) mo.observe(vdl, { attributes: true, attributeFilter: ['open'] });
  // o mapa mexe nas classes do #escolha e do palco a cada quadro enquanto monta: só decide quando o estado muda
  const moMapa = new MutationObserver(() => {
    const l = !!(esc && esc.classList.contains('is-live'));
    const m = !!(stageB && stageB.classList.contains('is-map'));
    if (l === escLive && m === noMapa) return;
    escLive = l; noMapa = m; decide();
  });
  if (esc) moMapa.observe(esc, { attributes: true, attributeFilter: ['class'] });
  if (stageB) moMapa.observe(stageB, { attributes: true, attributeFilter: ['class'] });
  if (hasIO) {
    // vale a última entrada: numa rolagem rápida, duas podem chegar juntas
    if (vista) new IntersectionObserver((es) => { vistaOn = es[es.length - 1].intersectionRatio >= 0.5; decide(); }, { threshold: [0, 0.5, 1] }).observe(vista);
    if (go) new IntersectionObserver((es) => { goOn = es[es.length - 1].isIntersecting; decide(); }).observe(go);
  }
  deitado.addEventListener('change', decide);
  el.addEventListener('blur', decide);
  let rz = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(faixa); }, { passive: true });

  // para o gestor de tráfego separar este botão dos outros cliques de WhatsApp (sem nenhum dado pessoal).
  // O GTM conta também o clique do botão do meio (auxclick): o evento sai nos dois
  const conta = () => { (window.dataLayer = window.dataLayer || []).push({ event: 'bdm_whatsapp', whatsapp_origem: 'botao_fixo' }); };
  el.addEventListener('click', () => {
    // a pessoa volta para o mesmo lugar: o passeio automático para
    if (tour && tour.stopAuto) tour.stopAuto();
    conta();
  });
  el.addEventListener('auxclick', (e) => { if (e.button === 1) conta(); });

  // a 1ª decisão espera dois quadros: no 1º, a capa, o passeio e o menu ligam as classes deles
  requestAnimationFrame(() => requestAnimationFrame(() => { pronto = true; decide(); }));
  return { decide };
}
