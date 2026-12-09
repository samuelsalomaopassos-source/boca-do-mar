import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

// o app sem internet: depois do build, lista o que saiu em dist/ e escreve o sw.js (de src/sw.js) e o offline.json.
// Casca: tudo fora de media/, mais a capa, o roteiro do passeio e a maquete (o que a 1ª tela precisa).
// Mídia: o resto de media/, com a marca do conteúdo de cada arquivo (o aparelho só baixa de novo o que mudou).
const NA_CASCA = [/^media\/capa\//, /^media\/tour\/manifest\.json$/, /^media\/planta\//];
const FORA = [/^sw\.js$/, /^offline\.json$/, /^og-/, /\.map$/];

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

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { host: true },
  plugins: [appOffline()],
});
