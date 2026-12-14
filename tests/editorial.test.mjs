import assert from 'node:assert/strict';
import {parseJsonAnswer,validateArticle,validateReview,renderArticle,countWords,validateDailyCard,parseGenerationEnvelope,experienceRoute,affiliateSearchUrl,pickDailyCard,buildDraftEnvelope,pickBrief,dailyBlockHtml} from '../scripts/editorial-utils.mjs';
const paragraph='Escolha uma tarefa pequena para este momento e deixe o restante anotado. Você pode fechar uma janela que não usa, apoiar as mãos e observar o espaço ao redor. Quando quiser continuar, retome uma ação concreta sem exigir que a pausa tenha mudado tudo. Um intervalo simples também pode caber numa sala compartilhada e ser interrompido quando outra pessoa precisar de você.';
const article={slug:'um-intervalo-possivel',title:'Um intervalo que cabe entre tarefas',description:'Uma proposta simples para marcar a transição entre atividades e escolher o próximo passo sem transformar uma pausa em outra obrigação.',category:'Rotina',lead:paragraph,sections:[{heading:'Comece com o que existe',paragraphs:[paragraph,paragraph]},{heading:'Deixe espaço para mudar',paragraphs:[paragraph,paragraph]},{heading:'Retome uma coisa pequena',paragraphs:[paragraph,paragraph]}],closing:paragraph,sourceIds:[],relatedExperience:'guide'};
assert.ok(countWords([article.lead,...article.sections.flatMap(s=>s.paragraphs),article.closing].join(' '))>=450);
assert.deepEqual(validateArticle(article),[]);
assert.deepEqual(parseJsonAnswer('```json\n'+JSON.stringify(article)+'\n```'),article);
assert.throws(()=>parseJsonAnswer('Texto fora do JSON '+JSON.stringify(article)),/JSON válido/);
assert.ok(validateArticle({...article,sections:[null]}).length,'Malformed fallback must fail without crashing');
assert.ok(validateArticle({...article,lead:'<script>alert(1)</script>'+paragraph}).length,'Model HTML must be rejected');
assert.ok(validateArticle({...article,sourceIds:['inventada']}).length,'Invented citations must be rejected');
assert.ok(validateArticle({...article,title:article.title},{recentTitles:[article.title]}).length,'Duplicate titles must be rejected');
assert.equal(validateReview({approved:true,issues:['Fonte insuficiente'],strengths:[]}),false);
assert.equal(validateReview({approved:true,issues:[],strengths:[],publishNow:true}),false);
assert.equal(validateReview({approved:true,issues:[],strengths:['Exemplo concreto']}),true);
assert.ok(!renderArticle({...article,title:'<script>'},[]).includes('<script>'));
assert.ok(renderArticle(article,[]).includes('Ler o guia gratuito'));
// Card do dia: contrato do envelope
assert.deepEqual(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}), []);
assert.ok(validateDailyCard({phrase:'x', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}).length, 'phrase curta deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'inventada'}).length, 'experience fora do enum deve falhar');
assert.ok(validateDailyCard({phrase:'Esta pausa garante o sono reparador.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}).length, 'promessa proibida deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8', experience:'respiracao-4-7-8'}, {recentPhrases:['uma frase longa o bastante para passar']}).length, 'frase duplicada deve falhar');
assert.ok(validateDailyCard({phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8', extra:1}).length, 'chave extra deve falhar');
const art = { slug:'a-slug', title:'Título com quinze caracteres', description:'x'.repeat(95), category:'Rituais', lead:'L', sections:[{heading:'H', paragraphs:['p'.repeat(50)]}], closing:'C', sourceIds:[], relatedExperience:'guide' };
assert.deepEqual(parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'respiracao-4-7-8'}, affiliateCategory:'nenhuma'}).affiliateCategory, 'nenhuma');
assert.throws(() => parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8', experience:'respiracao-4-7-8'}, affiliateCategory:'outro'}), /afiliad/i);
assert.equal(experienceRoute('respiracao-4-7-8'), '/respiracao/4-7-8/');
assert.equal(affiliateSearchUrl('caderno').includes('tag=abcinvestimen-20'), true);
assert.equal(affiliateSearchUrl('nenhuma'), null);
// Callout de afiliado: só quando a categoria pede, com o aviso padrão do site.
const affHtml = renderArticle(art, {}, {affiliateCategory:'mascara'});
assert.ok(affHtml.includes('tag=abcinvestimen-20'));
assert.ok(affHtml.includes('não apresentamos esses itens como produtos testados por nós'));
assert.ok(affHtml.includes('rel="sponsored noopener noreferrer"'));
assert.equal(renderArticle(art, {}, {affiliateCategory:'nenhuma'}).includes('amazon.com.br'), false);
assert.equal(renderArticle(art, []).includes('amazon.com.br'), false, 'sem terceiro argumento não há callout');
const rec = (slug, publishedAt, card) => ({status:'published', publishedAt, article:{slug, title:'Título '+slug}, dailyCard:card});
const cardA = {phrase:'Frase A longa o bastante para passar.', ritual:'Ritual A', experience:'guia'};
assert.deepEqual(pickDailyCard([rec('antigo','2026-12-01',cardA)], '2026-12-14').slug, 'antigo', 'dia vazio usa a última pausa');
assert.equal(pickDailyCard([rec('futuro','2026-12-15',cardA)], '2026-12-14'), null, 'publicação futura não conta');
assert.equal(pickDailyCard([{status:'published', publishedAt:'2026-12-14', article:{slug:'sem-card', title:'x'}}], '2026-12-14'), null, 'registro sem dailyCard não conta');
assert.deepEqual(pickDailyCard([rec('novo','2026-12-13',cardA), rec('velho','2026-12-10',cardA)], '2026-12-14').slug, 'novo', 'pega o mais recente');
// Envelope do rascunho: dailyCard e affiliateCategory são irmãos de article
const env = parseGenerationEnvelope({article:art, dailyCard:{phrase:'Uma frase longa o bastante para passar.', ritual:'4-7-8 · 3 ciclos', experience:'guia'}, affiliateCategory:'mascara'});
const draft = buildDraftEnvelope({date:'2026-12-14', createdAt:'2026-12-14T03:05:00.000Z', brief:{id:'pauta-x'}, envelope:env, review:{approved:true,issues:[],strengths:[]}, routing:{requestedWriter:'gpt-oss-120b'}});
assert.equal(draft.status, 'draft');
assert.equal(draft.dailyCard.experience, 'guia');
assert.equal(draft.affiliateCategory, 'mascara');
assert.ok(!('dailyCard' in draft.article), 'article permanece com as 9 chaves');
assert.deepEqual(Object.keys(draft).sort(), ['affiliateCategory','article','brief','createdAt','dailyCard','date','promptVersion','review','routing','status']);
// pickBrief: seleção por camadas (data exata > janela sazonal > dia da semana > evergreen)
const cal = [
  {id:'natal', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], season:{start:'12-01', end:'12-31'}},
  {id:'virada', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], dates:['2026-12-31']},
  {id:'segunda', topic:'t', angle:'a', category:'Foco', relatedExperience:'focus', sourceIds:[], weekdays:[1]},
  {id:'evergreen', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[]},
];
assert.equal(pickBrief(cal, {date:'2026-12-31', usedIds:new Set()}).id, 'virada', 'data exata vence tudo');
assert.equal(pickBrief(cal, {date:'2026-12-15', usedIds:new Set()}).id, 'natal', 'janela sazonal vence evergreen');
assert.equal(pickBrief(cal, {date:'2026-12-14', usedIds:new Set()}).id, 'natal', 'janela sazonal vence tema de dia da semana');
assert.equal(pickBrief(cal, {date:'2027-01-04', usedIds:new Set()}).id, 'segunda', '2027-01-04 é segunda: tema de dia da semana vence evergreen');
assert.equal(pickBrief(cal, {date:'2027-01-06', usedIds:new Set()}).id, 'evergreen', 'resto cai no evergreen');
assert.equal(pickBrief(cal, {date:'2026-12-31', usedIds:new Set(['virada'])}).id, 'natal', 'usadas são puladas');
assert.equal(pickBrief(cal, {date:'2026-12-31', usedIds:new Set(['virada','natal','segunda','evergreen'])}).id, 'virada', 'tudo usado: o processo roda sobre o calendário inteiro');
const wrap = [{id:'reveillon', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[], season:{start:'12-20', end:'01-05'}}];
assert.equal(pickBrief(wrap, {date:'2026-01-02', usedIds:new Set()}).id, 'reveillon', 'janela com wrap de virada de ano');
assert.equal(pickBrief(wrap, {date:'2026-01-06', usedIds:new Set()}).id, 'reveillon', 'fora da janela, única pauta disponível ainda assim é escolhida');
const dois = [{id:'e1', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[]},{id:'e2', topic:'t', angle:'a', category:'Rituais', relatedExperience:'guide', sourceIds:[]}];
assert.equal(pickBrief(dois, {date:'2026-12-15', usedIds:new Set()}).id, 'e1', 'empate determinístico: epochDay % n');
assert.equal(pickBrief(dois, {date:'2026-12-16', usedIds:new Set()}).id, 'e2', 'empate determinístico muda com o dia');
assert.throws(() => pickBrief(cal, {date:'2026-13-99', usedIds:new Set()}), /data válida/, 'data inválida deve falhar');
// Bloco "Hoje no Acalmo": html do dia e fallback
const html = dailyBlockHtml({phrase:'Frase longa o bastante para o bloco.', ritual:'4-7-8 · 3 ciclos + Chuva mansa a 30%', experience:'respiracao-4-7-8', affiliateCategory:'nenhuma', date:'2026-12-14', slug:'a', title:'Leitura do dia', route:'/blog/a/'}, {dateLabel:'14 de dezembro'});
assert.ok(html.includes('Frase longa o bastante para o bloco.'));
assert.ok(html.includes('/respiracao/4-7-8/'));
assert.ok(html.includes('/blog/a/'));
assert.ok(html.includes('Volte amanhã pela pausa de amanhã.'));
assert.ok(html.includes('14 de dezembro'));
assert.equal(/faltou|perdeu|atraso/i.test(html), false, 'nunca copy de cobrança');
assert.ok(dailyBlockHtml(null, {dateLabel:''}).includes('Você pode ir com calma'), 'fallback mantém a frase atual');
console.log('Editorial: fallback malformado, HTML, fontes inventadas, títulos repetidos, parecer contraditório, card do dia e bloco da home verificados contra o contrato.');
