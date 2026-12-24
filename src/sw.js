// O app do Boca do Mar sem internet (service worker). O build (vite.config.js) põe aqui embaixo a lista do que existe:
// CASCA: a página, o código, as fontes, os ícones e a capa, guardados na instalação (uma cópia por versão do site);
// MIDIA: vídeos e imagens do passeio, com a marca de cada arquivo. A mídia fica numa gaveta à parte, que passa de
// uma versão para a outra: só sai o arquivo que mudou ou deixou de existir. Quem enche a gaveta é a página (app.js),
// com o que o aparelho usa; o que a pessoa vê com internet também fica guardado.
const { VERSAO, CASCA, MIDIA } = __BDM__;
const APP = 'bdm-app-' + VERSAO, MED = 'bdm-midia';
const ESCOPO = new URL(self.registration.scope);
const rel = (u) => decodeURIComponent(u.pathname.slice(ESCOPO.pathname.length));
const chave = (p) => new URL(p + '?v=' + MIDIA[p], ESCOPO).href;
// no celular os trechos do passeio têm a versão alta (m) e a leve (ml): sem internet, serve a que estiver guardada
const irma = (p) => (p.includes('-ml.') ? p.replace('-ml.', '-m.') : p.replace(/-m\.(av1|hevc|h264)\.mp4$/, '-ml.$1.mp4'));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP)
    .then((c) => c.addAll(CASCA.map((p) => new Request(new URL(p, ESCOPO), { cache: 'no-cache' }))).then(() => limpa(c)))
    .then(() => self.skipWaiting()));
});

// a Cloudflare redireciona /sucesso/index.html para /sucesso/, e o navegador recusa abrir uma página guardada que veio de
// redirecionamento: guarda de novo só o conteúdo dela
async function limpa(c) {
  for (const p of CASCA) {
    const u = new URL(p, ESCOPO).href, r = await c.match(u, { ignoreVary: true });
    if (r && r.redirected) await c.put(u, new Response(await r.blob(), { status: r.status, headers: r.headers }));
  }
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bdm-app-') && k !== APP) await caches.delete(k);
    const c = await caches.open(MED);
    for (const r of await c.keys()) {
      const u = new URL(r.url);
      if (MIDIA[rel(u)] !== u.searchParams.get('v')) await c.delete(r);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== ESCOPO.origin || !u.pathname.startsWith(ESCOPO.pathname)) return;
  if (req.mode === 'navigate') { e.respondWith(pagina(req)); return; }
  const p = rel(u);
  if (Object.prototype.hasOwnProperty.call(MIDIA, p)) {
    if (u.searchParams.has('v')) return;      // a página baixando para guardar: direto da rede
    e.respondWith(midia(req, p));
    return;
  }
  e.respondWith(casca(req));
});

// a página: da rede (para pegar a versão nova); sem rede, ou se demorar, a guardada. Cada endereço com a página dele:
// a /sucesso lenta recebia a página inicial, que ali fica sem imagens e sem código (os caminhos são relativos)
async function pagina(req) {
  const c = await caches.open(APP);
  const inicio = new URL('./', ESCOPO).href;
  const p = rel(new URL(req.url));
  const raiz = p === '' || p === 'index.html';
  const guardada = raiz ? inicio : new URL(p.replace(/\/?(index\.html)?$/, '/index.html'), ESCOPO).href;
  const rede = fetch(req, { cache: 'no-cache' }).then((r) => {
    if (raiz && r.ok) c.put(inicio, r.clone()).catch(() => {});
    return r;
  });
  try {
    return await Promise.race([rede, new Promise((_, nao) => setTimeout(nao, 3500))]);
  } catch (err) {
    const g = await c.match(guardada, { ignoreVary: true });
    if (g) return g;
    // endereço que não existe no site: espera a rede; sem ela, vai para o início
    return rede.catch(() => Response.redirect(inicio, 302));
  }
}

// código, fontes, dados e capa: os guardados primeiro (os nomes do código mudam a cada versão)
async function casca(req) {
  const c = await caches.open(APP);
  // o código e as fontes vêm com "crossorigin" e o servidor responde com Vary: o guardado vale do mesmo jeito
  const g = await c.match(req, { ignoreVary: true });
  if (g) return g;
  const r = await fetch(req);
  if (r.status === 200 && r.type === 'basic') c.put(req, r.clone()).catch(() => {});
  return r;
}

async function midia(req, p) {
  const c = await caches.open(MED);
  const faixa = req.headers.get('range');
  const g = await c.match(chave(p), { ignoreVary: true });
  if (g) return faixa ? parte(g, faixa) : g;
  try {
    const r = await fetch(req);
    if (!faixa && r.status === 200) c.put(chave(p), r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const q = irma(p);
    const o = q !== p && MIDIA[q] ? await c.match(chave(q), { ignoreVary: true }) : null;
    if (o) return faixa ? parte(o, faixa) : o;
    throw err;
  }
}

// o vídeo e a música pedem o arquivo em pedaços (o iPhone só toca assim): corta o pedaço do arquivo guardado
async function parte(r, faixa) {
  const b = await r.blob(), n = b.size;
  const m = /bytes=(\d*)-(\d*)/.exec(faixa) || [];
  let ini = m[1] ? +m[1] : NaN, fim = m[2] ? +m[2] : NaN;
  if (Number.isNaN(ini)) { ini = Math.max(0, n - (fim || 0)); fim = n - 1; } else if (Number.isNaN(fim) || fim >= n) fim = n - 1;
  if (ini >= n) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(ini, fim + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${ini}-${fim}/${n}`,
      'Content-Length': String(fim - ini + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
