// Dentro do passeio, como no Ardmere: uma linha fina embaixo mostra onde a pessoa está (com uma marca em cada parada
// e o quanto já baixou) e um botão "Pular para os lotes" fica sempre à mão. Ninguém fica preso no passeio.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function initTourUI({ reels, capaLen = 0, lenis, barH, player }) {
  const bar = document.getElementById('topo');
  if (!bar || !reels || !reels.reels.length) return { update() {} };
  const el = document.createElement('div');
  el.className = 'tour';
  el.innerHTML = '<div class="tour__line" aria-hidden="true"><i class="tour__buf"></i><i class="tour__fill"></i></div>'
    + '<button type="button" class="tour__skip">Pular para os lotes<span aria-hidden="true">↓</span></button>';
  bar.after(el);
  const line = el.querySelector('.tour__line');
  const fill = el.querySelector('.tour__fill');
  const buf = el.querySelector('.tour__buf');
  const skip = el.querySelector('.tour__skip');

  // trecho de cada passeio que conta na linha: A depois da capa; B até o mapa começar a se montar
  const ranges = reels.reels.map((r) => {
    const from = r.key === 'a' ? capaLen : 0;
    const map = r.segs.find((s) => s.fx === 'map');
    const to = map ? map.start + map.len * 0.3 : r.total;
    return { r, from, to, map };
  });
  // marcas nas paradas (meio de cada parada)
  const ticks = new Map();
  function paintTicks(rg) {
    if (ticks.get(line) === rg) return;
    ticks.set(line, rg);
    line.querySelectorAll('.tour__tick').forEach((t) => t.remove());
    rg.r.segs.filter((s) => s.stop).forEach((s) => {
      const t = document.createElement('i');
      t.className = 'tour__tick';
      t.dataset.u = String(s.start + s.len / 2);
      t.style.left = `${(100 * clamp((s.start + s.len / 2 - rg.from) / (rg.to - rg.from))).toFixed(2)}%`;
      line.appendChild(t);
    });
  }

  skip.addEventListener('click', () => {
    if (player) player.stopTour();
    const a = document.getElementById('lotes');
    if (!a) return;
    // a âncora fica dentro da cena do mapa: sem desconto da barra, igual ao menu
    const y = a.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { duration: 2.4 }); else window.scrollTo({ top: y, behavior: 'smooth' });
  });

  let on = false, lastP = -1, lastB = -1, skipOn = null;
  function update(scrollY) {
    let cur = null, u = 0;
    for (const rg of ranges) {
      const raw = (scrollY - rg.r.top) / rg.r.vh;
      if (raw >= rg.from - 0.02 && raw <= rg.r.total) { cur = rg; u = rg.r.su != null && Math.abs(rg.r.su - raw) < 1.5 ? rg.r.su : raw; break; }
    }
    const show = !!cur;
    if (show !== on) { on = show; el.classList.toggle('is-on', on); }
    if (!cur) return;
    paintTicks(cur);
    const p = clamp((u - cur.from) / (cur.to - cur.from));
    if (Math.abs(p - lastP) > 0.0008) {
      lastP = p;
      fill.style.transform = `scaleX(${p.toFixed(4)})`;
      line.querySelectorAll('.tour__tick').forEach((t) => t.classList.toggle('is-past', +t.dataset.u <= u + 0.01));
    }
    const b = clamp(cur.r.loaded != null ? cur.r.loaded : 1);
    if (Math.abs(b - lastB) > 0.004) { lastB = b; buf.style.transform = `scaleX(${b.toFixed(3)})`; }
    // o botão some quando a escolha do lote já está na tela
    const so = !(cur.map && u > cur.map.start + 0.1);
    if (so !== skipOn) { skipOn = so; skip.classList.toggle('is-off', !so); skip.tabIndex = so ? 0 : -1; }
  }
  return { update };
}
