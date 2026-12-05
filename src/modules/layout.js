// Onde fica o texto de cada parada, em frações do quadro (x da largura, y da altura): d = quadro 16:9 do
// computador; m = recorte 9:16 do celular. O título pode ficar no céu, atrás do que está na frente (front: a faixa
// do quadro coberta pela camada recortada), deitado no chão da cena (quad: os 4 cantos da caixa do texto, em
// perspectiva), em volta da rotatória (arc) ou solto sobre a mata (is-air).
// As etiquetas ligam um ponto da cena (at) ao texto (to); align 'r' alinha o texto à direita da linha; side
// 'above' põe o texto acima do fim da linha. Etiqueta sem geometria não aparece naquele formato.
// ink: partes escritas em tinta escura, por estarem sobre fundo claro ('labs' as etiquetas, 'kick' o olho).
// No celular o quadro 9:16 perde um pouco dos lados (x fora de 0,1–0,9 pode sumir) e a barra ocupa até y 0,09.
const box = (cx, cy, ax, ay) => [[cx - ax, cy - ay], [cx + ax, cy - ay], [cx + ax, cy + ay], [cx - ax, cy + ay]];

export const LAYOUT = {
  // a praia: o título escrito na areia, em perspectiva; o olho também na areia, as etiquetas no céu
  p1: {
    // a beira d'água (04/12, noite): em cima o render da capa (marca nítida), embaixo a areia molhada espelhando o céu
    // e a espuma chegando (vídeo em laço só nessa faixa). O título foi escrito com o dedo na areia molhada (imagem
    // pronta, no plano do chão); span = onde a escrita começa e termina na caixa (a animação de escrita corre só ali)
    d: { ink: ['labs', 'kick'], kick: { x: 0.5, y: 0.722 },
      title: { cls: 'is-sand', img: 'sand', quad: [[0.30, 0.742], [0.70, 0.742], [0.81, 0.852], [0.19, 0.852]], w: 1000, h: 215, fs: 160, span: [0.098, 0.906] },
      labs: [{ at: [0.79, 0.585], to: [0.79, 0.4], side: 'above', align: 'r' }, { at: [0.496, 0.46], to: [0.496, 0.29], side: 'above' }] },
    m: { ink: ['labs', 'kick'], kick: { x: 0.5, y: 0.742 },
      title: { cls: 'is-sand', img: 'sand', quad: [[0.06, 0.758], [0.94, 0.758], [1.0, 0.845], [0.0, 0.845]], w: 1000, h: 250, fs: 168, span: [0.078, 0.926] },
      labs: [{ at: [0.88, 0.588], to: [0.88, 0.4], side: 'above', align: 'r' }, null] },
  },
  // a chegada: o título no céu, atrás do arco (o ensaio aprovado)
  p2: {
    d: { kick: { x: 0.511, y: 0.1185 }, title: { x: 0.511, y: 0.163, s: 0.138 }, front: [0, 0, 1, 0.5],
      labs: [{ at: [0.2847, 0.738], to: [0.2847, 0.852] }, { at: [0.791, 0.593], to: [0.791, 0.852] }] },
    m: { kick: { x: 0.521, y: 0.0902 }, title: { x: 0.521, y: 0.1234, s: 0.0688, text: 'Um arco<br>na chegada' }, front: [0, 0, 1, 0.5],
      labs: [{ at: [0.2364, 0.6002], to: [0.2364, 0.8185] }, { at: [0.7931, 0.5896], to: [0.7931, 0.9015], align: 'r' }] },
  },
  // a rosácea: o título corre pelo anel da rotatória
  p3: {
    d: { kick: { x: 0.615, y: 0.085 }, title: { arc: { fs: 60, ls: 15 }, quad: box(0.615, 0.665, 0.232, 0.22), w: 1000, h: 1000 },
      labs: [null, { at: [0.1, 0.845], to: [0.1, 0.915] }, { at: [0.3, 0.31], to: [0.3, 0.16], side: 'above' }] },
    m: { kick: { x: 0.5, y: 0.098 }, title: { cls: 'is-air', x: 0.5, y: 0.127, s: 0.062, text: 'A rosácea<br>virou jardim' },
      labs: [{ at: [0.72, 0.6], to: [0.72, 0.83], align: 'r' }, null, null] },
  },
  // o lazer visto de cima: o título deitado sobre os lotes, na direção das quadras
  p4: {
    // o título corre pela pista do meio: sobe na diagonal e vira na esquina para a rotatória (o lazer fica logo ali)
    d: { kick: { x: 0.085, y: 0.56, a: 'l' }, title: { cls: 'is-road', quad: [[0, 0], [1, 0], [1, 1], [0, 1]], w: 2560, h: 1440, fs: 112, at: 97, anchor: 'end',
      path: 'M 76.8 954.8 L 814.1 505.2 Q 932.9 432.7 1036.8 479.5 L 1254.4 577.4' },
      labs: [{ at: [0.74, 0.64], to: [0.74, 0.88] }, { at: [0.53, 0.42], to: [0.53, 0.16], side: 'above' }, { at: [0.82, 0.37], to: [0.82, 0.5] }] },
    // no celular a pista longa fica fora do recorte: o título vai no alto da cena
    m: { kick: { x: 0.5, y: 0.098 }, title: { cls: 'is-air', x: 0.5, y: 0.127, s: 0.062, text: '19.475 m²<br>de lazer' },
      labs: [null, { at: [0.585, 0.45], to: [0.585, 0.8], align: 'r' }, null] },
  },
  // a piscina: o título no céu, entre os coqueiros (os da direita passam na frente); as etiquetas no deque
  p5: {
    d: { kick: { x: 0.43, y: 0.118 }, title: { x: 0.43, y: 0.15, s: 0.138, text: 'A piscina<br>tem prainha' }, front: [0, 0, 1, 0.6],
      labs: [{ at: [0.585, 0.672], to: [0.585, 0.826], align: 'r' }, { at: [0.25, 0.745], to: [0.25, 0.826] }] },
    m: { kick: { x: 0.5, y: 0.295 }, title: { x: 0.5, y: 0.325, s: 0.064, text: 'A piscina<br>tem prainha' }, front: [0, 0, 1, 0.6],
      labs: [{ at: [0.72, 0.68], to: [0.72, 0.84], align: 'r' }, null] },
  },
  // do alto: o título sobre a mata
  p6: {
    d: { kick: { x: 0.06, y: 0.115, a: 'l' }, title: { cls: 'is-air', x: 0.06, y: 0.145, s: 0.13, a: 'l' },
      labs: [{ at: [0.66, 0.47], to: [0.66, 0.29], side: 'above' }, { at: [0.3, 0.79], to: [0.3, 0.9] }, { at: [0.447, 0.345], to: [0.447, 0.43] }] },
    m: { kick: { x: 0.5, y: 0.098 }, title: { cls: 'is-air', x: 0.5, y: 0.127, s: 0.07, text: 'Agora,<br>de cima' },
      labs: [null, null, { at: [0.3, 0.335], to: [0.3, 0.56] }] },
  },
  // a vista de cima: o título deitado no mar, junto à praia
  p7: {
    // o título deitado na Avenida Ricardolorena, da rotatória do lazer até a da praia (caixa no chão, com a perspectiva da cena)
    d: { kick: { x: 0.33, y: 0.585, a: 'l' }, title: { cls: 'is-road', quad: [[0.25, 0.05], [0.75, 0.05], [0.98, 0.82], [0.02, 0.82]], w: 1000, h: 1000, fs: 84, at: 54,
      path: 'M 222.4 869.7 C 227.3 862.2 237.7 847.3 252 824.9 C 266.4 802.4 287 768 308.2 735 C 329.5 701.9 342.7 659.9 379.6 626.5 C 416.5 593 474.5 565.3 529.8 534.3 C 585.1 503.3 662.2 464.5 711.4 440.6 C 760.6 416.8 806.1 399.3 825 391.1' },
      labs: [{ at: [0.84, 0.232], to: [0.84, 0.37] }, { at: [0.5, 0.55], to: [0.5, 0.68] }, { at: [0.21, 0.72], to: [0.21, 0.88] }] },
    m: { kick: { x: 0.15, y: 0.485, a: 'l' }, title: { cls: 'is-road', quad: [[-0.2911, 0.05], [1.2911, 0.05], [2.019, 0.82], [-1.019, 0.82]], w: 1000, h: 1000, fs: 54, at: 58,
      path: 'M 222.4 869.7 C 227.3 862.2 237.7 847.3 252 824.9 C 266.4 802.4 287 768 308.2 735 C 329.5 701.9 342.7 659.9 379.6 626.5 C 416.5 593 474.5 565.3 529.8 534.3 C 585.1 503.3 662.2 464.5 711.4 440.6 C 760.6 416.8 806.1 399.3 825 391.1' },
      labs: [{ at: [0.88, 0.205], to: [0.88, 0.5], align: 'r' }, { at: [0.45, 0.55], to: [0.45, 0.66] }, { at: [0.3, 0.72], to: [0.3, 0.85] }] },
  },
};
