# Design — "Acalmo Hoje": coisa nova todo dia

Data: 2026-12-13
Status: aprovado pelo Yury (2026-12-13)

## Intenção (o porquê)

Hoje o acalmo.com.br é uma ferramenta de **uma** visita: alguém cai, usa a respiração ou os sons, e nada faz a pessoa voltar amanhã. Também há quase nada para o Google indexar (3 leituras). O objetivo é dar um motivo diário de voltar — "algo novo todo dia" — que simultaneamente:

1. crie rotina de visita (a pessoa sabe que amanhã tem algo novo para ela);
2. se espalhe sozinho (imagem do dia compartilhável em status/stories);
3. se acumule em conteúdo buscável (cada dia vira página permanente);
4. transforme rotina em receita (sugestão de afiliado temática quando couber).

## Metas

1. Todo dia (fuso America/Sao_Paulo) o site oferece algo novo:
   - **Pausa do dia**: frase + ritual de 1 minuto (padrão de respiração + sugestão de som), com imagem de compartilhamento pronta.
   - **Leitura do dia**: 450–750 palavras no contrato editorial existente, no novo ângulo abaixo.
2. O ângulo editorial da leitura do dia: **ritual prático ancorado em problema real do período**, com pitada de filosofia prática (estoicismo, minimalismo etc., aplicados ao cotidiano — sem misticismo e sem promessa). Exemplos de dezembro: "compras de Natal sem perder a calma", "o que não foi feito este ano pode esperar", "festa com gente demais". Ritmo de calendário: **tema do dia da semana + janela sazonal + rotação evergreen** (segunda = recomeçar, sexta = desligar, dezembro = fim de ano...).
3. As peças diárias se acumulam como páginas permanentes no padrão `/leituras/` existente (indexáveis, com JSON-LD e relacionadas).
4. Automação de ponta a ponta reusando o pipeline existente: pauta → redação → validação → revisor → **publicação automática** → build → deploy. Sem trabalho diário e sem aprovação humana no meio (pedido do Yury: "publique sem mim mesmo").
5. Receita: no máximo uma sugestão de afiliado temática por leitura, no tom "comprar é opcional" que a marca já usa.

## Não-metas

- Sem cadastro, e-mail, notificações nem sequência/streak — a página `/sobre/` promete "sem pontuação, sequência obrigatória de dias ou notificações para cobrar presença"; quebrar isso mata a marca.
- Sem produto pago e sem AdSense nesta fase (o `/sobre/` declara "nesta versão, não há anúncios AdSense nem produto pago em venda"). Revisar isso só quando houver tráfego.
- Sem promessas de cura, sono ou controle de ansiedade (limites já declarados no site).
- Não é portal de notícia: nada de conteúdo que morre em dois dias, nada de republish.

## Anti-metas

- Publicar sem passar pelas verificações do processo editorial do repositório.
- Virar cobrança: nunca "você perdeu 3 dias" nem alerta de atraso.
- Preencher meta de 365 dias com conteúdo fraco — melhor um dia sem publicação do que um texto ruim (regra já escrita em `docs/editorial.md`).

## Restrições

- Site estático: `github.com/yuryfigueiredo/Site-acalmo`, deploy Vercel por push.
- O motor editorial **já existe** e é a base: `content/calendar.json` (pautas), `content/prompts/editorial-system.md` + `review-system.md`, `scripts/editorial.mjs` (prepare/generate/approve), validação por código, aprovação humana obrigatória (`docs/editorial.md` fluxo 5). Reaproveitar, não recriar.
- A geração usa um endpoint OpenAI-compatible configurado em `.env.local` (`ACALMO_ROUTER_URL`); hoje é o 9router local em `127.0.0.1:20128`, só no PC — o Mac não enxerga. A automação roda no **macservidor** (Linux Mint 22.3, Qoder v0.6.8 aberto 24/7) e chama as APIs dos provedores direto (ver abordagens).
- A marca declara origem honesta do conteúdo (frases e guias são editoriais próprios; paisagens sonoras são sintetizadas). Manter.
- Timezone de "o dia": `America/Sao_Paulo` (o pipeline já usa).

## Abordagens

### Produto (decidido na conversa)

1. **"Acalmo Hoje" — card diário + leitura do dia. Escolhido.** Motivo: é a única das três que faz os dois papéis de uma vez — dá motivo de voltar amanhã e se espalha/compila. O card aproveita o que a home já tem ("Uma frase para hoje", com Compartilhar/Salvar imagem) e amplia para ritual + dia.
2. **Roteiro de 7 dias (rotina guiada).** Retém, não adquire; fica para depois, como camada em cima do #1, e prepara o terreno para o programa pago futuro.
3. **Coisa nova de verdade todo dia (novo som/leitura/experiência). Descartado.** Custo editorial diário insustentável e arranha o padrão de qualidade.

### Onde a automação roda e qual IA escreve (minha escolha)

- **Automação no macservidor, dentro do Qoder de lá. Escolhido (pedido do Yury).** Não é GitHub Actions nem VPS. O Mac (Linux Mint 22.3) fica ligado 24/7 (uptime medido hoje: 4 dias), o Qoder v0.6.8 roda aberto lá, e é a mesma casa das automações que já funcionam — medi agora: "Radar do luxo" 5×/dia, "Publicação do Guia do investidor" 02:00, "Homeworld Press" 12h/20h, todas com `bypassPermissions`, última rodada `completed`, zero erros consecutivos.
- **Como o card nasce: criado por lá, na hora de ativar.** A preparação (código, pautas, validador, chaves no Mac) acontece antes; quando estiver tudo pronto, o card é criado **por lá**, no painel de Automations do Qoder do Mac, e o meu entregável é o **prompt pronto** para colar nele (deixo também como arquivo na pasta do projeto do Mac — padrão que já usamos para ações dentro do app de lá).
- **O que o prompt manda fazer:** `git pull` no clone do repo → pega a pauta do dia → `editorial:generate` (redator Groq + revisor Cloudflare pelo `.env.local`) → validação por código → se falhar, corrige e revalida → **publicação automática** → `git commit` + `git push` → Vercel publica sozinho (push = deploy, já é o fluxo de hoje). É o padrão do "Radar do luxo" (escreve → commit → push) — só troca o repositório. **O `git pull` primeiro não é detalhe:** sem ele a cópia do Mac envelhece e o job se auto-bloqueia (já vi acontecendo lá).
- **Chamadas direto às APIs dos provedores**, sem passar pelo 9router (que vive no PC em loopback e o Mac não enxerga). O `scripts/editorial.mjs` já aceita qualquer endpoint OpenAI-compatible via `ACALMO_ROUTER_URL` — é troca de URL + chave, não de código.
- **Provedores: Groq (redação) e Cloudflare Workers AI (revisor), ambos no tier grátis.** Variam por provedor (regra dele de fallback), já existem nas conexões do 9router dele, e nos testes medidos dele o Groq escreveu o JSON mais limpo (gpt-oss-120b, com `reasoning_effort: "low"`). **Nenhuma chamada paga**: esgotou a cota, o dia fica sem publicação (a anti-meta já cobre). Cloudflare: 10.000 neurons/dia por conta; uma peça custa ~155–600 neurons.
- **Horários** (America/Sao_Paulo, UTC-3 fixo, sem horário de verão): o card dispara **00:05 todo dia** e publica o "hoje" na mesma rodada (sem fila de 7 dias — sem aprovação humana, não há por que pré-gerar). O "hoje" vira quando o deploy terminar (~00:07–00:10), não às 00:00 em ponto. A seleção da pausa e da leitura acontece **no build** (o `today()` do pipeline já é America/Sao_Paulo) — sem lógica de data no navegador.
- **O que morre em cada cenário:** o card roda dentro do app do Qoder do Mac — Mac desligado, app fechado ou deslogado = aquele dia não publica. O site mostra a última pausa com a data visível (o fallback já cobre), sem aviso de atraso. Mesmo contrato das automações que já vivem lá. **Risco aceito pelo Yury (2026-12-13):** "o mac é servidor, se ele desligar é porque tivemos problemas" — não é cenário de projeto.
- **Segredos**: chaves das APIs ficam no `.env.local` do clone do repo dentro do Mac (mesmo padrão do `.env` do portão de foto que já vive lá). Nunca no chat, nunca no git.
- Descartados: GitHub Actions (o Yury quer a automação no macservidor), VPS (RAM 952 MB e firewall de duas camadas), PC agendado (precisa estar ligado), tunnel para o 9router (frágil e expõe o PC).

### Como fica sem aprovação humana (pedido do Yury: "publique sem mim mesmo")

O `docs/editorial.md` exige aprovação humana e o Yury **removeu esse passo de propósito** (decisão dele, 2026-12-13). O que segura a qualidade agora, na ordem:

1. **Validação por código** — o contrato do artigo (450–750 palavras, 3–5 seções, sem URL/HTML) é checado por código; não passou, não publica.
2. **Revisor IA independente** — segundo modelo relê com o `review-system.md`; se aprovar com ressalvas, o pipeline de reparo já existente roda 1× antes de publicar.
3. **Limites da marca embutidos no prompt** — sem promessa de cura, sem misticismo, tom "comprar é opcional".
4. **Dia sem peça válida: não publica** — a anti-meta continua ("melhor um dia sem publicação do que um texto ruim"); o site mostra a última pausa com a data visível.

O que se perde com isso (dito de forma honesta): ninguém lê o texto antes de ir ao ar. Um texto ruim que passe nos dois portões acima pode ficar no ar algumas horas até o Yury ver. Ele pode apagar qualquer dia pelo comando existente de despublicar, e o histórico de aprovação vira automático (revisor nomeia, não o Yury).

## O design

- **Pausa do dia** — bloco "Hoje no Acalmo" logo abaixo da hero (a água reativa continua a primeira tela, como já foi pedido) e página própria `/hoje/`:
  - frase do dia + ritual sugerido (ex.: "4-7-8 · 3 ciclos + Chuva mansa a 30%") com botão que abre a experiência correspondente já configurada;
  - **a frase + o ritual vêm gerados junto com o rascunho da leitura**, tematicamente ligados ao problema do dia — banco fixo não saberia que dia 14 é o auge das compras de Natal. Passam pela mesma aprovação humana: o Yury aprova ou ajusta item a item;
  - botão "Salvar imagem": card 1080×1350 (stories/status) com frase, ritual, marca e `acalmo.com.br` — é o que se espalha;
  - absorve a "Uma frase para hoje" atual (mantém Guardar frase/Compartilhar);
  - "volte amanhã pela pausa de amanhã" como convite, nunca cobrança.
- **Leitura do dia** — geração diária pelo pipeline com o novo ângulo (ritual prático + problema real do período + filosofia prática). Contrato do artigo continua o mesmo; o card do dia (frase + ritual) entra no envelope do rascunho como objeto separado, sem poluir o objeto `article` (regra do `docs/editorial.md`).
- **Calendário sazonal** — estender `content/calendar.json`: campo de janela sazonal/tema de dia da semana nas pautas + pautas datadas. Dezembro entra pronto: compras de Natal, fim de ano, festas, lista do que não foi feito. Rotação evergreen cobre o resto do ano.
- **Imagem do dia** — gerar no build a partir do card (o `share-image.mjs` já define que página tem qual cartão; adicionar o do dia).
- **Afiliado** — quando a leitura naturalmente apoiar um item, o modelo propõe uma categoria dentro de um enum fechado (máscara, caderno, luminária, nenhuma) no envelope do rascunho; o renderizador mapeia para os links de busca da Amazon já existentes (`tag=abcinvestimen-20`). O Yury veta na aprovação semanal. Sem catálogo de ASINs — o aviso "não testados por nós" continua verdadeiro.
- **Dia sem conteúdo aprovado** — o bloco e o `/hoje/` mostram a última pausa aprovada, com a data visível, sem aviso de atraso (nunca "faltou ontem"). Pausa e leitura são atômicas: ou entram juntas, ou não entram.
- **O que mede sucesso** — páginas do dia indexadas, imagem compartilhada, e receita de afiliado. Sem analytics novo nesta fase.

## O que fica para quem constrói

- Tudo que o card vai mandar fazer, pronto e testado à mão antes: pipeline rodando (`editorial:generate` com chaves Groq/Cloudflare no `.env.local` do Mac), publicação automática sem passo humano, `git push` → Vercel.
- **O prompt do card** (entregável meu, escrito para colar no painel de Automations do Qoder do Mac: git pull → pega pauta do dia → gera → valida → publica → commit+push; sem aprovação humana).
- Extensão do validador para o envelope do card do dia e para a janela sazonal.
- Lote inicial de pautas sazonais (dezembro/janeiro primeiro) e do banco de frases/rituais do card.
- Geração concreta da imagem 1080×1350 no build.

## Decisões que tomei (para o Yury conferir)

1. **Publicação 100% automática, sem aprovação humana** — pedido do Yury ("publique sem mim mesmo"). Os portões de qualidade são validação por código + revisor IA + limites da marca; se não passar, o dia não publica. O `docs/editorial.md` passo 5 (aprovação humana) fica **sobrescrito por decisão do dono** e precisa de uma linha atualizada nele quando isto for implementado.
2. Automação no **macservidor (Qoder de lá)** como card no painel de Automations, criado por lá quando a preparação terminar — o Yury cria/cola, eu entrego o **prompt pronto**. Agendamento 00:05 de Brasília; IA = **Groq (redação) + Cloudflare Workers AI (revisor), só tier grátis**, chaves no `.env.local` do Mac. Nenhuma chamada paga sem autorização explícita dele.
3. **Sem AdSense agora** (o `/sobre/` declara); afiliado é a receita desta fase.
4. O dia vira **à meia-noite de Brasília** — o job das 00:05 gera e publica o "hoje" de uma vez (pausa e leitura juntas), selecionadas pelo `today()` do pipeline (America/Sao_Paulo). Sem lógica de data no navegador.
5. Frase + ritual do card são **gerados junto com o rascunho**, tematicamente ligados ao problema do dia — banco fixo não saberia que dia 14 é o auge das compras de Natal. Passam pelos mesmos portões automáticos (validação + revisor).
6. Bloco "Hoje no Acalmo" **abaixo da hero**, não por cima da água reativa (que já foi pedida como destaque da primeira tela).
7. Dia sem aprovação: mostra a **última pausa aprovada**, sem aviso de atraso; pausa e leitura entram juntas ou não entram.
8. Afiliado: modelo propõe categoria de um enum fechado; renderizador usa os links de busca da Amazon existentes. Sem catálogo de produtos.
9. Roteiro de 7 dias fica para uma segunda fase.
