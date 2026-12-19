import { store } from './store.js';
import * as sync from './sync.js';
import { toast } from './ui.js';
import today from './views/today.js';
import plan from './views/plan.js';
import recipes from './views/recipes.js';
import stock from './views/stock.js';
import shopping from './views/shopping.js';
import settings from './views/settings.js';

const routes = { hoje: today, plano: plan, receitas: recipes, stock, compras: shopping, definicoes: settings };
const root = document.getElementById('view');
const actionsEl = document.getElementById('viewActions');
const titleEl = document.getElementById('title');

const routeName = () => location.hash.replace(/^#\/?/, '').split('/')[0] || 'hoje';
const view = () => routes[routeName()] || today;

const ctx = { root, rerender: (scrollTop) => render(scrollTop) };

function render(scrollTop = false) {
  const v = view();
  const active = document.activeElement;
  const focusId = active && root.contains(active) ? active.id : null;
  const sel = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  titleEl.textContent = v.title;
  actionsEl.innerHTML = v.actions ? v.actions() : '';
  root.innerHTML = v.render(ctx);
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) {
      el.focus({ preventScroll: true });
      try { if (sel) el.setSelectionRange(...sel); } catch {}
    }
  }
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === routeName()));
  const n = store.list('shopping').filter((s) => !s.checked).length;
  const badge = document.getElementById('shopBadge');
  badge.textContent = n;
  badge.hidden = !n;
  if (scrollTop) window.scrollTo(0, 0);
}

// Delegação de eventos para o ecrã atual
function delegate(type, handlerName) {
  for (const el of [root, actionsEl]) {
    el.addEventListener(type, (e) => {
      const v = view();
      if (type === 'click') {
        const a = e.target.closest('[data-act]');
        if (a && v.onClick) v.onClick(a.dataset.act, a, ctx, e);
      } else if (type === 'submit') {
        e.preventDefault();
        v.onSubmit?.(e.target, ctx, e);
      } else v[handlerName]?.(e.target, ctx, e);
    });
  }
}
delegate('click');
delegate('submit');
delegate('input', 'onInput');
delegate('change', 'onChange');

// Atualizações vindas do outro dispositivo não estragam o que se está a escrever
let deferred = false;
store.subscribe((src) => {
  const a = document.activeElement;
  if (src === 'remote' && a && root.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.value) {
    deferred = true;
    return;
  }
  render();
});
root.addEventListener('focusout', () => {
  if (deferred) { deferred = false; setTimeout(() => render(), 0); }
});

window.addEventListener('hashchange', () => render(true));

// Indicador de sincronização
const syncBtn = document.getElementById('syncBtn');
sync.onStatus((s) => {
  syncBtn.dataset.state = s.state;
  syncBtn.title = { off: 'Sincronização desligada', ok: 'Sincronizado', syncing: 'A sincronizar…', pending: 'Por enviar', error: s.msg }[s.state] || '';
  if (routeName() === 'definicoes' && !root.contains(document.activeElement)) render();
});
syncBtn.addEventListener('click', async () => {
  if (!sync.configured()) { location.hash = '#/definicoes'; return; }
  await sync.syncNow();
  const s = sync.getStatus();
  toast(s.state === 'error' ? s.msg : 'Sincronizado');
});

// Mudança de dia com a app aberta
let day = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && new Date().toDateString() !== day) {
    day = new Date().toDateString();
    render();
  }
});

render();
sync.start();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('App atualizada — a recarregar…', 1500), setTimeout(() => location.reload(), 1200);
  });
}
