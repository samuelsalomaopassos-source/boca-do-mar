// A capa em camadas, no modelo do Ardmere: o render da praia (o mesmo 1º quadro do passeio) cortado em céu e terra,
// com o nome gigante entre os dois (as palmeiras e o portal cobrem o pé das letras) e o nome refletido no mar.
// Na tela de carregamento a rosácea nasce no mar; quando abre, ela sobe por trás das palmeiras e vira o sol da capa.
// Ao rolar, o nome e o sol descem atrás das copas, o texto sai e as camadas dão lugar ao canvas do passeio, que mostra
// exatamente o mesmo quadro: dali a câmera começa a andar.
import { VP, measureViewport } from './viewport.js';

export const CAPA_LEN = 1.1;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// medidas presas à imagem (frações do quadro): pé do nome, linha d'água
const SPEC = {
  d: { aspect: 16 / 9, base: 0.468, wFrame: 0.8, wView: 0.9, ratio: 140.4 / 1052.5, water: 0.745, sunMax: 0.15 },
  // celular: recorte central do quadro (608 de 1920 px), como o canvas do passeio desenha
  m: { aspect: 608 / 1080, base: 0.474, wFrame: 0.9, wView: 0.8, ratio: 299.6 / 505.4, water: 0.745, sunMax: 0.13 },
};

export function initCapa({ reduce, rosacea }) {
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  if (!hero) return { update() {}, layout() {}, len: 0 };
  const frame = hero.querySelector('.capa__frame');
  const word = hero.querySelector('.capa__word:not(.capa__word--refl)');
  const refl = hero.querySelector('.capa__word--refl');
  const sun = hero.querySelector('.hero__sun');
  const body = hero.querySelector('.hero__body');
  const grade = hero.querySelector('.capa__grade');
  // mesmo critério do passeio para escolher o vídeo do computador ou o recorte do celular
  const v = window.innerWidth / window.innerHeight < 0.9 ? 'm' : 'd';
  const S = SPEC[v];
  hero.classList.toggle('hero--m', v === 'm');
  hero.style.setProperty('--water', `${S.water * 100}%`);
  hero.style.setProperty('--word-base', `${S.base * 100}%`);
  // as camadas do tamanho certo (o canvas do passeio fica com a mesma escolha até o fim)
  const pick = (el, d, m) => { const img = el && el.querySelector('img'); if (img && v === 'm') { img.removeAttribute('srcset'); img.src = m; } return img; };
  pick(hero.querySelector('.capa__sky'), null, 'media/capa/ceu-m.webp');
  pick(hero.querySelector('.capa__land'), null, 'media/capa/terra-m.webp');
  hero.querySelectorAll('picture source').forEach((s) => s.remove());

  let fw = 1, fh = 1, wordH = 0, sunY = 0, sunDrop = 0;
  function layout() {
    measureViewport();
    const W = window.innerWidth, H = VP.st;
    if (W / H > S.aspect) { fw = W; fh = W / S.aspect; } else { fh = H; fw = H * S.aspect; }
    const fl = (W - fw) / 2, ft = (H - fh) / 2;
    Object.assign(frame.style, { left: `${fl}px`, top: `${ft}px`, width: `${fw}px`, height: `${fh}px` });
    // o nome: o maior que couber na largura, com o pé preso à linha das copas
    let ww = Math.min(S.wFrame * fw, S.wView * W);
    if (v === 'm') {
      // no celular baixo e no tablet em pé o nome empilhado não pode tomar o céu inteiro: sobra lugar para o sol
      const barH = (document.getElementById('topo') || {}).offsetHeight || 64;
      const room = S.base * fh - (barH - (H - fh) / 2) - 0.15 * VP.s;
      ww = Math.max(0.55 * W, Math.min(ww, room / S.ratio));
    }
    wordH = ww * S.ratio;
    hero.style.setProperty('--word-w', `${ww}px`);
    // a rosácea na tela de carregamento: coluna centrada (rosácea, nome pequeno, frase), na tela pequena
    const ls = v === 'm' ? Math.min(0.62 * W, 0.34 * VP.s) : clamp(0.44 * VP.s, 220, 460);
    const markW = v === 'm' ? Math.min(0.48 * W, 210) : clamp(0.32 * W, 240, 460);
    const colH = ls + 26 + markW * (140.4 / 1052.5) + 40;
    const top0 = Math.max(VP.s * 0.05, (VP.s - colH) / 2);
    const scy = top0 + ls / 2;
    hero.style.setProperty('--ls', `${ls}px`);
    hero.style.setProperty('--lx', `${W / 2 - fl}px`);
    hero.style.setProperty('--ly', `${scy - ft}px`);
    hero.style.setProperty('--mark-top', `${top0 + ls + 26}px`);
    // o sol da capa: entre a barra do site e o topo do nome, no centro (em cima do portal)
    const bar = document.getElementById('topo');
    const barB = (bar ? bar.offsetHeight : 64) - ft;
    const wordTop = S.base * fh - wordH;
    const gap = Math.max(40, wordTop - barB);
    const ss = Math.min(S.sunMax * fh, gap * 0.78);
    sunY = Math.max(barB + ss * 0.55, (barB + wordTop) / 2);
    hero.style.setProperty('--tx', `${fw / 2 - (W / 2 - fl)}px`);
    hero.style.setProperty('--ty', `${sunY - (scy - ft)}px`);
    hero.style.setProperty('--k', `${(ss / ls).toFixed(4)}`);
    // ao rolar, o sol se põe atrás do portal (abaixo da linha das copas)
    sunDrop = (S.base + 0.1) * fh - sunY + ss * 0.6;
    last = -1;
  }

  // ---------- abertura (tela de carregamento → capa) ----------
  const sizeSun = () => { if (rosacea && rosacea.resize) rosacea.resize(); };
  function sunUp(animate) {
    if (animate) {
      hero.classList.add('sun-go');
      requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('sun-up')));
      setTimeout(() => { hero.classList.remove('sun-go'); sizeSun(); }, 1850);
    } else {
      hero.classList.add('sun-up');
      requestAnimationFrame(sizeSun);
    }
  }
  if (root.classList.contains('is-loading')) {
    const mo = new MutationObserver(() => {
      if (!root.classList.contains('is-loading')) { mo.disconnect(); sunUp(root.classList.contains('is-opening')); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  } else sunUp(false);

  // ---------- profundidade com o ponteiro (computador) ----------
  const fine = !reduce && window.matchMedia('(pointer: fine)').matches;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  if (fine) window.addEventListener('pointermove', (e) => { ptr.tx = e.clientX / window.innerWidth - 0.5; ptr.ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });

  // ---------- rolagem: o nome e o sol descem atrás das copas, o passeio assume ----------
  let last = -1, off = false, lastPX = 1e9, lastPY = 1e9, this_gone = false, this_fading = false;
  // a barra só fica transparente com a capa na tela: um salto pelo menu sai da capa sem passar pelo passeio,
  // e a barra seguia transparente por cima das outras seções (nas de fundo claro, como "Onde fica", o logo sumia)
  let inView = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; root.classList.toggle('capa-on', inView && !off); }).observe(hero);
  }
  function update(c) {
    c = clamp(c, 0, 1);
    if (fine) { ptr.x += (ptr.tx - ptr.x) * 0.07; ptr.y += (ptr.ty - ptr.y) * 0.07; }
    const moved = Math.abs(ptr.x - lastPX) > 0.0004 || Math.abs(ptr.y - lastPY) > 0.0004;
    if (c === last && !moved) return;
    const wasOff = off;
    off = c >= 1;
    if (off !== wasOff || last < 0) { hero.classList.toggle('is-off', off); root.classList.toggle('capa-on', !off && inView); }
    last = c; lastPX = ptr.x; lastPY = ptr.y;
    if (off) return;
    // o texto da capa sai primeiro
    const tb = smooth(0, 0.22, c);
    body.style.opacity = (1 - tb).toFixed(3);
    body.style.transform = tb > 0 ? `translateY(${(-26 * tb).toFixed(1)}px)` : '';
    body.style.visibility = tb >= 1 ? 'hidden' : '';
    // profundidade com o ponteiro (some ao rolar, para casar com o quadro do passeio)
    const amp = fine ? 1 - smooth(0, 0.35, c) : 0;
    const wx = -ptr.x * 16 * amp, wy = -ptr.y * 7 * amp;
    // o nome desce atrás das copas; o reflexo sobe para a linha d'água e some
    const s = easeInOut(clamp((c - 0.03) / 0.72));
    word.style.translate = `${wx.toFixed(1)}px ${(s * wordH * 1.15 + wy).toFixed(1)}px`;
    refl.style.translate = `${wx.toFixed(1)}px ${(-s * wordH * 0.5 - wy).toFixed(1)}px`;
    hero.style.setProperty('--refl', (0.34 * (1 - smooth(0, 0.55, c))).toFixed(3));
    // celular: o tom de fim de tarde do céu sai enquanto o sol se põe (no fim, o céu é o do quadro do passeio)
    hero.style.setProperty('--grade', (1 - smooth(0.3, 0.82, c)).toFixed(3));
    // o sol se põe atrás do portal
    const e = easeInOut(clamp(c / 0.8));
    sun.style.translate = `${(-ptr.x * 9 * amp).toFixed(1)}px ${(e * sunDrop - ptr.y * 4 * amp).toFixed(1)}px`;
    // já atrás das copas, o nome, o sol e o reflexo saem de vez (senão apareceriam quando a terra se apaga)
    const gone = c > 0.8;
    if (gone !== this_gone) {
      this_gone = gone; word.style.visibility = refl.style.visibility = sun.style.visibility = gone ? 'hidden' : '';
      if (rosacea && rosacea.cover) rosacea.cover(gone);   // escondida, a rosácea para de desenhar
    }
    // a faixa escura da base entra igual à sombra do passeio (.reel__shade) e sai junto com as camadas,
    // que já deixam ver por baixo o primeiro quadro do trecho com a mesma sombra
    grade.style.opacity = (smooth(0.25, 0.84, c) * (1 - smooth(0.84, 1, c))).toFixed(3);
    // no fim as camadas dão lugar ao canvas, que já mostra o mesmo quadro
    hero.style.setProperty('--fade', (1 - smooth(0.84, 1, c)).toFixed(3));
    const fading = c > 0.8;
    if (fading !== this_fading) { this_fading = fading; hero.classList.toggle('is-fading', fading); }
  }

  layout();
  window.addEventListener('resize', layout, { passive: true });
  return { update, layout, len: CAPA_LEN, variant: v };
}
