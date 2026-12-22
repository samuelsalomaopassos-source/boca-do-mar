// Tela de carregamento no mesmo modelo do Sorriso Baiano e do Shopping Guaratiba: a marca nasce na linha do
// horizonte, a linha é a barra de carregamento e embaixo do nome as frases contam o que está sendo preparado,
// com a porcentagem. A diferença: ela não se abre para mostrar o site. Ela vira a capa: o mar recua, a frase dá
// lugar à linha da capa e o resto aparece em volta da rosácea e do nome, que ficam onde estão.
// Em Alcobaça o sol nasce no mar; aqui a rosácea também.
//
// O carregamento é de verdade: fontes, a página, as camadas da capa e o primeiro trecho do passeio (da capa até a
// praia), que assim já começa sem esperar. Mínimo de 3,8 s (a rosácea leva cerca de 2,7 s para se montar),
// máximo de 7,6 s. Na 2ª visita da sessão ela é curta. O <head> liga as classes (sem âncora na URL e sem
// "reduzir movimento") e desliga sozinho em 9 s, mesmo se este código não carregar.

const LINES = [
  [0, 'Esquentando a areia'],
  [0.25, 'Abrindo o portal'],
  [0.5, 'Regando a rosácea'],
  [0.75, 'Riscando os lotes'],
];

export function initLoader({ rosacea, lenis, reels }) {
  const root = document.documentElement;
  const done = () => window.dispatchEvent(new Event('bdm:capa'));
  const hero = document.querySelector('.hero');
  if (!root.classList.contains('is-loading') || !hero) { root.classList.remove('is-loading'); done(); return; }
  const quick = root.classList.contains('intro-visto');

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  if (lenis) lenis.stop();
  if (rosacea && rosacea.resize) rosacea.resize();
  // o céu clareia e o nome sobe já; as pétalas chegam quando o arquivo da rosácea (à parte) chegar
  const rosa = (rosacea && rosacea.ready) || Promise.resolve();
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  root.classList.add('is-sol');

  const load = hero.querySelector('.hero__load');
  const pct = hero.querySelector('.hero__pct');
  const txt = hero.querySelector('.hero__status-txt');

  // ---------- o que de fato precisa estar pronto ----------
  const W8 = { fonts: 0.1, page: 0.1, photos: 0.1, scene: 0.7 };
  const got = { fonts: 0, page: 0, photos: 0, scene: 0 };
  const real = () => Object.keys(W8).reduce((a, k) => a + W8[k] * got[k], 0);

  const fonts = (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { got.fonts = 1; }, () => { got.fonts = 1; });
  const page = new Promise((res) => {
    if (document.readyState === 'complete') res();
    else window.addEventListener('load', res, { once: true });
  }).then(() => { got.page = 1; });
  // as camadas da capa (céu e terra), decodificadas antes de abrir. Espera a própria imagem da página: uma cópia
  // pedida aqui baixava a terra duas vezes (a capa troca a fonte antes, e o currentSrc ainda vinha vazio)
  const imgs = [...document.querySelectorAll('.capa__frame img')];
  let n = 0;
  const loaded = (el) => (el.complete ? Promise.resolve() : new Promise((res) => {
    el.addEventListener('load', res, { once: true });
    el.addEventListener('error', res, { once: true });
  }));
  const photos = Promise.all(imgs.map((el) => loaded(el)
    .then(() => (el.naturalWidth && el.decode ? el.decode() : null))
    .catch(() => {})
    .then(() => { n++; got.photos = n / imgs.length; }))).then(() => { got.photos = 1; });
  // a primeira cena do passeio, byte a byte
  const scene = (reels && reels.firstScene ? reels.firstScene((f) => { got.scene = Math.max(got.scene, f); }) : Promise.resolve())
    .then(() => { got.scene = 1; }, () => { got.scene = 1; });
  // as pétalas levam ~2,4 s para montar o símbolo: a capa pode abrir com as últimas chegando
  const montada = rosa.then(() => wait(quick ? 0 : 1600));

  // ---------- a barra, a porcentagem e as frases ----------
  const MIN = quick ? 700 : 3800, LIMIT = quick ? 3000 : 7600;
  const t0 = performance.now();
  // rede lenta: se, no ritmo de agora, o 1º trecho não chega a tempo, não adianta segurar a pessoa aqui. A capa abre no
  // tempo mínimo e o trecho segue baixando por trás
  const semEspera = new Promise((res) => {
    const id = setInterval(() => {
      const t = performance.now() - t0;
      if (got.scene >= 1) { clearInterval(id); return; }
      if (t >= MIN - 300 && (got.scene / t) * LIMIT < 1) { clearInterval(id); res(); }
    }, 200);
  });
  const ready = Promise.all([fonts, page, photos, montada, Promise.race([scene, semEspera])]);
  let shown = 0, line = -1, finished = false, lastP = -1;
  (function tick() {
    if (finished) return;
    const r = real();
    shown += (r - shown) * 0.12;
    if (r - shown < 0.004) shown = r;
    // nunca anda mais rápido que o tempo mínimo (a porcentagem acompanha a rosácea se montando)
    const t = Math.min(1, (performance.now() - t0) / MIN);
    const p = Math.min(shown, 0.12 + t * 0.88, 0.99);
    if (Math.abs(p - lastP) > 0.0015) {
      lastP = p;
      load.style.setProperty('--p', p.toFixed(3));
      pct.textContent = `${Math.round(p * 100)}%`;
    }
    let k = 0;
    for (let i = 0; i < LINES.length; i++) if (p >= LINES[i][0]) k = i;
    if (k !== line) { line = k; txt.textContent = LINES[k][1]; }
    requestAnimationFrame(tick);
  })();

  let opened = false;
  function open() {
    if (opened) return;
    opened = true;
    // a tela vira a capa: o mar recua, a frase dá lugar à linha da capa, o resto aparece em volta
    root.classList.add('is-opening');
    root.classList.remove('is-loading');
    // com o passeio estacionado na capa, a página continua parada (os gestos viram passos)
    if (lenis && !(reels && reels.isActive && reels.isActive())) lenis.start();
    try { sessionStorage.setItem('bdmCapa', '1'); } catch (e) { /* aba privada: sem lembrança */ }
    setTimeout(() => { root.classList.remove('is-opening'); done(); }, 1900);
  }
  Promise.race([Promise.all([ready, wait(MIN)]), wait(LIMIT)]).then(() => {
    finished = true;
    load.style.setProperty('--p', '1');
    pct.textContent = '100%';
    txt.textContent = 'Bem-vindo';
    setTimeout(open, quick ? 150 : 560);
  });
  // segurança: se algo acima travar, abre mesmo assim antes da trava do <head>
  setTimeout(open, LIMIT + 900);
}
