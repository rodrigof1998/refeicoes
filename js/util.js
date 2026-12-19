// Utilitários gerais: escaping, datas, nomes, unidades, categorias.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const fd = (form) => Object.fromEntries(new FormData(form));

// ---------- Datas (sempre em hora local, formato YYYY-MM-DD) ----------
const z = (n) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
export const weekStart = (s) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};
const DOW = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const weekday = (s) => DOW[parseYmd(s).getDay()];
export const fmtDate = (s, opts = { day: 'numeric', month: 'short' }) => parseYmd(s).toLocaleDateString('pt-PT', opts);
export function relDay(s) {
  const d = daysBetween(ymd(), s);
  if (d === 0) return 'Hoje';
  if (d === 1) return 'Amanhã';
  if (d === -1) return 'Ontem';
  return weekday(s);
}
export const MEALS = { almoco: 'Almoço', jantar: 'Jantar' };

// ---------- Texto ----------
export const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const STOP = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'a', 'o', 'em', 'com', 'para', 'q', 'b', 'qb', 'fresco', 'fresca', 'frescos', 'frescas', 'picado', 'picada', 'picados', 'picadas', 'inteiro', 'inteira']);

function singular(w) {
  if (w.length <= 3) return w;
  if (w.endsWith('oes') || w.endsWith('aes')) return w.slice(0, -3) + 'ao';
  if (w.endsWith('ns')) return w.slice(0, -2) + 'm';
  if (/[rsz]es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('is')) return w.slice(0, -2) + 'l';
  if (w.endsWith('s')) return w.slice(0, -1);
  return w;
}
export const tokens = (s) => norm(s).split(' ').filter((w) => w && !STOP.has(w)).map(singular);
export const nameKey = (s) => tokens(s).join(' ');

const DISTINCT = new Set('palha coco frances doce ralado pelado polpa concentrado seco verde po condensado evaporado creme molho caldo farinha sumo frito frita pimentao'.split(' ').map(singular));

// Pontuação de semelhança entre dois nomes (0 = nada; >=0.5 conta como o mesmo produto)
export function matchScore(a, b) {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((t) => B.has(t) && inter++);
  if (!inter) return 0;
  if (inter !== A.size && inter !== B.size) return 0; // um tem de conter o outro
  // Palavras que tornam um produto diferente (batata ≠ batata palha, leite ≠ leite de coco)
  for (const t of A.size > B.size ? A : B) if (!(A.size > B.size ? B : A).has(t) && DISTINCT.has(t)) return 0;
  const exact = inter === A.size && inter === B.size ? 1 : 0;
  return inter / Math.max(A.size, B.size) + exact;
}

// ---------- Números e unidades ----------
export const fmtNum = (n) => Number(Number(n).toFixed(2)).toLocaleString('pt-PT', { maximumFractionDigits: 2 });

export const UNITS = ['un', 'g', 'kg', 'ml', 'l', 'colher', 'colher chá', 'chávena', 'lata', 'pacote', 'dente', 'molho', 'fatia', 'q.b.'];
const UNIT_LABEL = { colher: 'c. sopa', 'colher chá': 'c. chá' };
export const unitLabel = (u) => UNIT_LABEL[u] || u;

const UNIT_ALIASES = {
  un: 'un', 'un.': 'un', und: 'un', unid: 'un', unidade: 'un', unidades: 'un',
  g: 'g', gr: 'g', grs: 'g', grama: 'g', gramas: 'g',
  kg: 'kg', kgs: 'kg', quilo: 'kg', quilos: 'kg', kilo: 'kg', kilos: 'kg',
  mg: 'mg', ml: 'ml', cl: 'cl', dl: 'dl', l: 'l', lt: 'l', litro: 'l', litros: 'l',
  'colher de sopa': 'colher', 'colheres de sopa': 'colher', 'c. sopa': 'colher', 'c.sopa': 'colher', cs: 'colher', colher: 'colher', colheres: 'colher',
  'colher de chá': 'colher chá', 'colheres de chá': 'colher chá', 'colher de cha': 'colher chá', 'colheres de cha': 'colher chá',
  'c. chá': 'colher chá', 'c.chá': 'colher chá', 'c. cha': 'colher chá', cc: 'colher chá', 'colher chá': 'colher chá', 'colher cha': 'colher chá',
  chávena: 'chávena', chávenas: 'chávena', chavena: 'chávena', chavenas: 'chávena', copo: 'chávena', copos: 'chávena',
  lata: 'lata', latas: 'lata', pacote: 'pacote', pacotes: 'pacote', embalagem: 'pacote', embalagens: 'pacote',
  dente: 'dente', dentes: 'dente', molho: 'molho', molhos: 'molho', ramo: 'molho', ramos: 'molho',
  fatia: 'fatia', fatias: 'fatia', pitada: 'q.b.', pitadas: 'q.b.',
  'q.b.': 'q.b.', 'q.b': 'q.b.', qb: 'q.b.',
};
export const normUnit = (u) => {
  const k = String(u || '').trim().toLowerCase();
  if (!k) return '';
  return UNIT_ALIASES[k] || (UNITS.includes(k) ? k : k);
};

const CONV = { g: ['g', 1], kg: ['g', 1000], mg: ['g', 0.001], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000] };
export function toBase(qty, unit) {
  const u = normUnit(unit) || 'un';
  const c = CONV[u];
  return c ? { qty: qty * c[1], unit: c[0] } : { qty, unit: u };
}

const PLURAL = { dente: 'dentes', lata: 'latas', pacote: 'pacotes', fatia: 'fatias', chávena: 'chávenas', molho: 'molhos' };
const unitText = (q, u) => (u === 'un' ? '' : q !== 1 && PLURAL[u] ? PLURAL[u] : unitLabel(u));

export function fmtQty(qty, unit) {
  if (qty == null || qty === '') return unit === 'q.b.' ? 'q.b.' : '';
  let q = Number(qty);
  let u = normUnit(unit) || 'un';
  if (u === 'g' && q >= 1000) { q /= 1000; u = 'kg'; }
  if (u === 'ml' && q >= 1000) { q /= 1000; u = 'l'; }
  return `${fmtNum(q)} ${unitText(q, u)}`.trim();
}

export const stepFor = (unit) => ({ g: 100, ml: 100, kg: 0.5, l: 0.5 }[normUnit(unit)] || 1);

const UNIT_RE = new RegExp(
  '^(' +
    Object.keys(UNIT_ALIASES)
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')(?=\\s|$)\\s*',
  'i'
);
const FRAC = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };
const parseNum = (s) => {
  s = s.trim();
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return +mixed[1] + mixed[2] / mixed[3];
  const fr = s.match(/^(\d+)\/(\d+)$/);
  if (fr) return fr[1] / fr[2];
  return parseFloat(s.replace(',', '.'));
};

// "200 g de arroz" -> {name:'arroz', qty:200, unit:'g'}; "sal q.b." -> {name:'sal', qty:null, unit:'q.b.'}
export function parseIngredient(line) {
  let s = String(line || '').trim().replace(/^[-•*·]\s*/, '');
  s = s.replace(/[½¼¾⅓⅔]/g, (c) => ' ' + FRAC[c]).trim();
  if (!s) return null;
  let qty = null;
  let unit = '';
  const m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*/);
  if (m) {
    qty = parseNum(m[1]);
    s = s.slice(m[0].length);
    const um = s.match(UNIT_RE);
    if (um) {
      unit = normUnit(um[1]);
      s = s.slice(um[0].length);
    }
  }
  s = s.replace(/^de\s+/i, '');
  if (/(^|[\s,])q\.?\s?b\.?$/i.test(s)) {
    s = s.replace(/[\s,]*q\.?\s?b\.?$/i, '');
    if (qty == null) unit = 'q.b.';
  }
  if (unit === 'q.b.') qty = null;
  if (qty != null && !unit) unit = 'un';
  return { name: s.trim(), qty, unit };
}

export function ingLine(i) {
  if (i.qty == null) return i.unit === 'q.b.' ? `${i.name} q.b.` : i.name;
  const u = normUnit(i.unit) || 'un';
  if (u === 'un') return `${fmtNum(i.qty)} ${i.name}`;
  const metric = ['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l'].includes(u);
  return `${fmtNum(i.qty)} ${unitText(i.qty, u)} ${metric ? '' : 'de '}${i.name}`;
}

// ---------- Categorias e localizações ----------
export const CATEGORIES = ['Frutas e legumes', 'Talho', 'Peixaria', 'Charcutaria', 'Laticínios e ovos', 'Padaria', 'Mercearia', 'Congelados', 'Bebidas', 'Limpeza', 'Higiene', 'Outros'];
export const LOCATIONS = { despensa: 'Despensa', frigorifico: 'Frigorífico', congelador: 'Congelador' };
export const LOC_ICON = { despensa: '🥫', frigorifico: '🧊', congelador: '❄️' };

const CAT_KW = {
  'Frutas e legumes': 'batata,cebola,alho,tomate,alface,cenoura,courgette,curgete,abobora,brocolo,espinafre,couve,couve galega,couve lombarda,pimento,pepino,limao,lima,laranja,maca,banana,pera,morango,cogumelo,salsa,coentro,alho frances,feijao verde,uva,kiwi,abacate,manjericao,gengibre,beringela,nabo,rucula,agriao,cebolinho,hortela,ananas,manga,melao,melancia,ameixa,pessego,tangerina,framboesa,mirtilo,batata doce,cebola roxa,alho porro,aipo,rabanete,beterraba,legume,fruta,salada',
  Talho: 'frango,peru,porco,vaca,novilho,vitela,carne,bife,costeleta,entrecosto,salsicha fresca,hamburguer,pato,borrego,cabrito,febra,lombo,carne picada,coxa,asa,peito frango,peito peru,perna,rojao,secreto,picanha,frango inteiro',
  Peixaria: 'peixe,bacalhau,salmao,pescada,dourada,robalo,sardinha,camarao,polvo,lula,choco,marisco,carapau,ameijoa,mexilhao,linguado,cavala,peixe espada,gambas,miolo camarao',
  Charcutaria: 'fiambre,chourico,presunto,bacon,salpicao,linguica,mortadela,paio,farinheira,morcela,toucinho,alheira',
  'Laticínios e ovos': 'leite,iogurte,queijo,manteiga,nata,ovo,requeijao,mozzarella,queijo ralado,natas,kefir,margarina,queijo fresco',
  Padaria: 'pao,broa,tosta,croissant,bolo,pao forma,tortilha,wrap,baguete,papo seco',
  Mercearia: 'tomate pelado,polpa tomate,concentrado tomate,atum,feijao,feijao encarnado,feijao preto,feijao frade,grao,grao bico,lentilha,arroz,massa,esparguete,macarrao,farinha,acucar,sal,azeite,oleo,vinagre,cafe,cha,cereal,bolacha,molho,caldo,mel,compota,chocolate,aveia,pimenta,cominho,oregao,louro,colorau,paprika,caril,noz moscada,canela,piri piri,mostarda,maionese,ketchup,milho,azeitona,fermento,pao ralado,leite coco,massa pimentao,batata palha,sardinha lata,cogumelo lata,ervilha lata,tomate seco,pinhao,noz,amendoa,passa,quinoa,cuscuz,lasanha,tagliatelle,penne,fusilli,esparguete integral,arroz agulha,arroz carolino,arroz basmati,vinho cozinha',
  Congelados: 'congelado,gelado,ervilha,douradinho,pizza,espinafre congelado,brocolo congelado,legume congelado,batata frita congelada,gelo,miolo camarao congelado',
  Bebidas: 'agua,sumo,vinho,cerveja,refrigerante,coca cola,ice tea,leite achocolatado,vinho branco,vinho tinto,espumante',
  Limpeza: 'detergente,lixivia,esponja,papel cozinha,saco lixo,amaciador,limpa vidro,pastilha maquina,sabao,desengordurante,rolo cozinha,guardanapo,papel aluminio,pelicula aderente',
  Higiene: 'champo,gel banho,pasta dente,papel higienico,desodorizante,escova dente,sabonete,creme,algodao,cotonete,penso,lenco,fralda,toalhita',
};
const KW_LIST = Object.entries(CAT_KW)
  .flatMap(([cat, list]) => list.split(',').map((kw) => [nameKey(kw), cat]))
  .filter(([kw]) => kw)
  .sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[0].length - a[0].length);

export function guessCategory(name) {
  const k = ` ${nameKey(name)} `;
  for (const [kw, cat] of KW_LIST) if (k.includes(` ${kw} `)) return cat;
  return 'Outros';
}
export function guessLocation(cat) {
  if (cat === 'Congelados') return 'congelador';
  if (['Talho', 'Peixaria', 'Charcutaria', 'Laticínios e ovos'].includes(cat)) return 'frigorifico';
  return 'despensa';
}

export function expiryInfo(expiry) {
  if (!expiry) return null;
  const d = daysBetween(ymd(), expiry);
  if (d < 0) return { d, cls: 'danger', label: `expirou há ${-d} d` };
  if (d === 0) return { d, cls: 'danger', label: 'expira hoje' };
  if (d === 1) return { d, cls: 'warn', label: 'expira amanhã' };
  if (d <= 3) return { d, cls: 'warn', label: `expira em ${d} d` };
  return { d, cls: '', label: `val. ${fmtDate(expiry)}` };
}

// Hash determinístico simples (para desempates estáveis nas sugestões)
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}
