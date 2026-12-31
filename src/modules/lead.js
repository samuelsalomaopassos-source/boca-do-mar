import { TOTEM, vaiRegistrar } from './totem.js';

// Pedido de contato: nome + WhatsApp + aceite, antes de abrir a conversa. Abre pela visita, pela escolha do lote e pelo
// botão fixo do WhatsApp (zap.js; pedido de 21/12/2026: o botão levava direto ao WhatsApp, sem passar pelo CRM).
// O envio grava o lead no CRM Facilita e depois abre o WhatsApp numa aba nova, com a mensagem pronta, e leva esta aba para a página de obrigado (sucesso/),
// que é onde o gestor de tráfego conta o lead. O link da conversa vai pela sessão, nunca no endereço.
// Todos os contatos (visita, lote e botão fixo) vão para um WhatsApp só (número trocado em 29/12/2026, a pedido do Samuel; antes era o (73) 9984-6990).
// Quando chegarem os 5 vendedores, o rodízio entra aqui.
const ZAP = '5573999066990';   // (73) 99906-6990
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// CRM Facilita da Pajé (dados do Jônatas, 18/12/2026): o lead entra no CRM antes de abrir o WhatsApp.
// Endereço público, sem token, que aceita o envio vindo de bocadomarba.com.br. A página e o seletor são fixos:
// é por eles que o Facilita reconhece este formulário, então não mudar.
const FACILITA = 'https://pajeempreend.api.facilitavendas.com/public/trackerform';
const FACILITA_PAGINA = 'Boca do Mar | Escolher lote';
const FACILITA_SELETOR = '#lead-form';
const UTMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

// as UTMs da chegada ficam na sessão: valem mesmo se a pessoa for à página de obrigado e voltar
function guardaUtms() {
  try {
    const q = new URLSearchParams(location.search);
    if (UTMS.some((k) => q.get(k))) sessionStorage.setItem('bdmUtm', location.origin + location.pathname + location.search);
  } catch (e) { /* sem sessão, vale o endereço atual */ }
}
function urlComUtms() {
  const atual = location.origin + location.pathname + location.search;
  if (UTMS.some((k) => new URLSearchParams(location.search).get(k))) return atual;
  try { return sessionStorage.getItem('bdmUtm') || atual; } catch (e) { return atual; }
}
function textoUtms(url) {
  const q = new URL(url).searchParams;
  return UTMS.filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`);
}

// manda ao Facilita e espera no máximo 2,5 s; o pedido segue mesmo se a página sair (keepalive)
function enviaFacilita(dados) {
  const envio = fetch(FACILITA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
    keepalive: true,
    credentials: 'omit',
  }).then((r) => (r.ok ? 'ok' : `erro ${r.status}`), () => 'erro de rede');
  return Promise.race([envio, new Promise((fim) => setTimeout(() => fim('demorou'), 2500))]);
}

// a internet está de pé? Um arquivo pequeno do próprio site, sem cache (HEAD não passa pelo service worker)
async function temInternet() {
  if (navigator.onLine === false) return false;
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 3000);
    await fetch(new URL('favicon.svg', document.baseURI), { method: 'HEAD', cache: 'no-store', signal: c.signal });
    clearTimeout(t);
    return true;
  } catch (e) { return false; }
}

// celular ou fixo do Brasil: DDD sem zero; com 11 dígitos começa em 9, com 10 (WhatsApp antigo ou fixo) de 2 a 9;
// e nada de um algarismo só repetido
export function telefoneOk(d) {
  if (!/^[1-9][1-9](9\d{8}|[2-9]\d{7})$/.test(d)) return false;
  return !/^(\d)\1+$/.test(d.slice(2));
}

// O endereço do WhatsApp do site inteiro (o formulário e o botão fixo, zap.js) sai daqui: o número fica num lugar só.
// Rodízio dos 5 vendedores (quando chegar): sortear o vendedor uma vez, na abertura da página, guardar na sessão
// (sessionStorage) e usar o número dele aqui. Nunca sortear na hora do clique: o botão grava o endereço uma vez, e quem
// volta na mesma sessão fala com a mesma pessoa. A página /sucesso/ tem o número fixo de reserva (public/sucesso/index.html).
export function zapLink(texto = '') {
  return `https://wa.me/${ZAP}` + (texto ? `?text=${encodeURIComponent(texto)}` : '');
}

export function initLead() {
  guardaUtms();
  const dlg = document.getElementById('lead');
  const form = document.getElementById('lead-form');
  const lotLine = document.getElementById('lead-lot');
  const err = document.getElementById('lead-err');
  const zap = document.getElementById('lead-zap');
  let ctx = null;

  zap.addEventListener('input', () => {
    // o preenchimento automático e o colar trazem o +55 (ou o 0 da operadora): sem tirar, os últimos dígitos se perdiam
    let d = zap.value.replace(/\D/g, '').replace(/^0+/, '');
    if (/^\s*(\+|00)\s*55/.test(zap.value) || (d.length === 13 && d.startsWith('55'))) d = d.replace(/^55/, '');
    d = d.slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    zap.value = v;
  });

  function open(c = {}) {
    if (TOTEM) { vaiRegistrar(c.lot); return; }   // no totem do stand, quem registra é o corretor
    ctx = c;
    err.textContent = '';
    if (c.lot) {
      lotLine.textContent = `Quadra ${c.lot.q} · Lote ${c.lot.n} · ${fmt.format(c.lot.area)} m²`;
      document.getElementById('lead-title').textContent = 'Quero este lote';
    } else if (c.zap) {
      lotLine.textContent = 'A conversa abre no WhatsApp';
      document.getElementById('lead-title').textContent = 'Falar com a Pajé';
    } else {
      lotLine.textContent = 'Visita ao Boca do Mar';
      document.getElementById('lead-title').textContent = 'Falar com um corretor';
    }
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(() => form.querySelector('#lead-nome').focus(), 50);
  }
  function close() { if (dlg.open) dlg.close(); }

  const enviar = form.querySelector('[type=submit]');
  let enviando = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (enviando) return;
    err.textContent = '';
    const nome = form.nome.value.trim();
    const digits = form.zap.value.replace(/\D/g, '');
    if (nome.length < 2) { err.textContent = 'Escreva o seu nome.'; form.nome.focus(); return; }
    if (!telefoneOk(digits)) { err.textContent = 'Confira o WhatsApp: DDD e número, como (73) 99999-9999.'; form.zap.focus(); return; }
    if (!form.lgpd.checked) { err.textContent = 'Para continuar, marque a autorização de contato.'; return; }
    const lot = ctx && ctx.lot, peloZap = !!(ctx && ctx.zap);
    const msg = lot
      ? `Olá! Vim pelo site do Boca do Mar. Sou ${nome}. Tenho interesse no lote ${lot.n} da quadra ${lot.q} (${fmt.format(lot.area)} m²). Meu WhatsApp: ${form.zap.value}.`
      : peloZap
        ? `Olá! Vim pelo site do Boca do Mar. Sou ${nome}. Quero saber mais sobre o Boca do Mar. Meu WhatsApp: ${form.zap.value}.`
        : `Olá! Vim pelo site do Boca do Mar. Sou ${nome}. Quero fazer uma visita. Meu WhatsApp: ${form.zap.value}.`;
    const url = zapLink(msg);

    // 1º o CRM: nome, celular e, nas observações, o lote (ou a visita) e as UTMs
    enviando = true;
    enviar.disabled = true;
    const rotulo = enviar.textContent;
    enviar.textContent = 'Enviando…';
    const pagUrl = urlComUtms();
    const assunto = lot ? `Lote: Quadra ${lot.q}, Lote ${lot.n}, ${fmt.format(lot.area)} m²` : peloZap ? 'Botão do WhatsApp' : 'Visita ao Boca do Mar';
    const obs = [assunto, ...textoUtms(pagUrl)].join(' | ');
    const solta = () => { enviar.textContent = rotulo; enviar.disabled = false; enviando = false; };
    const semRede = () => { solta(); err.textContent = 'Você está sem internet. Os seus dados continuam aqui: é só tentar de novo quando ela voltar.'; };
    if (navigator.onLine === false) { semRede(); return; }
    const crm = await enviaFacilita({
      name: nome,
      mobile: digits,
      obs,
      facilita_custom_page: FACILITA_PAGINA,
      facilita_custom_url: pagUrl,
      facilita_custom_selector: FACILITA_SELETOR,
    });
    // o CRM não respondeu: se foi a internet da pessoa que caiu, ela fica no formulário, com tudo preenchido
    // (antes ia para uma página de erro e o contato se perdia). Se foi o CRM, segue para o WhatsApp
    if ((crm === 'erro de rede' || crm === 'demorou') && !(await temInternet())) { semRede(); return; }
    solta();

    // 2º o WhatsApp. Depois da espera, alguns navegadores (o Safari do iPhone) bloqueiam a aba nova:
    // aí a página de obrigado pede para tocar no botão, que já leva a mensagem
    const aba = window.open(url, '_blank');
    if (aba) aba.opener = null;
    try {
      sessionStorage.setItem('bdmLead', url);
      sessionStorage.setItem('bdmLeadAberto', aba ? '1' : '0');
      sessionStorage.setItem('bdmLeadCrm', crm);   // para conferir o envio ao Facilita (sem dado pessoal)
    } catch (e2) { /* sem sessão, a página de obrigado mostra o WhatsApp sem a mensagem */ }
    close();
    location.assign(new URL('sucesso/', document.baseURI).href);
  });
  dlg.querySelectorAll('[data-action="lead-close"]').forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  return { open, close };
}
