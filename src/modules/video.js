// O clipe e o filme do lançamento (etapa 6 dos pedidos do dono, 19/12/2026): os cartões com a capa local
// (<button class="video" data-video="ID">) abrem uma janela só, com o player do YouTube.
// - Nenhum pedido ao YouTube antes do clique: o iframe (youtube-nocookie) é criado ao abrir e removido ao fechar.
// - Fecha com Esc, com o × e com um toque fora do vídeo. O foco fica na janela (showModal) e volta ao cartão.
// - Ao abrir, o som do site (mar ou música) pausa e o passeio automático para; ao fechar, o som volta só se tocava.
// - Sem internet, um aviso no lugar do player (e o player entra sozinho se a conexão voltar com a janela aberta).
// - O botão fixo de WhatsApp some com a janela aberta (zap.js observa o atributo open, como no formulário).
// - GTM: {event: 'bdm_video', video: 'clipe' | 'lancamento'}, sem dado pessoal.
const TITULOS = {
  clipe: 'Clipe “Verão 073 | Boca do Mar”, no YouTube',
  lancamento: 'Filme do lançamento do Boca do Mar, no YouTube',
};

export function initVideo({ player, tour } = {}) {
  const dlg = document.getElementById('video');
  const btns = [...document.querySelectorAll('.video[data-video]')];
  if (!dlg || !btns.length) return null;
  const frame = dlg.querySelector('.videobox__frame');
  const fechar = dlg.querySelector('[data-action="video-close"]');
  const modal = typeof dlg.showModal === 'function';
  let origem = null, atual = null, segurou = false;

  function monta() {
    frame.textContent = '';
    if (!navigator.onLine) {
      const p = document.createElement('p');
      p.className = 'videobox__off';
      p.setAttribute('role', 'status');
      p.textContent = 'Sem internet agora. O vídeo abre aqui assim que a conexão voltar.';
      frame.appendChild(p);
      return;
    }
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(atual.id)}?autoplay=1&rel=0&playsinline=1`;
    f.title = atual.titulo;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.setAttribute('allowfullscreen', '');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.appendChild(f);
  }
  const voltou = () => { if (atual && frame.querySelector('.videobox__off')) monta(); };

  function abre(btn) {
    const nome = btn.dataset.videoNome || 'video';
    atual = { id: btn.dataset.video, titulo: TITULOS[nome] || 'Vídeo no YouTube' };
    origem = btn;
    (window.dataLayer = window.dataLayer || []).push({ event: 'bdm_video', video: nome });
    // o passeio automático para; o som do site pausa (e só volta, ao fechar, se estava tocando)
    if (tour && tour.stopAuto) tour.stopAuto();
    segurou = !!(player && player.hold && player.hold());
    dlg.setAttribute('aria-label', atual.titulo.replace(/, no YouTube$/, ''));
    monta();
    window.addEventListener('online', voltou);
    if (modal) dlg.showModal(); else dlg.setAttribute('open', '');
    document.documentElement.classList.add('video-on');
    fechar.focus({ preventScroll: true });
  }

  function fecha() {
    if (modal) { if (dlg.open) dlg.close(); } else { dlg.removeAttribute('open'); depois(); }
  }
  // tudo o que acontece ao fechar, venha de onde vier (Esc, ×, toque fora, dlg.close())
  function depois() {
    window.removeEventListener('online', voltou);
    frame.textContent = '';   // sai o iframe: o vídeo para e nada mais conversa com o YouTube
    atual = null;
    document.documentElement.classList.remove('video-on');
    if (segurou && player && player.release) player.release();
    segurou = false;
    if (origem && origem.isConnected) origem.focus({ preventScroll: true });
    origem = null;
  }

  btns.forEach((b) => b.addEventListener('click', () => abre(b)));
  fechar.addEventListener('click', fecha);
  dlg.addEventListener('close', depois);
  // um toque fora do vídeo fecha (o fundo escuro conta como a própria janela; o vídeo e o × não)
  dlg.addEventListener('click', (e) => {
    if (fechar.contains(e.target) || frame.contains(e.target)) return;
    fecha();
  });
  // sem showModal (navegador antigo): Esc fecha e o Tab não sai da janela
  if (!modal) {
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); fecha(); return; }
      if (e.key !== 'Tab') return;
      const alvos = [fechar, frame.querySelector('iframe')].filter(Boolean);
      const i = alvos.indexOf(document.activeElement);
      const prox = e.shiftKey ? (i <= 0 ? alvos.length - 1 : i - 1) : (i + 1) % alvos.length;
      e.preventDefault();
      alvos[prox].focus();
    });
  }
  return { fecha };
}
