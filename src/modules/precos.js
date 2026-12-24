// Os valores dos lotes: a tabela da Pajé (src/data/precos.json, um valor por lote, na ordem dos lotes da quadra).
// Vai junto com o código, e não por fetch: assim quem tem o app guardado recebe a tabela nova junto com a página.
// Tabela nova: trocar o precos.json (valores, planos e a data "emitida").
import T from '../data/precos.json';

const f2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cent = (v) => Math.round(v * 100) / 100;

export const EMITIDA = T.emitida;
// espaço que não quebra entre o R$ e o número
export const reais = (v) => `R$\u00a0${f2.format(v)}`;
// sem os centavos quando eles são zero (lista e etiquetas)
export const reaisCurto = (v) => reais(v).replace(/,00$/, '');

export function precoDe(l) {
  const v = T.quadras[l.q] && T.quadras[l.q][+l.n - 1];
  return v > 0 ? v : null;
}

// os planos da tabela aplicados a um valor. Com juros, parcelas fixas pela tabela Price.
export function planosDe(valor) {
  return T.planos.map((p) => {
    const entrada = cent((valor * p.entrada) / 100), saldo = valor - entrada, i = p.juros / 100;
    const parcela = cent(i ? (saldo * i) / (1 - Math.pow(1 + i, -p.vezes)) : saldo / p.vezes);
    return { ...p, valorEntrada: entrada, parcela, total: i ? cent(entrada + parcela * p.vezes) : valor };
  });
}
