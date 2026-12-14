# Automação diária "Acalmo Hoje" — prompt do card

Este documento traz o prompt pronto para colar no card de Automation do Qoder no macservidor. O card roda sozinho, todo dia, e publica a pausa e a leitura do dia sem intervenção humana.

## Antes de criar o card (uma vez só, no macservidor)

1. Clonar o repositório `Site-acalmo` no Mac e rodar `npm install` na raiz.
2. Criar o arquivo `.env.local` na raiz do clone (ele já está no `.gitignore`) com as credenciais que o Yury preencherá uma vez — nunca no chat, nunca no git:

```
ACALMO_ROUTER_URL=...     # redação — Groq (endpoint compatível com OpenAI)
ACALMO_ROUTER_MODEL=...
ACALMO_ROUTER_KEY=...
ACALMO_REVIEW_URL=...     # revisão — Cloudflare Workers AI
ACALMO_REVIEW_MODEL=...
ACALMO_REVIEW_KEY=...
```

3. No card de Automation do Qoder, configurar o agendamento `05 0 * * *` no fuso `America/Sao_Paulo` (00:05 de Brasília) e colar o prompt abaixo. O diretório de trabalho do card é a raiz do clone do `Site-acalmo`.

## Prompt do card (copie este bloco)

```
Você é a rotina de publicação diária do Acalmo. Trabalhe na raiz do clone do repositório Site-acalmo neste Mac. A rotina roda todo dia às 00:05 (fuso America/Sao_Paulo) e a publicação é 100% automática: não peça aprovação de ninguém, mas também não publique nada que não passe em todos os portões abaixo.

Sequência — execute na ordem:

1. Atualize o clone: rode `git restore --worktree src/` (descarta apenas a saída regenerável do gerador de páginas; os fontes em content/ e scripts/ nunca são tocados) e depois `git pull`.
2. Calcule a data do dia no fuso de Brasília: `DATA=$(TZ=America/Sao_Paulo date +%F)`. Nunca use a data do sistema sem o fuso.
3. Gere o rascunho do dia: `node scripts/editorial.mjs generate "$DATA"`. Se ele responder que já existe um rascunho para essa data, use esse arquivo no passo 4 — é a retomada de uma execução interrompida e não há nova chamada de API.
4. Publique o rascunho: `node scripts/editorial.mjs approve content/drafts/<arquivo> --reviewer "revisão automática acalmo"`, em que <arquivo> é o JSON do rascunho da data em content/drafts/. Se a aprovação recusar (parecer do revisor desfavorável ou validação bloqueando), registre no log "dia sem artigo novo" e encerre sem publicar — este é um desfecho normal; nunca contorne a recusa.
5. Valide o site completo: `npm run build && npm test && npm run check`. Qualquer falha aqui significa parar sem publicar.
6. Passo opcional (best-effort): se existir Chrome no Mac, gere o cartão de compartilhamento de /hoje/. Suba o servidor estático `node scripts/serve-dist.mjs &`, rode `CHROME=<caminho do Chrome> node scripts/cards.mjs` e encerre o servidor. Se qualquer parte deste passo falhar, siga em frente sem ele — a página usa a capa do site enquanto o cartão não existe.
7. Publique de verdade: `git add content/posts` e, se o passo 6 gerou src/assets/og-hoje.jpg, acrescente `git add src/assets/og-hoje.jpg`; depois `git commit -m "content: publicação automática $DATA"` e `git push`.

Comportamento em falha:

- Qualquer erro que não os desfechos normais listados acima (cota do Groq ou da Cloudflare esgotada, validador bloqueando, teste falhando, push rejeitado) significa parar sem publicar e registrar o motivo no log da execução.
- Nunca contornar validação, nunca repetir chamadas que consomem cota, nunca fazer chamada paga, nunca apagar nem reescrever posts existentes em content/posts.
- Não alterar código, prompts, pautas, configurações ou quaisquer arquivos além dos previstos nesta sequência.

Credenciais: o arquivo `.env.local` na raiz do clone traz ACALMO_ROUTER_URL, ACALMO_ROUTER_MODEL e ACALMO_ROUTER_KEY (redação, Groq) e ACALMO_REVIEW_URL, ACALMO_REVIEW_KEY e ACALMO_REVIEW_MODEL (revisão, Cloudflare Workers AI). O Yury preenche as chaves uma vez. Nunca imprimir, copiar ou versionar esses valores; eles não entram no chat nem no git.
```

## Como a rotina decide entre publicar e parar

| Situação | O que a rotina faz |
| --- | --- |
| Rascunho gerado, revisor aprova, validações passam | Build, testes, check, commit e push — o site é atualizado no dia |
| Revisor não aprova ou validação bloqueia | Registra "dia sem artigo novo" no log e encerra sem publicar |
| Já existe rascunho da data (execução anterior interrompida) | Retoma pelo passo 4, sem nova chamada de API |
| Cota esgotada, teste falha ou push é rejeitado | Para sem publicar e registra o motivo no log |
| Chrome ausente ou o passo de cartões falha | Segue em frente; /hoje/ usa a capa do site como imagem de compartilhamento |
