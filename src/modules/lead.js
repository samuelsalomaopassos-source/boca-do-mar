// Pedido de contato: nome + WhatsApp + aceite, antes de abrir a conversa.
// Nesta prévia, o envio não chama nenhum corretor: mostra a mensagem que seria enviada.
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function initLead() {
  const dlg = document.getElementById('lead');
  const form = document.getElementById('lead-form');
  const done = document.getElementById('lead-done');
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
    form.hidden = false; done.hidden = true;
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
      ? `Olá! Sou ${nome}. Tenho interesse no lote ${ctx.lot.n} da quadra ${ctx.lot.q} (${fmt.format(ctx.lot.area)} m²) do Boca do Mar.`
      : `Olá! Sou ${nome}. Quero visitar o Boca do Mar.`;
    document.getElementById('lead-done-text').textContent = `Na versão publicada, este botão abre o WhatsApp do corretor da vez, já com a mensagem: “${msg}”`;
    form.hidden = true; done.hidden = false;
    done.querySelector('button').focus();
  });
  dlg.querySelectorAll('[data-action="lead-close"]').forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  return { open, close };
}
