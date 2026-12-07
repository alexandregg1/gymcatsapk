// Grupos musculares — cada um corresponde a uma imagem de sobreposição em /assets/anatomy
export const MUSCLES = {
  chest: { label: 'Peito', side: 'front', img: 'front-chest.png' },
  shoulders: { label: 'Ombros', side: 'front', img: 'front-shoulders.png' },
  biceps: { label: 'Bíceps', side: 'front', img: 'front-biceps.png' },
  forearm: { label: 'Antebraço', side: 'front', img: 'front-forearm.png' },
  abs: { label: 'Abdômen', side: 'front', img: 'front-abs.png' },
  quads: { label: 'Quadríceps', side: 'front', img: 'front-quads.png' },
  lats: { label: 'Costas', side: 'back', img: 'back-lats.png' },
  triceps: { label: 'Tríceps', side: 'back', img: 'back-triceps.png' },
  glutes: { label: 'Glúteos', side: 'back', img: 'back-glutes.png' },
  hams: { label: 'Posterior', side: 'back', img: 'back-hams.png' },
  calves: { label: 'Panturrilha', side: 'back', img: 'back-calves.png' },
  other: { label: 'Outro / Cardio', side: null, img: null },
};

export const MUSCLE_KEYS = Object.keys(MUSCLES);

// Palavras-chave (pt/en) para adivinhar o músculo a partir do nome do exercício
const KEYWORDS = [
  ['calves', ['panturrilha', 'gemeo', 'gêmeo', 'calf', 'soleo', 'sóleo']],
  ['hams', ['flexora', 'stiff', 'posterior', 'mesa flexora', 'cadeira flexora', 'leg curl', 'romeno', 'hamstring', 'good morning']],
  ['glutes', ['gluteo', 'glúteo', 'elevacao pelvica', 'elevação pélvica', 'hip thrust', 'abdutora', 'kickback glute', 'ponte']],
  ['quads', ['agachamento', 'squat', 'leg press', 'extensora', 'afundo', 'passada', 'hack', 'bulgaro', 'búlgaro', 'lunge', 'quadriceps', 'quadríceps', 'sissy']],
  ['triceps', ['triceps', 'tríceps', 'testa', 'frances', 'francês', 'pulley corda', 'mergulho', 'dips', 'coice', 'pushdown']],
  ['forearm', ['antebraco', 'antebraço', 'punho', 'wrist', 'forearm', 'farmer']],
  ['biceps', ['biceps', 'bíceps', 'rosca', 'curl', 'scott', 'martelo']],
  ['chest', ['supino', 'peito', 'crucifixo', 'peck', 'voador', 'crossover', 'flexao', 'flexão', 'bench', 'chest', 'fly', 'push up', 'pushup']],
  ['shoulders', ['ombro', 'desenvolvimento', 'elevacao lateral', 'elevação lateral', 'elevacao frontal', 'elevação frontal', 'arnold', 'shoulder', 'militar', 'lateral raise', 'face pull', 'encolhimento', 'trapezio', 'trapézio']],
  ['lats', ['costas', 'puxada', 'remada', 'pulldown', 'barra fixa', 'pull up', 'pullup', 'row', 'serrote', 'pulldown', 'lombar', 'terra', 'deadlift', 'dorsal', 'graviton']],
  ['abs', ['abdominal', 'abdomen', 'abdômen', 'prancha', 'crunch', 'plank', 'obliquo', 'oblíquo', 'infra', 'russian twist']],
  ['other', ['esteira', 'bike', 'bicicleta', 'eliptico', 'elíptico', 'corrida', 'cardio', 'escada', 'pular corda', 'hiit']],
];

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function guessMuscle(name = '') {
  const n = norm(name);
  for (const [muscle, words] of KEYWORDS) {
    if (words.some((w) => n.includes(norm(w)))) return muscle;
  }
  return 'other';
}

// Biblioteca rápida de exercícios para autocompletar
export const EXERCISE_LIBRARY = [
  'Supino reto', 'Supino inclinado', 'Supino declinado', 'Crucifixo', 'Peck deck', 'Crossover', 'Flexão de braço',
  'Desenvolvimento', 'Elevação lateral', 'Elevação frontal', 'Face pull', 'Encolhimento',
  'Rosca direta', 'Rosca alternada', 'Rosca martelo', 'Rosca Scott', 'Rosca punho',
  'Tríceps pulley', 'Tríceps corda', 'Tríceps testa', 'Tríceps francês', 'Mergulho',
  'Puxada frontal', 'Remada curvada', 'Remada baixa', 'Remada unilateral (serrote)', 'Barra fixa', 'Levantamento terra',
  'Agachamento livre', 'Leg press', 'Cadeira extensora', 'Afundo', 'Agachamento búlgaro', 'Hack squat',
  'Mesa flexora', 'Cadeira flexora', 'Stiff',
  'Elevação pélvica', 'Cadeira abdutora', 'Glúteo no cabo',
  'Panturrilha em pé', 'Panturrilha sentado',
  'Abdominal crunch', 'Prancha', 'Abdominal infra',
  'Esteira', 'Bicicleta', 'Elíptico',
].map((name) => ({ name, muscle: guessMuscle(name) }));
