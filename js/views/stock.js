import { store } from '../store.js';
import { esc, norm, fmtQty, expiryInfo, LOCATIONS, LOC_ICON, CATEGORIES, parseIngredient, guessCategory, guessLocation, stepFor, normUnit } from '../util.js';
import * as L from '../logic.js';
import { commonClick, openItemEditor } from '../sheets.js';
import { empty, toast } from '../ui.js';

let loc = '';
let q = '';

function listHtml() {
  const all = store.list('items');
  if (!all.length) return empty('Ainda não registaste produtos.', '<p class="small muted">Escreve em cima, por ex. "2 kg batatas", ou passa os itens comprados da lista de compras para o stock.</p>');
  const nq = norm(q);
  const list = all.filter((i) => (!loc || i.location === loc) && (!nq || norm(i.name).includes(nq)));
  if (!list.length) return empty('Nada encontrado.');
  const groups = {};
  for (const i of list) (groups[i.category || 'Outros'] ||= []).push(i);
  return CATEGORIES.filter((c) => groups[c])
    .map((c) => `<section class="card"><h3>${esc(c)}</h3>${groups[c]
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
      .map((i) => {
        const e = expiryInfo(i.expiry);
        const low = Number(i.minQty) > 0 && (Number(i.qty) || 0) < Number(i.minQty);
        const zero = !(Number(i.qty) > 0);
        return `<div class="row ${zero ? 'zero' : ''}">
          <button type="button" class="grow link-row" data-act="item" data-id="${i.id}">
            <span class="iname">${!loc ? `<span title="${LOCATIONS[i.location] || ''}">${LOC_ICON[i.location] || ''}</span> ` : ''}${esc(i.name)}</span>
            <span class="small">${e ? `<span class="badge ${e.cls}">${e.label}</span> ` : ''}${low ? '<span class="badge warn">baixo</span>' : ''}</span>
          </button>
          <div class="stepper"><button type="button" data-act="dec" data-id="${i.id}" aria-label="Menos">−</button>
            <span class="qty">${fmtQty(i.qty || 0, i.unit)}</span>
            <button type="button" data-act="inc" data-id="${i.id}" aria-label="Mais">+</button></div></div>`;
      })
      .join('')}</section>`)
    .join('');
}

export default {
  title: 'Stock',
  actions: () => `<button type="button" class="icon-btn" data-act="new" aria-label="Novo produto" title="Novo produto">＋</button>`,
  render() {
    const counts = { '': store.list('items').length };
    for (const i of store.list('items')) counts[i.location] = (counts[i.location] || 0) + 1;
    return `<form class="quick" data-form="quick"><input id="sq" name="line" placeholder="Adicionar: 2 kg batatas, 6 ovos…" autocomplete="off" enterkeyhint="done"><button class="btn">+</button></form>
      <div class="seg">${[['', 'Tudo'], ...Object.entries(LOCATIONS)].map(([k, l]) => `<button type="button" data-act="loc" data-k="${k}" class="${loc === k ? 'on' : ''}">${k ? LOC_ICON[k] + ' ' : ''}${l}</button>`).join('')}</div>
      <input id="sf" type="search" class="search" placeholder="Procurar no stock…" value="${esc(q)}" autocomplete="off">
      <div id="slist">${listHtml()}</div>`;
  },
  onInput(el, ctx) {
    if (el.id === 'sf') { q = el.value; ctx.root.querySelector('#slist').innerHTML = listHtml(); }
  },
  onSubmit(form) {
    const p = parseIngredient(form.line.value);
    if (!p || !p.name) return;
    const existing = L.stockMatches(p.name)[0];
    const qty = p.qty ?? 1;
    const unit = p.unit && p.unit !== 'q.b.' ? p.unit : 'un';
    if (existing && normUnit(existing.unit) === normUnit(unit)) {
      store.put('items', { ...existing, qty: (Number(existing.qty) || 0) + qty });
      toast(`${existing.name}: ${fmtQty(existing.qty + qty, unit)}`);
    } else {
      const category = guessCategory(p.name);
      store.put('items', { name: p.name, qty, unit, category, location: loc || guessLocation(category), minQty: 0, expiry: '' });
      toast(`Adicionado: ${p.name}`);
    }
    form.line.value = '';
  },
  onClick(act, el, ctx) {
    if (commonClick(act, el)) return;
    if (act === 'loc') { loc = el.dataset.k; ctx.rerender(); }
    else if (act === 'new') openItemEditor(null, loc ? { location: loc } : null);
    else if (act === 'inc' || act === 'dec') {
      const it = store.get('items', el.dataset.id);
      if (!it) return;
      const step = stepFor(it.unit);
      const qty = Math.max(0, Math.round(((Number(it.qty) || 0) + (act === 'inc' ? step : -step)) * 1000) / 1000);
      store.put('items', { ...it, qty });
    }
  },
};
