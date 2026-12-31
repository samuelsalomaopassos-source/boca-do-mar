// O contato registrado no totem do stand: vai direto ao CRM Facilita, sem WhatsApp e sem passar pela /sucesso
// (que conta conversão de anúncio). Antes de enviar, o contato entra numa fila guardada neste aparelho e só sai dela
// quando o CRM confirma: no stand a internet cai, e nenhum contato pode se perder. Usado por totem/index.html e,
// no site aberto no totem, por src/modules/totem.js (para mandar o que ficou guardado).
// Endereço e campos fixos: os mesmos de src/modules/lead.js (o Facilita reconhece o formulário por eles).
const FACILITA = 'https://pajeempreend.api.facilitavendas.com/public/trackerform';
const FIXOS = { facilita_custom_page: 'Boca do Mar | Escolher lote', facilita_custom_selector: '#lead-form' };
const CHAVE = 'bdm-totem-fila';

const le = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { return []; } };
const grava = (f) => { try { localStorage.setItem(CHAVE, JSON.stringify(f)); return true; } catch (e) { return false; } };
export const pendentes = () => le().length;

async function manda(dados) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(FACILITA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados), credentials: 'omit', signal: c.signal });
    return r.ok;
  } catch (e) { return false; } finally { clearTimeout(t); }
}

// uma vez por vez, mesmo com duas abas abertas: sem isso o mesmo contato podia ir duas vezes
const sozinho = (fn) => (navigator.locks ? navigator.locks.request('bdm-totem-fila', fn) : fn());

// manda tudo o que está guardado; um que falha não segura os outros
export const esvazia = () => sozinho(async () => {
  for (const it of le()) if (await manda(it.dados)) grava(le().filter((x) => x.id !== it.id));
});

// devolve 'ok' (o CRM confirmou), 'guardado' (vai sozinho depois) ou 'falhou' (nem enviou nem conseguiu guardar)
export async function registra({ corretor, cliente, celular, lote }) {
  const dados = { name: cliente, mobile: celular, obs: ['Totem do stand', `Corretor: ${corretor}`, lote && `Lote: ${lote}`].filter(Boolean).join(' | '),
    ...FIXOS, facilita_custom_url: location.origin + location.pathname };
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const guardou = grava([...le(), { id, dados }]);
  if (!guardou) return (await manda(dados)) ? 'ok' : 'falhou';
  await esvazia();
  return le().some((x) => x.id === id) ? 'guardado' : 'ok';
}

// tenta de novo quando a internet volta e a cada minuto, enquanto houver o que mandar
export function vigia(aoMudar = () => {}) {
  const vai = async () => { if (pendentes() && navigator.onLine !== false) await esvazia(); aoMudar(pendentes()); };
  window.addEventListener('online', vai);
  setInterval(vai, 60000);
  vai();
}
