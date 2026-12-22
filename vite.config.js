import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

// o app sem internet: depois do build, lista o que saiu em dist/ e escreve o sw.js (de src/sw.js) e o offline.json.
// Casca: tudo fora de media/, mais a capa, o roteiro do passeio e a maquete (o que a 1ª tela precisa).
// Mídia: o resto de media/, com a marca do conteúdo de cada arquivo (o aparelho só baixa de novo o que mudou).
const NA_CASCA = [/^media\/capa\//, /^media\/tour\/manifest\.json$/, /^media\/planta\//];
const FORA = [/^sw\.js$/, /^offline\.json$/, /^og-/, /\.map$/, /^_headers$/, /^404\.html$/];

function appOffline() {
  let outDir = 'dist';
  const lista = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? lista(join(dir, d.name)) : [join(dir, d.name)]));
  const marca = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 10);
  return {
    name: 'bdm-app-offline',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      const arqs = lista(outDir).map((f) => relative(outDir, f).split(sep).join('/')).filter((p) => !FORA.some((rx) => rx.test(p))).sort();
      const casca = [], midia = {}, itens = [];
      const tudo = createHash('sha1');
      for (const p of arqs) {
        const buf = readFileSync(join(outDir, p));
        const h = marca(buf);
        tudo.update(p + h);
        if (p.startsWith('media/') && !NA_CASCA.some((rx) => rx.test(p))) { midia[p] = h; itens.push([p, h, buf.length]); } else casca.push(p);
      }
      const fonte = readFileSync('src/sw.js', 'utf8');
      if (!fonte.includes('= __BDM__;')) throw new Error('src/sw.js sem o lugar da lista (= __BDM__;)');
      tudo.update(fonte);   // mudou o service worker, muda a versão
      const VERSAO = tudo.digest('hex').slice(0, 12);
      const CASCA = ['./', 'offline.json', ...casca.filter((p) => p !== 'index.html')];
      const sw = fonte.replace('= __BDM__;', () => '= ' + JSON.stringify({ VERSAO, CASCA, MIDIA: midia }) + ';');
      writeFileSync(join(outDir, 'sw.js'), sw);
      writeFileSync(join(outDir, 'offline.json'), JSON.stringify({ v: VERSAO, midia: itens }));
      const mb = (n) => (n / 1048576).toFixed(1);
      console.log(`app offline: versão ${VERSAO}, casca ${CASCA.length} arquivos, mídia ${itens.length} arquivos (${mb(itens.reduce((a, i) => a + i[2], 0))} MB no total)`);
    },
  };
}

// o CSS vai dentro da página: num arquivo à parte, a tela ficava em branco até ele chegar (no 4G fraco, ~3 s a mais)
function cssNaPagina() {
  return {
    name: 'bdm-css-na-pagina',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        return html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+\.css)"[^>]*>/g, (tag, nome) => {
          const css = bundle && bundle[nome];
          if (!css) throw new Error('CSS não achado: ' + nome);
          const txt = String(css.source).replace(/url\((['"]?)\.\.\//g, 'url($1./');
          if (/<\/style/i.test(txt)) throw new Error('CSS com </style');
          delete bundle[nome];
          // a rosácea em 3D é pedida pelo código: avisada aqui, ela já vem baixando junto
          const rosa = Object.values(bundle).find((c) => c.type === 'chunk' && c.name === 'rosacea3d');
          if (!rosa) throw new Error('arquivo da rosácea não achado');
          const antes = [rosa.fileName, ...rosa.imports.filter((f) => !bundle[f].isEntry)].map((f) => `<link rel="modulepreload" crossorigin href="./${f}">`).join('\n  ');
          return `${antes}\n  <style>${txt}</style>`;
        });
      },
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { host: true },
  plugins: [cssNaPagina(), appOffline()],
});
