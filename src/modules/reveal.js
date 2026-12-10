// Entradas: título, texto e imagem de cada seção sobem com 70 ms de diferença.
// Os títulos grandes entram cada um do seu jeito (write.js, data-anim): o lazer quica, a obra sobe em fiadas, as ruas
// ganham a faixa, e a frase "Onde o mar beija a cidade / e a vida vira canção" entra no compasso, linha por linha.
import { writeOn } from './write.js';

const TITLES = '.h-head, .frase__h, .quem__name';

function write(el) {
  const hs = el.matches(TITLES) ? [el] : [...el.querySelectorAll(TITLES)];
  let d = 120;
  hs.forEach((h) => {
    // cada título entra do seu jeito (data-anim); a segunda linha da frase começa quando a primeira está quase no fim
    const end = writeOn(h, { delay: d });
    d = Math.max(d + 400, end - 180);
  });
}

export function initReveal({ reduce }) {
  const els = [...document.querySelectorAll('[data-reveal]')];
  if (reduce || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  // atraso em escada dentro do mesmo pai
  const groups = new Map();
  els.forEach((el) => {
    const p = el.parentElement;
    const i = groups.get(p) || 0;
    groups.set(p, i + 1);
    el.style.setProperty('--d', String(Math.min(i, 6) * 70));
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); write(en.target); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
  els.forEach((el) => io.observe(el));
}
