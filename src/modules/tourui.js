// Dentro do passeio, como no Ardmere: uma linha fina embaixo mostra onde a pessoa está (com uma marca em cada parada)
// e, mais clara à frente, até onde os próximos trechos já baixaram.
// Para ir direto aos lotes fica o "Escolher meu lote" da barra (o botão "Pular para os lotes" saiu a pedido do Samuel).

export function initTourUI({ tour }) {
  const bar = document.getElementById('topo');
  if (!bar || !tour) return { update() {} };
  const el = document.createElement('div');
  el.className = 'tour';
  el.innerHTML = '<div class="tour__line" aria-hidden="true"><i class="tour__buf"></i><i class="tour__fill"></i></div>';
  bar.after(el);
  const line = el.querySelector('.tour__line');
  const fill = el.querySelector('.tour__fill');
  const buf = el.querySelector('.tour__buf');

  let on = false, lastP = -1, lastB = -1, key = '', lastStep = -1;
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
    // a parte clara: os trechos que já baixaram (na rede lenta, mostra que o próximo está chegando)
    const b = Math.max(pr.p, pr.buf || 0);
    if (Math.abs(b - lastB) > 0.002) { lastB = b; buf.style.transform = `scaleX(${b.toFixed(4)})`; }
    if (pr.step !== lastStep) {
      lastStep = pr.step;
      line.querySelectorAll('.tour__tick').forEach((t) => t.classList.toggle('is-past', +t.dataset.i <= pr.step));
    }
  }
  return { update };
}
