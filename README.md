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

- `index.html` e `src/`: página, estilos e scripts (Vite, Three.js, Lenis).
- `src/modules/reels.js`: o passeio tocado pela rolagem (sequências de quadros em `public/media/seq`).
- `src/modules/player.js`: a música "Verão 073" e o "Fazer o passeio".
- `src/modules/map.js` e `public/data/lotes.json`: o mapa com os 571 lotes.
- `netlify.toml`: cabeçalhos de segurança para quando o site for para o Netlify (versão final, com o rodízio de corretores).
