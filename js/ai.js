// Integração opcional com a API Gemini (chave gratuita do Google AI Studio).
import { store } from './store.js';
import { normUnit } from './util.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const aiEnabled = () => !!store.config.geminiKey;

async function generate(body) {
  const { geminiKey, geminiModel } = store.config;
  const model = (geminiModel || 'gemini-flash-latest').trim().replace(/^models\//, '');
  let res;
  try {
    res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey.trim())}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Sem ligação à internet.');
  }
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).error?.message || ''; } catch {}
    if (res.status === 429) throw new Error('Limite gratuito do Gemini atingido. Tenta daqui a um minuto.');
    if (/api key/i.test(msg)) throw new Error('Chave Gemini inválida.');
    if (res.status === 404) throw new Error(`Modelo "${model}" não disponível. Escolhe outro nas Definições.`);
    throw new Error(msg || `Erro do Gemini (${res.status}).`);
  }
  const j = await res.json();
  const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  if (!text) throw new Error('O Gemini não devolveu resposta. Tenta outra vez.');
  return text;
}

function extractJson(text) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  let s = fence ? fence[1] : text;
  const i = s.search(/[[{]/);
  const j = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  if (i < 0 || j < i) throw new Error('Resposta do Gemini sem receita reconhecível.');
  s = s.slice(i, j + 1);
  return JSON.parse(s);
}

const SHAPE = `{"name": string, "servings": number, "prepMin": number, "tags": string[], "ingredients": [{"name": string, "qty": number ou null, "unit": string}], "steps": string, "prepAhead": string, "why": string}`;
const RULES = `Regras:
- Português de Portugal (ex.: "natas", "frigorífico", "pequeno-almoço").
- "ingredients.name": nome simples do produto, sem quantidades (ex.: "cebola", "arroz agulha", "peito de frango").
- "unit": uma de: un, g, kg, ml, l, colher (de sopa), colher chá, chávena, lata, dente, q.b. Para sal, pimenta, azeite e especiarias usa "q.b." e qty null.
- "steps": passos numerados separados por \\n.
- "prepAhead": o que tem de ser feito NA VÉSPERA (descongelar, demolhar, marinar) ou "" se nada.
- "tags": 1 a 3 etiquetas curtas em minúsculas (ex.: "peixe", "rápido", "forno", "vegetariano").`;

export function cleanRecipe(o) {
  const ings = Array.isArray(o.ingredients) ? o.ingredients : [];
  return {
    name: String(o.name || 'Receita').trim(),
    servings: Number(o.servings) || store.settings.servings || 2,
    prepMin: Number(o.prepMin) || 0,
    tags: (Array.isArray(o.tags) ? o.tags : []).map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 4),
    ingredients: ings
      .filter((i) => i && i.name)
      .map((i) => {
        const unit = normUnit(i.unit) || (i.qty == null ? 'q.b.' : 'un');
        const qty = unit === 'q.b.' || i.qty == null || i.qty === '' ? null : Number(i.qty) || null;
        return { name: String(i.name).trim(), qty, unit: qty == null ? 'q.b.' : unit };
      }),
    steps: String(o.steps || '').trim(),
    prepAhead: String(o.prepAhead || '').trim(),
    why: String(o.why || '').trim(),
    sourceUrl: o.sourceUrl || '',
  };
}

export async function suggestNew({ meal, stock = [], expiring = [], recent = [], existing = [], extra = '', count = 3 }) {
  const servings = store.settings.servings || 2;
  const prompt = `És um cozinheiro português que ajuda uma família a planear refeições.
Sugere ${count} receitas NOVAS e variadas para o ${meal || 'almoço ou jantar'}, para ${servings} pessoas, exequíveis num dia normal.
Dá prioridade a usar o que já há em casa, sobretudo o que está a acabar a validade.
${extra ? `Pedido da família: ${extra}\n` : ''}Em casa há: ${stock.join(', ') || '(sem informação)'}.
A acabar a validade: ${expiring.join(', ') || 'nada'}.
Comeram recentemente (evita repetir): ${recent.join(', ') || 'nada'}.
Já têm estas receitas (não as repitas): ${existing.join(', ') || 'nenhuma'}.
Em "why" explica numa frase curta porque sugeres (ex.: "usa o iogurte que expira amanhã").
${RULES}
Responde APENAS com um array JSON de objetos com o formato: ${SHAPE}`;
  const text = await generate({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 1 },
  });
  const arr = extractJson(text);
  return (Array.isArray(arr) ? arr : [arr]).map(cleanRecipe);
}

export async function importFromUrl(url) {
  const prompt = `Lê a receita publicada em ${url} e extrai-a. Se estiver noutra língua, traduz para português de Portugal e converte medidas para o sistema métrico.
${RULES}
"why" deve ser "".
Responde APENAS com um objeto JSON (sem texto extra) com o formato: ${SHAPE}`;
  const text = await generate({ contents: [{ parts: [{ text: prompt }] }], tools: [{ url_context: {} }] });
  const o = extractJson(text);
  return cleanRecipe({ ...(Array.isArray(o) ? o[0] : o), sourceUrl: url });
}

export async function parseText(raw) {
  const prompt = `Converte o texto seguinte numa receita estruturada.
${RULES}
"why" deve ser "".
Responde APENAS com um objeto JSON com o formato: ${SHAPE}

TEXTO:
${raw}`;
  const text = await generate({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' },
  });
  const o = extractJson(text);
  return cleanRecipe(Array.isArray(o) ? o[0] : o);
}

export async function listModels() {
  const res = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(store.config.geminiKey.trim())}`);
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).error?.message || ''; } catch {}
    throw new Error(/api key/i.test(msg) ? 'Chave Gemini inválida.' : msg || `Erro ${res.status}`);
  }
  const j = await res.json();
  return (j.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/embedding|image|tts|audio|live/.test(m.name))
    .map((m) => m.name.replace(/^models\//, ''));
}
