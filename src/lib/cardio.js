// Modalidades de cardio com MET (ACSM) e estimativa de passos/min para atividades com passo
export const CARDIO_TYPES = [
  { id: 'treadmill_walk', label: 'Esteira (caminhada)', emoji: '🏃', met: 4.3, countsSteps: true, stepsPerMin: 108 },
  { id: 'treadmill_run', label: 'Esteira (corrida)', emoji: '⚡', met: 9.8, countsSteps: true, stepsPerMin: 162 },
  { id: 'outdoor_run', label: 'Correr na rua', emoji: '🛣️', met: 10.0, countsSteps: true, stepsPerMin: 166 },
  { id: 'outdoor_walk', label: 'Caminhada', emoji: '🚶', met: 3.8, countsSteps: true, stepsPerMin: 102 },
  { id: 'stairs', label: 'Escada', emoji: '🪜', met: 8.8, countsSteps: true, stepsPerMin: 92 },
  { id: 'jump_rope', label: 'Pular corda', emoji: '🪢', met: 11.5, countsSteps: true, stepsPerMin: 120 },
  { id: 'bike', label: 'Bicicleta', emoji: '🚴', met: 7.0, countsSteps: false, stepsPerMin: 0 },
  { id: 'elliptical', label: 'Elíptico', emoji: '🔄', met: 5.5, countsSteps: false, stepsPerMin: 0 },
  { id: 'hiit', label: 'HIIT', emoji: '🔥', met: 8.5, countsSteps: false, stepsPerMin: 0 },
];

export const INTENSITIES = [
  { id: 'light', label: 'Leve', mult: 0.85 },
  { id: 'moderate', label: 'Moderado', mult: 1.0 },
  { id: 'intense', label: 'Intenso', mult: 1.2 },
];

export const cardioById = (id) => CARDIO_TYPES.find((c) => c.id === id) || CARDIO_TYPES[0];

/**
 * Calcula calorias gastas (MET × peso × horas) e passos estimados (quando aplicável).
 */
export function calcCardio({ type, seconds, weightKg, intensityMult = 1 }) {
  const sec = Math.max(0, +seconds || 0);
  const kg = Math.max(30, +weightKg || 70);
  const kcal = Math.round(type.met * intensityMult * kg * (sec / 3600));
  const stepFactor = 0.85 + 0.15 * intensityMult;
  const steps = type.countsSteps ? Math.round(type.stepsPerMin * stepFactor * (sec / 60)) : 0;
  return { kcal, steps };
}
