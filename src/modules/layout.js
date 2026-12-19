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
    // "Onde o mar beija a cidade" (19/12): numa linha no computador e em duas no celular ("Onde o mar / beija a cidade"),
    // na mesma caixa em perspectiva em que a frase está gravada nos vídeos da faixa; o olho subiu para não encostar nela
    d: { ink: ['labs', 'kick'], kick: { x: 0.5, y: 0.700 },
      title: { cls: 'is-sand', img: 'sand', quad: [[0.160, 0.7177], [0.840, 0.7177], [0.960, 0.8721], [0.040, 0.8721]], w: 1000, h: 215, fs: 120, span: [0.038, 0.966] },
      labs: [{ at: [0.79, 0.585], to: [0.79, 0.4], side: 'above', align: 'r' }, { at: [0.496, 0.46], to: [0.496, 0.29], side: 'above' }] },
    m: { ink: ['labs', 'kick'], kick: { x: 0.5, y: 0.712 },
      title: { cls: 'is-sand', img: 'sand', quad: [[0.0796, 0.7257], [0.9204, 0.7257], [1.0102, 0.8610], [-0.0102, 0.8610]], w: 1000, h: 500, fs: 168, span: [0.115, 0.888] },
      labs: [{ at: [0.88, 0.588], to: [0.88, 0.4], side: 'above', align: 'r' }, null] },
  },
  // a chegada: o título no céu, atrás do arco (o ensaio aprovado)
  p2: {
    // o título corre por fora do arco, acompanhando a linha dele (contorno medido na camada da frente, 04/12), e sai de trás dele
    d: { kick: { x: 0.5125, y: 0.1185 }, title: { cls: 'is-gate', svg: 'stop__gate', baseline: 'alphabetic', quad: [[0, 0], [1, 0], [1, 1], [0, 1]], w: 2560, h: 1440,
      fs: 112, at: 50, anchor: 'middle', top: 0.1586, path: 'M 728.5 723.1 L 741.2 702.9 L 747.5 693.0 L 753.9 683.3 L 766.7 664.5 L 779.4 646.4 L 785.8 637.6 L 792.2 629.0 L 805.0 612.3 L 817.8 596.2 L 824.3 588.4 L 830.7 580.7 L 843.5 565.9 L 856.4 551.6 L 862.8 544.7 L 869.3 537.9 L 882.2 524.8 L 895.1 512.2 L 901.5 506.1 L 908.0 500.2 L 920.9 488.6 L 933.9 477.6 L 940.3 472.2 L 946.8 467.0 L 959.8 456.8 L 972.8 447.2 L 979.3 442.5 L 985.7 437.9 L 998.7 429.1 L 1011.7 420.6 L 1018.2 416.6 L 1024.7 412.6 L 1037.7 404.9 L 1050.7 397.6 L 1057.2 394.1 L 1063.7 390.7 L 1076.7 384.1 L 1089.7 377.9 L 1096.2 374.8 L 1102.7 371.9 L 1115.7 366.3 L 1128.7 361.0 L 1135.2 358.5 L 1141.7 356.0 L 1154.7 351.3 L 1167.7 346.8 L 1174.2 344.7 L 1180.7 342.7 L 1193.7 338.8 L 1206.7 335.2 L 1213.1 333.4 L 1219.6 331.8 L 1232.6 328.7 L 1245.6 325.8 L 1252.1 324.5 L 1258.6 323.2 L 1271.6 320.9 L 1284.6 318.8 L 1291.2 317.8 L 1298.0 316.9 L 1314.0 315.7 L 1330.0 316.9 L 1336.8 317.8 L 1343.4 318.8 L 1356.4 320.9 L 1369.4 323.2 L 1375.9 324.5 L 1382.4 325.8 L 1395.4 328.7 L 1408.4 331.8 L 1414.9 333.4 L 1421.3 335.2 L 1434.3 338.8 L 1447.3 342.7 L 1453.8 344.7 L 1460.3 346.8 L 1473.3 351.3 L 1486.3 356.0 L 1492.8 358.5 L 1499.3 361.0 L 1512.3 366.3 L 1525.3 371.9 L 1531.8 374.8 L 1538.3 377.9 L 1551.3 384.1 L 1564.3 390.7 L 1570.8 394.1 L 1577.3 397.6 L 1590.3 404.9 L 1603.3 412.6 L 1609.8 416.6 L 1616.3 420.6 L 1629.3 429.1 L 1642.3 437.9 L 1648.7 442.5 L 1655.2 447.2 L 1668.2 456.8 L 1681.2 467.0 L 1687.7 472.2 L 1694.1 477.6 L 1707.1 488.6 L 1720.0 500.2 L 1726.5 506.1 L 1732.9 512.2 L 1745.8 524.8 L 1758.7 537.9 L 1765.2 544.7 L 1771.6 551.6 L 1784.5 565.9 L 1797.3 580.7 L 1803.7 588.4 L 1810.2 596.2 L 1823.0 612.3 L 1835.8 629.0 L 1842.2 637.6 L 1848.6 646.4 L 1861.3 664.5 L 1874.1 683.3 L 1880.5 693.0 L 1886.8 702.9 L 1899.5 723.1' }, front: [0, 0, 1, 0.5],
      labs: [{ at: [0.2847, 0.738], to: [0.2847, 0.852] }, { at: [0.791, 0.593], to: [0.791, 0.852] }] },
    // no celular, 70 (era 80 na Gambarino): a Montserrat é mais larga e "chegada" passava da borda em 390 px (19/12/2026)
    m: { kick: { x: 0.54, y: 0.135 }, title: { cls: 'is-gate', svg: 'stop__gate', baseline: 'alphabetic', quad: [[0, 0], [1, 0], [1, 1], [0, 1]], w: 1080, h: 1920,
      fs: 70, at: 50, anchor: 'middle', top: 0.1868, path: 'M 122.0 602.8 L 132.1 595.3 L 142.2 588.0 L 152.5 580.9 L 162.7 573.9 L 172.9 567.2 L 183.1 560.7 L 193.3 554.3 L 203.5 548.1 L 213.7 542.1 L 223.9 536.2 L 234.1 530.5 L 244.3 525.0 L 254.6 519.7 L 264.8 514.5 L 275.0 509.4 L 285.2 504.5 L 295.4 499.8 L 305.6 495.2 L 315.8 490.8 L 326.1 486.5 L 336.3 482.3 L 346.5 478.3 L 356.7 474.4 L 366.9 470.7 L 377.1 467.1 L 387.3 463.6 L 397.5 460.2 L 407.7 457.0 L 417.9 453.9 L 428.1 450.9 L 438.3 448.1 L 448.5 445.3 L 458.7 442.7 L 468.9 440.2 L 479.1 437.8 L 489.4 435.6 L 499.6 433.4 L 509.8 431.4 L 520.0 429.5 L 530.2 427.7 L 540.4 426.0 L 550.7 424.4 L 561.1 423.0 L 572.2 421.7 L 585.8 420.9 L 599.4 421.7 L 610.5 423.0 L 620.9 424.4 L 631.2 426.0 L 641.4 427.7 L 651.6 429.5 L 661.8 431.4 L 672.0 433.4 L 682.2 435.6 L 692.5 437.8 L 702.7 440.2 L 712.9 442.7 L 723.1 445.3 L 733.3 448.1 L 743.5 450.9 L 753.7 453.9 L 763.9 457.0 L 774.1 460.2 L 784.3 463.6 L 794.5 467.1 L 804.7 470.7 L 814.9 474.4 L 825.1 478.3 L 835.3 482.3 L 845.5 486.5 L 855.8 490.8 L 866.0 495.2 L 876.2 499.8 L 886.4 504.5 L 896.6 509.4 L 906.8 514.5 L 917.0 519.7 L 927.3 525.0 L 937.5 530.5 L 947.7 536.2 L 957.9 542.1 L 968.1 548.1 L 978.3 554.3 L 988.5 560.7 L 998.7 567.2 L 1008.9 573.9 L 1019.1 580.9 L 1029.4 588.0 L 1039.5 595.3 L 1049.6 602.8' }, front: [0, 0, 1, 0.5],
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
      labs: [null, { at: [0.585, 0.45], to: [0.585, 0.64], align: 'r' }, null] },
  },
  // a piscina: o título no céu, entre os coqueiros (os da direita passam na frente); as etiquetas no deque
  p5: {
    d: { kick: { x: 0.43, y: 0.118 }, title: { x: 0.43, y: 0.15, s: 0.138, text: 'Piscina<br>lago' }, front: [0, 0, 1, 0.6],
      labs: [{ at: [0.585, 0.672], to: [0.585, 0.826], align: 'r' }, { at: [0.25, 0.745], to: [0.25, 0.826] }] },
    m: { kick: { x: 0.5, y: 0.295 }, title: { x: 0.5, y: 0.325, s: 0.064, text: 'Piscina<br>lago' }, front: [0, 0, 1, 0.6],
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
