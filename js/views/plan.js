import { ymd, addDays, weekday, fmtDate, relDay } from '../util.js';
import { slotHtml, commonClick, openGenerateSheet } from '../sheets.js';

// O plano mostra 7 dias a partir de hoje (e permite andar para a frente/trás)
let start = null;

export default {
  title: 'Plano',
  actions: () => `<button type="button" class="icon-btn" data-act="gen" aria-label="Gerar lista de compras" title="Gerar lista de compras">🛒</button>`,
  render() {
    const t = ymd();
    if (!start) start = t;
    const end = addDays(start, 6);
    let html = `<div class="week-nav">
      <button type="button" class="icon-btn" data-act="prev" aria-label="7 dias antes">‹</button>
      <button type="button" class="week-label" data-act="today">${fmtDate(start)} – ${fmtDate(end)}${start === t ? '' : ' · <u>voltar a hoje</u>'}</button>
      <button type="button" class="icon-btn" data-act="next" aria-label="7 dias depois">›</button></div>`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i);
      const rel = relDay(d);
      html += `<section class="card day ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}"><h3>${rel === weekday(d) ? rel : `${rel} · ${weekday(d)}`} <span class="muted">${fmtDate(d)}</span></h3>
        ${slotHtml(d, 'almoco')}${slotHtml(d, 'jantar')}</section>`;
    }
    return html;
  },
  onClick(act, el, ctx) {
    if (commonClick(act, el)) return;
    if (act === 'prev') { start = addDays(start, -7); ctx.rerender(true); }
    else if (act === 'next') { start = addDays(start, 7); ctx.rerender(true); }
    else if (act === 'today') { start = ymd(); ctx.rerender(true); }
    else if (act === 'gen') openGenerateSheet(start);
  },
};
