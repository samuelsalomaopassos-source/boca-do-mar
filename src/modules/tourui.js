// Dentro do passeio, como no Ardmere: uma linha fina embaixo mostra onde a pessoa está (com uma marca em cada parada)
// e um botão "Pular para os lotes" fica sempre à mão. Ninguém fica preso no passeio.

export function initTourUI({ tour }) {
  const bar = document.getElementById('topo');
  if (!bar || !tour) return { update() {} };
  const el = document.createElement('div');
  el.className = 'tour';
  el.innerHTML = '<div class="tour__line" aria-hidden="true"><i class="tour__buf"></i><i class="tour__fill"></i></div>'
    + '<button type="button" class="tour__skip">Pular para os lotes<span aria-hidden="true">↓</span></button>';
  bar.after(el);
  const line = el.querySelector('.tour__line');
  const fill = el.querySelector('.tour__fill');
  const skip = el.querySelector('.tour__skip');
  skip.addEventListener('click', () => { tour.stopAuto(); tour.goMap(); });

  let on = false, lastP = -1, key = '', skipOn = null, lastStep = -1;
  function paintTicks(pr) {
    line.querySelectorAll('.tour__tick').forEach((t) => t.remove());
    pr.stops.forEach((u, i) => {
      const t = document.createElement('i');
      t.className = 'tour__tick';
      t.dataset.i = String(i + 1);
      t.style.left = `${(100 * u).toFixed(2)}%`;
      line.appendChild(t);
    });
  }
  function update() {
    const pr = tour.progress();
    const show = !!pr;
    if (show !== on) { on = show; el.classList.toggle('is-on', on); }
    if (!pr) return;
    if (pr.key !== key) { key = pr.key; paintTicks(pr); lastStep = -1; }
    if (Math.abs(pr.p - lastP) > 0.0008) { lastP = pr.p; fill.style.transform = `scaleX(${pr.p.toFixed(4)})`; }
    if (pr.step !== lastStep) {
      lastStep = pr.step;
      line.querySelectorAll('.tour__tick').forEach((t) => t.classList.toggle('is-past', +t.dataset.i <= pr.step));
    }
    // no passeio B, chegando no mapa, o botão sai
    const so = !(pr.key === 'b' && pr.last);
    if (so !== skipOn) { skipOn = so; skip.classList.toggle('is-off', !so); skip.tabIndex = so ? 0 : -1; }
  }
  return { update };
}
