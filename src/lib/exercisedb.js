/**
 * Integração com ExerciseDB v1 API (uso pessoal / não comercial — atribuição AscendAPI).
 * Endpoint gratuito: https://oss.exercisedb.dev/api/v1/exercises
 */
import { guessMuscle } from './muscles.js';

const BASE = 'https://oss.exercisedb.dev/api/v1/exercises';
const cache = new Map();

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
  weighted: 'Com peso',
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

const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

const titleCase = (s = '') =>
  s.replace(/\b\w/g, (c) => c.toUpperCase());

export function translateEquipment(eq) {
  if (!eq) return '';
  const k = norm(eq);
  return EQUIP_PT[k] || titleCase(eq);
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
  return {
    id: `edb:${item.exerciseId}`,
    exerciseId: item.exerciseId,
    name: titleCase(item.name || ''),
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
