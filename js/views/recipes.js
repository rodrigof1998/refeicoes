import { store } from '../store.js';
import { esc, norm } from '../util.js';
import * as L from '../logic.js';
import { commonClick, openRecipeEditor, openImportSheet, openAiIdeasSheet } from '../sheets.js';
import { empty, toast } from '../ui.js';

let q = '';
let tag = '';

function listHtml() {
  const all = store.list('recipes');
  if (!all.length)
    return empty('O livro de receitas está vazio.', `<button type="button" class="btn" data-act="samples">Carregar receitas de exemplo</button>`);
  const last = L.lastEatenMap();
  const nq = norm(q);
  const list = all
    .filter((r) => (!tag || (tag === '★' ? r.fav : (r.tags || []).includes(tag))) && (!nq || norm(r.name + ' ' + (r.tags || []).join(' ') + ' ' + (r.ingredients || []).map((i) => i.name).join(' ')).includes(nq)))
    .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.name.localeCompare(b.name, 'pt'));
  if (!list.length) return empty('Nenhuma receita encontrada.');
  return list
    .map((r) => {
      const av = L.recipeAvailability(r);
      const cls = av.total && av.ok === av.total ? 'ok' : av.total && av.ok / av.total >= 0.6 ? 'warn' : '';
      return `<button type="button" class="recipe-row" data-act="recipe" data-id="${r.id}">
        <div class="grow"><b>${r.fav ? '★ ' : ''}${esc(r.name)}</b>
          <div class="small muted">${[r.prepMin ? `${r.prepMin} min` : '', ...(r.tags || [])].filter(Boolean).map(esc).join(' · ')}</div></div>
        <div class="right">${!last[r.id] ? '<span class="badge accent">nova</span>' : ''}${av.total ? `<span class="badge ${cls}">${av.ok}/${av.total}</span>` : ''}</div></button>`;
    })
    .join('');
}

export default {
  title: 'Receitas',
  actions: () => `<button type="button" class="icon-btn" data-act="ai" aria-label="Ideias com IA" title="Ideias novas com IA">✨</button>
    <button type="button" class="icon-btn" data-act="import" aria-label="Importar" title="Importar receita">⇣</button>
    <button type="button" class="icon-btn" data-act="new" aria-label="Nova receita" title="Nova receita">＋</button>`,
  render() {
    const tags = [...new Set(store.list('recipes').flatMap((r) => r.tags || []))].sort();
    const hasFav = store.list('recipes').some((r) => r.fav);
    return `<input id="rq" type="search" class="search" placeholder="Procurar receita ou ingrediente…" value="${esc(q)}" autocomplete="off">
      ${tags.length ? `<div class="chips">${['', ...(hasFav ? ['★'] : []), ...tags].map((t) => `<button type="button" class="chip ${t === tag ? 'on' : ''}" data-act="tag" data-t="${esc(t)}">${t ? esc(t) : 'Todas'}</button>`).join('')}</div>` : ''}
      <div id="rlist" class="card list-card">${listHtml()}</div>`;
  },
  onInput(el, ctx) {
    if (el.id === 'rq') { q = el.value; ctx.root.querySelector('#rlist').innerHTML = listHtml(); }
  },
  onClick(act, el, ctx) {
    if (commonClick(act, el)) return;
    if (act === 'tag') { tag = el.dataset.t; ctx.rerender(); }
    else if (act === 'new') openRecipeEditor(null);
    else if (act === 'import') openImportSheet();
    else if (act === 'ai') openAiIdeasSheet({});
    else if (act === 'samples') toast(`${L.loadSamples()} receitas adicionadas`);
  },
};
