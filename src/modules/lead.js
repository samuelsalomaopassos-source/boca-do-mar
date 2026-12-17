// Pedido de contato: nome + WhatsApp + aceite, antes de abrir a conversa.
// O envio abre o WhatsApp numa aba nova, com a mensagem pronta, e leva esta aba para a página de obrigado (sucesso/),
// que é onde o gestor de tráfego conta o lead. O link da conversa vai pela sessão, nunca no endereço.
// Todos os contatos (a visita e a escolha do lote) vão para o WhatsApp do Thiago Côrtes, da Pajé (pedido do Samuel em 17/12/2026).
// Quando chegarem os 5 vendedores, o rodízio entra aqui. O número fica como o WhatsApp mostra (sem o 9 a mais).
const ZAP = '557399846990';   // (73) 9984-6990, Thiago Côrtes
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function initLead() {
  const dlg = document.getElementById('lead');
  const form = document.getElementById('lead-form');
  const lotLine = document.getElementById('lead-lot');
  const err = document.getElementById('lead-err');
  const zap = document.getElementById('lead-zap');
  let ctx = null;

  zap.addEventListener('input', () => {
    const d = zap.value.replace(/\D/g, '').slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    zap.value = v;
  });

  function open(c = {}) {
    ctx = c;
    err.textContent = '';
    if (c.lot) {
      lotLine.textContent = `Quadra ${c.lot.q} · Lote ${c.lot.n} · ${fmt.format(c.lot.area)} m²`;
      document.getElementById('lead-title').textContent = 'Quero este lote';
    } else {
      lotLine.textContent = 'Visita ao Boca do Mar';
      document.getElementById('lead-title').textContent = 'Falar com um corretor';
    }
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(() => form.querySelector('#lead-nome').focus(), 50);
  }
  function close() { if (dlg.open) dlg.close(); }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim();
    const digits = form.zap.value.replace(/\D/g, '');
    if (nome.length < 2) { err.textContent = 'Escreva o seu nome.'; form.nome.focus(); return; }
    if (digits.length < 10) { err.textContent = 'Confira o WhatsApp: são o DDD e o número, 10 ou 11 dígitos.'; form.zap.focus(); return; }
    if (!form.lgpd.checked) { err.textContent = 'Para continuar, marque a autorização de contato.'; return; }
    const msg = ctx && ctx.lot
      ? `Olá! Sou ${nome}. Tenho interesse no lote ${ctx.lot.n} da quadra ${ctx.lot.q} (${fmt.format(ctx.lot.area)} m²) do Boca do Mar. Meu WhatsApp: ${form.zap.value}.`
      : `Olá! Sou ${nome}. Quero visitar o Boca do Mar. Meu WhatsApp: ${form.zap.value}.`;
    const url = `https://wa.me/${ZAP}?text=${encodeURIComponent(msg)}`;
    // a aba nova sai do clique (não é bloqueada); se o navegador bloquear, a página de obrigado tem o botão
    const aba = window.open(url, '_blank');
    if (aba) aba.opener = null;
    try {
      sessionStorage.setItem('bdmLead', url);
      sessionStorage.setItem('bdmLeadAberto', aba ? '1' : '0');
    } catch (e2) { /* sem sessão, a página de obrigado mostra o WhatsApp sem a mensagem */ }
    close();
    location.assign(new URL('sucesso/', document.baseURI).href);
  });
  dlg.querySelectorAll('[data-action="lead-close"]').forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  return { open, close };
}
