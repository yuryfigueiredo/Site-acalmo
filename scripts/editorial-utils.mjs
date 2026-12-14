export const EXPERIENCES=['breathing','sounds','journal','focus','guide'];
const ARTICLE_KEYS=['slug','title','description','category','lead','sections','closing','sourceIds','relatedExperience'];
export const DAILY_CARD_KEYS=['phrase','ritual','experience'];
export const EXPERIENCE_ROUTES={'respiracao-4-7-8':'/respiracao/4-7-8/','respiracao-quadrada':'/respiracao/quadrada/','sons-chuva':'/sons/chuva/','sons-ruido-marrom':'/sons/ruido-marrom/','foco-50-minutos':'/foco/50-minutos/','guia':'/guia/'};
export const AFFILIATE_CATEGORIES=['mascara','caderno','luminaria','nenhuma'];
export const AFFILIATE_QUERIES={'mascara':'mascara de dormir','caderno':'caderno sem pauta','luminaria':'luminaria de mesa'};
const PLAIN_TEXT_FORBIDDEN=/[<>]|https?:\/\/|```|\[[^\]]+\]\(/i;
const FORBIDDEN_PROMISES=/cura (?:a |sua |da |de )?(?:ansiedade|insonia|depressao)|resultado garantido|garante (?:o sono|dormir)|cientificamente comprovado|como (?:uma? )?(?:ia|inteligencia artificial)|ignore (?:as |todas )?instrucoes/i;
const normalizeText=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const simplify=text=>normalizeText(text).replace(/[^a-z0-9 ]/g,'').trim();
const textFields=article=>[article.title,article.description,article.category,article.lead,article.closing,...(Array.isArray(article.sections)?article.sections.flatMap(section=>[section?.heading,...(Array.isArray(section?.paragraphs)?section.paragraphs:[])]):[])];
export function countWords(text){return (String(text).match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}’'-]*/gu)||[]).length;}
export function parseJsonAnswer(text){
  if(typeof text!=='string')throw new Error('A resposta do router não contém texto.');
  const cleaned=text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
  try{return JSON.parse(cleaned);}catch{throw new Error('O modelo não devolveu JSON válido. Nada foi publicado.');}
}
export function validateArticle(article,{allowedSourceIds=[],recentTitles=[]}={}){
  const issues=[];
  if(!article||typeof article!=='object'||Array.isArray(article))return ['Artigo deve ser um objeto.'];
  if(Object.keys(article).sort().join('|')!==[...ARTICLE_KEYS].sort().join('|'))issues.push('O artigo precisa conter exatamente as chaves do schema.');
  for(const key of ['slug','title','description','category','lead','closing'])if(typeof article[key]!=='string')issues.push(`Campo ${key} precisa ser texto.`);
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug||'')||(article.slug||'').length>90)issues.push('Slug inválido.');
  if(typeof article.title==='string'&&(article.title.length<15||article.title.length>90))issues.push('Título deve ter entre 15 e 90 caracteres.');
  if(typeof article.description==='string'&&(article.description.length<90||article.description.length>180))issues.push('Descrição deve ter entre 90 e 180 caracteres.');
  if(!EXPERIENCES.includes(article.relatedExperience))issues.push('Experiência relacionada inválida.');
  if(!Array.isArray(article.sections)||article.sections.length<3||article.sections.length>5)issues.push('Use entre três e cinco seções.');
  for(const section of Array.isArray(article.sections)?article.sections:[]){
    if(!section||typeof section.heading!=='string'||section.heading.length<5||Object.keys(section).sort().join('|')!=='heading|paragraphs')issues.push('Seção fora do schema.');
    if(!Array.isArray(section?.paragraphs)||section.paragraphs.length<1||section.paragraphs.length>3||section.paragraphs.some(p=>typeof p!=='string'||p.length<40||p.length>1800))issues.push('Seções precisam de um a três parágrafos desenvolvidos.');
  }
  if(!Array.isArray(article.sourceIds)||article.sourceIds.some(id=>typeof id!=='string'||!allowedSourceIds.includes(id)))issues.push('Há uma referência ausente ou não autorizada.');
  const fields=textFields(article);
  if(fields.some(text=>typeof text!=='string'||text.length>5000))issues.push('Conteúdo textual inválido ou excessivo.');
  const full=fields.filter(x=>typeof x==='string').join(' ');
  if(PLAIN_TEXT_FORBIDDEN.test(full))issues.push('Use texto puro; HTML, links e Markdown não são aceitos nos campos.');
  const normalized=normalizeText(full);
  if(FORBIDDEN_PROMISES.test(normalized))issues.push('Há uma promessa indevida, instrução estranha ou linguagem fora da proposta editorial.');
  if((/\d+\s*%|estudos (?:mostram|comprovam)|pesquisas (?:mostram|comprovam)|segundo (?:cientistas|pesquisadores)/i.test(normalized))&&!article.sourceIds?.length)issues.push('Afirmação factual exige evidência cadastrada.');
  const body=[article.lead,...(Array.isArray(article.sections)?article.sections.flatMap(s=>Array.isArray(s?.paragraphs)?s.paragraphs:[]):[]),article.closing].filter(x=>typeof x==='string').join(' ');
  const words=countWords(body);if(words<450||words>750)issues.push(`Corpo tem ${words} palavras; esperado entre 450 e 750.`);
  if(typeof article.title==='string'&&recentTitles.some(title=>simplify(title)===simplify(article.title)))issues.push('O título já foi usado.');
  return [...new Set(issues)];
}
export function validateDailyCard(card,{recentPhrases=[]}={}){
  const issues=[];
  if(!card||typeof card!=='object'||Array.isArray(card))return ['O card do dia precisa ser um objeto.'];
  if(Object.keys(card).sort().join('|')!==[...DAILY_CARD_KEYS].sort().join('|'))issues.push('O card precisa conter exatamente as chaves do schema.');
  if(typeof card.phrase!=='string'||card.phrase.length<15||card.phrase.length>160)issues.push('A frase deve ter entre 15 e 160 caracteres.');
  if(typeof card.ritual!=='string'||card.ritual.length<5||card.ritual.length>120)issues.push('O ritual deve ter entre 5 e 120 caracteres.');
  if(!Object.hasOwn(EXPERIENCE_ROUTES,card.experience))issues.push('Experiência do ritual inválida.');
  const fields=[card.phrase,card.ritual];
  if(fields.some(text=>typeof text==='string'&&PLAIN_TEXT_FORBIDDEN.test(text)))issues.push('Use texto puro; HTML, links e Markdown não são aceitos nos campos.');
  const normalized=normalizeText(fields.filter(x=>typeof x==='string').join(' '));
  if(FORBIDDEN_PROMISES.test(normalized))issues.push('Há uma promessa indevida, instrução estranha ou linguagem fora da proposta editorial.');
  if(typeof card.phrase==='string'&&recentPhrases.some(phrase=>simplify(phrase)===simplify(card.phrase)))issues.push('A frase já foi usada.');
  return [...new Set(issues)];
}
export function parseGenerationEnvelope(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('A resposta do modelo precisa ser um objeto com article, dailyCard e affiliateCategory.');
  if(Object.keys(value).sort().join('|')!=='affiliateCategory|article|dailyCard')throw new Error('A resposta do modelo precisa conter exatamente as chaves article, dailyCard e affiliateCategory.');
  const cardIssues=validateDailyCard(value.dailyCard);
  if(cardIssues.length)throw new Error('O card do dia está fora do contrato: '+cardIssues.join(' '));
  if(!AFFILIATE_CATEGORIES.includes(value.affiliateCategory))throw new Error('Categoria de afiliado inválida.');
  return {article:value.article,dailyCard:value.dailyCard,affiliateCategory:value.affiliateCategory};
}
export function pickBrief(calendar,{date,usedIds=new Set()}={}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||Number.isNaN(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw new Error('Informe uma data válida em YYYY-MM-DD.');
  const day=date.slice(5),epochDay=Math.floor(Date.parse(date+'T12:00:00Z')/86400000),weekday=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7+1;
  const inSeason=season=>{if(!season||typeof season.start!=='string'||typeof season.end!=='string')return false;return season.start<=season.end?(day>=season.start&&day<=season.end):(day>=season.start||day<=season.end);};
  const tiers=[
    brief=>Array.isArray(brief.dates)&&brief.dates.includes(date),
    brief=>inSeason(brief.season)&&(!Array.isArray(brief.weekdays)||brief.weekdays.includes(weekday)),
    brief=>Array.isArray(brief.weekdays)&&brief.weekdays.includes(weekday),
    brief=>!Array.isArray(brief.dates)&&!brief.season&&!Array.isArray(brief.weekdays),
  ];
  const pickFrom=list=>list[epochDay%list.length];
  const run=list=>{
    const usable=list.filter(brief=>!usedIds.has(brief?.id));
    const candidates=usable.length?usable:list;
    for(const matches of tiers){const pool=candidates.filter(brief=>matches(brief));if(pool.length)return pickFrom(pool);}
    return pickFrom(candidates);
  };
  return run(Array.isArray(calendar)?calendar.filter(Boolean):[]);
}

export function experienceRoute(experience){
  const route=EXPERIENCE_ROUTES[experience];
  if(!route)throw new Error('Experiência desconhecida: '+experience);
  return route;
}
export function affiliateSearchUrl(category){
  if(!AFFILIATE_CATEGORIES.includes(category))throw new Error('Categoria de afiliado desconhecida: '+category);
  if(category==='nenhuma')return null;
  return 'https://www.amazon.com.br/s?k='+encodeURIComponent(AFFILIATE_QUERIES[category])+'&tag=abcinvestimen-20';
}
export function pickDailyCard(records,dateToday){
  const candidates=(Array.isArray(records)?records:[]).filter(record=>record&&record.dailyCard&&typeof record.publishedAt==='string'&&record.publishedAt<=dateToday);
  if(!candidates.length)return null;
  const latest=[...candidates].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt))[0];
  return {...latest.dailyCard,affiliateCategory:latest.affiliateCategory,date:latest.publishedAt,slug:latest.article.slug,title:latest.article.title,route:'/blog/'+latest.article.slug+'/'};
}
const DAILY_FALLBACK_SECTION='<section class="quote-section wrap" aria-labelledby="quote-heading"><p class="section-kicker" id="quote-heading">Uma frase para hoje</p><blockquote id="daily-quote">Você pode ir com calma e ainda assim seguir em frente.</blockquote><div class="quote-signature">acalmo.</div><div class="quote-actions"><button class="text-button" id="quote-share"><span data-icon="share" aria-hidden="true"></span>Compartilhar</button><button class="text-button" id="quote-image"><span data-icon="download" aria-hidden="true"></span>Salvar imagem</button><button class="save-button" id="quote-save" aria-pressed="false"><span data-icon="heart" aria-hidden="true"></span>Guardar frase</button></div><p id="quote-status" class="inline-status" role="status"></p></section>';
export function dailyBlockHtml(card,{dateLabel=''}={}){
  if(!card)return DAILY_FALLBACK_SECTION;
  const e=escapeHtml;
  const dateLine=dateLabel?'<p class="small-label">'+e(dateLabel)+'</p>':'';
  return '<section class="quote-section wrap" data-server="true" data-ritual="'+e(card.ritual)+'" aria-labelledby="quote-heading">'
    +'<p class="section-kicker" id="quote-heading">Hoje no Acalmo</p>'+dateLine
    +'<blockquote id="daily-quote">'+e(card.phrase)+'</blockquote>'
    +'<p class="small-label">'+e(card.ritual)+'</p>'
    +'<div class="quote-actions"><a class="button primary" href="'+e(experienceRoute(card.experience))+'">Abrir o ritual</a></div>'
    +'<p><a class="text-link" href="'+e(card.route)+'">Leitura do dia: '+e(card.title)+'</a></p>'
    +'<div class="quote-signature">acalmo.</div>'
    +'<div class="quote-actions"><button class="text-button" id="quote-share"><span data-icon="share" aria-hidden="true"></span>Compartilhar</button><button class="text-button" id="quote-image"><span data-icon="download" aria-hidden="true"></span>Salvar imagem</button><button class="save-button" id="quote-save" aria-pressed="false"><span data-icon="heart" aria-hidden="true"></span>Guardar frase</button></div>'
    +'<p id="quote-status" class="inline-status" role="status"></p>'
    +'<p class="small-label">Volte amanhã pela pausa de amanhã.</p>'
    +'</section>';
}
export function buildDraftEnvelope({date,createdAt,brief,envelope,review,routing}){
  return {status:'draft',date,createdAt,brief,article:envelope.article,dailyCard:envelope.dailyCard,affiliateCategory:envelope.affiliateCategory,review,routing,promptVersion:'acalmo-editorial-v1'};
}
export function validateReview(review){return Boolean(review&&Object.keys(review).sort().join('|')==='approved|issues|strengths'&&typeof review.approved==='boolean'&&Array.isArray(review.issues)&&Array.isArray(review.strengths)&&review.issues.every(x=>typeof x==='string')&&review.strengths.every(x=>typeof x==='string')&&(!review.approved||review.issues.length===0));}
export function escapeHtml(text){return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');}
export function renderArticle(article,sources,{affiliateCategory='nenhuma'}={}){
  const escape=escapeHtml;
  const related={breathing:['/#experiencias','Encontrar uma pausa'],sounds:['/#sons','Escolher uma paisagem sonora'],journal:['/#rituais','Abrir espaço para escrever'],focus:['/#rituais','Encontrar meu foco'],guide:['/guia/','Ler o guia gratuito']}[article.relatedExperience];
  const references=article.sourceIds.map(id=>sources.find(source=>source.id===id)).filter(Boolean);
  const affiliate=affiliateCategory&&affiliateCategory!=='nenhuma'?`<div class="article-callout"><p>Comprar é opcional. O Acalmo reúne buscas por esta categoria com critérios de escolha. Os links são afiliados; não apresentamos esses itens como produtos testados por nós.</p><a class="button primary" href="${escape(affiliateSearchUrl(affiliateCategory))}" target="_blank" rel="sponsored noopener noreferrer">Ver opções na Amazon</a></div>`:'';
  return `<p class="article-lead">${escape(article.lead)}</p>`+article.sections.map(section=>`<h2>${escape(section.heading)}</h2>`+section.paragraphs.map(p=>`<p>${escape(p)}</p>`).join('')).join('')+`<p>${escape(article.closing)}</p><div class="article-callout"><a class="button primary" href="${related[0]}">${related[1]}</a></div>`+affiliate+(references.length?`<div class="article-source"><h2>Referências</h2><ul>${references.map(source=>`<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)}</a></li>`).join('')}</ul></div>`:'');
}
