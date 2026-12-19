import { store } from '../store.js';
import { esc, fmtQty, CATEGORIES, parseIngredient, ymd } from '../util.js';
import * as L from '../logic.js';
import { commonClick, openGenerateSheet } from '../sheets.js';
import { empty, toast } from '../ui.js';

function row(s) {
  return `<div class="row shop ${s.checked ? 'checked' : ''}">
    <button type="button" class="check ${s.checked ? 'on' : ''}" data-act="toggle" data-id="${s.id}" aria-label="Marcar">${s.checked ? '✓' : ''}</button>
    <button type="button" class="grow link-row" data-act="toggle" data-id="${s.id}"><span class="iname">${esc(s.name)}</span>
      ${s.note ? `<span class="small muted">${esc(s.note)}</span>` : ''}</button>
    <button type="button" class="qty-btn" data-act="shop-item" data-id="${s.id}">${s.qty != null ? fmtQty(s.qty, s.unit) : '✎'}</button></div>`;
}

export default {
  title: 'Compras',
  actions: () => `<button type="button" class="icon-btn" data-act="gen" aria-label="Gerar do plano" title="Gerar a partir do plano">⟳</button>`,
  render() {
    const all = store.list('shopping');
    const open = all.filter((s) => !s.checked);
    const done = all.filter((s) => s.checked);
    const groups = {};
    for (const s of open) (groups[s.category || 'Outros'] ||= []).push(s);
    let html = `<form class="quick" data-form="quick"><input id="shq" name="line" placeholder="Adicionar: leite, 1 kg arroz…" autocomplete="off" enterkeyhint="done"><button class="btn">+</button></form>`;
    if (!all.length)
      html += empty('A lista está vazia.', `<button type="button" class="btn" data-act="gen">Gerar a partir do plano</button>`);
    html += CATEGORIES.filter((c) => groups[c])
      .map((c) => `<section class="card"><h3>${esc(c)} <span class="muted">${groups[c].length}</span></h3>${groups[c].sort((a, b) => a.name.localeCompare(b.name, 'pt')).map(row).join('')}</section>`)
      .join('');
    if (done.length)
      html += `<section class="card"><h3>No carrinho <span class="muted">${done.length}</span></h3>${done.map(row).join('')}
        <div class="btn-row"><button type="button" class="btn" data-act="to-stock">Arrumar no stock</button><button type="button" class="btn secondary" data-act="clear">Limpar</button></div>
        <p class="small muted">"Arrumar no stock" soma as quantidades compradas ao stock e tira-as da lista.</p></section>`;
    return html;
  },
  onSubmit(form) {
    const p = parseIngredient(form.line.value);
    if (!p || !p.name) return;
    L.addShopping({ name: p.name, qty: p.unit === 'q.b.' ? null : p.qty, unit: p.unit === 'q.b.' ? '' : p.unit });
    form.line.value = '';
  },
  onClick(act, el) {
    if (commonClick(act, el)) return;
    if (act === 'toggle') {
      const s = store.get('shopping', el.dataset.id);
      if (s) store.put('shopping', { ...s, checked: !s.checked });
    } else if (act === 'gen') openGenerateSheet(ymd());
    else if (act === 'to-stock') toast(`${L.moveCheckedToStock()} produtos arrumados no stock`);
    else if (act === 'clear') {
      if (confirm('Tirar da lista os itens do carrinho sem os passar para o stock?'))
        store.batch(() => store.list('shopping').filter((s) => s.checked).forEach((s) => store.remove('shopping', s.id)));
    }
  },
};
