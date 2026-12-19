// Folhas (modais) partilhadas entre ecrãs: planear, entrada do plano, receita, editores, IA.
import { store } from './store.js';
import {
  esc, fd, ymd, addDays, relDay, fmtDate, MEALS, fmtQty, fmtNum, parseIngredient, ingLine, CATEGORIES, LOCATIONS,
  guessCategory, guessLocation, UNITS, unitLabel, expiryInfo, norm, daysBetween,
} from './util.js';
import * as L from './logic.js';
import * as AI from './ai.js';
import { openSheet, toast, empty, options } from './ui.js';

// ---------- Fragmentos ----------
export function entryRow(p) {
  const badges = [];
  if (p.leftoverOf) badges.push('<span class="badge warn">🍱 sobras</span>');
  else if (L.leftoverChildren(p).length) badges.push('<span class="badge">+ almoço amanhã</span>');
  if (!p.leftoverOf && !p.cooked && L.prepNotes(p).length) badges.push(`<span class="badge ${p.prepDone ? 'ok' : 'accent'}">⏰ véspera</span>`);
  if (p.cooked) badges.push('<span class="badge ok">✓ feito</span>');
  return `<button type="button" class="entry ${p.leftoverOf ? 'leftover' : ''} ${p.cooked ? 'cooked' : ''}" data-act="entry" data-id="${p.id}">
    <span class="name">${esc(L.planName(p))}</span><span class="badges">${badges.join('')}</span></button>`;
}

export function slotHtml(date, meal) {
  const entries = store.list('plan').filter((p) => p.date === date && p.meal === meal).sort((a, b) => (a.leftoverOf ? -1 : 1) - (b.leftoverOf ? -1 : 1));
  return `<div class="slot"><div class="slot-label">${MEALS[meal]}</div>
    ${entries.map(entryRow).join('')}
    <button type="button" class="add-slot" data-act="add-slot" data-date="${date}" data-meal="${meal}">${entries.length ? '+ mais' : '+ Adicionar'}</button></div>`;
}

const statusIcon = { ok: '<span class="st ok">✓</span>', pouco: '<span class="st warn">◐</span>', falta: '<span class="st danger">✕</span>' };

function availLine(av) {
  if (!av.total) return '';
  const cls = av.ok === av.total ? 'ok' : av.ok / av.total >= 0.6 ? 'warn' : '';
  return `<span class="badge ${cls}">${av.ok}/${av.total} em casa</span>`;
}

export function commonClick(act, el) {
  switch (act) {
    case 'entry': openEntrySheet(el.dataset.id); return true;
    case 'add-slot': openAddPlanSheet(el.dataset.date, el.dataset.meal); return true;
    case 'recipe': openRecipeSheet(el.dataset.id); return true;
    case 'item': openItemEditor(el.dataset.id); return true;
    case 'shop-item': openShoppingEditor(el.dataset.id); return true;
  }
  return false;
}

function nextFreeSlot() {
  const t = ymd();
  const plan = store.list('plan');
  for (let i = 0; i < 14; i++) {
    const d = addDays(t, i);
    for (const m of ['almoco', 'jantar']) {
      if (i === 0 && m === 'almoco' && new Date().getHours() >= 14) continue;
      if (!plan.some((p) => p.date === d && p.meal === m)) return { date: d, meal: m };
    }
  }
  return { date: addDays(t, 1), meal: 'jantar' };
}

function toggleLeftoverField(root, on) {
  const f = root.querySelector('[data-leftover-field]');
  if (f) f.hidden = !on;
}

// ---------- Planear uma refeição ----------
export function openAddPlanSheet(date, meal, recipeId = null) {
  if (!date) ({ date, meal } = nextFreeSlot());
  const st = { tab: 'sug', q: '', recipeId, date, meal };

  const recipeList = () => {
    const q = norm(st.q);
    const list = store.list('recipes').filter((r) => !q || norm(r.name + ' ' + (r.tags || []).join(' ')).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    if (!list.length) return empty(store.list('recipes').length ? 'Nenhuma receita encontrada.' : 'Ainda não tens receitas.');
    return list.map((r) => `<button type="button" class="pick" data-act="pick" data-id="${r.id}"><span class="grow">${esc(r.name)}${r.fav ? ' ★' : ''}</span>${availLine(L.recipeAvailability(r))}</button>`).join('');
  };

  const body = () => {
    const head = `<p class="muted center">${relDay(st.date)}, ${fmtDate(st.date)} · ${MEALS[st.meal]}</p>`;
    if (st.recipeId || st.text != null) return head + configForm();
    const tabs = `<div class="seg">${[['sug', 'Sugestões'], ['rec', 'Receitas'], ['txt', 'Texto livre']].map(([k, l]) => `<button type="button" data-act="tab" data-k="${k}" class="${st.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    let content = '';
    if (st.tab === 'sug') {
      const sugg = L.suggestions({ date: st.date, limit: 6 });
      content =
        (sugg.length
          ? sugg.map((s) => `<button type="button" class="sugg" data-act="pick" data-id="${s.recipe.id}">
              <div class="row-top"><b>${esc(s.recipe.name)}</b>${s.isNew ? '<span class="badge accent">nova</span>' : ''}</div>
              <div class="small muted">${s.reasons.map(esc).join(' · ')}</div></button>`).join('')
          : empty('Ainda não há receitas para sugerir.', '<button type="button" class="btn secondary" data-act="samples">Carregar receitas de exemplo</button>')) +
        `<button type="button" class="btn ai block" data-act="ai">✨ Ideias novas com IA</button>`;
    } else if (st.tab === 'rec') {
      content = `<input id="pq" type="search" placeholder="Procurar receita…" value="${esc(st.q)}" autocomplete="off"><div id="plist" class="picklist">${recipeList()}</div>`;
    } else {
      content = `<form data-form="text"><label class="field"><span>O que vão comer?</span><input name="text" required placeholder="Ex.: Jantar fora, Pizza, Restos"></label>
        <button class="btn block">Continuar</button></form>`;
    }
    return head + tabs + content;
  };

  const configForm = () => {
    const r = store.get('recipes', st.recipeId);
    const servings = st.servings || store.settings.servings || 2;
    let info = '';
    if (r) {
      const av = L.recipeAvailability(r, servings / (r.servings || 1));
      const notes = [r.prepAhead, av.frozen.length ? 'Descongelar: ' + av.frozen.map((i) => i.name).join(', ') : ''].filter(Boolean);
      info = `${notes.length ? `<div class="note">⏰ Na véspera: ${notes.map(esc).join(' · ')}</div>` : ''}
        ${av.missing.length || av.low.length ? `<p class="small muted">Em falta: ${[...av.missing, ...av.low].map((i) => esc(i.name)).join(', ')}</p>` : av.total ? '<p class="small ok-text">Tens todos os ingredientes.</p>' : ''}`;
    }
    const tomorrowLunch = store.list('plan').filter((p) => p.date === addDays(st.date, 1) && p.meal === 'almoco');
    return `<form data-form="add">
      <h3 class="center">${esc(r ? r.name : st.text)}</h3>${info}
      <div class="grid2">
        <label class="field"><span>Dia</span><input type="date" name="date" value="${st.date}" required></label>
        <label class="field"><span>Refeição</span><select name="meal">${options(Object.entries(MEALS), st.meal)}</select></label>
      </div>
      <label class="field"><span>Pessoas</span><input type="number" name="servings" min="1" step="1" value="${servings}" inputmode="numeric"></label>
      <label class="toggle"><input type="checkbox" name="leftovers"> <span>🍱 Fazer a mais para o <b>almoço do dia seguinte</b> (sobras)${tomorrowLunch.length ? `<br><small class="muted">Já tem: ${tomorrowLunch.map((p) => esc(L.planName(p))).join(', ')}</small>` : ''}</span></label>
      <label class="field" data-leftover-field hidden><span>Doses de sobras</span><input type="number" name="leftoverServings" min="1" step="1" value="${servings}" inputmode="numeric"></label>
      <label class="field"><span>Nota (opcional)</span><input name="note" placeholder="Ex.: tirar o peixe do congelador"></label>
      <button class="btn block">Adicionar ao plano</button>
      <button type="button" class="btn ghost block" data-act="back">Escolher outra</button>
    </form>`;
  };

  const sheet = openSheet({
    title: 'Planear refeição',
    body,
    full: true,
    onClick(act, el, e, s) {
      if (act === 'tab') { st.tab = el.dataset.k; s.refresh(); }
      else if (act === 'pick') { st.recipeId = el.dataset.id; s.refresh(); }
      else if (act === 'back') { st.recipeId = null; st.text = null; s.refresh(); }
      else if (act === 'samples') { const n = L.loadSamples(); toast(`${n} receitas adicionadas`); s.refresh(); }
      else if (act === 'ai') openAiIdeasSheet({ meal: MEALS[st.meal].toLowerCase(), onPick: (r) => { st.recipeId = r.id; s.refresh(); } });
    },
    onInput(el, s) {
      if (el.id === 'pq') { st.q = el.value; s.body.querySelector('#plist').innerHTML = recipeList(); }
    },
    onChange(el, s) {
      if (el.name === 'meal' || el.name === 'date') { st[el.name] = el.value; }
      if (el.name === 'leftovers') toggleLeftoverField(s.body, el.checked);
    },
    onSubmit(form, s) {
      const v = fd(form);
      if (form.dataset.form === 'text') { st.text = v.text.trim(); s.refresh(); return; }
      L.addPlan({ date: v.date, meal: v.meal, recipeId: st.recipeId, text: st.text || '', servings: v.servings, leftovers: !!v.leftovers, leftoverServings: v.leftoverServings, note: v.note });
      toast(v.leftovers ? `Adicionado (+ ${v.leftoverServings} doses de sobras para o almoço seguinte)` : 'Adicionado ao plano');
      s.close();
    },
  });
  return sheet;
}

// ---------- Entrada do plano ----------
export function openEntrySheet(id) {
  openSheet({
    title: () => {
      const p = store.get('plan', id);
      return p ? `${relDay(p.date)} · ${MEALS[p.meal]}` : '';
    },
    body: () => {
      const p = store.get('plan', id);
      if (!p) return empty('Esta refeição já não existe.');
      const r = store.get('recipes', p.recipeId);
      const parent = p.leftoverOf && store.get('plan', p.leftoverOf);
      const kids = L.leftoverChildren(p);
      const notes = L.prepNotes(p);
      // As sobras já foram contadas (compras e stock) no jantar original
      const av = r && !parent && !p.cooked ? L.recipeAvailability(r, L.planFactor(p)) : null;
      const missing = av ? [...av.missing, ...av.low] : [];
      const leftoverDoses = kids.reduce((n, k) => n + (Number(k.servings) || 0), 0);
      return `<h3 class="center">${esc(L.planName(p))}</h3>
        ${parent ? `<div class="note">🍱 Sobras do jantar de ${relDay(parent.date).toLowerCase()} (${fmtDate(parent.date)}). Os ingredientes já contam nessa refeição.</div>` : ''}
        ${notes.length ? `<label class="toggle note"><input type="checkbox" data-act="prep" ${p.prepDone ? 'checked' : ''}><span>⏰ Na véspera: ${notes.map(esc).join(' · ')}</span></label>` : ''}
        ${missing.length ? `<div class="card tight"><div class="small">Em falta: ${missing.map((i) => esc(i.name)).join(', ')}</div><button type="button" class="btn small secondary" data-act="missing">Adicionar à lista de compras</button></div>` : ''}
        <form data-form="entry">
          <div class="grid2">
            <label class="field"><span>Dia</span><input type="date" name="date" value="${p.date}"></label>
            <label class="field"><span>Refeição</span><select name="meal">${options(Object.entries(MEALS), p.meal)}</select></label>
          </div>
          <label class="field"><span>${parent ? 'Doses de sobras' : 'Pessoas a comer'}</span><input type="number" name="servings" min="1" value="${p.servings || 2}" inputmode="numeric"></label>
          ${!parent ? `<label class="toggle"><input type="checkbox" name="leftovers" ${kids.length ? 'checked' : ''}><span>🍱 Fazer a mais para o almoço do dia seguinte</span></label>
            <label class="field" data-leftover-field ${kids.length ? '' : 'hidden'}><span>Doses de sobras</span><input type="number" name="leftoverServings" min="1" value="${leftoverDoses || p.servings || 2}" inputmode="numeric"></label>
            <label class="field"><span>Nota de preparação</span><input name="note" value="${esc(p.note || '')}" placeholder="Ex.: descongelar o peixe"></label>` : ''}
          <button class="btn block">Guardar alterações</button>
        </form>
        <div class="btn-row">
          ${r ? `<button type="button" class="btn secondary" data-act="view">Ver receita</button>` : ''}
          ${p.cooked ? `<button type="button" class="btn secondary" data-act="uncook">Desmarcar ${parent ? 'comido' : 'feito'}</button>`
            : parent ? `<button type="button" class="btn secondary" data-act="eaten">Comido ✓</button>`
            : `<button type="button" class="btn secondary" data-act="cook">Cozinhado ✓</button>`}
        </div>
        <button type="button" class="btn danger block" data-act="del">Remover do plano</button>`;
    },
    onChange(el, s) {
      if (el.name === 'leftovers') toggleLeftoverField(s.body, el.checked);
    },
    onClick(act, el, e, s) {
      const p = store.get('plan', id);
      if (!p) return;
      if (act === 'prep') { store.put('plan', { ...p, prepDone: el.checked }); }
      else if (act === 'view') openRecipeSheet(p.recipeId);
      else if (act === 'missing') { const n = L.addMissingToShopping(store.get('recipes', p.recipeId), L.planFactor(p)); toast(`${n} itens na lista de compras`); }
      else if (act === 'cook') openCookSheet(p, () => s.refresh());
      else if (act === 'eaten') { store.put('plan', { ...p, cooked: true }); toast('Sobras marcadas como comidas'); s.refresh(); }
      else if (act === 'uncook') { store.put('plan', { ...p, cooked: false }); s.refresh(); }
      else if (act === 'del') {
        if (confirm('Remover esta refeição do plano?' + (L.leftoverChildren(p).length ? ' As sobras planeadas também serão removidas.' : ''))) { L.removePlan(p); s.close(); }
      }
    },
    onSubmit(form, s) {
      const p = store.get('plan', id);
      const v = fd(form);
      store.batch(() => {
        const np = store.put('plan', { ...p, date: v.date, meal: v.meal, servings: Number(v.servings) || p.servings, note: v.note ?? p.note });
        if (!p.leftoverOf) L.setLeftovers(np, v.leftovers ? Number(v.leftoverServings) || np.servings : 0);
      });
      toast('Guardado');
      s.close();
    },
  });
}

// ---------- Cozinhado: descontar stock ----------
export function openCookSheet(p, done) {
  const r = store.get('recipes', p.recipeId);
  const st = {
    servings: Number(p.servings) || store.settings.servings || 2,
    leftovers: L.leftoverChildren(p).reduce((n, k) => n + (Number(k.servings) || 0), 0),
    rows: [],
    off: new Set(),
  };
  const calc = () => {
    st.rows = r ? L.cookPreview(p, (st.servings + st.leftovers) / (r.servings || 1)) : [];
    st.off.clear();
  };
  calc();
  openSheet({
    title: 'Marcar como cozinhado',
    body: () => `<h3 class="center">${esc(L.planName(p))}</h3>
      <div class="grid2">
        <label class="field"><span>Pessoas que comeram</span><input type="number" name="servings" min="1" step="1" value="${st.servings}" inputmode="numeric"></label>
        <label class="field"><span>Doses de sobras feitas</span><input type="number" name="leftovers" min="0" step="1" value="${st.leftovers}" inputmode="numeric"></label>
      </div>
      ${r ? `<p class="small muted">Receita para ${r.servings || '?'} pessoas, ajustada a ${st.servings + st.leftovers} doses.${st.leftovers ? ' As sobras ficam no almoço do dia seguinte.' : ''}</p>` : ''}
      ${st.rows.length ? `<p class="small muted">Quanto foi gasto de cada produto (podes corrigir ou desmarcar):</p>
      <div class="list">${st.rows.map((row, i) => `<div class="row cook-row">
          <input type="checkbox" data-i="${i}" ${st.off.has(i) ? '' : 'checked'} aria-label="Descontar ${esc(row.item.name)}">
          <span class="grow">${esc(row.item.name)}<br><small class="muted">em stock: ${fmtQty(row.item.qty, row.item.unit)}</small></span>
          <input type="number" class="qty-in" data-q="${i}" step="any" min="0" value="${row.used}" inputmode="decimal" aria-label="Quantidade gasta">
          <span class="unit small">${esc(unitLabel(row.item.unit || 'un'))}</span></div>`).join('')}</div>`
        : `<p class="small muted">${r ? 'Nenhum ingrediente desta receita está registado no stock.' : 'Refeição sem receita: não há nada a descontar.'}</p>`}
      <button type="button" class="btn block" data-act="ok">Confirmar</button>`,
    onChange(el, s) {
      if (el.name === 'servings' || el.name === 'leftovers') {
        st[el.name] = Math.max(el.name === 'servings' ? 1 : 0, Math.round(Number(el.value) || 0));
        calc();
        s.refresh();
      } else if (el.dataset.i != null) {
        const i = Number(el.dataset.i);
        if (el.checked) st.off.delete(i); else st.off.add(i);
      }
    },
    onInput(el) {
      if (el.dataset.q != null) st.rows[Number(el.dataset.q)].used = Math.max(0, Number(String(el.value).replace(',', '.')) || 0);
    },
    onClick(act, el, e, s) {
      if (act !== 'ok') return;
      const chosen = st.rows.filter((_, i) => !st.off.has(i) && st.rows[i].used > 0);
      L.applyCook(p, chosen, { servings: st.servings, leftovers: st.leftovers });
      toast(chosen.length ? `Feito! Stock atualizado (${chosen.length})` : 'Marcado como feito');
      s.close();
      done?.();
    },
  });
}

// ---------- Receita ----------
export function openRecipeSheet(id) {
  openSheet({
    full: true,
    title: () => store.get('recipes', id)?.name || 'Receita',
    body: () => {
      const r = store.get('recipes', id);
      if (!r) return empty('Esta receita foi apagada.');
      const av = L.recipeAvailability(r);
      const last = L.lastEatenMap()[r.id];
      return `<div class="recipe-meta">
          <button type="button" class="fav ${r.fav ? 'on' : ''}" data-act="fav" aria-label="Favorita">${r.fav ? '★' : '☆'}</button>
          <span>👥 ${r.servings || '?'}</span>${r.prepMin ? `<span>⏱ ${r.prepMin} min</span>` : ''}${availLine(av)}
        </div>
        ${(r.tags || []).length ? `<div class="chips">${r.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
        <p class="small muted">${last ? `Última vez: ${fmtDate(last)} (há ${daysBetween(last, ymd())} dias)` : 'Ainda não a fizeram.'}</p>
        ${r.prepAhead ? `<div class="note">⏰ Na véspera: ${esc(r.prepAhead)}</div>` : ''}
        <h4>Ingredientes</h4>
        <ul class="ing">${av.rows.map((row) => `<li>${row.ing.qty == null && row.status === 'falta' ? '<span class="st">·</span>' : statusIcon[row.status]}<span>${esc(ingLine(row.ing))}</span></li>`).join('')}</ul>
        ${r.steps ? `<h4>Preparação</h4><div class="steps">${esc(r.steps)}</div>` : ''}
        ${r.notes ? `<h4>Notas</h4><div class="steps">${esc(r.notes)}</div>` : ''}
        ${r.sourceUrl ? `<p class="small"><a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">Ver original ↗</a></p>` : ''}
        <div class="btn-row">
          <button type="button" class="btn" data-act="plan">Planear</button>
          <button type="button" class="btn secondary" data-act="missing">Em falta → lista</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn secondary" data-act="edit">Editar</button>
          <button type="button" class="btn danger" data-act="del">Apagar</button>
        </div>`;
    },
    onClick(act, el, e, s) {
      const r = store.get('recipes', id);
      if (!r) return;
      if (act === 'fav') { store.put('recipes', { ...r, fav: !r.fav }); s.refresh(); }
      else if (act === 'plan') openAddPlanSheet(null, null, r.id);
      else if (act === 'missing') { const n = L.addMissingToShopping(r, (store.settings.servings || r.servings) / (r.servings || 1)); toast(n ? `${n} itens na lista de compras` : 'Tens tudo em casa'); }
      else if (act === 'edit') openRecipeEditor(r.id, null, () => s.refresh());
      else if (act === 'del') { if (confirm(`Apagar a receita "${r.name}"?`)) { store.remove('recipes', r.id); s.close(); } }
    },
  });
}

export function openRecipeEditor(id, preset = null, done) {
  const r = id ? store.get('recipes', id) : { name: '', servings: store.settings.servings || 2, prepMin: '', tags: [], ingredients: [], steps: '', prepAhead: '', sourceUrl: '', notes: '', ...(preset || {}) };
  openSheet({
    full: true,
    title: id ? 'Editar receita' : 'Nova receita',
    body: () => `<form data-form="recipe">
      <label class="field"><span>Nome</span><input name="name" required value="${esc(r.name)}"></label>
      <div class="grid2">
        <label class="field"><span>Pessoas</span><input type="number" name="servings" min="1" value="${esc(r.servings)}"></label>
        <label class="field"><span>Tempo (min)</span><input type="number" name="prepMin" min="0" value="${esc(r.prepMin)}"></label>
      </div>
      <label class="field"><span>Etiquetas (separadas por vírgula)</span><input name="tags" value="${esc((r.tags || []).join(', '))}" placeholder="peixe, rápido"></label>
      <label class="field"><span>Ingredientes — um por linha</span><textarea name="ingredients" rows="8" placeholder="200 g arroz&#10;2 cebolas&#10;1 lata de atum&#10;sal q.b.">${esc((r.ingredients || []).map(ingLine).join('\n'))}</textarea></label>
      <label class="field"><span>Preparação</span><textarea name="steps" rows="7">${esc(r.steps)}</textarea></label>
      <label class="field"><span>Na véspera (descongelar, demolhar, marinar…)</span><input name="prepAhead" value="${esc(r.prepAhead)}"></label>
      <label class="field"><span>Notas</span><textarea name="notes" rows="2">${esc(r.notes || '')}</textarea></label>
      <label class="field"><span>Link original</span><input name="sourceUrl" type="url" value="${esc(r.sourceUrl || '')}"></label>
      <button class="btn block">Guardar receita</button>
    </form>`,
    onSubmit(form, s) {
      const v = fd(form);
      const saved = store.put('recipes', {
        ...(id ? store.get('recipes', id) : { fav: false }),
        name: v.name.trim(),
        servings: Number(v.servings) || 2,
        prepMin: Number(v.prepMin) || 0,
        tags: v.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
        ingredients: v.ingredients.split('\n').map(parseIngredient).filter((i) => i && i.name),
        steps: v.steps.trim(),
        prepAhead: v.prepAhead.trim(),
        notes: v.notes.trim(),
        sourceUrl: v.sourceUrl.trim(),
      });
      toast('Receita guardada');
      s.close();
      done?.(saved);
    },
  });
}

// ---------- Importar receita ----------
export function openImportSheet() {
  const st = { busy: false };
  openSheet({
    title: 'Importar receita',
    body: () => {
      if (!AI.aiEnabled())
        return `<p>Para importar receitas de sites ou de texto, liga o Gemini (gratuito) em <a href="#/definicoes" data-close>Definições</a>.</p>
          <button type="button" class="btn block" data-act="manual">Criar receita à mão</button>`;
      return `<form data-form="url"><label class="field"><span>Link da receita</span><input name="url" type="url" required placeholder="https://…"></label>
        <button class="btn block" ${st.busy ? 'disabled' : ''}>${st.busy === 'url' ? 'A ler a receita…' : 'Importar do link'}</button></form>
        <p class="center muted small">ou</p>
        <form data-form="text"><label class="field"><span>Colar o texto da receita</span><textarea name="text" rows="6" required></textarea></label>
        <button class="btn secondary block" ${st.busy ? 'disabled' : ''}>${st.busy === 'text' ? 'A converter…' : 'Converter texto'}</button></form>
        <button type="button" class="btn ghost block" data-act="manual">Criar à mão</button>`;
    },
    onClick(act, el, e, s) {
      if (act === 'manual') { s.close(); openRecipeEditor(null); }
    },
    async onSubmit(form, s) {
      const v = fd(form);
      st.busy = form.dataset.form;
      s.refresh();
      try {
        const rec = st.busy === 'url' ? await AI.importFromUrl(v.url.trim()) : await AI.parseText(v.text);
        s.close();
        openRecipeEditor(null, rec);
      } catch (err) {
        toast(err.message, 5000);
        st.busy = false;
        s.refresh();
      }
    },
  });
}

// ---------- Ideias novas com IA ----------
export function openAiIdeasSheet({ meal = '', onPick } = {}) {
  const st = { busy: false, list: null, extra: '' };
  const run = async (s) => {
    st.busy = true; s.refresh();
    try {
      const items = store.list('items').filter((i) => (Number(i.qty) || 0) > 0);
      const t = ymd();
      const recent = store.list('plan').filter((p) => p.date >= addDays(t, -10) && p.date <= addDays(t, 7)).map(L.planName);
      st.list = await AI.suggestNew({
        meal, extra: st.extra,
        stock: items.map((i) => i.name),
        expiring: L.expiringItems().map((i) => `${i.name} (${expiryInfo(i.expiry).label})`),
        recent: [...new Set(recent)],
        existing: store.list('recipes').map((r) => r.name),
      });
    } catch (e) { toast(e.message, 5000); }
    st.busy = false; s.refresh();
  };
  openSheet({
    full: true,
    title: '✨ Ideias novas',
    body: () => {
      if (!AI.aiEnabled())
        return `<p>As ideias com IA usam o Gemini com uma chave gratuita do Google AI Studio.</p><p>Configura-a em <a href="#/definicoes" data-close>Definições</a>.</p>`;
      return `<form data-form="ai"><label class="field"><span>Algum pedido? (opcional)</span><input name="extra" value="${esc(st.extra)}" placeholder="Ex.: rápido, com frango, sem forno"></label>
        <button class="btn ai block" ${st.busy ? 'disabled' : ''}>${st.busy ? 'A pensar…' : st.list ? 'Outras ideias' : 'Gerar ideias'}</button></form>
        ${(st.list || []).map((r, i) => `<div class="sugg static"><div class="row-top"><b>${esc(r.name)}</b><span class="muted small">${r.prepMin ? r.prepMin + ' min' : ''}</span></div>
          ${r.why ? `<div class="small">${esc(r.why)}</div>` : ''}
          <div class="small muted">${r.ingredients.map((x) => esc(x.name)).join(', ')}</div>
          <div class="btn-row"><button type="button" class="btn small" data-act="save" data-i="${i}">${onPick ? 'Guardar e escolher' : 'Guardar no livro'}</button>
          <button type="button" class="btn small secondary" data-act="see" data-i="${i}">Ver / editar</button></div></div>`).join('')}`;
    },
    onSubmit(form, s) { st.extra = fd(form).extra || ''; run(s); },
    onClick(act, el, e, s) {
      const r = st.list?.[Number(el.dataset.i)];
      if (!r) return;
      const toSave = () => { const { why, ...rest } = r; return { ...rest, tags: [...new Set([...(r.tags || []), 'ia'])], notes: why || '', fav: false }; };
      if (act === 'save') {
        const saved = store.put('recipes', toSave());
        toast('Receita guardada');
        st.list.splice(Number(el.dataset.i), 1);
        if (onPick) { s.close(); onPick(saved); } else s.refresh();
      } else if (act === 'see') {
        openRecipeEditor(null, toSave(), (saved) => {
          st.list.splice(Number(el.dataset.i), 1);
          if (onPick) { s.close(); onPick(saved); } else s.refresh();
        });
      }
    },
  });
}

// ---------- Stock ----------
export function openItemEditor(id, preset = null) {
  const base = id ? store.get('items', id) : null;
  const it = base || (() => {
    const cat = preset?.category || guessCategory(preset?.name || '');
    return { name: '', qty: 1, unit: 'un', category: cat, location: guessLocation(cat), minQty: 0, expiry: '', ...(preset || {}) };
  })();
  openSheet({
    title: id ? 'Editar produto' : 'Novo produto',
    body: () => `<form data-form="item">
      <label class="field"><span>Nome</span><input name="name" required value="${esc(it.name)}"></label>
      <div class="grid2">
        <label class="field"><span>Quantidade</span><input type="number" name="qty" step="any" min="0" value="${esc(it.qty)}" inputmode="decimal"></label>
        <label class="field"><span>Unidade</span><select name="unit">${options(UNITS.filter((u) => u !== 'q.b.').map((u) => [u, unitLabel(u)]), it.unit)}</select></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Local</span><select name="location">${options(Object.entries(LOCATIONS), it.location)}</select></label>
        <label class="field"><span>Secção</span><select name="category">${options(CATEGORIES.map((c) => [c, c]), it.category)}</select></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Validade</span><input type="date" name="expiry" value="${esc(it.expiry || '')}"></label>
        <label class="field"><span>Stock mínimo</span><input type="number" name="minQty" step="any" min="0" value="${esc(it.minQty || 0)}" inputmode="decimal"></label>
      </div>
      <p class="small muted">Com stock mínimo, o produto vai para a lista de compras quando baixar desse valor.</p>
      <button class="btn block">Guardar</button>
      ${id ? `<div class="btn-row"><button type="button" class="btn secondary" data-act="to-list">→ Lista de compras</button><button type="button" class="btn danger" data-act="del">Apagar</button></div>` : ''}
    </form>`,
    onChange(el, s) {
      if (el.name === 'name' && !id) {
        const cat = guessCategory(el.value);
        const f = s.body.querySelector('form');
        f.category.value = cat;
        f.location.value = guessLocation(cat);
      }
    },
    onClick(act, el, e, s) {
      const cur = store.get('items', id);
      if (act === 'del' && cur && confirm(`Apagar "${cur.name}" do stock?`)) { store.remove('items', id); s.close(); }
      if (act === 'to-list' && cur) { L.addShopping({ name: cur.name, qty: Number(cur.minQty) > 0 ? Math.max(1, cur.minQty - cur.qty) : 1, unit: cur.unit, itemId: cur.id, category: cur.category }); toast('Adicionado à lista'); }
    },
    onSubmit(form, s) {
      const v = fd(form);
      store.put('items', { ...(base || {}), name: v.name.trim(), qty: Number(v.qty) || 0, unit: v.unit, location: v.location, category: v.category, expiry: v.expiry, minQty: Number(v.minQty) || 0 });
      toast('Guardado');
      s.close();
    },
  });
}

// ---------- Item da lista de compras ----------
export function openShoppingEditor(id) {
  const it = store.get('shopping', id);
  if (!it) return;
  openSheet({
    title: 'Item da lista',
    body: () => `<form data-form="shop">
      <label class="field"><span>Nome</span><input name="name" required value="${esc(it.name)}"></label>
      <div class="grid2">
        <label class="field"><span>Quantidade</span><input type="number" name="qty" step="any" min="0" value="${esc(it.qty ?? '')}" inputmode="decimal"></label>
        <label class="field"><span>Unidade</span><select name="unit">${options([['', '—'], ...UNITS.filter((u) => u !== 'q.b.').map((u) => [u, unitLabel(u)])], it.unit)}</select></label>
      </div>
      <label class="field"><span>Secção</span><select name="category">${options(CATEGORIES.map((c) => [c, c]), it.category)}</select></label>
      <button class="btn block">Guardar</button>
      <button type="button" class="btn danger block" data-act="del">Remover da lista</button></form>`,
    onClick(act, el, e, s) {
      if (act === 'del') { store.remove('shopping', id); s.close(); }
    },
    onSubmit(form, s) {
      const v = fd(form);
      store.put('shopping', { ...store.get('shopping', id), name: v.name.trim(), qty: v.qty === '' ? null : Number(v.qty), unit: v.unit, category: v.category, source: 'manual' });
      s.close();
    },
  });
}

// ---------- Gerar lista de compras ----------
export function openGenerateSheet(defaultFrom) {
  const t = ymd();
  const st = { from: defaultFrom && defaultFrom > t ? defaultFrom : t };
  st.to = addDays(st.from, 6);
  openSheet({
    title: 'Gerar lista de compras',
    body: () => {
      const meals = L.plannedInRange(st.from, st.to);
      return `<p class="small muted">Junta os ingredientes das refeições planeadas (incluindo doses para sobras), desconta o que já há em stock e acrescenta os produtos abaixo do mínimo.</p>
        <div class="grid2">
          <label class="field"><span>De</span><input type="date" name="from" value="${st.from}"></label>
          <label class="field"><span>Até</span><input type="date" name="to" value="${st.to}"></label>
        </div>
        <p><b>${meals.length}</b> refeições com receita neste período.</p>
        <button type="button" class="btn block" data-act="go">Gerar lista</button>
        <p class="small muted">Os itens gerados antes e ainda não comprados são substituídos; os que adicionaste à mão ficam.</p>`;
    },
    onChange(el, s) {
      if (el.name === 'from' || el.name === 'to') { st[el.name] = el.value; s.refresh(); }
    },
    onClick(act, el, e, s) {
      if (act !== 'go') return;
      const n = L.generateShopping(st.from, st.to);
      toast(n ? `${n} itens na lista` : 'Já tens tudo o que precisas!');
      s.close();
      location.hash = '#/compras';
    },
  });
}
export { fmtNum };
