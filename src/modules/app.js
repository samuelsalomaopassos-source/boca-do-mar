// O app na tela de início (manifest.webmanifest + sw.js). No navegador, o service worker já guarda o que a pessoa vê.
// Aberto como app (pelo ícone), ele guarda também o resto do passeio no formato deste aparelho (o recorte do celular ou
// do computador, o vídeo que ele toca e as imagens que ele lê), para funcionar sem internet. Começa depois que a capa
// abre, um arquivo por vez, e para se a economia de dados estiver ligada.
import { avifOK } from './tour.js';
import { LEVE } from './leve.js';
import { LUGAR_FORMATOS } from './lugares.js';

const MED = 'bdm-midia';
const VID = /-(d|m|ml|mt|dt)2?\.(av1|hevc|h264)\.mp4$/;
const IMG = /-(d|m)2?\.(avif|webp)$/;

export function initApp({ tour }) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  const root = document.documentElement;
  const app = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: minimal-ui)').matches || navigator.standalone === true;
  root.classList.toggle('is-app', app);

  const registrado = new Promise((res) => {
    // registrado de outra vez, confere logo se o site mudou (a versão nova entra na próxima abertura)
    const vai = () => navigator.serviceWorker.register('sw.js').then((reg) => { if (reg.active) reg.update().catch(() => {}); res(reg); }, () => res(null));
    if (document.readyState === 'complete') vai(); else window.addEventListener('load', vai, { once: true });
  });
  if (!app || !('caches' in window)) return;
  const conn = navigator.connection;
  if (conn && conn.saveData) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const capaAberta = new Promise((res) => {
    if (!root.classList.contains('is-loading')) { res(); return; }
    window.addEventListener('bdm:capa', () => res(), { once: true });
    setTimeout(res, 15000);
  });
  const ui = aviso();
  let rodando = null, deNovo = false, feitoPerfil = '';

  async function perfil() {
    const [m, avif] = await Promise.all([tour.media(), avifOK]);
    const v = document.createElement('video');
    const lug = ((LEVE.on ? LUGAR_FORMATOS.slice(-1) : LUGAR_FORMATOS).find(([, type]) => v.canPlayType(type)) || [])[0] || null;
    return { v: m.v, tour: m.codec, leve: LEVE.on, lug, img: avif ? 'avif' : 'webp' };
  }

  // o que este aparelho usa: os vídeos do seu recorte e formato, as imagens no formato que ele lê, e tudo o que não
  // tem versão (mapa, música, fotos do lazer, obra)
  function escolhe(itens, pf) {
    const tem = new Set(itens.map(([p]) => p));
    return itens.filter(([p]) => {
      let k = VID.exec(p);
      // no modo leve os vídeos do passeio têm versão própria; os do lazer são os mesmos
      const trecho = p.startsWith('media/tour/');
      if (k) return k[1] === pf.v + (trecho && pf.leve ? 't' : '') && k[2] === (p.startsWith('media/lugares/') ? pf.lug : pf.tour);
      k = IMG.exec(p);
      // a espinha da parada 7 no celular anda sobre a imagem inteira do computador (espinha.js): ela vai junto
      const peixe = pf.v === 'm' && /stops\/p7-d\.(avif|webp)$/.test(p);
      if (k) return (k[1] === pf.v || peixe) && (k[2] === pf.img || !tem.has(p.replace(/\.(avif|webp)$/, '.' + pf.img)));
      return true;
    });
  }

  async function guarda() {
    const [lista, pf] = await Promise.all([fetch('offline.json').then((r) => r.json()), perfil()]);
    feitoPerfil = JSON.stringify(pf);
    const quero = escolhe(lista.midia, pf);
    const c = await caches.open(MED);
    const url = ([p, h]) => new URL(p + '?v=' + h, document.baseURI).href;
    const falta = [];
    for (const it of quero) if (!(await c.match(url(it), { ignoreVary: true }))) falta.push(it);
    if (!falta.length) return;
    const total = quero.reduce((a, it) => a + it[2], 0);
    let feito = total - falta.reduce((a, it) => a + it[2], 0), erro = false;
    ui.passo(feito / total);
    for (const it of falta) {
      if (!navigator.onLine) { erro = true; break; }
      // a própria pessoa pode ter visto o trecho enquanto isso (o service worker já guardou)
      if (!(await c.match(url(it), { ignoreVary: true }))) {
        try { await c.add(new Request(url(it), { cache: 'no-cache' })); } catch (e) { erro = true; continue; }
      }
      feito += it[2];
      ui.passo(feito / total);
    }
    ui.fim(!erro);
  }

  function baixar() {
    if (rodando) { deNovo = true; return; }
    rodando = guarda().catch(() => ui.fim(false)).finally(() => {
      rodando = null;
      if (deNovo) { deNovo = false; baixar(); }
    });
  }

  Promise.all([registrado, tour.ready, capaAberta])
    .then(() => new Promise((res) => setTimeout(res, 4000)))
    .then(() => { if (navigator.onLine) baixar(); });
  // a internet voltou, ou o aparelho virou (outro recorte): guarda o que faltar
  window.addEventListener('online', () => baixar());
  let tm = 0;
  window.addEventListener('resize', () => {
    clearTimeout(tm);
    tm = setTimeout(() => { perfil().then((pf) => { if (feitoPerfil && JSON.stringify(pf) !== feitoPerfil && navigator.onLine) baixar(); }); }, 2500);
  }, { passive: true });
}

// o aviso discreto no canto: o anel enche enquanto guarda; no fim diz que está pronto e sai
function aviso() {
  let el = null, pct = null, txt = null, t = 0;
  const monta = () => {
    el = document.createElement('div');
    el.className = 'app-off';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="app-off__anel" aria-hidden="true"></span><span class="app-off__txt">Guardando para usar sem internet</span><span class="app-off__pct" aria-hidden="true"></span>';
    pct = el.querySelector('.app-off__pct');
    txt = el.querySelector('.app-off__txt');
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el && el.classList.add('is-on')));
  };
  return {
    passo(f) {
      clearTimeout(t);
      if (!el) monta();
      el.classList.remove('is-ok');
      txt.textContent = 'Guardando para usar sem internet';
      el.style.setProperty('--p', Math.min(1, f).toFixed(3));
      pct.textContent = `${Math.floor(Math.min(1, f) * 100)}%`;
    },
    fim(ok) {
      if (!el) return;
      el.classList.toggle('is-ok', ok);
      txt.textContent = ok ? 'Pronto: o app funciona sem internet' : 'Sem internet agora: o resto fica para depois';
      pct.textContent = '';
      clearTimeout(t);
      t = setTimeout(() => {
        const e = el;
        el = null;
        e.classList.remove('is-on');
        setTimeout(() => e.remove(), 700);
      }, 4500);
    },
  };
}
