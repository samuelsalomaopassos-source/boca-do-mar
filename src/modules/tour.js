// O passeio em planos (pedido do Samuel em 04/12: "a mesma experiência que no vídeo").
// Cada rolada, toque ou tecla leva à próxima parada, e o trecho toca sozinho no ritmo do filme: vídeo de verdade,
// 60 quadros por segundo, decodificado pelo aparelho (AV1, HEVC ou H.264, o que ele toca melhor). Nas paradas fica
// o quadro em 4K (os renders originais onde existem) com o texto composto dentro da imagem: o título atrás do que
// está na frente e as informações presas às coisas da cena.
// Enquanto um passeio está "estacionado" na tela, a página não rola: os gestos viram passos. No fim do passeio A
// a página segue para a frase; o passeio B termina no mapa, que solta a rolagem.

import { writeOn, writeOff } from './write.js';
import { LEVE } from './leve.js';
import { initEspinha } from './espinha.js';

const BASE = 'media/tour/';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// passos de cada passeio: a parada e o trecho que leva até ela
const REELS = {
  a: { el: '#passeio', steps: [
    { id: 'capa' },
    { id: 'p1', travel: 'a1', cue: null },
    { id: 'p2', travel: 'a2', cue: 'a2' },
    { id: 'p3', travel: 'a3', cue: 'a3' },
    { id: 'p4', travel: 'a4', cue: 'a4' },
    { id: 'p5', travel: 'a5', cue: 'a5' },
  ] },
  b: { el: '#vista', steps: [
    { id: 'b0' },
    { id: 'p6', travel: 'b1' },
    { id: 'p7', travel: 'b2', cue: 'b2' },
    { id: 'map', travel: 'b3' },
  ] },
};
const CAPA_OUT = 2.2;   // segundos: o nome desce atrás dos coqueiros e o sol se põe (antes o trecho de rolagem da capa)
const CAPA_BACK = 1.6;
const MAP_T = 5.6;      // a montagem do mapa (onda, lotes se desenhando, a câmera girando até o norte)
const HOLD_AUTO = 3.6;  // no passeio automático, tempo em cada parada
// rolar de novo durante um trecho acelera o vídeo até 2×. Era até 3×: no PC da apresentação (Intel Iris Xe), o vídeo de
// 2560×1440 a 60 quadros a 3× pedia 180 quadros por segundo à placa, que parou de entregar e o passeio ficou preso (10/12/2026)
const MAX_RATE = 2;
const PLAY_WAIT = 2500; // ms: prazo para o play() responder (com o decodificador empacado, a promessa não volta nunca)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// o play() com prazo: true se começou, false se falhou ou não respondeu a tempo
const playSoon = (v) => Promise.race([Promise.resolve(v.play()).then(() => true, () => false), wait(PLAY_WAIT).then(() => false)]);

// homografia que leva o retângulo (0,0)-(w,h) aos 4 pontos q (sup. esq., sup. dir., inf. dir., inf. esq.)
function quadMatrix(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  // do quadrado unitário para o retângulo w x h
  const A = a / w, B = b / h, D = d / w, E = e / h, G = g / w, H = hh / h;
  const n = (v) => +v.toFixed(8);
  return `matrix3d(${n(A)},${n(D)},0,${n(G)},${n(B)},${n(E)},0,${n(H)},0,0,1,0,${n(c)},${n(f)},0,1)`;
}

// AVIF (as imagens das paradas ficam menores); senão WebP
export const avifOK = new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im.width > 0); im.onerror = () => res(false);
  im.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';
});

// ---------- vídeo: qual formato o aparelho toca melhor ----------
async function pickCodec(list) {
  // list: [{ id, type }] em ordem de preferência (menor arquivo primeiro)
  const mc = navigator.mediaCapabilities;
  const v = document.createElement('video');
  const res = [];
  for (const c of list) {
    const can = v.canPlayType(c.type);
    if (!can) continue;
    let info = { supported: true, smooth: true, powerEfficient: c.id === 'h264' };
    if (mc && mc.decodingInfo) {
      try {
        info = await mc.decodingInfo({ type: 'file', video: { contentType: c.type, width: c.w, height: c.h, bitrate: c.br, framerate: 60 } });
      } catch (e) { /* sem resposta: confia no canPlayType */ }
    }
    if (info.supported) res.push({ ...c, smooth: info.smooth, eff: info.powerEfficient });
  }
  return res.find((c) => c.smooth && c.eff) || res.find((c) => c.id === 'h264') || res.find((c) => c.smooth) || res[0] || null;
}

// a conexão: quanto chega por segundo enquanto há vídeo baixando (todos os downloads juntos, sem contar a espera
// pela resposta). No celular os trechos têm duas versões: a alta (padrão) e a leve, para quando a rede não dá conta
// de trazer o próximo trecho enquanto a pessoa lê a parada (economia de dados ligada, 2G/3G ou downloads lentos).
const conn = navigator.connection;
export const NET = { mbps: 0, lite: !!(conn && (conn.saveData || /2g|3g/.test(conn.effectiveType || ''))) };
let netOn = 0, netLast = 0, netBytes = 0, netTime = 0;
function netOpen() { if (netOn++ === 0) { netLast = performance.now(); netBytes = 0; netTime = 0; } }
function netData(n) { const t = performance.now(); netTime += t - netLast; netLast = t; netBytes += n; }
function netClose() {
  const t = performance.now(); netTime += t - netLast; netLast = t;
  if (--netOn > 0 || netBytes < 1e6 || netTime <= 0) return;
  const m = netBytes * 8 / netTime / 1000;        // megabits por segundo
  NET.mbps = NET.mbps ? (NET.mbps + m) / 2 : m;
  if (!(conn && conn.saveData)) NET.lite = NET.lite ? NET.mbps < 10 : NET.mbps < 5;
}

// baixa um arquivo inteiro com progresso e devolve um endereço local (o vídeo toca sem buscar de novo; o iPhone
// também não adia o carregamento)
const blobs = new Map();
const got1 = new Map();   // quanto de cada arquivo já chegou (0 a 1), para a linha do passeio
function fetchBlob(url, onProgress) {
  if (blobs.has(url)) return blobs.get(url);
  const p = fetch(url).then(async (r) => {
    if (!r.ok || !r.body) throw new Error('falhou ' + url);
    const len = +r.headers.get('content-length') || 0;
    const rd = r.body.getReader();
    const parts = [];
    let got = 0;
    netOpen();
    let tY = performance.now();
    try {
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value); got += value.length; netData(value.length);
        if (len) got1.set(url, got / len);
        if (onProgress && len) onProgress(got / len);
        // na rede rápida os pedaços chegam de uma vez e a leitura virava uma tarefa longa (até 0,16 s no meio do
        // trecho): devolve a vez à página a cada 8 ms
        if (performance.now() - tY > 8) { await new Promise((res) => setTimeout(res, 0)); tY = performance.now(); }
      }
    } finally { netClose(); }
    got1.set(url, 1);
    if (onProgress) onProgress(1);
    return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
  });
  blobs.set(url, p);
  p.catch(() => blobs.delete(url));
  return p;
}

export function initTour({ reduce, lenis, capa, barH }) {
  const root = document.documentElement;
  const manP = fetch(BASE + 'manifest.json').then((r) => r.json());
  let avif = false;
  avifOK.then((ok) => { avif = ok; });
  let MAN = null, codec = null;
  const variant = () => (window.innerWidth / window.innerHeight < 0.9 ? 'm' : 'd');
  let V = variant();
  root.classList.toggle('tour-m', V === 'm');
  let map = null;   // o mapa (map.js) entra quando estiver pronto
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f());

  // ---------- os dois passeios ----------
  const R = {};
  for (const key of Object.keys(REELS)) {
    const sec = document.querySelector(REELS[key].el);
    if (!sec) continue;
    const stage = sec.querySelector('.reel__stage');
    const media = stage.querySelector('.reel__media');
    const vids = [...media.querySelectorAll('video')];
    const stills = [...media.querySelectorAll('.reel__still')];
    const bands = [...media.querySelectorAll('.reel__loop')];
    const shade = media.querySelector('.reel__shade');
    const stops = {};
    stage.querySelectorAll('.stop').forEach((s) => { stops[s.dataset.stop] = s; });
    const cues = {};
    stage.querySelectorAll('.cue').forEach((c) => { cues[c.dataset.cue] = c; });
    sec.dataset.step = '0';
    R[key] = { key, sec, stage, media, vids, stills, bands, shade, bandId: null, bandTok: 0, viaTravel: false, stops, cues, steps: REELS[key].steps, step: 0, busy: false, gen: 0,
      active: false, top: 0, travelT: 0, travelDur: 0, playing: null, stillFront: 0, done: false };
  }
  const A = R.a, B = R.b;
  // a espinha de peixe da parada 7 (espinha.js): a imagem inteira do computador vai junto quando a câmera precisa andar
  const peixe = B && B.stops.p7 ? initEspinha({ stop: B.stops.p7, reduce, stillD: () => {
    const ext = avif ? 'avif' : 'webp';
    const h = B.stage.clientHeight || window.innerHeight;
    // a 4K onde a tela pede (como na parada); se ela não vier (o app do celular sem internet só guarda a menor), a menor
    const d = `${BASE}stops/p7-d.${ext}`;
    return window.devicePixelRatio * h > 1500 ? [`${BASE}stops/p7-d2.${ext}`, d] : [d];
  } }) : null;
  let active = null;          // o passeio estacionado agora
  let auto = false, autoTimer = 0;
  // uma ficha aberta por cima da parada (lugares.js) recebe os gestos no lugar do passeio
  let hold = null;
  let introLock = root.classList.contains('is-loading');
  // o que não aparece na abertura espera a capa abrir (com trava de 10 s, se o aviso não vier)
  const afterCapa = (f) => {
    if (!introLock) { f(); return; }
    let done = false;
    const go = () => { if (!done) { done = true; f(); } };
    window.addEventListener('bdm:capa', go, { once: true });
    setTimeout(go, 10000);
  };

  // ---------- geometria: o quadro (16:9 no computador, recorte 9:16 no celular) cobrindo a tela ----------
  function frameRect(r) {
    const W = r.stage.clientWidth, H = r.stage.clientHeight;
    const fw = V === 'm' ? 1080 : 2560, fh = V === 'm' ? 1920 : 1440;
    const s = Math.max(W / fw, H / fh);
    return { x: (W - fw * s) / 2, y: (H - fh * s) / 2, w: fw * s, h: fh * s, W, H };
  }
  const LAYOUT = window.__TOUR_LAYOUT || {};
  // a camada da frente de cada parada só baixa quando a parada está perto (a seguinte, ou a que entra na tela),
  // não na abertura
  const fronts = new Set();
  function wantFront(r, id) {
    if (!id || fronts.has(id) || !r.stops[id]) return;
    fronts.add(id);
    const f = r.stops[id].querySelector('.stop__front');
    if (f && f.dataset.want && f.dataset.src !== f.dataset.want) { f.dataset.src = f.dataset.want; f.src = f.dataset.want; }
  }
  // o canto do WhatsApp fixo (zap.js), em coordenadas da cena: o botão no canto (lo, sem som) e erguido pelo tocador
  // (hi, com som: sobe --zap-sobe). As etiquetas saem da coluna do botão erguido (de hi até o pé da tela, onde fica o
  // tocador), com e sem som, para não pularem quando o som liga; só saem para um lugar livre de outra etiqueta.
  // O que ficar embaixo do botão (a etiqueta sem lugar livre, a escrita na areia, que não muda de lugar) marca a
  // parada: is-dock (embaixo do botão erguido) e is-dock-baixo (embaixo do botão no canto). O zap.js esconde o botão
  // na parada marcada para o estado do som
  function dockRect(W) {
    const z = document.getElementById('zap-fixo');
    if (!z) return null;
    const cs = getComputedStyle(z);
    const right = parseFloat(cs.right), bottom = parseFloat(cs.bottom);
    if (!Number.isFinite(right) || !Number.isFinite(bottom)) return null;
    const size = z.offsetHeight || 46, sobe = parseFloat(cs.getPropertyValue('--zap-sobe')) || 56;
    const x0 = W - right - size, x1 = W - right, yb = window.innerHeight - bottom;
    return { x0, lo: { x0, x1, y0: yb - size, y1: yb }, hi: { x0, x1, y0: yb - sobe - size, y1: yb - sobe } };
  }
  // a parada à vista no passeio estacionado tem algo embaixo do botão: o html ganha o tour-dock e o tour-dock-baixo
  // (o zap.js observa as classes do html). Só o passeio estacionado conta: a última parada do outro pode ter ficado ligada
  function syncDock() {
    const on = active ? Object.values(active.stops).filter((s) => s.classList.contains('is-on')) : [];
    root.classList.toggle('tour-dock', on.some((s) => s.classList.contains('is-dock')));
    root.classList.toggle('tour-dock-baixo', on.some((s) => s.classList.contains('is-dock-baixo')));
  }
  // folga entre o texto e o botão (a sombra de leitura que passa disso fica embaixo do disco, que é opaco)
  const DOCK_F = 4;
  // a caixa encosta no retângulo do botão (com a folga)?
  const dockHit = (bx, r) => bx[2] + DOCK_F > r.x0 && bx[0] - DOCK_F < r.x1 && bx[3] + DOCK_F > r.y0 && bx[1] - DOCK_F < r.y1;
  function layoutStops(r) {
    const fr = frameRect(r);
    const ids = Object.keys(r.stops);
    // lido junto com as outras medidas, antes de mexer em qualquer coisa
    const dock = dockRect(fr.W);
    // as medidas primeiro, todas de uma vez: ler o tamanho de uma etiqueta logo depois de mexer em outra obrigava o
    // navegador a refazer a página inteira a cada etiqueta (0,1 a 0,2 s travados ao abrir e a cada mudança de tela)
    // (a largura e a altura delas não dependem do lado nem da posição)
    const top0 = (barH ? barH() : 64) + 14;
    ids.forEach((id) => { const L = (LAYOUT[id] || {})[V]; if (L) r.stops[id].querySelectorAll('.stop__lab').forEach((lab, i) => { if ((L.labs || [])[i]) lab.hidden = false; }); });
    const sizes = {};
    ids.forEach((id) => {
      const el = r.stops[id], k = el.querySelector('.stop__kick');
      sizes[id] = { kh: k ? k.offsetHeight : 0, labs: [...el.querySelectorAll('.stop__lab')].map((lab) => [lab.offsetWidth, lab.offsetHeight]) };
    });
    for (const id of ids) {
      const el = r.stops[id];
      const L = (LAYOUT[id] || {})[V];
      el.style.setProperty('--fw', fr.w.toFixed(1) + 'px');
      el.style.setProperty('--fh', fr.h.toFixed(1) + 'px');
      el.style.setProperty('--fx', fr.x.toFixed(1) + 'px');
      el.style.setProperty('--fy', fr.y.toFixed(1) + 'px');
      if (!L) continue;
      const P = (p) => [fr.x + p[0] * fr.w, fr.y + p[1] * fr.h];
      // parte da composição sobre fundo claro (céu de fim de tarde, areia, deque): letras escuras
      const ink = L.ink || [];
      el.classList.toggle('ink-labs', ink.includes('labs'));
      el.classList.toggle('ink-kick', ink.includes('kick'));
      // o que está à vista: a barra em cima (top0); embaixo, a linha do passeio (e a barra do navegador no celular)
      const bot0 = Math.min(fr.H, window.innerHeight) - 30;
      const t = el.querySelector('.stop__title');
      if (t && L.title) {
        // estilo da parada (escrito na areia, sobre a mata etc.)
        if (t.dataset.cls) t.classList.remove(...t.dataset.cls.split(' '));
        t.dataset.cls = L.title.cls || '';
        if (L.title.cls) t.classList.add(...L.title.cls.split(' '));
        if (L.title.arc) {
          // em volta da rotatória: o texto corre pela metade de baixo de um círculo visto de cima
          const txt = (t.dataset.text || t.textContent).toUpperCase();
          t.innerHTML = `<svg class="stop__arc" viewBox="0 0 1000 1000" aria-hidden="true"><defs><path id="arc-${id}" d="M 90 500 A 410 410 0 0 0 910 500"/></defs>`
            + `<text font-size="${L.title.arc.fs || 64}" letter-spacing="${L.title.arc.ls || 14}"><textPath href="#arc-${id}" startOffset="50%" text-anchor="middle">${txt}</textPath></text></svg>`
            + `<span class="sr-only">${t.dataset.text || ''}</span>`;
        } else if (L.title.path) {
          // seguindo a estrada: o texto corre por um caminho desenhado sobre a pista; a caixa vai para o chão da cena
          // pelos 4 pontos (com a perspectiva da cena, se o quadro tiver)
          const txt = t.dataset.text || t.textContent;
          const bw = L.title.w || 1000, bh = L.title.h || 1000;
          // (no arco: o texto corre por fora da linha dele, com a base das letras no caminho)
          t.innerHTML = `<svg class="stop__arc ${L.title.svg || 'stop__road'}" viewBox="0 0 ${bw} ${bh}" aria-hidden="true"><defs><path id="road-${id}" d="${L.title.path}"/></defs>`
            + `<text font-size="${L.title.fs || 100}" dominant-baseline="${L.title.baseline || 'central'}"><textPath href="#road-${id}" startOffset="${L.title.at ?? 50}%" text-anchor="${L.title.anchor || 'middle'}">${txt}</textPath></text></svg>`
            + `<span class="sr-only">${txt}</span>`;
        } else if (L.title.img) {
          // escrito na areia: a imagem da própria areia com o sulco já feito (luz, sombra e grão), no plano do chão
          const txt = t.dataset.text || t.textContent;
          t.innerHTML = `<img class="stop__carve" src="${BASE}stops/${id}-${L.title.img}-${V}.webp" alt="" decoding="async"><span class="sr-only">${txt}</span>`;
        } else if (L.title.text) t.innerHTML = L.title.text; else if (t.dataset.text) t.textContent = t.dataset.text;
        t.dataset.wsplit = '';
        t.dataset.lsplit = '';
        if (L.title.quad) {
          // deitado no chão: uma caixa de w x h px levada aos 4 pontos da cena (a matriz sai mais abaixo)
          const bw = L.title.w || 1000, bh = L.title.h || (L.title.arc ? 1000 : 200);
          t.classList.add('is-ground');
          t.style.left = '0px'; t.style.top = '0px';
          t.style.width = bw + 'px'; t.style.height = bh + 'px';
          t.style.fontSize = (L.title.fs || bh * 0.62) + 'px';
          t.dataset.align = 'c';
        } else {
          t.classList.remove('is-ground');
          t.style.width = ''; t.style.height = ''; t.style.transform = '';
          const [x, y] = P([L.title.x, L.title.y]);
          t.style.left = x.toFixed(1) + 'px'; t.style.top = y.toFixed(1) + 'px';
          t.style.fontSize = (L.title.s * fr.h).toFixed(1) + 'px';
          t.dataset.align = L.title.a || 'c';
        }
      }
      const k = el.querySelector('.stop__kick');
      if (k && L.kick) { const [x, y] = P([L.kick.x, L.kick.y]); k.style.left = x.toFixed(1) + 'px'; k.style.top = y.toFixed(1) + 'px'; k.dataset.align = L.kick.a || L.title.a || 'c'; }
      // telas mais largas ou mais baixas que o quadro cortam o alto da imagem e a barra cobre o começo:
      // o olho e o título que anda com ele descem juntos. Título preso à cena (o anel da rotatória) não se mexe;
      // se o título tiver de descer muito atrás de algo (o arco), o olho sai e a camada da frente também.
      const f = el.querySelector('.stop__front');
      let kickOff = false, frontOff = false, tdt = 0;
      {
        const hasT = t && L.title;
        const quad = hasT && L.title.quad ? L.title.quad.map(P) : null;
        const hasK = k && L.kick;
        const ky = hasK ? parseFloat(k.style.top) : Infinity;
        const ty = !hasT ? Infinity : quad ? Math.min(...quad.map((q) => q[1])) : parseFloat(t.style.top);
        const movable = hasT && (!quad || /is-air/.test(L.title.cls || ''));
        const grouped = hasK && movable && Math.abs(ty - ky) < fr.h * 0.2;
        const lim = fr.h * 0.035;
        let dk = 0, dt = 0;
        if (hasK && ky < top0) {
          dk = top0 - ky;
          if (grouped) {
            if (L.front && dk > lim) { kickOff = true; dk = 0; dt = Math.max(0, top0 - ty); frontOff = dt > lim; }
            else dt = dk;
          } else if (hasT && !movable && L.title.top != null) {
            // título preso à cena (o do arco): se o olho, ao descer, encostar no alto do título, ele sai
            const tTop = P([0, L.title.top])[1];
            if (ky + dk + sizes[id].kh > tTop - 8) { kickOff = true; dk = 0; }
          }
        }
        if (movable && !grouped && ty < top0) dt = top0 - ty;
        tdt = dt;
        if (dk && !kickOff) k.style.top = (ky + dk).toFixed(1) + 'px';
        if (quad) t.style.transform = quadMatrix(parseFloat(t.style.width), parseFloat(t.style.height), quad.map((q) => [q[0], q[1] + dt]));
        else if (hasT && dt) t.style.top = (ty + dt).toFixed(1) + 'px';
      }
      if (k) k.classList.toggle('is-off', kickOff);
      // o título escrito na cena (com span: a areia; no celular a escrita da p1 desce até o pé) fica embaixo do botão?
      // conta pela caixa dos 4 cantos da escrita dentro da caixa no chão (span = onde ela começa e termina)
      let hitHi = false, hitLo = false;
      if (dock && t && L.title && L.title.quad && L.title.span) {
        const q = L.title.quad.map((p) => { const v = P(p); v[1] += tdt; return v; }), [s0, s1] = L.title.span;
        const at = (u, v) => {
          const tx = q[0][0] + (q[1][0] - q[0][0]) * u, ty = q[0][1] + (q[1][1] - q[0][1]) * u;
          const bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1] + (q[2][1] - q[3][1]) * u;
          return [tx + (bx - tx) * v, ty + (by - ty) * v];
        };
        const pts = [at(s0, 0), at(s1, 0), at(s1, 1), at(s0, 1)];
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        hitHi = dockHit(bx, dock.hi); hitLo = dockHit(bx, dock.lo);
      }
      if (f) f.style.visibility = frontOff ? 'hidden' : '';
      if (f && !L.front) { f.dataset.want = ''; if (f.hasAttribute('src')) { f.removeAttribute('src'); f.dataset.src = ''; } }
      if (f && L.front) {
        const [x0, y0, x1, y1] = L.front;
        f.style.left = (fr.x + x0 * fr.w).toFixed(1) + 'px'; f.style.top = (fr.y + y0 * fr.h).toFixed(1) + 'px';
        f.style.width = ((x1 - x0) * fr.w).toFixed(1) + 'px'; f.style.height = ((y1 - y0) * fr.h).toFixed(1) + 'px';
        const src = `${BASE}stops/${id}-front-${V}.webp`;
        f.dataset.want = src;
        if (fronts.has(id) && f.dataset.src !== src) { f.dataset.src = src; f.src = src; }
      }
      const svg = el.querySelector('.stop__lines');
      const labs = [...el.querySelectorAll('.stop__lab')];
      let lines = '';
      const E = [];
      labs.forEach((lab, i) => {
        const g = (L.labs || [])[i];
        if (!g) { lab.hidden = true; return; }
        lab.hidden = false;
        const a = P(g.at), b = P(g.to);
        const side = g.side || (b[1] >= a[1] ? 'below' : 'above');
        let align = g.align || 'l';
        lab.dataset.side = side; lab.dataset.align = align;
        // o texto fica inteiro na tela: troca o lado se passar da borda e encurta a linha se passar do alto/baixo
        const [lw, lh] = sizes[id].labs[i], m = 12;
        if (align === 'l' && b[0] + lw > fr.W - m && b[0] - lw >= m) align = 'r';
        else if (align === 'r' && b[0] - lw < m && b[0] + lw <= fr.W - m) align = 'l';
        lab.dataset.align = align;
        if (side === 'above' && b[1] - lh < top0) b[1] = top0 + lh;
        if (side === 'below' && b[1] + lh > bot0) b[1] = bot0 - lh;
        if (side === 'above' && b[1] + lh > bot0) b[1] = bot0;
        if (side === 'below' && b[1] < top0) b[1] = top0;
        const room = side === 'below' ? b[1] - a[1] : a[1] - b[1];
        const onScreen = a[0] > 4 && a[0] < fr.W - 4 && a[1] > top0 - 20 && a[1] < bot0 + 20;
        if (room < 18 || !onScreen) { lab.hidden = true; return; }
        E.push({ lab, i, a, b, side, align, lw, lh, m });
      });
      // a caixa do texto da etiqueta (sem o recuo de 8 px do lado da linha): [x0, y0, x1, y1]
      const box = (e, al, by) => {
        const x = al === 'r' ? [e.b[0] - e.lw, e.b[0] - 8] : [e.b[0] + 8, e.b[0] + e.lw];
        const y = e.side === 'below' ? [by + 8, by + e.lh] : [by - e.lh, by - 8];
        return [x[0], y[0], x[1], y[1]];
      };
      const cross = (p, q) => p[0] < q[2] + 2 && p[2] + 2 > q[0] && p[1] < q[3] + 2 && p[3] + 2 > q[1];
      // o canto do WhatsApp fixo: a etiqueta que cair na coluna do botão erguido troca para o lado esquerdo da linha;
      // se não der, sobe até o pé do texto ficar acima dele (com a linha ainda de pelo menos 18 px); se não der, as
      // duas coisas. Cada saída só vale se a etiqueta não cair em cima de outra; se nenhuma servir, fica como está
      if (dock) {
        const inCol = (bx) => bx[2] + DOCK_F > dock.x0 && bx[3] + DOCK_F > dock.hi.y0;
        E.forEach((e) => {
          if (!inCol(box(e, e.align, e.b[1]))) return;
          const free = (bx) => !inCol(bx) && E.every((o) => o === e || !cross(bx, box(o, o.align, o.b[1])));
          const flipOK = e.align === 'l' && e.b[0] - e.lw >= e.m;
          const up = e.side === 'below' ? dock.hi.y0 - DOCK_F - e.lh : dock.hi.y0 - DOCK_F + 8;
          const upOK = e.side === 'below' ? up - e.a[1] >= 18 && up >= top0 : e.a[1] - up >= 18 && up - e.lh >= top0;
          if (flipOK && free(box(e, 'r', e.b[1]))) e.align = 'r';
          else if (upOK && free(box(e, e.align, up))) e.b[1] = up;
          else if (flipOK && upOK && free(box(e, 'r', up))) { e.align = 'r'; e.b[1] = up; }
        });
      }
      E.forEach((e) => {
        const { lab, i, a, b, align } = e;
        lab.dataset.align = align;
        if (dock) {
          const bx = box(e, align, b[1]);
          if (dockHit(bx, dock.hi)) hitHi = true;
          if (dockHit(bx, dock.lo)) hitLo = true;
        }
        const xy = `x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"`;
        // a linha leva um contorno suave por baixo, para aparecer tanto no claro quanto no escuro da cena
        lines += `<line class="stop__line is-halo" style="--i:${i}" ${xy} pathLength="1"/><line class="stop__line" style="--i:${i}" ${xy} pathLength="1"/>`
          + `<circle class="stop__dot" style="--i:${i}" cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="4.5"/>`;
        lab.style.setProperty('--i', i);
        lab.style.left = b[0].toFixed(1) + 'px'; lab.style.top = b[1].toFixed(1) + 'px';
      });
      if (svg) { svg.setAttribute('viewBox', `0 0 ${fr.W} ${fr.H}`); svg.innerHTML = lines; }
      if (peixe && r === B && id === 'p7') peixe.layout(fr, V, top0);
      el.classList.toggle('is-dock', hitHi);
      el.classList.toggle('is-dock-baixo', hitLo);
    }
    syncDock();
  }

  // ---------- imagens das paradas (4K) ----------
  const stillURL = (id) => {
    const s = MAN && MAN.stills[id];
    if (!s) return null;
    const ext = avif ? 'avif' : 'webp';
    // celular: o recorte 4K inteiro (1215 x 2160) sempre que a cena tiver mais pixels de altura que a versão menor (1920)
    const w = V === 'm' ? (window.devicePixelRatio * Math.max((R.a && R.a.stage.clientHeight) || 0, window.innerHeight) > 1960 ? 'm2' : 'm') : (window.devicePixelRatio * window.innerWidth > 2700 ? 'd2' : 'd');
    return `${BASE}stops/${id}-${w}.${ext}`;
  };
  const decoded = new Map();
  function loadStill(id) {
    const url = stillURL(id);
    if (!url) return Promise.resolve(null);
    if (decoded.has(url)) return decoded.get(url);
    const im = new Image();
    im.decoding = 'async';
    im.src = url;
    const p = (im.decode ? im.decode() : new Promise((res) => { im.onload = res; })).then(() => url).catch(() => url);
    decoded.set(url, p);
    return p;
  }
  // mostra a imagem da parada por cima do vídeo (cruzando com a anterior)
  function showStill(r, id, ms = 320) {
    const url = stillURL(id);
    if (!url) return Promise.resolve();
    bandOff(r, ms);
    return loadStill(id).then(() => {
      const [s0, s1] = r.stillFront === 0 ? [r.stills[1], r.stills[0]] : [r.stills[0], r.stills[1]];
      // s0: a que vai aparecer; s1: a que está na tela
      s0.style.transition = 'none';
      s0.style.opacity = '0';
      s0.src = url;
      s0.style.zIndex = '3'; s1.style.zIndex = '2';
      void s0.offsetWidth;
      s0.style.transition = `opacity ${ms}ms ease`;
      s0.style.opacity = '1';
      r.stillFront = r.stillFront === 0 ? 1 : 0;
      return new Promise((res) => setTimeout(() => { s1.style.opacity = '0'; res(); }, ms + 20));
    });
  }
  function hideStills(r) { bandOff(r, 300); r.stills.forEach((s) => { s.style.transition = 'opacity 140ms ease'; s.style.opacity = '0'; }); }

  // ---------- o mar na parada: vídeos só na faixa de baixo do quadro, fundidos à imagem 4K pelo alto ----------
  // Na p1 o mar escreve e apaga o nome (pedido do Samuel em 04/12, 23:53): chegando pelo trecho, uma onda sobe e,
  // quando ela recua, "Onde o mar beija a cidade" vai sendo desenhado na areia molhada ("in"); depois o mar calmo em laço, com o
  // nome ("idle"); ao seguir, a onda volta, cobre o nome e leva embora ("out"), e só então o trecho seguinte começa.
  // O nome e a água estão dentro dos próprios vídeos; o título da página fica só para leitores de tela.
  // No modo leve, a faixa tem versão própria, em medidas múltiplas de 64 e com 64 px de sobra no alto, que a máscara
  // esconde: o decodificador do totem (MediaTek) pintava uma tira verde no alto da faixa de 518 px (25/12/2026)
  const bandLeve = () => LEVE.on && codec && codec.id === 'h264';
  const bandURL = (id, kind) => `${BASE}loops/${id}${kind === 'idle' ? '' : '-' + kind}-${V}${bandLeve() ? 't' : ''}.${codec.id}.mp4`;
  const bandBlobs = new Map();
  function bandBlob(url) {
    if (!bandBlobs.has(url)) bandBlobs.set(url, fetchBlob(url).catch((e) => { bandBlobs.delete(url); throw e; }));
    return bandBlobs.get(url);
  }
  const bandInfo = (id) => (MAN && MAN.loops && MAN.loops[id]) || null;
  const bandOn = (r) => r.bands.some((b) => b.style.opacity === '1');
  function placeBand(r) {
    const L = r.bandId && bandInfo(r.bandId);
    if (!L) return;
    const fr = frameRect(r);
    const sobra = bandLeve() ? (V === 'm' ? 64 / 768 : 64 / 448) : 0;
    const altura = ((1 - L.y0) * fr.h) / (1 - sobra);
    const m0 = (100 * sobra).toFixed(2), m1 = (100 * (sobra + ((L.fe || 0.02) / (1 - L.y0)) * (1 - sobra))).toFixed(2);
    r.bands.forEach((lv) => {
      lv.style.left = fr.x.toFixed(1) + 'px'; lv.style.width = fr.w.toFixed(1) + 'px';
      lv.style.top = (fr.y + fr.h - altura).toFixed(1) + 'px'; lv.style.height = altura.toFixed(1) + 'px';
      lv.style.webkitMaskImage = lv.style.maskImage = `linear-gradient(180deg, transparent ${m0}%, #000 ${m1}%)`;
    });
  }
  // baixa já os vídeos da faixa de uma parada (o da chegada primeiro)
  function bandPrefetch(id) {
    const L = bandInfo(id);
    if (!L || !codec || reduce) return;
    ['in', 'idle', 'out'].forEach((k) => { if (k === 'idle' || L[k]) bandBlob(bandURL(id, k)).catch(() => {}); });
  }
  // toca um dos vídeos da faixa por cima do outro (cruzamento curto). 'in' emenda no 'idle' quando acaba;
  // a promessa de 'in' e 'out' termina quando o vídeo termina. Resolve 'fail' se não deu para tocar.
  function bandPlay(r, id, kind) {
    const L = bandInfo(id);
    if (!L || !codec || reduce || r.bands.length < 2 || (kind !== 'idle' && !L[kind])) return Promise.resolve('fail');
    const gen = r.gen;
    const tok = ++r.bandTok;
    r.bandId = id;
    placeBand(r);
    const live = () => tok === r.bandTok && gen === r.gen;
    const cur = r.bands.find((x) => x.style.opacity === '1') || null;
    const nxt = r.bands.find((x) => x !== cur);
    return bandBlob(bandURL(id, kind)).then((blob) => new Promise((res) => {
      if (!live()) { res(false); return; }
      const start = () => {
        if (!live()) { res(false); return; }
        nxt.loop = kind === 'idle';
        try { nxt.currentTime = 0; } catch (e) { /* segue */ }
        // (se outra faixa já tomou o lugar desta, o vídeo agora é dela: não pausa)
        playSoon(nxt).then((ok) => { if (!ok) { if (live()) nxt.pause(); throw new Error('play'); } return firstFrame(nxt); }).then(() => {
          if (!live()) { nxt.pause(); res(false); return; }
          r.media.insertBefore(nxt, r.shade);
          clearTimeout(nxt._t);
          nxt.style.transition = `opacity ${cur ? 220 : 320}ms ease`;
          nxt.style.opacity = '1';
          if (cur) { clearTimeout(cur._t); cur._t = setTimeout(() => { cur.style.transition = 'none'; cur.style.opacity = '0'; cur.pause(); }, 260); }
          if (kind === 'idle') { res(true); return; }
          let guard = 0;
          const done = () => {
            nxt.removeEventListener('ended', done); clearTimeout(guard);
            if (!live()) { res(false); return; }
            if (kind === 'in') bandPlay(r, id, 'idle');
            res(true);
          };
          nxt.addEventListener('ended', done);
          guard = setTimeout(done, ((nxt.duration || (L[kind] && L[kind].dur) || 5) + 1.5) * 1000);
        }).catch(() => res(live() ? 'fail' : false));
      };
      // é o play() que carrega o vídeo: no Safari (iPhone) o "loadeddata" não vem antes dele (preload="none"),
      // e a faixa ficava esperando para sempre, sem o nome na areia
      if (nxt.dataset.src !== blob) { nxt.dataset.src = blob; nxt.src = blob; }
      start();
    })).catch(() => 'fail');
  }
  function bandOff(r, ms = 300) {
    r.bandTok++;
    r.bands.forEach((b) => {
      if (b.style.opacity !== '1') return;
      b.style.transition = `opacity ${ms}ms ease`;
      b.style.opacity = '0';
      clearTimeout(b._t);
      b._t = setTimeout(() => b.pause(), ms + 40);
    });
  }

  // ---------- as composições ----------
  function showStop(r, id, on) {
    const el = r.stops[id];
    if (!el) return;
    if (on) wantFront(r, id);
    const was = el.classList.contains('is-on');
    el.classList.toggle('is-on', on);
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on !== was) syncDock();
    if (peixe && r === B && id === 'p7') { if (on && !was) peixe.show(); else if (!on && was) peixe.hide(); }
    const t = el.querySelector('.stop__title');
    clearTimeout(el._wt); clearTimeout(el._bt);
    if (on && !was) {
      // o título entra como se fosse escrito (a escrita na areia corre no plano do chão). Onde o mar escreve o nome
      // (vídeos da faixa), o título da página só fica para leitores de tela; se o vídeo não tocar, ele aparece.
      const L = (LAYOUT[id] || {})[V];
      const writeTitle = () => writeOn(t, { delay: 160, span: L && L.title && L.title.span });
      const B = bandInfo(id);
      if (B && codec && !reduce) {
        // B.named: o nome está no vídeo (o mar escreve); sem isso, o vídeo é só o mar e o título entra por cima
        const named = !!B.named;
        el.classList.toggle('has-band', named);
        const via = r.viaTravel;
        r.viaTravel = false;
        // se o vídeo do mar não tocar (ou não aparecer em 3,5 s), o nome entra escrito pela página, no mesmo lugar
        let settled = false;
        const fallback = () => {
          if (settled) return;
          settled = true;
          if (!el.classList.contains('is-on') || !el.classList.contains('has-band')) return;
          bandOff(r, 200);
          el.classList.remove('has-band');
          writeTitle();
        };
        bandPlay(r, id, via && B.in ? 'in' : 'idle').then((ok) => { if (named && ok === 'fail') fallback(); });
        if (named) el._bt = setTimeout(() => { if (!(bandOn(r) && r.bandId === id)) fallback(); else settled = true; }, 3500);
        if (!named) writeTitle();
      } else {
        el.classList.remove('has-band');
        writeTitle();
      }
    } else if (!on && was) {
      el._wt = setTimeout(() => writeOff(t), 450);
    }
  }
  function stopsOff(r) { Object.keys(r.stops).forEach((id) => showStop(r, id, false)); }

  // ---------- vídeos ----------
  // no celular, a versão leve do trecho quando a conexão está lenta (o recorte e a duração são os mesmos)
  // no modo leve (leve.js), Full HD a 30 quadros, sempre em H.264
  const tier = () => (LEVE.on && codec.id === 'h264' ? V + 't' : V === 'm' && NET.lite && MAN && MAN.codecs.ml && MAN.codecs.ml[codec.id] ? 'ml' : V);
  const urlOf = (t, q) => `${BASE}${t}-${q}.${codec.id}.mp4`;
  function travelURL(t) {
    // se uma das duas versões já está baixando (ou baixou), fica com ela
    const q = tier();
    if (V === 'm' && !LEVE.on) for (const k of [q, q === 'ml' ? 'm' : 'ml']) { const u = urlOf(t, k); if (blobs.has(u)) return u; }
    return urlOf(t, q);
  }
  function prepare(r, t) {
    // deixa o trecho t pronto num dos dois vídeos do passeio (o outro pode estar na tela)
    if (!codec || !t) return Promise.resolve(null);
    let v = r.vids.find((x) => x.dataset.t === t && x.dataset.v === V + codec.id);
    if (v && v._ready) return v._ready;
    v = r.vids.find((x) => x !== r.playing && x.dataset.t !== t) || r.vids.find((x) => x !== r.playing) || r.vids[0];
    v.dataset.t = t; v.dataset.v = V + codec.id;
    v._ready = fetchBlob(travelURL(t)).then((url) => new Promise((res) => {
      if (v.dataset.t !== t) { res(null); return; }
      const ok = () => { v.removeEventListener('loadeddata', ok); res(v); };
      v.addEventListener('loadeddata', ok);
      v.src = url;
      // no Safari (iPhone) o "loadeddata" só vem depois do play() (preload="none"): esperar 4 s aqui segurava o trecho
      // seguinte depois do gesto. O play() do trecho carrega o vídeo; a imagem da parada fica por cima até o 1º quadro.
      setTimeout(() => res(v), 600);
    })).catch(() => null);
    return v._ready;
  }
  function firstFrame(v) {
    return new Promise((res) => {
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => res());
      else v.addEventListener('playing', () => setTimeout(res, 40), { once: true });
      setTimeout(res, 600);
    });
  }
  // espera o trecho acabar. Se o vídeo empacar (sem pausa, mas o tempo parado: a placa parou de entregar quadros),
  // ele volta à velocidade normal e pula um tico, o que reinicia o decodificador; se nem assim andar, o trecho termina
  // ali e a parada entra pela imagem dela. Assim o passeio nunca fica preso esperando um vídeo.
  let rateCap = LEVE.on ? 1 : MAX_RATE;
  function playThrough(r, v, gen) {
    return new Promise((res) => {
      let done = false, timer = 0, lastT = v.currentTime, still = 0, kicked = false;
      const end = () => { if (done) return; done = true; clearTimeout(timer); v.removeEventListener('ended', end); res(); };
      v.addEventListener('ended', end);
      const check = () => {
        if (done) return;
        if (gen !== r.gen || v.error || v.paused || v.currentTime >= v.duration - 0.05) { end(); return; }
        if (document.hidden || v.currentTime > lastT) { lastT = v.currentTime; still = 0; }
        else if (++still >= 3) {                          // ~1,2 s sem andar
          if (kicked) { end(); return; }
          kicked = true; still = 0;
          if (v.playbackRate > 1) rateCap = 1;           // este aparelho não acompanha o trecho acelerado
          v.playbackRate = 1;
          try { v.currentTime = Math.min(v.duration - 0.1, v.currentTime + 0.04); } catch (e) { /* segue */ }
          playSoon(v);
        }
        timer = setTimeout(check, 400);
      };
      timer = setTimeout(check, 400);
    });
  }

  // ---------- passos ----------
  function setStep(r, i) {
    r.step = i;
    r.sec.dataset.step = String(i);
    emit();
  }
  async function forward(r) {
    const i = r.step;
    if (i >= r.steps.length - 1 || r.busy) return false;
    const next = r.steps[i + 1];
    const gen = r.gen;
    r.busy = true;
    stopsOff(r);
    if (r === A && i === 0) {
      // o primeiro quadro do 1º trecho fica por baixo da capa, para ela se desfazer sobre a mesma imagem
      const v0 = codec && !reduce ? await prepare(A, 'a1') : null;
      if (v0 && gen === r.gen) { v0.pause(); v0.currentTime = 0; A.vids.forEach((x) => { x.style.opacity = x === v0 ? '1' : '0'; }); }
      await capaOut();
    }
    if (gen !== r.gen) return false;
    if (reduce || !codec) {
      if (next.id !== 'map') await showStill(r, next.id, 600);
    } else {
      // saindo de uma parada onde o mar escreveu o nome: a onda volta, cobre o nome e só então a câmera anda
      const cur = r.steps[i].id;
      const B = bandInfo(cur);
      if (B && B.out && bandOn(r) && r.bandId === cur) {
        prepare(r, next.travel);
        await bandPlay(r, cur, 'out');
        if (gen !== r.gen) return false;
      }
      await travel(r, next, gen);
      r.viaTravel = true;
    }
    // um salto no meio do caminho (âncora, botão) já pôs o passeio em outro lugar
    if (gen !== r.gen) return false;
    setStep(r, i + 1);
    arrive(r);
    r.busy = false;
    return true;
  }
  async function back(r) {
    const i = r.step;
    if (i <= 0 || r.busy) return false;
    const gen = r.gen;
    r.busy = true;
    const prev = r.steps[i - 1];
    stopsOff(r);
    bandOff(r, 400);
    if (r.steps[i].id === 'map' && map) { mapRun = null; map.frame(-1); r.stage.classList.remove('is-map'); r.done = false; }
    stopCue(r);
    if (r === A && i === 1) {
      await capaBack();
    } else {
      r.stage.classList.add('is-back');
      await showStill(r, prev.id, 650);
      r.stage.classList.remove('is-back');
    }
    if (gen !== r.gen) return false;
    setStep(r, i - 1);
    arrive(r);
    r.busy = false;
    return true;
  }
  // chegou numa parada: imagem em 4K, composição, e o próximo trecho já baixando
  function arrive(r) {
    const s = r.steps[r.step];
    if (s.id === 'map') { if (reduce) mapToEnd(r); else startMap(r); return; }
    if (s.id !== 'capa') showStop(r, s.id, true);
    const i = r.step, nx = r.steps[i + 1];
    if (nx) {
      // depois do próximo trecho, já baixa o arquivo do seguinte (quem passa rápido não espera); na rede lenta, só o próximo
      prepare(r, nx.travel).then(() => {
        const n2 = r.steps[i + 2];
        if (n2 && n2.travel && codec && !reduce && !NET.lite) fetchBlob(travelURL(n2.travel)).catch(() => {});
      });
      loadStill(nx.id === 'map' ? 'p7' : nx.id); bandPrefetch(nx.id); wantFront(r, nx.id);
    }
    if (auto) scheduleAuto();
  }
  async function travel(r, next, gen = r.gen) {
    wantFront(r, next.id);
    const v = await prepare(r, next.travel);
    if (gen !== r.gen) return;
    if (!v) { await showStill(r, next.id, 600); return; }
    r.playing = v;
    r.vids.forEach((x) => { x.style.opacity = x === v ? '1' : '0'; });
    v.currentTime = 0;
    v.playbackRate = 1;
    r.travelDur = v.duration || (MAN.travels[next.travel] || {}).dur || 4;
    r.travelT = 0;
    let started = false;
    const ok = await playSoon(v);
    if (gen !== r.gen) return;
    if (!ok || v.paused) { v.pause(); await showStill(r, next.id, 600); r.playing = null; return; }
    await firstFrame(v);
    started = true;
    hideStills(r);
    startCue(r, next.cue);
    // a imagem da chegada já decodificada antes do fim
    loadStill(next.id === 'map' ? null : next.id);
    if (next.id === 'map' && map && map.prewarm) setTimeout(() => map.prewarm(0.6), 400);
    await playThrough(r, v, gen);
    if (gen !== r.gen) return;
    r.travelT = 1;
    stopCue(r);
    if (next.id !== 'map') await showStill(r, next.id, 260);
    r.playing = started ? v : null;
  }

  // ---------- falas curtas durante o trecho ----------
  let cueTimer = 0;
  function startCue(r, id) {
    stopCue(r);
    const c = id && r.cues[id];
    if (!c) return;
    const d = r.travelDur;
    cueTimer = setTimeout(() => {
      c.classList.add('is-on');
      // a fala entra no ritmo de quem fala e termina com folga antes de sumir
      writeOn(c, { total: Math.min(1400, Math.max(700, d * 1000 * 0.42 * 0.55)) });
      // fica ao menos 2,6 s: no trecho curto da parada 7 (4,4 s) a fala da espinha tem 9 palavras e sumia antes de ser lida
      cueTimer = setTimeout(() => c.classList.remove('is-on'), Math.max(2600, d * 1000 * 0.42));
    }, d * 1000 * 0.06);
  }
  function stopCue(r) { clearTimeout(cueTimer); Object.values(r.cues).forEach((c) => c.classList.remove('is-on')); }

  // ---------- capa ----------
  let capaC = 0, capaTween = null;
  function tweenCapa(to, secs) {
    return new Promise((res) => {
      const from = capaC, t0 = performance.now();
      capaTween = { from, to, t0, secs, res };
    });
  }
  function capaOut() { return reduce ? (capaC = 1, Promise.resolve()) : tweenCapa(1, CAPA_OUT); }
  function capaBack() {
    // a imagem da praia de longe volta por baixo da capa (o vídeo do 1º trecho, no começo)
    const v = A.vids.find((x) => x.dataset.t === 'a1');
    if (v) { v.pause(); v.currentTime = 0; A.vids.forEach((x) => { x.style.opacity = x === v ? '1' : '0'; }); }
    return (reduce ? (capaC = 0, Promise.resolve()) : tweenCapa(0, CAPA_BACK)).then(() => hideStills(A));
  }

  // ---------- mapa (fim do passeio B) ----------
  let mapRun = null;
  async function startMap(r) {
    if (!map) return;
    r.stage.classList.add('is-map');
    let img = null;
    const v = r.playing;
    if (v && v.readyState >= 2 && window.createImageBitmap) {
      try { img = await createImageBitmap(v); } catch (e) { img = null; }
    }
    const t0 = performance.now();
    mapRun = { t0, img, r };
  }
  function mapToEnd(r) {
    if (!map) return;
    r.stage.classList.add('is-map');
    mapRun = null;
    map.frame(1, 1, 'top', null);
    r.done = true;
    if (active === r) release(r, 0);
  }

  // ---------- estacionar e soltar a página ----------
  function sectionTop(r) { return r.sec.getBoundingClientRect().top + window.scrollY; }
  function park(r) {
    r.top = sectionTop(r);
    if (lenis) { lenis.scrollTo(r.top, { immediate: true, force: true }); lenis.stop(); } else window.scrollTo(0, r.top);
    active = r;
    r.active = true;
    gestureUsed = true; lastWheel = performance.now(); touchUsed = true;
    root.classList.add('tour-on');
    root.classList.toggle('tour-a', r === A);
    root.classList.toggle('tour-b', r === B);
    syncDock();
    emit();
  }
  function release(r, dir) {
    if (active !== r) return;
    active = null;
    r.active = false;
    if (r.busy && r.playing && !r.playing.paused) { try { r.playing.currentTime = r.playing.duration || 0; } catch (e) { /* segue */ } }
    root.classList.remove('tour-on', 'tour-a', 'tour-b');
    syncDock();
    if (lenis) lenis.start();
    if (dir) {
      const y = dir > 0 ? r.top + r.sec.offsetHeight : Math.max(0, r.top - window.innerHeight);
      // enquanto a página anda para fora do passeio, ele não volta a estacionar
      jumping = true;
      const done = () => { jumping = false; lastY = window.scrollY; };
      const safety = setTimeout(done, 1500);
      if (lenis) lenis.scrollTo(y, { duration: 1.2, onComplete: () => { clearTimeout(safety); done(); } });
      else { window.scrollTo({ top: y, behavior: 'smooth' }); }
    }
    emit();
  }

  // ---------- gestos ----------
  let wheelAcc = 0, lastWheel = 0, gestureUsed = false, touchY = null, touchUsed = false;
  function intent(dir, kind) {
    const r = active;
    if (!r || introLock) return;
    if (hold) { hold(dir, kind); return; }
    stopAuto();
    if (r.busy) {
      // rolou de novo no mesmo sentido durante o trecho: anda mais rápido (1,5× e depois 2×; ver MAX_RATE)
      if (dir > 0 && r.playing && !r.playing.paused) r.playing.playbackRate = Math.min(rateCap, r.playing.playbackRate + 0.5);
      return;
    }
    if (dir > 0) {
      if (r.step < r.steps.length - 1) forward(r);
      else if (r === A) release(r, 1);
      else if (mapRun && mapRun.r === r) { mapRun = null; map.frame(1, 1, 'top', null); r.done = true; release(r, 0); }
      else { r.done = true; release(r, 1); }
    } else if (r.step > 0) back(r);
    else if (r === B) release(r, -1);
  }
  window.addEventListener('wheel', (e) => {
    if (!active) return;
    if (e.ctrlKey) return;
    // o mapa aproximado recebe a rolagem dele
    if (e.target.closest && e.target.closest('[data-lenis-prevent]')) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 220) { wheelAcc = 0; gestureUsed = false; }
    lastWheel = now;
    if (gestureUsed) return;
    wheelAcc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (Math.abs(wheelAcc) > 36) { gestureUsed = true; intent(Math.sign(wheelAcc), 'wheel'); wheelAcc = 0; }
  }, { passive: false });
  window.addEventListener('touchstart', (e) => {
    if (!active || e.touches.length > 1) { touchY = null; return; }
    // o mapa aproximado recebe o toque dele (sem zoom, o arrasto vertical continua sendo do passeio)
    if (e.target.closest && e.target.closest('[data-lenis-prevent]')) { touchY = null; return; }
    touchY = e.touches[0].clientY; touchUsed = false;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (!active) return;
    if (touchY === null) return;
    e.preventDefault();
    const dy = touchY - e.touches[0].clientY;
    if (!touchUsed && Math.abs(dy) > 42) { touchUsed = true; intent(Math.sign(dy), 'touch'); }
  }, { passive: false });
  window.addEventListener('touchend', () => { touchY = null; }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!active || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.target.closest && e.target.closest('input, select, textarea, [contenteditable]')) return;
    const k = e.key;
    if (k === ' ' && e.target.closest && e.target.closest('button, a, summary')) return;
    if (['ArrowDown', 'PageDown', ' '].includes(k)) { e.preventDefault(); intent(1, 'key'); }
    else if (['ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); intent(-1, 'key'); }
  });

  // ---------- entrar num passeio rolando a página ----------
  let lastY = window.scrollY;
  function watchScroll(y) {
    const prev = lastY;
    const dy = y - prev; lastY = y;
    if (active || introLock || jumping) return;
    const vh = window.innerHeight;
    // descendo e chegando no passeio B (ainda não concluído)
    if (B && !B.done && dy > 0) {
      const t = sectionTop(B);
      if (y >= t - 2 && y < t + vh * 0.6) { park(B); arrive(B); return; }
    }
    // subindo e chegando no passeio B por baixo: estaciona na parada em que ele ficou (o mapa), e rolar para cima volta as paradas
    if (B && dy < 0) {
      const t = sectionTop(B);
      if (prev > t + 2 && y <= t + 2 && y > t - vh * 0.6) { park(B); return; }
    }
    // subindo até o topo: o passeio A volta a estacionar
    if (A && dy < 0 && y <= sectionTop(A) + 2) { park(A); }
  }

  // ---------- passeio automático (o botão "Fazer o passeio") ----------
  function scheduleAuto() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(autoStep, HOLD_AUTO * 1000);
  }
  async function autoStep() {
    if (!auto || hold) return;
    const r = active;
    if (r && !r.busy) {
      if (r.step < r.steps.length - 1) { forward(r); return; }
      if (r === A) {
        // fim do passeio A: desce pela página até o passeio B
        release(A, 0);
        const yb = sectionTop(B);
        const dist = yb - window.scrollY;
        const secs = Math.max(6, (dist / window.innerHeight) * 4.2);
        jumping = true;
        const go = () => { jumping = false; park(B); arrive(B); };
        if (lenis) lenis.scrollTo(yb, { duration: secs, easing: (t) => t, force: true, onComplete: go }); else { window.scrollTo(0, yb); go(); }
        return;
      }
    }
    scheduleAuto();
  }
  function startAuto() {
    auto = true;
    root.classList.add('tour-auto');
    if (!active || active !== A) { goStart(false); }
    if (A.step === 0 && !A.busy) setTimeout(() => forward(A), 300); else scheduleAuto();
    emit();
  }
  function stopAuto() {
    if (!auto) return;
    auto = false;
    clearTimeout(autoTimer);
    root.classList.remove('tour-auto');
    if (lenis && jumping) { lenis.scrollTo(window.scrollY, { immediate: true, force: true }); jumping = false; }
    emit();
  }

  // ---------- saltos (âncoras, botões) ----------
  let jumping = false;
  function resetReel(r, i) {
    // volta o passeio para a parada i sem tocar nada (e cancela o passo que estava em andamento)
    r.gen++;
    if (mapRun && mapRun.r === r) mapRun = null;
    if (r.steps[i].id !== 'map' && r.stage.classList.contains('is-map')) { if (map) map.frame(-1); r.stage.classList.remove('is-map'); r.done = false; }
    stopsOff(r); stopCue(r); bandOff(r, 0);
    r.vids.forEach((v) => { v.pause(); v.style.opacity = '0'; });
    r.playing = null; r.busy = false;
    setStep(r, i);
    const id = r.steps[i].id;
    if (id !== 'map' && id !== 'capa') showStill(r, id, 0); else hideStills(r);
  }
  // salto direto: a tela cobre, a página já aparece no destino e a tela descobre. Antes, a rolagem passava pelo site
  // inteiro em 1,6 s: tudo entrava na tela ao mesmo tempo e o aparelho travava (pedido do Samuel, 25/12/2026)
  let veu = null, saltoN = 0;
  const pausa = (ms) => new Promise((res) => setTimeout(res, ms));
  const quadro = () => new Promise((res) => { requestAnimationFrame(() => res()); setTimeout(res, 120); });
  async function salto(alvo, chegou) {
    const eu = ++saltoN;
    if (!veu) { veu = document.createElement('div'); veu.className = 'salto'; veu.setAttribute('aria-hidden', 'true'); document.body.appendChild(veu); void veu.offsetWidth; }
    jumping = true;
    root.classList.add('is-salto');
    root.dataset.salto = String(Math.round(performance.now()));   // a maquete (planta3d.js) não se monta por causa de um salto
    await pausa(240);
    // as alturas acima do destino podem mudar quando ele aparece: confere a posição por alguns quadros
    for (let i = 0; i < 4; i++) {
      if (eu !== saltoN) return;
      const y = Math.max(0, alvo());
      if (i && Math.abs(window.scrollY - y) < 2) break;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
      await quadro(); await quadro();
    }
    if (eu !== saltoN) return;
    lastY = window.scrollY;
    jumping = false;
    try { await chegou(); } finally { if (eu === saltoN) root.classList.remove('is-salto'); }
  }
  const longe = (y) => Math.abs(y - window.scrollY) > window.innerHeight * 1.5;

  function goStart(play) {
    // a capa, no topo da página
    if (active && active !== A) release(active, 0);
    if (A.step !== 0) { resetReel(A, 0); capaC = 0; capaTween = null; hideStills(A); }
    jumping = true;
    const done = () => { jumping = false; park(A); if (play) forward(A); };
    if (longe(0)) { salto(() => 0, done); return; }
    saltoN++; root.classList.remove('is-salto');
    if (lenis) lenis.scrollTo(0, { duration: window.scrollY > window.innerHeight * 2 ? 1.6 : 0.8, force: true, onComplete: done }); else { window.scrollTo(0, 0); done(); }
  }
  function goMap() {
    if (active) release(active, 0);
    resetReel(B, B.steps.length - 1);
    hideStills(B);
    const y = sectionTop(B);
    jumping = true;
    const done = () => { jumping = false; B.top = sectionTop(B); mapToEnd(B); };
    // o véu só sai com o mapa montado e a planta pronta para aparecer (no máximo 6 s, na internet ruim)
    if (longe(y)) {
      salto(() => sectionTop(B), async () => {
        const t0 = performance.now();
        while (!map && performance.now() - t0 < 6000) await pausa(100);
        done();
        const im = document.getElementById('mapa-img');
        while (im && !(im.complete && im.naturalWidth) && performance.now() - t0 < 6000) await pausa(60);
        await quadro(); await quadro();
      });
      return;
    }
    saltoN++; root.classList.remove('is-salto');
    if (lenis) lenis.scrollTo(y, { duration: 1.6, force: true, onComplete: done }); else { window.scrollTo(0, y); done(); }
  }
  function leaveFor(y, dur = 1.6, el = null) {
    // âncora comum (lazer, projeto, obra, contato): solta o passeio e rola
    if (active) release(active, 0);
    jumping = true;
    const done = () => { jumping = false; };
    if (el && longe(y)) { salto(() => el.getBoundingClientRect().top + window.scrollY - barH(), done); return; }
    saltoN++; root.classList.remove('is-salto');
    if (lenis) lenis.scrollTo(y, { duration: dur, force: true, onComplete: done }); else { window.scrollTo({ top: y }); done(); }
  }

  // ---------- quadro a quadro: capa, mapa e a linha do passeio ----------
  function tick(now) {
    if (capaTween) {
      const { from, to, t0, secs, res } = capaTween;
      const u = clamp((now - t0) / (secs * 1000));
      capaC = from + (to - from) * u;
      if (u >= 1) { capaTween = null; res(); }
    }
    if (capa) capa.update(capaC);
    if (mapRun && map) {
      const t = clamp((now - mapRun.t0) / (MAP_T * 1000));
      map.frame(t, 1, 'top', mapRun.img);
      if (t >= 1) {
        const r = mapRun.r;
        mapRun = null;
        r.done = true;
        if (auto) stopAuto();
        if (active === r) release(r, 0);
      }
    }
    if (active && active.playing && active.busy) {
      const v = active.playing;
      active.travelT = v.duration ? clamp(v.currentTime / v.duration) : 0;
    }
  }

  // ---------- progresso (para a linha do passeio) ----------
  function progress() {
    const r = active;
    if (!r) return null;
    const n = r.steps.length - 1;
    const p = r.busy && r.playing ? (r.step + r.travelT) / n : r.step / n;
    // até onde os trechos já chegaram: a linha clara à frente da amarela, como no player de vídeo
    let buf = r.step;
    if (codec && !reduce) {
      for (let k = r.step + 1; k <= n; k++) {
        const f = r.steps[k].travel ? got1.get(travelURL(r.steps[k].travel)) || 0 : 1;
        buf = k - 1 + f;
        if (f < 1) break;
      }
    }
    return { key: r.key, p: clamp(p), buf: clamp(buf / n), stops: r.steps.map((_, i) => i / n).slice(1), busy: r.busy, step: r.step, last: r.step === n };
  }

  // ---------- início ----------
  function relayout() {
    const nv = variant();
    root.classList.toggle('tour-m', nv === 'm');
    if (nv !== V) {
      V = nv;
      Object.values(R).forEach((r) => { r.vids.forEach((v) => { v.dataset.t = ''; v._ready = null; }); });
      if (MAN) pickCodec(codecList()).then((c) => {
        codec = c;
        // o laço do mar troca para o recorte do novo formato
        Object.values(R).forEach((r) => { if (bandOn(r) && r.bandId) bandPlay(r, r.bandId, 'idle'); });
      });
    }
    Object.values(R).forEach((r) => { layoutStops(r); placeBand(r); });
    if (active) { active.top = sectionTop(active); if (lenis && !jumping) lenis.scrollTo(active.top, { immediate: true, force: true }); }
  }
  function codecList() {
    const C = MAN.codecs[V];
    return (LEVE.on ? ['h264'] : ['av1', 'hevc', 'h264']).filter((k) => C[k]).map((k) => ({ id: k, type: `video/mp4; codecs="${C[k].codec}"`, w: C[k].w, h: C[k].h, br: C[k].br }));
  }
  const ready = Promise.all([manP, avifOK]).then(async ([m]) => {
    MAN = m;
    codec = await pickCodec(codecList());
    root.classList.toggle('tour-novideo', !codec);
    relayout();
    // a imagem parada do 2º trecho (b0) fica bem abaixo da capa: baixa depois que ela abre
    if (B && B.step === 0) afterCapa(() => { if (B.step === 0) showStill(B, 'b0', 0); });
  }).catch(() => { root.classList.add('tour-novideo'); });

  // o modo leve entrou depois da capa: os próximos trechos já vêm leves
  window.addEventListener('bdm:leve', () => { rateCap = 1; if (MAN) pickCodec(codecList()).then((c) => {
    codec = c;
    Object.values(R).forEach((r) => { if (bandOn(r) && r.bandId) bandPlay(r, r.bandId, 'idle'); });
  }); });

  window.addEventListener('resize', relayout, { passive: true });
  // as medidas das etiquetas dependem da fonte: refaz quando ela chegar
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (MAN) Object.values(R).forEach(layoutStops); });
  window.addEventListener('bdm:capa', () => { introLock = false; });

  // começa estacionado na capa (sem âncora na URL)
  if (!location.hash || location.hash === '#inicio') { A.top = 0; active = A; A.active = true; root.classList.add('tour-on', 'tour-a'); if (lenis) lenis.stop(); }

  return {
    R, ready, tick, progress, watchScroll, onChange: (f) => listeners.add(f),
    // o recorte e o formato de vídeo deste aparelho (o app sem internet guarda os mesmos)
    media: () => ready.then(() => ({ v: V, codec: codec ? codec.id : null })),
    setMap(m) { map = m; },
    goStart, goMap, leaveFor, startAuto, stopAuto, isAuto: () => auto,
    hold(fn) { hold = fn || null; },
    isActive: () => !!active,
    // a tela de carregamento espera o primeiro trecho (byte a byte)
    firstScene(cb) {
      return ready.then(() => {
        if (!codec) return null;
        return fetchBlob(travelURL('a1'), cb).then(() => { bandPrefetch('p1'); return prepare(A, 'a1'); });
      });
    },
    // para os testes (?film): passos sem gesto e ir direto a uma parada
    _forward: () => active && forward(active), _back: () => active && back(active),
    _capa(c) { capaC = c; capaTween = null; },
    // para o filme: mostrar ou tirar só a composição de uma parada (com a escrita do título e o laço do mar)
    _stop(key, id, on) { showStop(R[key], id, on); },
    _show(key, step) {
      const r = R[key];
      if (active && active !== r) release(active, 0);
      if (key === 'a' && step > 0) { capaC = 1; capaTween = null; }
      resetReel(r, step);
      park(r);
      const id = r.steps[step].id;
      if (id !== 'capa' && id !== 'map') showStop(r, id, true);
    },
  };
}
