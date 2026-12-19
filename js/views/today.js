import { store } from '../store.js';
import { esc, ymd, addDays, fmtDate, MEALS, fmtQty, expiryInfo, LOC_ICON } from '../util.js';
import * as L from '../logic.js';
import { configured } from '../sync.js';
import { slotHtml, commonClick, openAddPlanSheet } from '../sheets.js';
import { toast } from '../ui.js';

function dayCard(label, date) {
  return `<section class="card day"><h3>${label} <span class="muted">${fmtDate(date, { weekday: 'long', day: 'numeric', month: 'short' })}</span></h3>
    ${slotHtml(date, 'almoco')}${slotHtml(date, 'jantar')}</section>`;
}

function prepCard(tomorrow) {
  const list = store.list('plan').filter((p) => p.date === tomorrow).map((p) => ({ p, notes: L.prepNotes(p) })).filter((x) => x.notes.length);
  if (!list.length) return '';
  return `<section class="card highlight"><h3>⏰ Preparar hoje para amanhã</h3>
    ${list.map(({ p, notes }) => `<label class="row"><input type="checkbox" data-act="prep" data-id="${p.id}" ${p.prepDone ? 'checked' : ''}>
      <span class="grow ${p.prepDone ? 'done' : ''}"><b>${esc(L.planName(p))}</b> <span class="muted small">(${MEALS[p.meal].toLowerCase()})</span><br><span class="small">${notes.map(esc).join(' · ')}</span></span></label>`).join('')}
  </section>`;
}

function expCard() {
  const list = L.expiringItems(3);
  if (!list.length) return '';
  return `<section class="card"><h3>Validade a terminar</h3>
    ${list.map((i) => { const e = expiryInfo(i.expiry); return `<button type="button" class="row link-row" data-act="item" data-id="${i.id}">
      <span>${LOC_ICON[i.location] || ''}</span><span class="grow">${esc(i.name)} <span class="muted small">${fmtQty(i.qty, i.unit)}</span></span><span class="badge ${e.cls}">${e.label}</span></button>`; }).join('')}
    <button type="button" class="btn small secondary" data-act="use-exp">Sugerir refeição para aproveitar</button>
  </section>`;
}

function lowCard() {
  const list = L.lowItems();
  if (!list.length) return '';
  return `<section class="card"><h3>Stock baixo</h3>
    ${list.map((i) => `<button type="button" class="row link-row" data-act="item" data-id="${i.id}"><span class="grow">${esc(i.name)}</span><span class="muted small">${fmtQty(i.qty, i.unit)} / mín. ${fmtQty(i.minQty, i.unit)}</span></button>`).join('')}
    <button type="button" class="btn small secondary" data-act="low-to-list">Adicionar tudo à lista</button>
  </section>`;
}

function hints() {
  let h = '';
  if (!configured())
    h += `<section class="card hint"><b>Sincronizar entre dispositivos</b><p class="small">Liga a app ao teu repositório privado do GitHub para usar os mesmos dados no iPhone e noutro dispositivo.</p><a class="btn small" href="#/definicoes">Configurar</a></section>`;
  if (!store.list('recipes').length)
    h += `<section class="card hint"><b>Começa pelo livro de receitas</b><p class="small">Adiciona as receitas lá de casa, importa de sites ou carrega algumas receitas portuguesas de exemplo.</p><button type="button" class="btn small" data-act="samples">Carregar exemplos</button></section>`;
  return h;
}

export default {
  title: 'Hoje',
  render() {
    const t = ymd();
    const tm = addDays(t, 1);
    return hints() + prepCard(tm) + dayCard('Hoje', t) + dayCard('Amanhã', tm) + expCard() + lowCard();
  },
  onClick(act, el) {
    if (commonClick(act, el)) return;
    if (act === 'prep') {
      const p = store.get('plan', el.dataset.id);
      if (p) store.put('plan', { ...p, prepDone: el.checked });
    } else if (act === 'low-to-list') {
      store.batch(() => L.lowItems().forEach((i) => L.addShopping({ name: i.name, qty: Number(i.minQty) - (Number(i.qty) || 0), unit: i.unit, itemId: i.id, category: i.category })));
      toast('Adicionado à lista de compras');
    } else if (act === 'samples') {
      toast(`${L.loadSamples()} receitas adicionadas`);
    } else if (act === 'use-exp') {
      openAddPlanSheet(null, null);
    }
  },
};
