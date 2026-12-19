// Componentes de interface: folhas (bottom sheets) e avisos.
import { esc } from './util.js';

let toastTimer;
export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function openSheet({ title, body, onClick, onChange, onInput, onSubmit, onClose, full = false }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-backdrop" data-close></div>
    <div class="sheet ${full ? 'full' : ''}" role="dialog" aria-modal="true">
      <div class="sheet-grip"></div>
      <div class="sheet-head"><button type="button" class="link" data-close>Fechar</button><h2></h2><span></span></div>
      <div class="sheet-body"></div>
    </div>`;
  const titleEl = wrap.querySelector('h2');
  const bodyEl = wrap.querySelector('.sheet-body');
  const api = {
    el: wrap,
    body: bodyEl,
    state: {},
    refresh() {
      const top = bodyEl.scrollTop;
      titleEl.textContent = typeof title === 'function' ? title(api) : title || '';
      bodyEl.innerHTML = typeof body === 'function' ? body(api) : body;
      bodyEl.scrollTop = top;
    },
    close() {
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 260);
      onClose?.(api);
    },
  };
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return api.close();
    const a = e.target.closest('[data-act]');
    if (a && onClick) onClick(a.dataset.act, a, e, api);
  });
  wrap.addEventListener('change', (e) => onChange?.(e.target, api, e));
  wrap.addEventListener('input', (e) => onInput?.(e.target, api, e));
  wrap.addEventListener('submit', (e) => {
    e.preventDefault();
    onSubmit?.(e.target, api, e);
  });
  document.getElementById('sheetRoot').append(wrap);
  api.refresh();
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  return api;
}

export const empty = (msg, extra = '') => `<div class="empty"><p>${esc(msg)}</p>${extra}</div>`;
export const options = (list, sel) =>
  list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`).join('');
