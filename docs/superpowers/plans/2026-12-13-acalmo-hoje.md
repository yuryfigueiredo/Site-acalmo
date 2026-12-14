# Acalmo Hoje — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-subagent-driven-development (recommended) or superpowers-executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar todo dia, sem intervenção humana, uma pausa do dia (frase + ritual) e uma leitura do dia no acalmo.com.br, acumulando páginas permanentes e imagem compartilhável 1080×1350.

**Architecture:** O pipeline editorial existente (`scripts/editorial.mjs` + `scripts/editorial-utils.mjs`) passa a gerar, na mesma chamada, um envelope com `article` + `dailyCard` + `affiliateCategory` (o objeto `article` continua com exatamente 9 chaves). O build (`scripts/content.mjs`) seleciona o card mais recente publicado com `publishedAt <= hoje` (America/Sao_Paulo) e renderiza o bloco "Hoje no Acalmo" na home (abaixo da hero) e a página `/hoje/`. Publicação automática = `generate` → `approve --reviewer` (máquina) → commit/push, orquestrado por um card de Automação do Qoder no macservidor (fora deste repo; aqui entregamos só o prompt).

**Decisão registrada:** as leituras diárias publicam em `/blog/<slug>/` (rota que o pipeline já gera e que já satisfaz o "padrão `/leituras/`" do spec: indexável, JSON-LD Article, relacionadas, feed e sitemap). `/leituras/` continua com as leituras curadas à mão; não redirecionar rotas.

**Tech Stack:** Node ESM puro (sem dependências), HTML estático gerado, testes com `node:assert/strict`, deploy Vercel por git push.

**Spec:** `docs/superpowers/specs/2026-12-13-acalmo-hoje-design.md` (aprovada pelo Yury em 2026-12-13)

## Global Constraints

- Conteúdo em pt-BR; campos de texto do artigo são texto puro (sem URL, HTML, markdown) — o validador já rejeita e continua rejeitando.
- Corpo 450–750 palavras, 3–5 seções — limites do validador, não mudam.
- Sem promessa de cura/sono/resultado garantido (regex de marca em `editorial-utils.mjs`) — vale também para `phrase` e `ritual` do card.
- Nenhuma chamada paga de IA: só tier grátis (Groq + Cloudflare Workers AI); cota esgotada = dia sem publicação (anti-meta do spec).
- Sem AdSense, sem produto pago, sem streak/notificação/cobrança de presença. Dia vazio mostra a **última pausa com a data visível**; copy de convite é "Volte amanhã pela pausa de amanhã." — nunca linguagem de atraso ("faltou", "perdeu").
- "O dia" é `America/Sao_Paulo` em todo lugar (build e CLI editorial já usam; a automação também deve calcular a data assim).
- Objeto `article` mantém exatamente as 9 chaves de `ARTICLE_KEYS`; `dailyCard` e `affiliateCategory` vivem como irmãos de `article` no envelope — nunca dentro dele.
- Afiliado: enum fechado `mascara|caderno|luminaria|nenhuma` → links de busca da Amazon já existentes, sempre com `tag=abcinvestimen-20`; aviso "não testados por nós" obrigatório.
- A água reativa continua sendo a primeira tela; o bloco "Hoje no Acalmo" entra **abaixo da hero** (antes de `#experiencias`).
- Ordem de verificação: `npm run build` antes de `npm test` (os testes leem `dist/`) e `npm run check` depois do build.
- Durante a implementação: commit local ok; **nunca `git push`/deploy sem autorização explícita do Yury** (regra dele). O push automático existe só dentro do card de automação do Mac, que ele autorizou.
- Segredos (chaves Groq/Cloudflare) ficam só no `.env.local` da máquina — nunca em commit, nunca no chat.

## Review Focus

1. **Modelo fora do contrato** (chave extra no wrapper, `dailyCard` vazando para dentro de `article`) → teste de `parseGenerationEnvelope`/`validateDailyCard` rejeitando chaves extras (Task 1/2).
2. **Frase do card com promessa proibida ou duplicada** ("garante o sono", cópia de frase recente) → testes de `validateDailyCard` com o regex de marca e `recentPhrases` (Task 1).
3. **Quebra das âncoras de patch do `src/index.html`** (o `content.mjs` substitui strings literais em `index.html`; trocar o bloco de citação errado silencia o grid de leituras) → passo de `npm run build && npm run check` na Task 4 (o check valida links internos e o grid).
4. **Fuso na automação** (rodar `date +%F` no Mac com fuso local ≠ SP gera a peça da véspera) → o prompt da Task 7 fixa data America/Sao_Paulo; teste de `pickDailyCard` na virada do dia (Task 1).
5. **Dia vazio / primeiro uso** (nenhum post publicado ainda) → o bloco cai no fallback estático atual e nunca emite copy de cobrança; testes do `dailyBlockHtml` (Task 4) cobrem fallback e banem `faltou|perdeu|atraso`.

---

### Task 1: Contrato do card do dia — validação e seleção puras

**Files:**
- Modify: `scripts/editorial-utils.mjs`
- Test: `tests/editorial.test.mjs`

**Interfaces:**
- Consumes: nada (primeira task).
- Produces (usado pelas Tasks 2, 4, 5, 6):
  - `DAILY_CARD_KEYS = ['phrase','ritual','experience']`
  - `EXPERIENCE_ROUTES = {'respiracao-4-7-8':'/respiracao/4-7-8/','respiracao-quadrada':'/respiracao/quadrada/','sons-chuva':'/sons/chuva/','sons-ruido-marrom':'/sons/ruido-marrom/','foco-50-minutos':'/foco/50-minutos/','guia':'/guia/'}`
  - `AFFILIATE_CATEGORIES = ['mascara','caderno','luminaria','nenhuma']` (e `AFFILIATE_QUERIES = {'mascara':'mascara de dormir','caderno':'caderno sem pauta','luminaria':'luminaria de mesa'}`)
  - `validateDailyCard(card, {recentPhrases=[]}) -> string[]` (lista de problemas; `[]` = ok)
  - `parseGenerationEnvelope(value) -> {article, dailyCard, affiliateCategory}` (lança `Error` com mensagem em pt-BR se o wrapper estiver fora do contrato)
  - `experienceRoute(experience) -> string` (rota a partir do enum; lança para valor desconhecido)
  - `affiliateSearchUrl(category) -> string | null` (`null` para `'nenhuma'`; senão `https://www.amazon.com.br/s?k=<query>&tag=abcinvestimen-20`)
  - `pickDailyCard(records, dateToday) -> {phrase, ritual, experience, affiliateCategory, date, slug, title, route} | null` (`records` = envelopes publicados; pega o **mais recente** com `dailyCard` e `publishedAt <= dateToday`; `dateToday` é string `YYYY-MM-DD`)

- [ ] **Step 1: Escrever os testes que falham** em `tests/editorial.test.mjs` (importar os novos símbolos de `../scripts/editorial-utils.mjs`):

```js
// validateDailyCard
assert.deepEqual(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}), []);
assert.ok(validateDailyCard({phrase:'x', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}).length, 'phrase curta deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'inventada'}).length, 'experience fora do enum deve falhar');
assert.ok(validateDailyCard({phrase:'Esta pausa garante o sono reparador.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}).length, 'promessa proibida deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8', experience:'respiracao-4-7-8'}, {recentPhrases:['uma frase longa o bastante para passar']}).length, 'frase duplicada deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8', extra:1}).length, 'chave extra deve falhar');
// parseGenerationEnvelope
const art = { slug:'a-slug', title:'Título com quinze caracteres', description:'x'.repeat(95), category:'Rituais', lead:'L', sections:[{heading:'H', paragraphs:['p'.repeat(50)]}], closing:'C', sourceIds:[], relatedExperience:'guide' };
assert.deepEqual(parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}, affiliateCategory:'nenhuma'}).affiliateCategory, 'nenhuma');
assert.throws(() => parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8', experience:'respiracao-4-7-8'}, affiliateCategory:'outro'}), /afiliad/i);
// maps
assert.equal(experienceRoute('respiracao-4-7-8'), '/respiracao/4-7-8/');
assert.equal(affiliateSearchUrl('caderno').includes('tag=abcinvestimen-20'), true);
assert.equal(affiliateSearchUrl('nenhuma'), null);
// pickDailyCard
const rec = (slug, publishedAt, card) => ({status:'published', publishedAt, article:{slug, title:'Título '+slug}, dailyCard:card});
const cardA = {phrase:'Frase A longa o bastante para passar.', ritual:'Ritual A', experience:'guia'};
assert.deepEqual(pickDailyCard([rec('antigo','2026-12-01',cardA)], '2026-12-14').slug, 'antigo', 'dia vazio usa a última pausa');
assert.equal(pickDailyCard([rec('futuro','2026-12-15',cardA)], '2026-12-14'), null, 'publicação futura não conta');
assert.equal(pickDailyCard([{status:'published', publishedAt:'2026-12-14', article:{slug:'sem-card', title:'x'}}], '2026-12-14'), null, 'registro sem dailyCard não conta');
assert.deepEqual(pickDailyCard([rec('novo','2026-12-13',cardA), rec('velho','2026-12-10',cardA)], '2026-12-14').slug, 'novo', 'pega o mais recente');
```

- [ ] **Step 2: Rodar os testes para confirmar a falha**

Run: `node tests/editorial.test.mjs`
Expected: FAIL com "is not defined" / "is not a function" (símbolos ainda não existem).

- [ ] **Step 3: Implementar em `scripts/editorial-utils.mjs`**

Funções puras conforme o bloco Interfaces. Regras exatas de `validateDailyCard`: chaves exatamente `DAILY_CARD_KEYS`; `phrase` 15–160 chars; `ritual` 5–120 chars; ambos texto puro (mesma checagem de `validateArticle`: sem `< >`, URL, crase de bloco, link markdown) e sem o regex de promessa proibida já existente; `experience` ∈ `Object.keys(EXPERIENCE_ROUTES)`; `phrase` não pode repetir `recentPhrases` (comparação sem acento/caixa, como o teste de `recentTitles`). `parseGenerationEnvelope` exige as 3 chaves do wrapper (`article`, `dailyCard`, `affiliateCategory`), roda `validateDailyCard` e valida `affiliateCategory` ∈ `AFFILIATE_CATEGORIES`; erros em português. `pickDailyCard` ignora registros sem `dailyCard` ou com `publishedAt > dateToday`, ordena por `publishedAt` desc e devolve o primeiro (com `date: publishedAt`, `route: '/blog/'+article.slug+'/'`).

- [ ] **Step 4: Rodar os testes para confirmar a passagem**

Run: `node tests/editorial.test.mjs`
Expected: PASS (exit 0).

- [ ] **Step 5: Commit**

```bash
git add scripts/editorial-utils.mjs tests/editorial.test.mjs
git commit -m "feat(editorial): daily card envelope contract and selection"
```

---

### Task 2: Pipeline gera e aprova o envelope completo

**Files:**
- Modify: `scripts/editorial.mjs` (funções `settings`, `prepare`, `generate`, `approve`)
- Modify: `content/prompts/editorial-system.md` (contrato de saída + novo ângulo)
- Test: `tests/editorial.test.mjs`

**Interfaces:**
- Consumes: `parseGenerationEnvelope`, `validateDailyCard`, `AFFILIATE_CATEGORIES` (Task 1).
- Produces:
  - Arquivo em `content/drafts/YYYY-MM-DD-<slug>.json` com `{status:'draft', date, createdAt, brief, article, dailyCard, affiliateCategory, review, routing, promptVersion}`
  - `content/posts/` (via `approve`) com os mesmos campos + `{status:'published', publishedAt, approvedBy, approvedAt}`
  - Env vars novas aceitas em `settings()`: `ACALMO_REVIEW_URL`, `ACALMO_REVIEW_KEY` (endpoint OpenAI-compatible alternativo só para o revisor; vazio = mesmo endpoint do redator)

- [ ] **Step 1: Escrever o teste que falha**

```js
const env = parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'guia'}, affiliateCategory:'mascara'});
assert.equal(env.dailyCard.experience, 'guia');
assert.ok(!('dailyCard' in env.article), 'article permanece com as 9 chaves');
```

(além disso, `assert.deepEqual(validateArticle(env.article), [])` deve continuar passando — o validador de artigo não muda.)

- [ ] **Step 2: Rodar para confirmar a falha** — `node tests/editorial.test.mjs` → FAIL.

- [ ] **Step 3: Alterar o contrato do prompt em `content/prompts/editorial-system.md`**

Na seção `# Contrato de saída`, o modelo passa a devolver um **wrapper** com 3 chaves: `article` (o objeto atual de 9 chaves, sem mudanças), `dailyCard` (`phrase`, `ritual`, `experience`) e `affiliateCategory`. Acrescentar as regras: a frase do card e o ritual são gerados junto com a leitura, no mesmo tema; `experience` é um dos 6 valores de `EXPERIENCE_ROUTES`; `affiliateCategory` é `mascara|caderno|luminaria|nenhuma`, usado somente quando a leitura naturalmente apoiar o item ("comprar é opcional"); `phrase` e `ritual` seguem os mesmos limites de voz (sem promessa de cura). Atualizar o `# Processo editorial` com o ângulo do spec: "ritual prático ancorado em problema real do período, com pitada de filosofia prática (estoicismo, minimalismo aplicados ao cotidiano — sem misticismo e sem promessa)".

- [ ] **Step 4: Alterar `scripts/editorial.mjs`**

- `settings()`: ler `ACALMO_REVIEW_URL`/`ACALMO_REVIEW_KEY` opcionais e incluir no retorno (`reviewUrl`, `reviewKey`; default `null`).
- `prepare()`: incluir no payload `recentPhrases` (frases dos `dailyCard` dos 35 registros recentes, mesma regra de `recentTitles`) e as regras do card (`rules.dailyCard`).
- `generate()`: após `parseJsonAnswer`, aplicar `parseGenerationEnvelope(generated.value)`; validar `dailyCard` com `validateDailyCard(..., {recentPhrases})`; passar `{article, dailyCard}` no payload do revisor; **se `review.approved` for `false`, rodar 1 passe de reparo com os `review.issues` e rever 1×** (se ainda não aprovar, salvar o rascunho assim mesmo — o `approve` bloqueia); salvar o envelope completo (`dailyCard` e `affiliateCategory` irmãos de `article`). A chamada do revisor usa config override `{url: reviewUrl || config.url, key: reviewKey || config.key}`.
- `approve()`: revalidar com `validateDailyCard` antes de gravar em `content/posts/` e copiar `dailyCard`/`affiliateCategory` para o registro publicado. A assinatura não muda (`approve(file, reviewer)`).

- [ ] **Step 5: Rodar os testes** — `node tests/editorial.test.mjs` → PASS.

- [ ] **Step 6: Verificação de integração (1 execução, sem retry)**

Com o `.env.local` de desenvolvimento apontando para o router local, rodar uma vez: `node scripts/editorial.mjs generate` e conferir que `content/drafts/*.json` tem `dailyCard` e `affiliateCategory` e que `article` segue com 9 chaves. Depois limpar o rascunho de teste (`git clean` dos drafts ou apagar o arquivo) — não commitar conteúdo gerado de teste. **Não repetir a chamada em loop** (custo de cota).

- [ ] **Step 7: Commit**

```bash
git add scripts/editorial.mjs content/prompts/editorial-system.md tests/editorial.test.mjs
git commit -m "feat(editorial): generate and approve daily card in the draft envelope"
```

---

### Task 3: Calendário sazonal — pautas datadas e seleção por camadas

**Files:**
- Modify: `scripts/editorial-utils.mjs` (nova função `pickBrief`)
- Modify: `scripts/editorial.mjs` (`prepare` usa `pickBrief`)
- Modify: `content/calendar.json` (lote dezembro/janeiro)
- Test: `tests/editorial.test.mjs`

**Interfaces:**
- Consumes: nada da Task 1/2.
- Produces:
  - `pickBrief(calendar, {date, usedIds}) -> brief` — camadas, da mais forte para a mais fraca: (a) `dates` contém a data `YYYY-MM-DD`; (b) janela `season` `{start:'MM-DD', end:'MM-DD'}` contém o dia (com wrap de virada de ano) e o `weekdays` da pauta, se existir, contém o dia da semana ISO (1=seg..7=dom); (c) `weekdays` contém o dia da semana; (d) evergreen (sem `dates`/`season`/`weekdays`). Desempate determinístico `epochDay % candidatos.length`. Pautas com `id` em `usedIds` saem antes de tudo; se tudo estiver usado, o mesmo processo roda sobre o calendário inteiro.
  - Campos novos opcionais em pauta de `content/calendar.json`: `dates: string[]`, `season: {start, end}`, `weekdays: number[]`.

- [ ] **Step 1: Escrever os testes que falham** (funções puras, sem I/O):

```js
const cal = [
  {id:'natal', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], season:{start:'12-01', end:'12-31'}},
  {id:'virada', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], dates:['2026-12-31']},
  {id:'segunda', topic:'t', angle:'a', category:'Foco', relatedExperience:'focus', sourceIds:[], weekdays:[1]},
  {id:'evergreen', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[]},
];
assert.equal(pickBrief(cal, {date:'2026-12-31', usedIds:new Set()}).id, 'virada', 'data exata vence tudo');
assert.equal(pickBrief(cal, {date:'2026-12-15', usedIds:new Set()}).id, 'natal', 'janela sazonal vence evergreen');
assert.equal(pickBrief(cal, {date:'2026-12-14', usedIds:new Set()}).id, 'segunda', '2026-12-14 é segunda: tema de dia da semana vence evergreen');
assert.equal(pickBrief(cal, {date:'2026-12-16', usedIds:new Set()}).id, 'evergreen', 'resto cai no evergreen');
assert.equal(pickBrief(cal, {date:'2026-12-31', usedIds:new Set(['virada'])}).id, 'natal', 'usadas são puladas');
const wrap = [{id:'reveillon', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], season:{start:'12-20', end:'01-05'}}];
assert.equal(pickBrief(wrap, {date:'2026-01-02', usedIds:new Set()}).id, 'reveillon', 'janela com wrap de virada de ano');
assert.equal(pickBrief(wrap, {date:'2026-01-06', usedIds:new Set()}).id, 'reveillon', 'fora da janela, única pauta disponível ainda assim é escolhida');
```

- [ ] **Step 2: Rodar para confirmar a falha** — `node tests/editorial.test.mjs` → FAIL.

- [ ] **Step 3: Implementar `pickBrief` em `scripts/editorial-utils.mjs` e trocar a seleção em `prepare()`**

`prepare()` deixa de fazer o `choices[day%...]` inline e passa a chamar `pickBrief(calendar, {date, usedIds})` (mesmo cálculo de `used`/`day` atual). `pickBrief` valida `date` como `YYYY-MM-DD`.

- [ ] **Step 4: Escrever o lote de pautas em `content/calendar.json`**

Seguir o formato existente (`id, topic, angle, category, relatedExperience, sourceIds`) + campos novos. Mínimo: 8 pautas de dezembro (compras de Natal sem perder a calma; o que não foi feito este ano pode esperar; festa com gente demais; lista do que não foi feito; virada do ano; presentes que não são coisas; luz e barulho das festas; dezembro sem pressa de resolver a vida) com `season`/`dates` adequados, e 4 de janeiro (recomeçar sem promessa de vida nova; rotina de volta ao trabalho; janeiro é só um mês; ajustar o sono sem culpa) com `season: {start:'01-01', end:'01-31'}`. Temas de dia da semana: 2 pautas `weekdays:[1]` (recomeçar) e 2 `weekdays:[5]` (desligar). `sourceIds: []` em todas (as regras de evidência continuam valendo quando houver fonte). `angle` em português, no estilo das existentes, com o enquadramento do spec: ritual prático + problema real do período + filosofia prática.

- [ ] **Step 5: Rodar os testes** — `node tests/editorial.test.mjs` → PASS. Conferir JSON válido: `node -e "JSON.parse(require('fs').readFileSync('content/calendar.json'))"`.

- [ ] **Step 6: Commit**

```bash
git add scripts/editorial-utils.mjs scripts/editorial.mjs content/calendar.json tests/editorial.test.mjs
git commit -m "feat(content): seasonal calendar with dated and weekday briefs"
```

---

### Task 4: Bloco "Hoje no Acalmo" na home + imagem 1080×1350

**Files:**
- Modify: `scripts/editorial-utils.mjs` (`dailyBlockHtml`)
- Modify: `scripts/content.mjs` (seleção do card + patch do `src/index.html`)
- Modify: `src/index.html` (marcar a âncora do bloco; remover a seção de citação quando houver card)
- Modify: `src/assets/app.js` (frase vinda do servidor; `quoteImage` 1080×1350)
- Test: `tests/editorial.test.mjs`, `tests/core.test.mjs`

**Interfaces:**
- Consumes: `pickDailyCard`, `experienceRoute`, `affiliateSearchUrl` (Task 1).
- Produces:
  - `dailyBlockHtml(card, {dateLabel}) -> string` — `card` é o retorno de `pickDailyCard` (ou `null` para fallback). Bloco com: kicker "Hoje no Acalmo", `<blockquote id="daily-quote">` com `phrase`, linha de `ritual`, botão/link primário "Abrir o ritual" para `experienceRoute(card.experience)`, link "Leitura do dia: <title>" para `card.route`, assinatura "acalmo.", ações `#quote-share` (Compartilhar), `#quote-image` (Salvar imagem), `#quote-save` (Guardar frase), data visível (`dateLabel`), e a linha fixa de convite **"Volte amanhã pela pausa de amanhã."** Com `card === null`, devolve o fallback atual (frase estática "Você pode ir com calma e ainda assim seguir em frente." + ações sem ritual/data/convite de leitura).
  - Constante exportada `CARD_IMAGE = {width: 1080, height: 1350}` em `src/assets/core.js` (usada pelo canvas).

- [ ] **Step 1: Escrever os testes que falham**

```js
const html = dailyBlockHtml({phrase:'Frase longa o bastante para o bloco.', ritual:'4-7-8 · 3 ciclos + Chuva mansa a 30%', experience:'respiracao-4-7-8', affiliateCategory:'nenhuma', date:'2026-12-14', slug:'a', title:'Leitura do dia', route:'/blog/a/'}, {dateLabel:'14 de dezembro'});
assert.ok(html.includes('Frase longa o bastante para o bloco.'));
assert.ok(html.includes('/respiracao/4-7-8/'));
assert.ok(html.includes('/blog/a/'));
assert.ok(html.includes('Volte amanhã pela pausa de amanhã.'));
assert.ok(html.includes('14 de dezembro'));
assert.equal(/faltou|perdeu|atraso/i.test(html), false, 'nunca copy de cobrança');
assert.ok(dailyBlockHtml(null, {dateLabel:''}).includes('Você pode ir com calma'), 'fallback mantém a frase atual');
```

Em `tests/core.test.mjs`: `assert.deepEqual(CARD_IMAGE, {width:1080, height:1350});`

- [ ] **Step 2: Rodar para confirmar a falha** — `node tests/editorial.test.mjs` → FAIL.

- [ ] **Step 3: Implementar `dailyBlockHtml` em `scripts/editorial-utils.mjs`**

HTML no estilo dos blocos já gerados (classes `quote-section`, `quote-actions`, `text-button`, `save-button`, `inline-status`, `section-kicker`, `quote-signature`) para herdar o CSS existente. Os IDs `daily-quote`, `quote-share`, `quote-image`, `quote-save`, `quote-status` são preservados (o `app.js` já os liga).

- [ ] **Step 4: Fazer o patch em `scripts/content.mjs`**

Depois de carregar `content/posts/`, chamar `pickDailyCard(records, dateToday)`; se houver card, substituir a linha literal da `<section class="quote-section"...` de `src/index.html` pelo `dailyBlockHtml`; se não, deixar o HTML atual intacto. **Não tocar nas âncoras de `reading-title`/`reading-grid` (linhas ~122-123).** O `dateLabel` usa o mesmo `Intl 'pt-BR' long, America/Sao_Paulo` já existente (`content.mjs:61`).

- [ ] **Step 5: Ajustar `src/assets/app.js` e `src/assets/core.js`**

- `core.js`: exportar `CARD_IMAGE = {width:1080, height:1350}`.
- `app.js`: quando o bloco veio do servidor (marcar `data-server="true"` na section gerada), **não** sobrescrever `#daily-quote` com `dailyQuote()`; a frase salva/compartilhada vem do DOM. `quoteImage()` desenha em `CARD_IMAGE.width × CARD_IMAGE.height` com: frase, ritual (se presente no `data-ritual` da section), marca "acalmo." e "acalmo.com.br" (mesma paleta cream/forest atual do canvas).

- [ ] **Step 6: Rodar build + testes + check**

Run: `npm run build && npm test && npm run check`
Expected: tudo PASS. Conferir que o grid de leituras da home continua com 3 itens (o check valida links internos — é ele que pega âncora quebrada).

- [ ] **Step 7: Commit**

```bash
git add scripts/editorial-utils.mjs scripts/content.mjs src/index.html src/assets/app.js src/assets/core.js tests/editorial.test.mjs tests/core.test.mjs
git commit -m "feat(home): Hoje no Acalmo block with 1080x1350 share image"
```

---

### Task 5: Página `/hoje/` + navegação

**Files:**
- Modify: `scripts/content.mjs` (entry `/hoje/` + links de menu)
- Modify: `src/index.html` (nav do header e do menu-dialog)
- Modify: `scripts/cards.mjs` (grupo `hoje` para o card OG)

**Interfaces:**
- Consumes: `pickDailyCard` (Task 1), `dailyBlockHtml` (Task 4).
- Produces: rota `/hoje/` gerada como `type:'website'` (WebPage JSON-LD, sem feed), com o mesmo bloco do dia + link da leitura; presente no sitemap e no menu.

- [ ] **Step 1: Implementar o entry em `scripts/content.mjs`**

Após o loop dos posts e o `pickDailyCard`, fazer `entries.push({route:'/hoje/', title:'Hoje no Acalmo', description:'A pausa de hoje no Acalmo: uma frase, um ritual de um minuto e a leitura do dia.', type:'website', publishedAt: <date do card ou data fixa atual>, content: <dailyBlockHtml + link da leitura>})`. Comentar explicitamente: `type:'website'` de propósito (URL permanente com conteúdo do dia; quem se acumula para busca são os `/blog/<slug>/`). Adicionar `/hoje/` aos menus (`menuDialog()` de `content.mjs:16` e o header/menu de `src/index.html`).

- [ ] **Step 2: Adicionar o grupo `hoje` em `scripts/cards.mjs`**

`groups = ['sons','respiracao','foco','leituras','hoje']` + um `cardDocument` 1080×1350 para `hoje` lendo o bloco da página construída (mesmo princípio de "copy read back from built pages"). `shoot.mjs` deve aceitar `process.env.CHROME` como caminho do Chrome (hoje é caminho fixo Windows). **Decisão registrada:** `og-hoje.jpg` é gerado offline (Chrome local) quando existir; sem Chrome, `resolveShareImage` cai em `og-cover.jpg` (comportamento já aceito pelo `check.mjs` para `/blog/`). O mecanismo de espalhamento é o PNG 1080×1350 do botão Salvar imagem (Task 4), que sempre reflete o card atual.

- [ ] **Step 3: Verificar**

Run: `npm run build && npm test && npm run check`
Expected: PASS; `dist/hoje/index.html` existe; `grep -c hoje dist/sitemap.xml` ≥ 1.

- [ ] **Step 4: Commit**

```bash
git add scripts/content.mjs scripts/cards.mjs scripts/shoot.mjs src/index.html
git commit -m "feat(site): /hoje/ daily page with nav and og card group"
```

---

### Task 6: Sugestão de afiliado na leitura

**Files:**
- Modify: `scripts/editorial-utils.mjs` (`renderArticle`)
- Modify: `scripts/content.mjs` (chamada de `renderArticle`)
- Test: `tests/editorial.test.mjs`

**Interfaces:**
- Consumes: `affiliateSearchUrl`, `AFFILIATE_CATEGORIES` (Task 1).
- Produces: `renderArticle(article, sourceRegistry, {affiliateCategory}) -> string`; quando `affiliateCategory !== 'nenhuma'`, o rodapé do artigo ganha um callout com link `affiliateSearchUrl(category)` (`rel="sponsored noopener noreferrer"`) e o aviso já usado no site: "Os links são afiliados; não apresentamos esses itens como produtos testados por nós."

- [ ] **Step 1: Escrever o teste que falha**

```js
const html = renderArticle(art, {}, {affiliateCategory:'mascara'});
assert.ok(html.includes('tag=abcinvestimen-20'));
assert.ok(html.includes('não apresentamos esses itens como produtos testados por nós'));
assert.equal(renderArticle(art, {}, {affiliateCategory:'nenhuma'}).includes('amazon.com.br'), false);
```

- [ ] **Step 2: Rodar para confirmar a falha** — `node tests/editorial.test.mjs` → FAIL.

- [ ] **Step 3: Implementar** — assinatura nova com default `{affiliateCategory:'nenhuma'}` (compatível com chamadas existentes); callout só quando couber; texto do callout em pt-BR, tom "comprar é opcional".

- [ ] **Step 4: Rodar build + testes + check** — `npm run build && npm test && npm run check` → PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/editorial-utils.mjs scripts/content.mjs tests/editorial.test.mjs
git commit -m "feat(content): optional affiliate callout from draft envelope"
```

---

### Task 7: Documento do processo + prompt da automação

**Files:**
- Modify: `docs/editorial.md` (override do passo 5)
- Create: `docs/automations/acalmo-hoje-prompt.md` (prompt do card do Qoder)
- Modify: `package.json` (script `editorial:approve`)
- Modify: `.gitignore` (se `.env.local` não estiver listado)

**Interfaces:**
- Consumes: os comandos finais das Tasks 2–6.
- Produces: o prompt pronto para colar no painel de Automations do Qoder no macservidor.

- [ ] **Step 1: Atualizar `docs/editorial.md`**

Após o passo 5, acrescentar (decisão do dono, 2026-12-13): a aprovação humana foi **retirada do caminho crítico por decisão do Yury** para a publicação diária; os portões passam a ser validação por código + parecer do revisor IA. A frase do passo original ("O parecer do modelo é uma ajuda, não essa aprovação") vale para revisões avulsas, mas a rotina diária publica sozinha quando os dois portões passam. Manter a regra de `docs/editorial.md:7` ("o dia pode terminar sem um novo artigo") como está.

- [ ] **Step 2: Escrever `docs/automations/acalmo-hoje-prompt.md`**

Documento em pt-BR contendo o prompt do card, com exatamente estes pontos (é o texto que o Yury cola no Qoder de lá):
- Agendamento: `05 0 * * *` fuso `America/Sao_Paulo` (00:05 de Brasília).
- Sequência: **primeiro `git pull`** no clone do `Site-acalmo`; calcular a data do dia com `America/Sao_Paulo` (nunca `date` do sistema sem fuso); `node scripts/editorial.mjs generate <data>`; `node scripts/editorial.mjs approve content/drafts/<arquivo> --reviewer "revisão automática acalmo"`; `npm run build && npm test && npm run check`; `git add content/posts content/drafts && git commit && git push`.
- Comportamento em falha: qualquer erro (cota do Groq/Cloudflare esgotada, validador bloqueando, revisor não aprovando) = **parar sem publicar** e registrar o motivo no log da execução; nunca contornar validação; nunca chamada paga; nunca apagar posts existentes.
- O que vive fora do repo: `.env.local` no clone do Mac com `ACALMO_ROUTER_URL`/`ACALMO_ROUTER_MODEL`/`ACALMO_ROUTER_KEY` (Groq) e `ACALMO_REVIEW_URL`/`ACALMO_REVIEW_KEY`/`ACALMO_REVIEW_MODEL` (Cloudflare Workers AI) — o Yury cola as chaves uma vez; nunca no chat nem no git.
- Best-effort opcional: se existir Chrome no Mac, `CHROME=<caminho> node scripts/cards.mjs` para regenerar `og-hoje.jpg`; se falhar, seguir em frente.

- [ ] **Step 3: `package.json` + `.gitignore`**

Adicionar `"editorial:approve": "node scripts/editorial.mjs approve"` em `scripts`. Confirmar que `.env.local` está no `.gitignore` (adicionar se não estiver).

- [ ] **Step 4: Verificação final**

Run: `npm run build && npm test && npm run check` → PASS. `node scripts/editorial.mjs approve` sem argumentos → erro claro pedindo arquivo e `--reviewer`. Conferir `git status` limpo de segredos.

- [ ] **Step 5: Commit**

```bash
git add docs/editorial.md docs/automations/acalmo-hoje-prompt.md package.json .gitignore
git commit -m "docs: automation prompt and full-auto editorial process"
```
