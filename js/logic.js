// Regras de negócio: stock vs receitas, sugestões, lista de compras, sobras, preparação na véspera.
import { store } from './store.js';
import { ymd, addDays, daysBetween, toBase, matchScore, nameKey, guessCategory, guessLocation, normUnit, hash, parseIngredient } from './util.js';
import { SAMPLE_RECIPES } from './seed.js';

// ---------- Stock ----------
export function stockMatches(name, itemId) {
  const linked = itemId && store.get('items', itemId);
  if (linked) return [linked];
  let best = 0.5;
  let out = [];
  for (const it of store.list('items')) {
    const s = matchScore(it.name, name);
    if (s > best + 1e-9) { best = s; out = [it]; }
    else if (Math.abs(s - best) < 1e-9 && s >= 0.5) out.push(it);
  }
  return out.sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999'));
}

export function ingredientStatus(ing, factor = 1) {
  const m = stockMatches(ing.name, ing.itemId);
  const have = m.filter((i) => (Number(i.qty) || 0) > 0);
  if (!have.length) return { status: 'falta', items: m };
  if (ing.qty == null) return { status: 'ok', items: have };
  const need = toBase(ing.qty * factor, ing.unit);
  let sum = 0;
  let compat = false;
  for (const i of have) {
    const b = toBase(Number(i.qty), i.unit);
    if (b.unit === need.unit) { sum += b.qty; compat = true; }
  }
  if (!compat) return { status: 'ok', items: have };
  return { status: sum + 1e-9 >= need.qty ? 'ok' : 'pouco', items: have, have: sum, need: need.qty, unit: need.unit };
}

export function expiringItems(days = 3) {
  const t = ymd();
  return store
    .list('items')
    .filter((i) => i.expiry && (Number(i.qty) || 0) > 0 && daysBetween(t, i.expiry) <= days)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
}
export const lowItems = () => store.list('items').filter((i) => Number(i.minQty) > 0 && (Number(i.qty) || 0) < Number(i.minQty));

export function recipeAvailability(r, factor = 1) {
  const expiring = new Set(expiringItems().map((i) => i.id));
  const res = { total: 0, ok: 0, missing: [], low: [], expiring: [], frozen: [], rows: [] };
  for (const ing of r.ingredients || []) {
    const st = ingredientStatus(ing, factor);
    res.rows.push({ ing, ...st });
    for (const it of st.items) if (expiring.has(it.id) && !res.expiring.includes(it)) res.expiring.push(it);
    if (st.status !== 'falta' && st.items.length && st.items.every((i) => i.location === 'congelador')) res.frozen.push(st.items[0]);
    if (ing.qty == null) continue; // q.b. não conta para o total
    res.total++;
    if (st.status === 'ok') res.ok++;
    else if (st.status === 'pouco') res.low.push(ing);
    else res.missing.push(ing);
  }
  return res;
}

// ---------- Plano ----------
export const leftoverChildren = (p) => store.list('plan').filter((x) => x.leftoverOf === p.id);
export const planName = (p) => store.get('recipes', p.recipeId)?.name || p.text || '(sem nome)';

export function totalServings(p) {
  return (Number(p.servings) || 0) + leftoverChildren(p).reduce((s, c) => s + (Number(c.servings) || 0), 0);
}
export function planFactor(p) {
  const r = store.get('recipes', p.recipeId);
  if (!r) return 1;
  return (totalServings(p) || r.servings || 1) / (r.servings || 1);
}

export function addPlan({ date, meal, recipeId, text, servings, leftovers, leftoverServings, note }) {
  return store.batch(() => {
    const p = store.put('plan', { date, meal, recipeId: recipeId || null, text: text || '', servings: Number(servings) || store.settings.servings || 2, cooked: false, note: note || '' });
    if (leftovers) addLeftover(p, leftoverServings);
    return p;
  });
}
export function addLeftover(p, servings) {
  return store.put('plan', {
    date: addDays(p.date, 1), meal: 'almoco', recipeId: p.recipeId || null, text: p.text || '',
    servings: Number(servings) || Number(p.servings) || store.settings.servings || 2, leftoverOf: p.id, cooked: false,
  });
}
// Define as doses de sobras de uma refeição (0 = sem sobras)
export function setLeftovers(p, n) {
  n = Number(n) || 0;
  const kids = leftoverChildren(p);
  if (n > 0) {
    if (kids.length) store.put('plan', { ...kids[0], servings: n, date: addDays(p.date, 1) });
    else addLeftover(p, n);
    kids.slice(1).forEach((k) => store.remove('plan', k.id));
  } else kids.forEach((k) => store.remove('plan', k.id));
}
export function removePlan(p) {
  store.batch(() => {
    leftoverChildren(p).forEach((c) => store.remove('plan', c.id));
    store.remove('plan', p.id);
  });
}

// Notas de preparação na véspera: as da receita + descongelar o que está no congelador
export function prepNotes(p) {
  if (p.leftoverOf || p.cooked) return [];
  const r = store.get('recipes', p.recipeId);
  const notes = [];
  if (r?.prepAhead) notes.push(r.prepAhead);
  if (p.note) notes.push(p.note);
  if (r) {
    const frozen = recipeAvailability(r).frozen;
    if (frozen.length) notes.push('Descongelar: ' + frozen.map((i) => i.name).join(', '));
  }
  return notes;
}

// Data da última vez que cada receita foi comida (planeada no passado ou marcada como feita)
export function lastEatenMap() {
  const t = ymd();
  const m = {};
  for (const p of store.list('plan')) {
    if (!p.recipeId || p.leftoverOf) continue;
    if (!(p.cooked || p.date < t)) continue;
    if (!m[p.recipeId] || p.date > m[p.recipeId]) m[p.recipeId] = p.date;
  }
  return m;
}

// ---------- Sugestões ----------
export function suggestions({ date = ymd(), limit = 6 } = {}) {
  const t = ymd();
  const last = lastEatenMap();
  const near = new Set(store.list('plan').filter((p) => p.recipeId && Math.abs(daysBetween(date, p.date)) <= 4).map((p) => p.recipeId));
  return store
    .list('recipes')
    .map((r) => {
      const av = recipeAvailability(r);
      const reasons = [];
      let score = 0;
      if (av.total) {
        score += (av.ok / av.total) * 50;
        reasons.push(av.ok === av.total ? 'Tens tudo em casa' : `${av.ok}/${av.total} ingredientes em casa`);
      }
      if (av.expiring.length) {
        score += 15 * Math.min(av.expiring.length, 2);
        reasons.push('Aproveita: ' + av.expiring.map((i) => i.name).join(', '));
      }
      const l = last[r.id];
      if (!l) {
        score += 12;
        reasons.push('Nova — ainda não a fizeram');
      } else {
        const d = daysBetween(l, t);
        score += Math.min(d, 30) * 0.8;
        if (d < 5) score -= 20;
        if (d >= 14) reasons.push(`Não a fazem há ${d} dias`);
      }
      if (near.has(r.id)) { score -= 30; reasons.push('Já está planeada esta semana'); }
      if (r.fav) score += 8;
      score += hash(r.id + date) * 6;
      return { recipe: r, score, reasons, av, isNew: !l };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ---------- Lista de compras ----------
const roundUp = (q, unit) => (unit === 'g' || unit === 'ml' ? Math.ceil(q / 10) * 10 : unit === 'un' ? Math.ceil(q) : Math.ceil(q * 4) / 4);

export function addShopping(x, source = 'manual') {
  const existing = store.list('shopping').find((s) => !s.checked && matchScore(s.name, x.name) >= 1.5 && (s.unit === x.unit || s.qty == null || x.qty == null));
  if (existing) {
    if (existing.qty != null && x.qty != null) {
      const a = toBase(existing.qty, existing.unit);
      const b = toBase(x.qty, x.unit);
      if (a.unit === b.unit) store.put('shopping', { ...existing, qty: a.qty + b.qty, unit: a.unit });
    }
    return existing;
  }
  const category = x.category || store.get('items', x.itemId)?.category || guessCategory(x.name);
  return store.put('shopping', { name: x.name, qty: x.qty ?? null, unit: x.unit || '', category, itemId: x.itemId || null, checked: false, source, note: x.note || '' });
}

export function plannedInRange(from, to) {
  return store.list('plan').filter((p) => p.date >= from && p.date <= to && !p.cooked && !p.leftoverOf && p.recipeId && store.get('recipes', p.recipeId));
}

export function generateShopping(from, to) {
  return store.batch(() => {
    for (const s of store.list('shopping')) if (s.source === 'plan' && !s.checked) store.remove('shopping', s.id);
    const need = new Map();
    for (const p of plannedInRange(from, to)) {
      const r = store.get('recipes', p.recipeId);
      const f = planFactor(p);
      for (const ing of r.ingredients || []) {
        const key = nameKey(ing.name);
        if (!key) continue;
        if (ing.qty == null) {
          if (!need.has(key)) need.set(key, { name: ing.name, qty: null, unit: '', itemId: ing.itemId });
          continue;
        }
        const b = toBase(ing.qty * f, ing.unit);
        const k = key + '|' + b.unit;
        const cur = need.get(k) || { name: ing.name, qty: 0, unit: b.unit, itemId: ing.itemId };
        cur.qty += b.qty;
        need.set(k, cur);
      }
    }
    let added = 0;
    for (const n of need.values()) {
      const have = stockMatches(n.name, n.itemId).filter((i) => (Number(i.qty) || 0) > 0);
      if (n.qty == null) {
        if (have.length) continue;
        addShopping({ name: n.name, qty: null, unit: '' }, 'plan');
        added++;
        continue;
      }
      let sum = 0;
      let compat = false;
      for (const i of have) {
        const b = toBase(Number(i.qty), i.unit);
        if (b.unit === n.unit) { sum += b.qty; compat = true; }
      }
      if (!compat && have.length) continue; // há em casa mas noutra unidade: assume que chega
      const missing = n.qty - sum;
      if (missing <= 1e-9) continue;
      addShopping({ name: n.name, qty: roundUp(missing, n.unit), unit: n.unit, itemId: n.itemId }, 'plan');
      added++;
    }
    for (const i of lowItems()) {
      addShopping({ name: i.name, qty: Number(i.minQty) - (Number(i.qty) || 0), unit: i.unit, itemId: i.id, category: i.category, note: 'abaixo do mínimo' }, 'plan');
      added++;
    }
    return added;
  });
}

// Passa os itens comprados (marcados) para o stock
export function moveCheckedToStock() {
  return store.batch(() => {
    let n = 0;
    for (const s of store.list('shopping').filter((x) => x.checked)) {
      const m = stockMatches(s.name, s.itemId)[0];
      const addQty = s.qty == null ? 1 : Number(s.qty);
      const addUnit = s.qty == null ? 'un' : s.unit || 'un';
      if (m) {
        const a = toBase(addQty, addUnit);
        const unitBase = toBase(1, m.unit);
        let qty = Number(m.qty) || 0;
        if (a.unit === unitBase.unit) qty += a.qty / unitBase.qty;
        else if (s.qty != null) qty += addQty;
        else if (qty === 0) qty = 1;
        store.put('items', { ...m, qty: Math.round(qty * 1000) / 1000 });
      } else {
        const category = s.category || guessCategory(s.name);
        let qty = addQty;
        let unit = normUnit(addUnit) || 'un';
        if (unit === 'g' && qty >= 1000) { qty /= 1000; unit = 'kg'; }
        if (unit === 'ml' && qty >= 1000) { qty /= 1000; unit = 'l'; }
        store.put('items', { name: s.name, qty, unit, category, location: guessLocation(category), minQty: 0, expiry: '' });
      }
      store.remove('shopping', s.id);
      n++;
    }
    return n;
  });
}

export function addMissingToShopping(r, factor = 1) {
  const av = recipeAvailability(r, factor);
  let n = 0;
  store.batch(() => {
    for (const row of av.rows) {
      if (row.status === 'ok') continue;
      if (row.ing.qty == null) { addShopping({ name: row.ing.name, qty: null, unit: '' }); n++; continue; }
      const need = toBase(row.ing.qty * factor, row.ing.unit);
      const qty = row.status === 'pouco' ? need.qty - row.have : need.qty;
      addShopping({ name: row.ing.name, qty: roundUp(qty, need.unit), unit: need.unit });
      n++;
    }
  });
  return n;
}

// ---------- Cozinhar: descontar do stock ----------
const round3 = (n) => Math.round(n * 1000) / 1000;

// O que sai do stock ao cozinhar: [{item, used}] com "used" na unidade do produto.
// "factor" = (pessoas + doses de sobras) / pessoas da receita.
export function cookPreview(p, factor = planFactor(p)) {
  const r = store.get('recipes', p.recipeId);
  if (!r) return [];
  const used = new Map();
  for (const ing of r.ingredients || []) {
    if (ing.qty == null) continue;
    let need = toBase(ing.qty * factor, ing.unit).qty;
    const needUnit = toBase(1, ing.unit).unit;
    for (const it of stockMatches(ing.name, ing.itemId).filter((i) => (Number(i.qty) || 0) > 0)) {
      if (need <= 1e-9) break;
      const ub = toBase(1, it.unit);
      if (ub.unit !== needUnit) continue;
      const prev = used.get(it.id)?.used || 0;
      const remainingBase = (Number(it.qty) - prev) * ub.qty;
      if (remainingBase <= 1e-9) continue;
      const use = Math.min(remainingBase, need);
      used.set(it.id, { item: it, used: round3(prev + use / ub.qty) });
      need -= use;
    }
  }
  // Produtos contados à unidade (cebolas, latas, ovos…): arredondar à meia unidade
  for (const row of used.values()) {
    if (toBase(1, row.item.unit).unit === 'g' || toBase(1, row.item.unit).unit === 'ml') continue;
    row.used = Math.min(Number(row.item.qty) || 0, Math.max(0.5, Math.round(row.used * 2) / 2));
  }
  return [...used.values()];
}

// Marca como cozinhado: desconta o stock e acerta pessoas e doses de sobras reais
export function applyCook(p, rows, { servings, leftovers } = {}) {
  store.batch(() => {
    for (const d of rows) {
      const it = store.get('items', d.item.id);
      if (it) store.put('items', { ...it, qty: Math.max(0, round3((Number(it.qty) || 0) - (Number(d.used) || 0))) });
    }
    const np = store.put('plan', { ...p, servings: Number(servings) || p.servings, cooked: true });
    if (leftovers != null && !p.leftoverOf) setLeftovers(np, leftovers);
  });
}

// ---------- Receitas de exemplo ----------
export function loadSamples() {
  const names = new Set(store.list('recipes').map((r) => nameKey(r.name)));
  let n = 0;
  store.batch(() => {
    for (const s of SAMPLE_RECIPES) {
      if (names.has(nameKey(s.name))) continue;
      const { ing, ...rest } = s;
      store.put('recipes', { ...rest, ingredients: ing.map(parseIngredient).filter(Boolean), sourceUrl: '', notes: '', fav: false });
      n++;
    }
  });
  return n;
}
