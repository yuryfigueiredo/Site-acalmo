// Ações do bloco do dia: compartilhar, salvar imagem e guardar frase. A home e /hoje/ mostram o
// mesmo bloco, então a ligação dos botões mora aqui — nenhum botão pode sair morto em nenhuma das duas.
import { CARD_IMAGE, dailyQuote, makeStore } from './core.js';

const BLOCK_ICONS = {
  share: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2"/></svg>',
  download: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>',
  heart: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>'
};

export function wrapCanvasLines(ctx, text, maxWidth) {
  const lines = []; let line = '';
  for (const word of String(text).split(' ')) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test; }
  if (line) lines.push(line);
  return lines;
}

export function quoteImage(text, { ritual = '', photo = null, kicker = 'Uma frase para hoje' } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = CARD_IMAGE.width; canvas.height = CARD_IMAGE.height;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#eef5f0'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (photo && photo.complete && photo.naturalWidth) { ctx.save(); ctx.globalAlpha = .18; ctx.drawImage(photo, 0, 800, 1080, 550); ctx.restore(); }
  ctx.strokeStyle = '#00545b40'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.ellipse(920, 1180, 200 + i * 40, 100 + i * 24, -.3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#00545b'; ctx.textAlign = 'center'; ctx.font = '28px "Karla", Arial'; ctx.fillText(kicker, 540, 200);
  ctx.font = '58px Georgia'; const lines = wrapCanvasLines(ctx, text, 850);
  const start = 520 - (lines.length - 1) * 39; lines.forEach((line, i) => ctx.fillText(line, 540, start + i * 78));
  if (ritual) { ctx.font = '28px "Karla", Arial'; wrapCanvasLines(ctx, ritual, 850).forEach((line, i) => ctx.fillText(line, 540, 820 + i * 40)); }
  ctx.font = '46px Georgia'; ctx.fillText('acalmo.', 540, 1160); ctx.font = '23px "Karla", Arial'; ctx.fillText('acalmo.com.br', 540, 1216);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('image unavailable')), 'image/png'));
}

function saveBlob(blob, name) { const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000); }

export function initQuoteActions({ root = typeof document === 'undefined' ? null : document, photo = null, download = saveBlob, notify = null, store = null } = {}) {
  const quote = root?.querySelector('#daily-quote');
  if (!quote) return null;
  const section = quote.closest('.quote-section');
  const status = section?.querySelector('#quote-status');
  const write = message => { if (status) status.textContent = message; };
  const announce = notify || write;
  store = store || makeStore(typeof localStorage === 'undefined' ? null : localStorage);
  const ritual = section?.dataset.ritual || '';
  const shareUrl = root.querySelector('link[rel="canonical"]')?.href || '';
  const server = section?.dataset.server === 'true';
  let text = server ? quote.textContent.trim() : dailyQuote();
  if (!server) quote.textContent = text;
  section?.querySelectorAll('[data-icon]').forEach(node => { if (BLOCK_ICONS[node.dataset.icon]) node.innerHTML = BLOCK_ICONS[node.dataset.icon]; });
  const saveButton = section?.querySelector('#quote-save');
  function refreshSave() {
    if (!saveButton) return;
    const saved = store.read('quote') === text;
    saveButton.setAttribute('aria-pressed', String(saved));
    saveButton.innerHTML = BLOCK_ICONS.heart + (saved ? 'Frase guardada' : 'Guardar frase');
  }
  section?.querySelector('#quote-image')?.addEventListener('click', async () => {
    try { download(await quoteImage(text, { ritual, photo }), 'uma-frase-acalmo.png'); write('Imagem preparada para salvar e compartilhar.'); }
    catch { write('Não foi possível preparar a imagem. Você ainda pode compartilhar a frase em texto.'); }
  });
  section?.querySelector('#quote-share')?.addEventListener('click', async () => {
    const body = text + '\n\nAcalmo — um lugar para desacelerar.';
    try {
      if (navigator.share) await navigator.share({ title: 'Uma frase do Acalmo', text: body, url: shareUrl });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(body + '\n' + shareUrl); write('Frase e link copiados. Cole onde quiser compartilhar.'); }
      else write('Selecione a frase para copiar ou use “Salvar imagem”.');
    } catch (error) { if (error.name !== 'AbortError') write('Use “Salvar imagem” ou copie a frase para compartilhar.'); }
  });
  saveButton?.addEventListener('click', () => {
    if (store.read('quote') === text) { store.remove('quote'); announce('Frase removida do seu espaço.'); }
    else { const saved = store.write('quote', text); announce(saved ? 'Frase guardada no seu espaço.' : 'Frase guardada para esta visita.'); }
    refreshSave();
  });
  refreshSave();
  // Datas usam o calendário local do visitante; o bloco do servidor é dono da própria frase.
  let day = new Date().toDateString();
  const timer = setInterval(() => { if (day !== new Date().toDateString()) { day = new Date().toDateString(); if (!server) { text = dailyQuote(); quote.textContent = text; } refreshSave(); } }, 60000);
  if (timer?.unref) timer.unref();
  return { refreshSave, get text() { return text; } };
}
