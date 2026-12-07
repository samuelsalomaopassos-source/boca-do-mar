# Boca do Mar — prévia do site

Site do Condomínio Boca do Mar (Alcobaça, Bahia), feito pela OFFSET studio. Esta é a prévia: está fora do Google (noindex) e o formulário de contato ainda não envia nada.

- Endereço da prévia: https://samuelsalomaopassos-source.github.io/boca-do-mar/
- Cada envio para a branch `main` publica sozinho (GitHub Actions → GitHub Pages).

## Rodar no computador

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera a pasta dist
npm run preview  # abre a build em http://localhost:4173
```

## Onde está cada coisa

- `index.html` e `src/`: página, estilos e scripts (Vite, Three.js, GSAP, Lenis).
- `src/modules/rosacea3d.js`, `capa.js` e `loader.js`: a abertura, com a rosácea 3D nascendo no mar.
- `src/modules/tour.js` e `tourui.js`: o passeio em planos, uma parada a cada rolada (vídeos e `manifest.json` em `public/media/tour`).
- `src/modules/lugares.js`: as fichas do lazer na parada 04 (piscinas, quadras, rotatória).
- `src/modules/planta3d.js` e `public/media/planta/planta3d.json`: a maquete 3D que se monta com a rolagem (planta oficial, revisão 6).
- `src/modules/dossie.js`: os painéis do projeto, em detalhes.
- `src/modules/map.js` e `public/data/lotes.json`: o mapa com os 571 lotes.
- `src/modules/lead.js`: o pedido de contato (nesta prévia, não envia nada).
- `src/modules/player.js`: a música "Verão 073" e o "Fazer o passeio".
- `netlify.toml`: cabeçalhos de segurança para quando o site for para o Netlify (versão final, com o rodízio de corretores).
