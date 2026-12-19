import { store, mergeData, normalizeData } from '../store.js';
import { esc, fd, ymd } from '../util.js';
import * as sync from '../sync.js';
import * as AI from '../ai.js';
import * as L from '../logic.js';
import { toast } from '../ui.js';

export const APP_VERSION = '1.0.0';
let models = [];

function syncLine() {
  const s = sync.getStatus();
  const last = store.meta.lastSync ? new Date(store.meta.lastSync).toLocaleString('pt-PT') : 'nunca';
  const label = { off: 'Desligada', ok: 'Sincronizado', syncing: 'A sincronizar…', pending: 'Alterações por enviar', error: 'Erro' }[s.state];
  return `<p class="small"><span class="dot ${s.state}"></span> <b>${label}</b> · última: ${last}${s.msg ? `<br><span class="danger-text">${esc(s.msg)}</span>` : ''}</p>`;
}

export default {
  title: 'Definições',
  render() {
    const c = store.config;
    return `
    <section class="card"><h3>Sincronização (GitHub)</h3>
      ${syncLine()}
      <form data-form="gh">
        <div class="grid2">
          <label class="field"><span>Utilizador GitHub</span><input name="ghOwner" value="${esc(c.ghOwner)}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="o-teu-user"></label>
          <label class="field"><span>Repositório privado</span><input name="ghRepo" value="${esc(c.ghRepo)}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="refeicoes-dados"></label>
        </div>
        <label class="field"><span>Ficheiro</span><input name="ghPath" value="${esc(c.ghPath || 'data.json')}" autocapitalize="off"></label>
        <label class="field"><span>Token (fine-grained)</span><input name="ghToken" type="password" autocomplete="off" placeholder="${c.ghToken ? '•••••••• guardado (deixa vazio para manter)' : 'github_pat_…'}"></label>
        <div class="btn-row"><button class="btn">Guardar e testar</button><button type="button" class="btn secondary" data-act="sync">Sincronizar agora</button></div>
      </form>
      <details class="small"><summary>Como criar o token</summary>
        <ol>
          <li>No GitHub: <b>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</b>.</li>
          <li>Repository access: <b>Only select repositories</b> → escolhe o repositório privado dos dados.</li>
          <li>Permissions → Repository permissions → <b>Contents: Read and write</b>. Mais nada.</li>
          <li>Copia o token e cola aqui. Faz o mesmo em cada dispositivo (o token fica guardado só no dispositivo).</li>
        </ol></details>
      ${c.ghToken ? '<button type="button" class="btn ghost small" data-act="gh-off">Desligar sincronização neste dispositivo</button>' : ''}
    </section>

    <section class="card"><h3>Ideias com IA (Gemini, gratuito)</h3>
      <form data-form="ai">
        <label class="field"><span>Chave API do Google AI Studio</span><input name="geminiKey" type="password" autocomplete="off" placeholder="${c.geminiKey ? '•••••••• guardada (deixa vazio para manter)' : 'AIza…'}"></label>
        <label class="field"><span>Modelo</span><input name="geminiModel" list="models" value="${esc(c.geminiModel || 'gemini-flash-latest')}" autocapitalize="off" spellcheck="false">
          <datalist id="models">${models.map((m) => `<option value="${esc(m)}">`).join('')}</datalist></label>
        <div class="btn-row"><button class="btn">Guardar</button><button type="button" class="btn secondary" data-act="ai-test">Testar chave</button></div>
      </form>
      <details class="small"><summary>Como obter a chave gratuita</summary>
        <ol><li>Abre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> com a tua conta Google.</li>
        <li>Carrega em <b>Create API key</b> e cola a chave aqui.</li>
        <li>O plano gratuito tem limites por minuto/dia (chegam para uso doméstico). Só são enviados nomes de ingredientes e receitas.</li></ol></details>
      ${c.geminiKey ? '<button type="button" class="btn ghost small" data-act="ai-off">Remover chave</button>' : ''}
    </section>

    <section class="card"><h3>Casa</h3>
      <form data-form="house"><label class="field"><span>Pessoas por refeição (por omissão)</span><input type="number" name="servings" min="1" value="${store.settings.servings || 2}" inputmode="numeric"></label>
      <button class="btn small">Guardar</button></form>
    </section>

    <section class="card"><h3>Dados</h3>
      <p class="small muted">${store.list('recipes').length} receitas · ${store.list('items').length} produtos · ${store.list('plan').length} refeições planeadas · ${store.list('shopping').length} na lista</p>
      <div class="btn-row"><button type="button" class="btn secondary" data-act="export">Exportar cópia</button>
        <label class="btn secondary file-btn">Importar cópia<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>
      <button type="button" class="btn secondary block" data-act="samples">Carregar receitas de exemplo</button>
      <button type="button" class="btn danger block" data-act="reset">Apagar dados deste dispositivo</button>
    </section>

    <section class="card"><h3>Instalar no iPhone</h3>
      <p class="small">No Safari, abre a app → botão <b>Partilhar</b> → <b>Adicionar ao ecrã principal</b>. Depois abre pelo ícone e configura a sincronização (a app instalada tem armazenamento próprio).</p>
      <p class="small muted">Versão ${APP_VERSION}</p>
    </section>`;
  },
  async onSubmit(form, ctx) {
    const v = fd(form);
    if (form.dataset.form === 'gh') {
      const patch = { ghOwner: v.ghOwner.trim(), ghRepo: v.ghRepo.trim(), ghPath: v.ghPath.trim() || 'data.json' };
      if (v.ghToken.trim()) patch.ghToken = v.ghToken.trim();
      store.setConfig(patch);
      if (!sync.configured()) return toast('Preenche utilizador, repositório e token.');
      try {
        const r = await sync.testConnection();
        toast(r.msg, r.warn ? 7000 : 3000);
        await sync.syncNow();
      } catch (e) {
        toast(e.message, 6000);
      }
      ctx.rerender();
    } else if (form.dataset.form === 'ai') {
      const patch = { geminiModel: v.geminiModel.trim() || 'gemini-flash-latest' };
      if (v.geminiKey.trim()) patch.geminiKey = v.geminiKey.trim();
      store.setConfig(patch);
      toast('Guardado');
      ctx.rerender();
    } else if (form.dataset.form === 'house') {
      store.setSettings({ servings: Number(v.servings) || 2 });
      toast('Guardado');
    }
  },
  async onClick(act, el, ctx) {
    if (act === 'sync') {
      if (!sync.configured()) return toast('Configura primeiro o GitHub.');
      await sync.syncNow();
      toast(sync.getStatus().state === 'error' ? sync.getStatus().msg : 'Sincronizado');
      ctx.rerender();
    } else if (act === 'gh-off') {
      if (confirm('Remover o token deste dispositivo? Os dados locais ficam.')) { store.setConfig({ ghToken: '' }); sync.syncNow(); ctx.rerender(); }
    } else if (act === 'ai-off') {
      store.setConfig({ geminiKey: '' }); ctx.rerender();
    } else if (act === 'ai-test') {
      if (!AI.aiEnabled()) return toast('Guarda primeiro a chave.');
      try {
        models = await AI.listModels();
        toast(`Chave válida. ${models.length} modelos disponíveis.`);
        const cur = store.config.geminiModel;
        if (!models.includes(cur) && cur !== 'gemini-flash-latest') toast(`Atenção: o modelo "${cur}" não aparece na lista.`, 5000);
        ctx.rerender();
      } catch (e) { toast(e.message, 5000); }
    } else if (act === 'export') {
      const blob = new Blob([JSON.stringify(store.data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `refeicoes-${ymd()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } else if (act === 'samples') {
      toast(`${L.loadSamples()} receitas adicionadas`);
    } else if (act === 'reset') {
      if (confirm('Apagar todos os dados guardados neste dispositivo? (O que já está no GitHub volta na próxima sincronização.)')) {
        localStorage.removeItem('refeicoes.data.v1');
        localStorage.removeItem('refeicoes.meta.v1');
        location.reload();
      }
    }
  },
  async onChange(el) {
    if (el.dataset.act !== 'import' || !el.files?.[0]) return;
    try {
      const d = normalizeData(JSON.parse(await el.files[0].text()));
      store.replaceData(mergeData(store.data, d), { local: true });
      toast('Cópia importada e junta aos dados atuais');
    } catch {
      toast('Ficheiro inválido.');
    }
    el.value = '';
  },
};
