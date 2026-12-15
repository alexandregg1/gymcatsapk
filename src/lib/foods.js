import TACO_RAW from '../data/taco.json';

// Alimentos populares/fitness curados (valores por 100 g / 100 ml)
// [nome, kcal, proteína, carboidrato, gordura, porção padrão (g), rótulo da porção]
const POPULAR_RAW = [
  ['Arroz branco cozido', 128, 2.5, 28.1, 0.2, 120, '4 colheres'],
  ['Arroz integral cozido', 124, 2.6, 25.8, 1.0, 120, '4 colheres'],
  ['Feijão carioca cozido', 76, 4.8, 13.6, 0.5, 100, '1 concha'],
  ['Feijão preto cozido', 77, 4.5, 14.0, 0.5, 100, '1 concha'],
  ['Peito de frango grelhado', 159, 32.0, 0, 2.5, 120, '1 filé'],
  ['Carne bovina (patinho) grelhada', 219, 35.9, 0, 7.3, 120, '1 bife'],
  ['Carne moída refogada', 212, 26.7, 0, 10.9, 100, '4 colheres'],
  ['Tilápia grelhada', 128, 26.0, 0, 2.7, 120, '1 filé'],
  ['Atum em lata (água)', 116, 26.0, 0, 1.0, 60, '1/2 lata'],
  ['Ovo cozido', 146, 13.3, 0.6, 9.5, 50, '1 unidade'],
  ['Ovo frito', 240, 15.6, 1.2, 18.6, 50, '1 unidade'],
  ['Clara de ovo', 52, 11.0, 0.7, 0.2, 33, '1 clara'],
  ['Pão francês', 300, 8.0, 58.6, 3.1, 50, '1 unidade'],
  ['Pão de forma integral', 253, 9.4, 49.9, 3.7, 25, '1 fatia'],
  ['Tapioca (goma)', 240, 0, 60.0, 0, 50, '1 tapioca'],
  ['Cuscuz de milho cozido', 113, 2.2, 25.3, 0.7, 100, '1 pedaço'],
  ['Aveia em flocos', 394, 13.9, 66.6, 8.5, 30, '3 colheres'],
  ['Granola', 421, 10.0, 66.0, 13.0, 40, '1/2 xícara'],
  ['Batata-doce cozida', 77, 0.6, 18.4, 0.1, 150, '1 média'],
  ['Batata inglesa cozida', 52, 1.2, 11.9, 0, 150, '1 média'],
  ['Mandioca cozida', 125, 0.6, 30.1, 0.3, 100, '1 pedaço'],
  ['Macarrão cozido', 157, 5.8, 30.9, 0.9, 140, '1 prato raso'],
  ['Banana prata', 98, 1.3, 26.0, 0.1, 70, '1 unidade'],
  ['Maçã', 56, 0.3, 15.2, 0, 130, '1 unidade'],
  ['Mamão papaya', 40, 0.5, 10.4, 0.1, 150, '1/2 unidade'],
  ['Laranja', 37, 1.0, 8.9, 0.1, 140, '1 unidade'],
  ['Morango', 30, 0.9, 6.8, 0.3, 100, '1 xícara'],
  ['Abacate', 96, 1.2, 6.0, 8.4, 100, '1/2 xícara'],
  ['Salada de alface e tomate', 15, 1.0, 2.8, 0.2, 100, '1 prato'],
  ['Brócolis cozido', 25, 2.1, 4.4, 0.5, 80, '1 xícara'],
  ['Cenoura crua', 34, 1.3, 7.7, 0.2, 50, '1/2 unidade'],
  ['Leite integral', 61, 3.0, 4.6, 3.3, 200, '1 copo'],
  ['Leite desnatado', 35, 3.4, 4.9, 0.1, 200, '1 copo'],
  ['Iogurte natural', 51, 4.1, 1.9, 3.0, 170, '1 pote'],
  ['Iogurte grego zero', 60, 10.0, 4.0, 0, 120, '1 pote'],
  ['Queijo minas frescal', 264, 17.4, 3.2, 20.2, 30, '1 fatia'],
  ['Queijo muçarela', 330, 22.6, 3.0, 25.2, 20, '1 fatia'],
  ['Requeijão light', 180, 10.0, 4.0, 14.0, 20, '1 colher'],
  ['Presunto', 94, 14.3, 2.1, 2.7, 15, '1 fatia'],
  ['Peito de peru', 103, 18.0, 2.0, 2.4, 15, '1 fatia'],
  ['Whey protein', 400, 80.0, 8.0, 6.0, 30, '1 scoop'],
  ['Pasta de amendoim', 588, 25.0, 20.0, 50.0, 15, '1 colher'],
  ['Castanha-do-pará', 643, 14.5, 15.1, 63.5, 10, '2 unidades'],
  ['Azeite de oliva', 884, 0, 0, 100, 8, '1 colher'],
  ['Café sem açúcar', 2, 0.1, 0, 0, 100, '1 xícara'],
  ['Suco de laranja natural', 45, 0.7, 10.4, 0.1, 250, '1 copo'],
  ['Refrigerante', 42, 0, 10.6, 0, 350, '1 lata'],
  ['Chocolate ao leite', 540, 7.2, 59.6, 30.3, 25, '1 quadrado'],
  ['Pizza muçarela', 270, 11.0, 33.0, 10.0, 110, '1 fatia'],
  ['Hambúrguer (sanduíche)', 255, 13.0, 30.0, 9.5, 200, '1 unidade'],
];

const norm = (s = '') =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

const buildPortions = (list) => {
  const out = [];
  const seen = new Set();
  for (const [label, grams] of list) {
    if (!grams || seen.has(grams)) continue;
    seen.add(grams);
    out.push({ label, grams });
  }
  if (!seen.has(100)) out.push({ label: '100 g', grams: 100 });
  return out;
};

const POPULAR_FOODS = POPULAR_RAW.map(([name, kcal, protein, carbs, fat, portion, portionLabel]) => ({
  name,
  kcal,
  protein,
  carbs,
  fat,
  portion,
  portionLabel,
  portions: buildPortions([[portionLabel, portion]]),
  popular: true,
  _norm: norm(name),
}));

const TACO_FOODS = TACO_RAW.map(([name, kcal, protein, carbs, fat, measures = []]) => {
  const portions = buildPortions(measures);
  const first = portions[0];
  return {
    name,
    kcal,
    protein,
    carbs,
    fat,
    portion: first.grams,
    portionLabel: first.label,
    portions,
    popular: false,
    _norm: norm(name),
  };
});

export const FOODS = [...POPULAR_FOODS, ...TACO_FOODS];

/** Busca por tokens (independente da ordem das palavras) com ranqueamento por relevância */
export function searchFoods(query, limit = 30) {
  const q = norm(query);
  if (!q) return POPULAR_FOODS.slice(0, 12);

  const terms = q.split(' ').filter(Boolean);
  const matches = [];

  for (const f of FOODS) {
    const hay = f._norm;
    if (!terms.every((t) => hay.includes(t))) continue;

    let score = f.popular ? 30 : 0;
    if (hay === q) score += 100;
    else if (hay.startsWith(q)) score += 60;
    else if (hay.startsWith(terms[0])) score += 25;

    // Bônus quando todos os termos casam início de palavra
    const words = hay.split(' ');
    if (terms.every((t) => words.some((w) => w.startsWith(t)))) score += 20;

    // Prefere nomes mais curtos em caso de empate
    score -= Math.min(20, hay.length * 0.25);

    matches.push({ f, score });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, limit).map((m) => m.f);
}

export const scaleFood = (f, grams) => {
  const r = grams / 100;
  const round = (v) => Math.round(v * r * 10) / 10;
  return { name: f.name, qty: grams, kcal: Math.round(f.kcal * r), protein: round(f.protein), carbs: round(f.carbs), fat: round(f.fat) };
};

// Fallback online gratuito via Open Food Facts (produtos industrializados / marcas)
const OFF_ENDPOINT = 'https://search.openfoodfacts.org/search';
const OFF_FIELDS = 'code,product_name,product_name_pt,brands,serving_size,serving_quantity,nutriments';
const offCache = new Map();

const round1 = (v) => Math.round((+v || 0) * 10) / 10;

const formatBrand = (brands) => {
  const raw = Array.isArray(brands) ? brands[0] : typeof brands === 'string' ? brands.split(',')[0] : '';
  return raw.replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ').trim();
};

const parseOffHit = (hit) => {
  const n = hit?.nutriments;
  if (!n || typeof n !== 'object') return null;

  const kcalRaw = n['energy-kcal_100g'] ?? (Number.isFinite(+n['energy-kj_100g']) ? +n['energy-kj_100g'] / 4.184 : null);
  const kcal = Number.isFinite(+kcalRaw) ? Math.max(0, Math.round(+kcalRaw)) : null;
  const protein = Number.isFinite(+n.proteins_100g) ? Math.max(0, round1(n.proteins_100g)) : 0;
  const carbs = Number.isFinite(+n.carbohydrates_100g) ? Math.max(0, round1(n.carbohydrates_100g)) : 0;
  const fat = Number.isFinite(+n.fat_100g) ? Math.max(0, round1(n.fat_100g)) : 0;
  if (kcal === null || (kcal === 0 && protein === 0 && carbs === 0 && fat === 0)) return null;

  const baseName = String(hit.product_name_pt || hit.product_name || '').trim();
  if (!baseName) return null;

  const brand = formatBrand(hit.brands);
  const name = brand && !norm(baseName).includes(norm(brand)) ? `${baseName} (${brand})` : baseName;

  const sq = Number.isFinite(+hit.serving_quantity) && +hit.serving_quantity > 1 && +hit.serving_quantity <= 2000
    ? Math.round(+hit.serving_quantity)
    : null;
  const servingLabel = sq ? (String(hit.serving_size || '').trim() || `1 porção`) : null;
  const portions = buildPortions(sq ? [[servingLabel, sq]] : []);
  const first = portions[0];

  return {
    id: `off:${hit.code || name}`,
    name,
    kcal,
    protein,
    carbs,
    fat,
    portion: first.grams,
    portionLabel: first.label,
    portions,
    source: 'off',
  };
};

export async function searchOpenFoodFacts(query, { signal, limit = 15 } = {}) {
  const key = norm(query);
  if (key.length < 3) return [];
  if (offCache.has(key)) return offCache.get(key);

  const params = new URLSearchParams({
    q: query.trim(),
    page_size: String(Math.max(limit, 20)),
    fields: OFF_FIELDS,
  });
  const res = await fetch(`${OFF_ENDPOINT}?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const items = [];
  const seen = new Set();
  for (const hit of data?.hits || []) {
    const parsed = parseOffHit(hit);
    if (!parsed) continue;
    const dedupKey = `${norm(parsed.name)}:${parsed.kcal}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    items.push(parsed);
    if (items.length >= limit) break;
  }

  offCache.set(key, items);
  return items;
}
