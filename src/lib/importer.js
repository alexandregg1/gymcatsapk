// Importação de treinos: TXT, PDF (pdf.js) e foto (OCR com tesseract.js)
import { guessMuscle } from './muscles.js';
import { uid } from './date.js';

export async function extractText(file, onProgress = () => {}) {
  const name = file.name.toLowerCase();
  const type = file.type;

  if (type === 'application/pdf' || name.endsWith('.pdf')) {
    onProgress('Lendo PDF…');
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const lines = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      onProgress(`Lendo página ${p} de ${pdf.numPages}…`);
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      // Agrupa itens por linha (coordenada Y) e ordena por X
      const rows = new Map();
      for (const it of content.items) {
        if (!it.str?.trim()) continue;
        const y = Math.round(it.transform[5] / 3) * 3;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push({ x: it.transform[4], s: it.str });
      }
      [...rows.entries()].sort((a, b) => b[0] - a[0]).forEach(([, items]) => {
        lines.push(items.sort((a, b) => a.x - b.x).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim());
      });
    }
    return lines.join('\n');
  }

  if (type.startsWith('image/') || /\.(png|jpe?g|webp|heic|bmp)$/.test(name)) {
    onProgress('Carregando reconhecimento de texto (OCR)…');
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('por', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text') onProgress(`Reconhecendo texto… ${Math.round(m.progress * 100)}%`);
      },
    });
    const { data } = await worker.recognize(file);
    await worker.terminate();
    return data.text;
  }

  onProgress('Lendo arquivo…');
  return await file.text();
}

const WEEKDAY_WORDS = [
  [0, ['domingo', 'dom']],
  [1, ['segunda', 'seg']],
  [2, ['terca', 'ter']],
  [3, ['quarta', 'qua']],
  [4, ['quinta', 'qui']],
  [5, ['sexta', 'sex']],
  [6, ['sabado', 'sab']],
];

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const WORKOUT_TITLE_PRESETS = [
  'Upper', 'Lower', 'Push', 'Pull', 'Legs',
  'Superiores', 'Inferiores', 'Full Body',
  'Peito e Tríceps', 'Costas e Bíceps', 'Pernas',
];

const SPLIT_TITLE_RE = /^(treino|ficha|dia|workout|day|rotina|divisao|sessao|bloco|upper(\s*[/&-]\s*lower)?|lower|push|pull|legs?|ppl|full\s*body|superiores|inferiores|membros\s+(superiores|inferiores)|anterior|posterior|pernas?|bracos?|gluteos?|core|abdomen|cardio|abcde?|abcd?)\b|^[a-f]\s*[-:–)]|^(segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?\b|:$/i;

const MUSCLE_WORDS = new Set([
  'peito', 'peitoral', 'costas', 'dorsal', 'dorsais', 'ombro', 'ombros', 'deltoide', 'deltoides',
  'biceps', 'triceps', 'braco', 'bracos', 'antebraco', 'antebracos', 'perna', 'pernas',
  'quadriceps', 'quads', 'posterior', 'posteriores', 'isquiotibiais', 'gluteo', 'gluteos',
  'panturrilha', 'panturrilhas', 'abdomen', 'abs', 'core', 'trapezio', 'lombar', 'cardio',
  'superior', 'superiores', 'inferior', 'inferiores', 'upper', 'lower', 'push', 'pull', 'legs', 'leg',
  'full', 'body', 'foco', 'e', 'com', 'de', 'da', 'do', 'a', 'b', 'c', 'd', 'e', 'f', '1', '2', '3', '4', '5', 'i', 'ii', 'iii',
]);

const IGNORE_LINE_RE = /^(obs\.?|observac|nota|atencao|importante|aquecimento|alongamento|descanso|intervalo|cadencia|exercicio|exercicios|series|repeticoes|reps|carga|peso|tempo|pagina|page)\b/i;

function isMuscleGroupTitle(clean) {
  const tokens = norm(clean).replace(/[+&/,|–—()-]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length || tokens.length > 7) return false;
  const meaningful = tokens.filter((t) => !['e', 'com', 'de', 'da', 'do', 'foco'].includes(t));
  return meaningful.length >= 1 && tokens.every((t) => MUSCLE_WORDS.has(t));
}

function cleanTitle(raw) {
  return raw
    .replace(/^[\s•\-–—*#=>●▪◦]+/, '')
    .replace(/[\s*#=:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyTitle(raw, parsedEx, { afterBlank, nextIsExercise, isFirst }) {
  if (parsedEx?.matched) return false;
  const clean = cleanTitle(raw);
  if (!clean || clean.length < 2 || clean.length > 56) return false;
  if (!/[a-zà-ú]/i.test(clean)) return false;

  const n = norm(clean);
  if (IGNORE_LINE_RE.test(n)) return false;

  // 1) Palavras-chave conhecidas de divisões/títulos (Upper, Lower, PPL, Superiores, Treino A, dias...)
  if (SPLIT_TITLE_RE.test(n) || /^#{1,3}\s+/.test(raw)) return true;

  // 2) Linha composta apenas por grupos musculares (ex.: "Peito e Tríceps", "Costas / Bíceps")
  if (isMuscleGroupTitle(clean)) return true;

  // 3) Detecção por contexto: linha curta em CAIXA ALTA ou após linha em branco precedendo exercícios
  const words = clean.split(/\s+/).length;
  const isAllCaps = clean.length >= 3 && clean === clean.toUpperCase() && /[A-ZÀ-Ú]{3}/.test(clean);
  if (words <= 6 && (isAllCaps || ((afterBlank || isFirst) && nextIsExercise))) {
    // Evita confundir nome solto de exercício sem séries com título
    const looksLikeSingleExercise = guessMuscle(clean) !== 'other' && !isAllCaps && !/[-–:/+&]/.test(clean);
    if (!looksLikeSingleExercise) return true;
  }

  return false;
}

function detectDays(line) {
  const n = norm(line);
  const days = [];
  for (const [d, words] of WEEKDAY_WORDS) {
    if (words.some((w) => new RegExp(`\\b${w}`).test(n))) days.push(d);
  }
  return days;
}

/** Tenta extrair séries/reps/carga de uma linha. Retorna null se não achar padrão. */
function parseExerciseLine(raw) {
  let line = raw.replace(/^[\s•\-–*·>●▪◦]+/, '').replace(/^\d{1,2}\s*[.)-]\s+/, '').trim();
  if (!line) return null;

  let sets = null, reps = null, weight = null, rest = null;

  // Carga: 40kg / 40 kg / 40,5kg
  const w = line.match(/(\d+(?:[.,]\d+)?)\s*(kg|kgs|quilos?)\b/i);
  if (w) { weight = parseFloat(w[1].replace(',', '.')); line = line.replace(w[0], ' '); }

  // Descanso: 60s / 1min / descanso 90"
  const r = line.match(/(?:desc(?:anso)?\.?\s*:?\s*)?(\d+)\s*(s|seg|segundos|"|min|minutos?|')(?![\wà-ú])/i);
  if (r) {
    rest = /min|'/.test(r[2]) ? +r[1] * 60 : +r[1];
    line = line.replace(r[0], ' ');
  }

  // 4x10 / 4 x 8-12 / 3X12
  let m = line.match(/(\d{1,2})\s*[xX×]\s*(\d{1,3}(?:\s*[-/a]\s*\d{1,3})?|falha|max|máx)/i);
  if (m) {
    sets = +m[1];
    reps = m[2].replace(/\s+/g, '').replace('a', '-');
    line = line.replace(m[0], ' ');
  } else {
    // "4 séries de 10" / "4 series 10 reps" / "3 séries x 12 repetições"
    m = line.match(/(\d{1,2})\s*s[ée]ries?\s*(?:de|x|com)?\s*(\d{1,3}(?:\s*[-/a]\s*\d{1,3})?)?\s*(?:rep\w*)?/i);
    if (m) {
      sets = +m[1];
      reps = m[2] ? m[2].replace(/\s+/g, '').replace('a', '-') : null;
      line = line.replace(m[0], ' ');
    }
    const rr = line.match(/(\d{1,3}(?:\s*-\s*\d{1,3})?)\s*rep\w*/i);
    if (rr) { reps = rr[1].replace(/\s+/g, ''); line = line.replace(rr[0], ' '); }
  }

  const name = line.replace(/[|;]+/g, ' ').replace(/\s*[-–:,]\s*$/g, '').replace(/^\s*[-–:,]\s*/g, '').replace(/\s+/g, ' ').trim();
  if (!name || name.length < 3 || !/[a-zà-ú]/i.test(name)) return null;
  return { name: name[0].toUpperCase() + name.slice(1), sets, reps, weight, rest, matched: sets != null || reps != null };
}

/** Converte texto livre em uma lista de treinos */
export function parseWorkoutText(text) {
  const rawLines = text.split(/\r?\n/).map((l) => l.trim());
  const entries = [];
  let afterBlank = true;
  for (const raw of rawLines) {
    if (!raw) { afterBlank = true; continue; }
    entries.push({ raw, afterBlank, ex: parseExerciseLine(raw) });
    afterBlank = false;
  }

  const workouts = [];
  let cur = null;
  const ensure = (name = `Treino ${String.fromCharCode(65 + workouts.length)}`, days = []) => {
    cur = { id: uid(), name, days, exercises: [] };
    workouts.push(cur);
    return cur;
  };

  for (let i = 0; i < entries.length; i++) {
    const { raw, afterBlank: blankBefore, ex } = entries[i];
    const nextIsExercise = Boolean(entries[i + 1]?.ex?.matched);
    if (isLikelyTitle(raw, ex, { afterBlank: blankBefore, nextIsExercise, isFirst: i === 0 })) {
      const name = cleanTitle(raw);
      ensure(name.length > 44 ? name.slice(0, 44) : name, detectDays(raw));
      continue;
    }
    if (!ex) continue;
    // Linha sem séries/reps e muito longa provavelmente é texto descritivo
    if (!ex.matched && (ex.name.split(' ').length > 6 || (guessMuscle(ex.name) === 'other' && ex.name.split(' ').length > 3))) continue;
    if (!cur) ensure();
    cur.exercises.push({
      id: uid(),
      name: ex.name,
      muscle: guessMuscle(ex.name),
      sets: ex.sets || 3,
      reps: ex.reps || '10',
      weight: ex.weight || '',
      rest: ex.rest || 60,
    });
  }
  return workouts.filter((w) => w.exercises.length);
}
