/**
 * Integração com ExerciseDB v1 API (uso pessoal / não comercial — atribuição AscendAPI).
 * Endpoint gratuito: https://oss.exercisedb.dev/api/v1/exercises
 * Inclui tradução instantânea de nomes de exercícios para PT-BR e tradução sob demanda das instruções.
 */
import { guessMuscle } from './muscles.js';

const BASE = 'https://oss.exercisedb.dev/api/v1/exercises';
const cache = new Map();
const translationCache = new Map();

// Mapeamento das 12 chaves de MUSCLES do GymCats -> filtro na ExerciseDB v1
const MUSCLE_TO_QUERY = {
  chest: { bodyParts: 'chest' },
  shoulders: { bodyParts: 'shoulders' },
  biceps: { targetMuscles: 'biceps' },
  triceps: { targetMuscles: 'triceps' },
  forearm: { bodyParts: 'lower arms' },
  lats: { bodyParts: 'back' },
  abs: { bodyParts: 'waist' },
  quads: { targetMuscles: 'quadriceps' },
  hams: { targetMuscles: 'hamstrings' },
  glutes: { targetMuscles: 'glutes' },
  calves: { bodyParts: 'lower legs' },
  other: { bodyParts: 'cardio' },
};

const TARGET_TO_MUSCLE = {
  pectorals: 'chest',
  chest: 'chest',
  deltoids: 'shoulders',
  delts: 'shoulders',
  shoulders: 'shoulders',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearm',
  'lower arms': 'forearm',
  lats: 'lats',
  'upper back': 'lats',
  traps: 'lats',
  'erector spinae': 'lats',
  spine: 'lats',
  back: 'lats',
  abdominals: 'abs',
  abs: 'abs',
  waist: 'abs',
  obliques: 'abs',
  quadriceps: 'quads',
  quads: 'quads',
  adductors: 'quads',
  hamstrings: 'hams',
  glutes: 'glutes',
  abductors: 'glutes',
  calves: 'calves',
  'lower legs': 'calves',
  'cardiovascular system': 'other',
  cardio: 'other',
};

const EQUIP_PT = {
  barbell: 'Barra',
  dumbbell: 'Halter',
  cable: 'Cabo',
  bodyweight: 'Peso corporal',
  'body weight': 'Peso corporal',
  machine: 'Máquina',
  'leverage machine': 'Máquina',
  'smith machine': 'Smith',
  'ez bar': 'Barra W',
  'ez barbell': 'Barra W',
  kettlebell: 'Kettlebell',
  band: 'Elástico',
  'resistance band': 'Elástico',
  assisted: 'Assistido',
  'medicine ball': 'Medicine ball',
  'stability ball': 'Bola suíça',
  rope: 'Corda',
  weighted: 'Com carga',
};

// Tradução rápida PT -> EN para buscas na ExerciseDB
const PT_TO_EN = [
  ['supino inclinado', 'incline bench press'],
  ['supino declinado', 'decline bench press'],
  ['supino', 'bench press'],
  ['crucifixo', 'fly'],
  ['voador', 'pec deck'],
  ['flexao de braco', 'push up'],
  ['flexao', 'push up'],
  ['desenvolvimento', 'shoulder press'],
  ['elevacao lateral', 'lateral raise'],
  ['elevacao frontal', 'front raise'],
  ['encolhimento', 'shrug'],
  ['rosca martelo', 'hammer curl'],
  ['rosca scott', 'preacher curl'],
  ['rosca punho', 'wrist curl'],
  ['rosca', 'curl'],
  ['triceps corda', 'rope pushdown'],
  ['triceps pulley', 'pushdown'],
  ['triceps testa', 'skull crusher'],
  ['triceps frances', 'french press'],
  ['mergulho', 'dip'],
  ['puxada', 'pulldown'],
  ['remada', 'row'],
  ['barra fixa', 'pull up'],
  ['levantamento terra', 'deadlift'],
  ['terra', 'deadlift'],
  ['agachamento bulgaro', 'bulgarian split squat'],
  ['agachamento', 'squat'],
  ['cadeira extensora', 'leg extension'],
  ['extensora', 'leg extension'],
  ['mesa flexora', 'leg curl'],
  ['cadeira flexora', 'leg curl'],
  ['flexora', 'leg curl'],
  ['stiff', 'romanian deadlift'],
  ['afundo', 'lunge'],
  ['passada', 'lunge'],
  ['elevacao pelvica', 'hip thrust'],
  ['abdutora', 'abduction'],
  ['adutora', 'adduction'],
  ['panturrilha', 'calf raise'],
  ['abdominal', 'crunch'],
  ['prancha', 'plank'],
  ['gluteo', 'glute'],
  ['peito', 'chest'],
  ['costas', 'back'],
  ['ombro', 'shoulder'],
];

// Equipamentos extraídos do nome em inglês para posicionar no final em português natural
const EQUIP_SUFFIX = [
  [/\bez[-\s]?barbell\b/gi, 'com barra W'],
  [/\bez[-\s]?bar\b/gi, 'com barra W'],
  [/\bsmith\s+machine\b/gi, 'no Smith'],
  [/\bsmith\b/gi, 'no Smith'],
  [/\bleverage\s+machine\b/gi, 'na máquina'],
  [/\blever\b/gi, 'na máquina'],
  [/\bmachine\b/gi, 'na máquina'],
  [/\bsled\b/gi, 'na máquina'],
  [/\bbarbell\b/gi, 'com barra'],
  [/\bdumbbell\b/gi, 'com halter'],
  [/\bcable\b/gi, 'no cabo'],
  [/\bkettlebell\b/gi, 'com kettlebell'],
  [/\bresistance\s+band\b/gi, 'com elástico'],
  [/\bband\b/gi, 'com elástico'],
  [/\bmedicine\s+ball\b/gi, 'com medicine ball'],
  [/\bstability\s+ball\b/gi, 'na bola suíça'],
  [/\bsuspension\b/gi, 'no TRX'],
  [/\bbody\s*weight\b/gi, '(peso corporal)'],
  [/\bassisted\b/gi, 'assistido'],
  [/\bweighted\b/gi, 'com carga'],
];

// Movimentos compostos (mais específicos primeiro)
const MOVEMENT_PHRASES = [
  [/\bchest\s+supported\s+row\b/gi, 'Remada apoiada no banco'],
  [/\bbent[-\s]over\s+row\b/gi, 'Remada curvada'],
  [/\bupright\s+row\b/gi, 'Remada alta'],
  [/\bseated\s+row\b/gi, 'Remada sentada'],
  [/\binverted\s+row\b/gi, 'Remada invertida'],
  [/\bt[-\s]bar\s+row\b/gi, 'Remada cavalinho'],
  [/\brenegade\s+row\b/gi, 'Remada renegada'],
  [/\bhigh\s+row\b/gi, 'Remada alta'],
  [/\blow\s+row\b/gi, 'Remada baixa'],
  [/\bincline\s+bench\s+press\b/gi, 'Supino inclinado'],
  [/\bdecline\s+bench\s+press\b/gi, 'Supino declinado'],
  [/\bclose[-\s]grip\s+bench\s+press\b/gi, 'Supino pegada fechada'],
  [/\bwide[-\s]grip\s+bench\s+press\b/gi, 'Supino pegada aberta'],
  [/\bbench\s+press\b/gi, 'Supino reto'],
  [/\bchest\s+press\b/gi, 'Supino'],
  [/\bfloor\s+press\b/gi, 'Supino no solo'],
  [/\breverse\s+fly(?:e)?s?\b/gi, 'Crucifixo invertido'],
  [/\brear\s+delt\s+fly(?:e)?s?\b/gi, 'Crucifixo invertido'],
  [/\bincline\s+fly(?:e)?s?\b/gi, 'Crucifixo inclinado'],
  [/\bdecline\s+fly(?:e)?s?\b/gi, 'Crucifixo declinado'],
  [/\bchest\s+fly(?:e)?s?\b/gi, 'Crucifixo'],
  [/\bpec\s+deck\b/gi, 'Peck deck'],
  [/\blat\s+pulldown\b/gi, 'Puxada alta'],
  [/\bpulldown\b/gi, 'Puxada'],
  [/\bpull[-\s]ups?\b/gi, 'Barra fixa'],
  [/\bchin[-\s]ups?\b/gi, 'Barra fixa supinada'],
  [/\bromanian\s+deadlift\b/gi, 'Stiff (terra romeno)'],
  [/\bstiff[-\s]leg(?:ged)?\s+deadlift\b/gi, 'Stiff'],
  [/\bsumo\s+deadlift\b/gi, 'Terra sumô'],
  [/\bdeadlifts?\b/gi, 'Levantamento terra'],
  [/\bbulgarian\s+split\s+squat\b/gi, 'Agachamento búlgaro'],
  [/\bfront\s+squat\b/gi, 'Agachamento frontal'],
  [/\bhack\s+squat\b/gi, 'Agachamento hack'],
  [/\bgoblet\s+squat\b/gi, 'Agachamento goblet'],
  [/\bsumo\s+squat\b/gi, 'Agachamento sumô'],
  [/\bsplit\s+squat\b/gi, 'Agachamento afundo'],
  [/\bsquats?\b/gi, 'Agachamento'],
  [/\bleg\s+press\b/gi, 'Leg press'],
  [/\bleg\s+extensions?\b/gi, 'Cadeira extensora'],
  [/\blying\s+leg\s+curls?\b/gi, 'Mesa flexora'],
  [/\bseated\s+leg\s+curls?\b/gi, 'Cadeira flexora'],
  [/\bstanding\s+leg\s+curls?\b/gi, 'Flexora em pé'],
  [/\bleg\s+curls?\b/gi, 'Flexora'],
  [/\bhip\s+thrusts?\b/gi, 'Elevação pélvica'],
  [/\bglute\s+bridges?\b/gi, 'Ponte de glúteos'],
  [/\bcalf\s+raises?\b/gi, 'Elevação de panturrilha'],
  [/\blateral\s+raises?\b/gi, 'Elevação lateral'],
  [/\bfront\s+raises?\b/gi, 'Elevação frontal'],
  [/\barnold\s+press\b/gi, 'Desenvolvimento Arnold'],
  [/\bshoulder\s+press\b/gi, 'Desenvolvimento'],
  [/\boverhead\s+press\b/gi, 'Desenvolvimento'],
  [/\bmilitary\s+press\b/gi, 'Desenvolvimento militar'],
  [/\bface\s+pulls?\b/gi, 'Face pull'],
  [/\bshrugs?\b/gi, 'Encolhimento'],
  [/\bpreacher\s+curls?\b/gi, 'Rosca Scott'],
  [/\bhammer\s+curls?\b/gi, 'Rosca martelo'],
  [/\bconcentration\s+curls?\b/gi, 'Rosca concentrada'],
  [/\breverse\s+curls?\b/gi, 'Rosca inversa'],
  [/\bwrist\s+curls?\b/gi, 'Rosca punho'],
  [/\bspider\s+curls?\b/gi, 'Rosca spider'],
  [/\bbiceps?\s+curls?\b/gi, 'Rosca direta'],
  [/\bcurls?\b/gi, 'Rosca'],
  [/\bskull\s+crushers?\b/gi, 'Tríceps testa'],
  [/\bfrench\s+press\b/gi, 'Tríceps francês'],
  [/\btriceps?\s+pushdowns?\b/gi, 'Tríceps pulley'],
  [/\bpushdowns?\b/gi, 'Tríceps pulley'],
  [/\btriceps?\s+extensions?\b/gi, 'Tríceps extensão'],
  [/\bkickbacks?\b/gi, 'Coice'],
  [/\bchest\s+dips?\b/gi, 'Mergulho para peito'],
  [/\btriceps?\s+dips?\b/gi, 'Mergulho para tríceps'],
  [/\bbench\s+dips?\b/gi, 'Mergulho no banco'],
  [/\bdips?\b/gi, 'Mergulho'],
  [/\bpush[-\s]ups?\b/gi, 'Flexão de braço'],
  [/\bbicycle\s+crunch(?:es)?\b/gi, 'Abdominal bicicleta'],
  [/\breverse\s+crunch(?:es)?\b/gi, 'Abdominal infra'],
  [/\bcrunch(?:es)?\b/gi, 'Abdominal'],
  [/\bsit[-\s]ups?\b/gi, 'Abdominal completo'],
  [/\bhanging\s+leg\s+raises?\b/gi, 'Elevação de pernas na barra'],
  [/\bhanging\s+knee\s+raises?\b/gi, 'Elevação de joelhos na barra'],
  [/\bleg\s+raises?\b/gi, 'Elevação de pernas'],
  [/\bknee\s+raises?\b/gi, 'Elevação de joelhos'],
  [/\bside\s+plank\b/gi, 'Prancha lateral'],
  [/\bplanks?\b/gi, 'Prancha'],
  [/\brussian\s+twists?\b/gi, 'Rotação russa'],
  [/\bwalking\s+lunges?\b/gi, 'Passada'],
  [/\breverse\s+lunges?\b/gi, 'Afundo reverso'],
  [/\bside\s+lunges?\b/gi, 'Afundo lateral'],
  [/\blunges?\b/gi, 'Afundo'],
  [/\bstep[-\s]ups?\b/gi, 'Subida no banco'],
  [/\bhip\s+abductions?\b/gi, 'Cadeira abdutora'],
  [/\bhip\s+adductions?\b/gi, 'Cadeira adutora'],
  [/\bback\s+extensions?\b/gi, 'Extensão lombar'],
  [/\bhyperextensions?\b/gi, 'Hiperextensão lombar'],
  [/\bgood\s+mornings?\b/gi, 'Bom dia'],
  [/\bpullovers?\b/gi, 'Pullover'],
  [/\bcrossovers?\b/gi, 'Crossover'],
  [/\bfly(?:e)?s?\b/gi, 'Crucifixo'],
  [/\brows?\b/gi, 'Remada'],
  [/\bpress(?:es)?\b/gi, 'Press'],
  [/\bextensions?\b/gi, 'Extensão'],
  [/\braises?\b/gi, 'Elevação'],
  [/\bstretch(?:es)?\b/gi, 'Alongamento'],
];

// Modificadores de execução / pegada / posição
const MODIFIERS_PT = [
  [/\bone[-\s]arm\b/gi, 'unilateral'],
  [/\bsingle[-\s]arm\b/gi, 'unilateral'],
  [/\bone[-\s]leg\b/gi, 'unilateral'],
  [/\bsingle[-\s]leg\b/gi, 'unilateral'],
  [/\bwide[-\s]grip\b/gi, 'pegada aberta'],
  [/\bclose[-\s]grip\b/gi, 'pegada fechada'],
  [/\bnarrow[-\s]grip\b/gi, 'pegada fechada'],
  [/\breverse[-\s]grip\b/gi, 'pegada supinada'],
  [/\bunderhand\b/gi, 'pegada supinada'],
  [/\boverhand\b/gi, 'pegada pronada'],
  [/\bneutral[-\s]grip\b/gi, 'pegada neutra'],
  [/\bbehind[-\s]neck\b/gi, 'por trás da nuca'],
  [/\bstraight[-\s]arm\b/gi, 'braços estendidos'],
  [/\bbent[-\s]over\b/gi, 'curvado'],
  [/\bbent[-\s]knee\b/gi, 'joelhos flexionados'],
  [/\balternat(?:ing|e)\b/gi, 'alternado'],
  [/\bseated\b/gi, 'sentado'],
  [/\bstanding\b/gi, 'em pé'],
  [/\blying\b/gi, 'deitado'],
  [/\bkneeling\b/gi, 'ajoelhado'],
  [/\bincline\b/gi, 'inclinado'],
  [/\bdecline\b/gi, 'declinado'],
  [/\boverhead\b/gi, 'acima da cabeça'],
  [/\brope\b/gi, 'com corda'],
  [/\bv[-\s]bar\b/gi, 'com triângulo'],
  [/\bon\s+bench\b/gi, 'no banco'],
  [/\bon\s+floor\b/gi, 'no solo'],
  [/\bisometric\b/gi, 'isométrico'],
  [/\bhigh\b/gi, 'alto'],
  [/\blow\b/gi, 'baixo'],
  [/\bside\b/gi, 'lateral'],
  [/\brear\b/gi, 'posterior'],
  [/\bfront\b/gi, 'frontal'],
  [/\bupper\b/gi, 'superior'],
  [/\blower\b/gi, 'inferior'],
  [/\bchest\b/gi, 'peito'],
  [/\bback\b/gi, 'costas'],
  [/\bshoulders?\b/gi, 'ombro'],
  [/\btriceps?\b/gi, 'tríceps'],
  [/\bbiceps?\b/gi, 'bíceps'],
  [/\bforearms?\b/gi, 'antebraço'],
  [/\bglutes?\b/gi, 'glúteo'],
  [/\bcalves|calf\b/gi, 'panturrilha'],
  [/\babs|abdominals?\b/gi, 'abdominal'],
  [/\bhips?\b/gi, 'quadril'],
  [/\blegs?\b/gi, 'perna'],
  [/\barms?\b/gi, 'braço'],
  [/\bwrists?\b/gi, 'punho'],
  [/\bneck\b/gi, 'pescoço'],
  [/\btwist\b/gi, 'rotação'],
  [/\bhold\b/gi, 'isometria'],
  [/\bwith\b/gi, 'com'],
  [/\bto\b/gi, 'para'],
];

const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

const capitalize = (s = '') => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export function translateEquipment(eq) {
  if (!eq) return '';
  const k = norm(eq);
  return EQUIP_PT[k] || capitalize(eq);
}

/** Traduz nomes de exercícios da ExerciseDB (EN) para português natural de academia */
export function translateExerciseName(raw = '') {
  let work = String(raw || '').trim();
  if (!work) return '';

  // 1. Extrai equipamento para posicionar ao final em português
  const equips = [];
  for (const [re, pt] of EQUIP_SUFFIX) {
    if (re.test(work)) {
      if (!equips.includes(pt)) equips.push(pt);
      work = work.replace(re, ' ');
    }
  }

  // 2. Identifica movimento principal
  let movement = '';
  for (const [re, pt] of MOVEMENT_PHRASES) {
    if (re.test(work)) {
      movement = pt;
      work = work.replace(re, ' ');
      break;
    }
  }

  // 3. Traduz modificadores restantes
  for (const [re, pt] of MODIFIERS_PT) {
    work = work.replace(re, pt);
  }

  const rest = work.replace(/[()[\],/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = [];
  if (movement) parts.push(movement);
  if (rest) parts.push(rest);
  if (equips.length) parts.push(equips[0]);

  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return capitalize(joined || raw);
}

/** Traduz passo a passo das instruções (EN -> PT-BR) sob demanda via MyMemory (gratuito, com cache) */
export async function translateInstructions(steps = [], { signal } = {}) {
  if (!Array.isArray(steps) || !steps.length) return [];
  const key = steps.join(' || ');
  if (translationCache.has(key)) return translationCache.get(key);

  const translated = [];
  for (const step of steps) {
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(step)}&langpair=en|pt-BR`;
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const neural = (json?.matches || []).find((m) => m?.model === 'neural' && m?.translation);
      const rawText = neural?.translation || json?.responseData?.translatedText || step;
      const clean = String(rawText).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      translated.push(clean || step);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      translated.push(step);
    }
  }
  translationCache.set(key, translated);
  return translated;
}

function mapMuscle(item, fallbackMuscle) {
  for (const t of item.targetMuscles || []) {
    const m = TARGET_TO_MUSCLE[norm(t)];
    if (m) return m;
  }
  for (const b of item.bodyParts || []) {
    const m = TARGET_TO_MUSCLE[norm(b)];
    if (m) return m;
  }
  return fallbackMuscle || guessMuscle(item.name || '');
}

function normalizeItem(item, fallbackMuscle) {
  const eq = (item.equipments || [])[0] || '';
  const nameEn = String(item.name || '').trim();
  return {
    id: `edb:${item.exerciseId}`,
    exerciseId: item.exerciseId,
    name: translateExerciseName(nameEn),
    nameEn,
    muscle: mapMuscle(item, fallbackMuscle),
    gifUrl: item.gifUrl || '',
    equipment: translateEquipment(eq),
    secondaryMuscles: item.secondaryMuscles || [],
    instructions: (item.instructions || []).map((s) => s.replace(/^Step:\s*\d+\s*/i, '')),
    source: 'exercisedb',
  };
}

function toEnglishQuery(q) {
  const n = norm(q);
  for (const [pt, en] of PT_TO_EN) {
    if (n.includes(pt)) return en;
  }
  return n;
}

async function fetchExercises(paramsObj, { signal, fallbackMuscle } = {}) {
  const params = new URLSearchParams(paramsObj);
  const key = params.toString();
  if (cache.has(key)) return cache.get(key);

  const res = await fetch(`${BASE}?${key}`, { signal });
  if (!res.ok) throw new Error(`ExerciseDB HTTP ${res.status}`);
  const json = await res.json();
  const list = (json?.data || []).map((it) => normalizeItem(it, fallbackMuscle));
  cache.set(key, list);
  return list;
}

export async function fetchExercisesByMuscle(muscleKey, { signal, limit = 30 } = {}) {
  const filter = MUSCLE_TO_QUERY[muscleKey];
  if (!filter) return [];
  return fetchExercises({ ...filter, limit: String(limit) }, { signal, fallbackMuscle: muscleKey });
}

export async function searchExerciseDb(query, { signal, limit = 25 } = {}) {
  const en = toEnglishQuery(query);
  if (en.length < 2) return [];
  return fetchExercises({ name: en, limit: String(limit) }, { signal });
}
