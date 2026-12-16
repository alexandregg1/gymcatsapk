import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { uid, WEEKDAYS_LETTER, WEEKDAYS_SHORT } from '../lib/date.js';
import { MUSCLES, MUSCLE_KEYS, guessMuscle } from '../lib/muscles.js';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { extractText, parseWorkoutText, WORKOUT_TITLE_PRESETS } from '../lib/importer.js';
import { navigate, goBack } from '../lib/router.js';
import { toast } from '../components/UI.jsx';
import { IChevL, ITrash, IPlus, IUpload } from '../components/Icons.jsx';

const blankExercise = () => ({ id: uid(), name: '', muscle: 'chest', sets: 3, reps: '10', weight: '', rest: 60 });
const blankWorkout = () => ({ id: uid(), name: '', days: [], exercises: [] });

export default function WorkoutEditor({ id, mode }) {
  const { data, update } = useStore();
  const existing = id ? data.workouts.find((w) => w.id === id) : null;
  const [drafts, setDrafts] = useState(() => (existing ? [structuredClone(existing)] : mode === 'import' ? [] : [blankWorkout()]));
  const [idx, setIdx] = useState(0);
  const importing = mode === 'import' && !existing && drafts.length === 0;

  const back = () => goBack('treinos');

  const setDraft = (fn) => setDrafts((list) => list.map((w, i) => (i === idx ? fn(structuredClone(w)) : w)));

  const saveAll = () => {
    const cleaned = drafts.map((w, i) => ({
      ...w,
      name: w.name.trim() || `Treino ${String.fromCharCode(65 + i)}`,
      exercises: w.exercises.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim(), sets: Math.max(1, +e.sets || 1), weight: e.weight === '' ? '' : +e.weight, rest: +e.rest || 60 })),
    }));
    if (cleaned.some((w) => !w.exercises.length)) return toast('Cada treino precisa de ao menos 1 exercício');
    update((d) => {
      for (const w of cleaned) {
        const i = d.workouts.findIndex((x) => x.id === w.id);
        if (i >= 0) d.workouts[i] = w;
        else d.workouts.push(w);
      }
    });
    toast(cleaned.length > 1 ? `${cleaned.length} treinos salvos!` : 'Treino salvo!');
    navigate('treinos');
  };

  return (
    <>
      <div className="page-title">
        <button className="icon-btn" onClick={back} aria-label="Voltar"><IChevL /></button>
        <h1 style={{ fontSize: 19 }}>{existing ? 'Editar treino' : mode === 'import' ? 'Importar treino' : 'Novo treino'}</h1>
        <span style={{ width: 36 }} />
      </div>

      {importing ? (
        <Importer onParsed={(list) => { setDrafts(list); setIdx(0); }} />
      ) : (
        <>
          {drafts.length > 1 && (
            <>
              <p className="small muted" style={{ marginBottom: 8 }}>{drafts.length} treinos encontrados — revise cada um:</p>
              <div className="chips" style={{ marginBottom: 14 }}>
                {drafts.map((w, i) => (
                  <button key={w.id} className={`chip ${i === idx ? 'active' : ''}`} onClick={() => setIdx(i)}>{w.name || `Treino ${i + 1}`}</button>
                ))}
              </div>
            </>
          )}
          {drafts[idx] && (
            <WorkoutForm
              w={drafts[idx]}
              setW={setDraft}
              onRemoveDraft={drafts.length > 1 ? () => { setDrafts(drafts.filter((_, i) => i !== idx)); setIdx(0); } : null}
            />
          )}
          <div style={{ position: 'sticky', bottom: 12, marginTop: 16 }}>
            <button className="btn block" onClick={saveAll}>{drafts.length > 1 ? `Salvar ${drafts.length} treinos` : 'Salvar treino'}</button>
          </div>
        </>
      )}
    </>
  );
}

function WorkoutForm({ w, setW, onRemoveDraft }) {
  const [pickerTarget, setPickerTarget] = useState(null); // 'add' | index number | null
  const toggleDay = (d) => setW((x) => ({ ...x, days: x.days.includes(d) ? x.days.filter((y) => y !== d) : [...x.days, d].sort() }));
  const setEx = (i, patch) => setW((x) => { x.exercises[i] = { ...x.exercises[i], ...patch }; return x; });
  const move = (i, dir) => setW((x) => {
    const j = i + dir;
    if (j < 0 || j >= x.exercises.length) return x;
    [x.exercises[i], x.exercises[j]] = [x.exercises[j], x.exercises[i]];
    return x;
  });

  const handlePick = (ex) => {
    if (pickerTarget === 'add') {
      setW((x) => ({
        ...x,
        exercises: [...x.exercises, { ...blankExercise(), name: ex.name, muscle: ex.muscle, ...(ex.gifUrl ? { gifUrl: ex.gifUrl } : {}) }],
      }));
    } else if (typeof pickerTarget === 'number') {
      setEx(pickerTarget, { name: ex.name, muscle: ex.muscle, ...(ex.gifUrl ? { gifUrl: ex.gifUrl } : {}) });
    }
    setPickerTarget(null);
  };

  return (
    <>
      <div className="card">
        <label className="field">
          <span>Nome do treino</span>
          <input className="input" value={w.name} placeholder="Ex.: Upper, Push, Superiores ou Treino A" onChange={(e) => setW((x) => ({ ...x, name: e.target.value }))} />
        </label>
        <div className="chips" style={{ marginBottom: 12 }}>
          {WORKOUT_TITLE_PRESETS.map((preset) => (
            <button key={preset} type="button" className={`chip ${w.name === preset ? 'active' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setW((x) => ({ ...x, name: preset }))}>
              {preset}
            </button>
          ))}
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <span>Dias da semana</span>
          <div className="weekday-picker">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} type="button" className={w.days.includes(d) ? 'on' : ''} onClick={() => toggleDay(d)} title={WEEKDAYS_SHORT[d]}>
                {WEEKDAYS_LETTER[d]}
              </button>
            ))}
          </div>
        </div>
        {onRemoveDraft && <button className="btn danger sm" style={{ marginTop: 12 }} onClick={onRemoveDraft}>Descartar este treino</button>}
      </div>

      <h3 style={{ fontSize: 15, margin: '4px 0 10px' }}>Exercícios ({w.exercises.length})</h3>
      {w.exercises.map((e, i) => (
        <div className="ex-edit" key={e.id}>
          <div className="row" style={{ gap: 6 }}>
            <span className="tag">{i + 1}</span>
            <input
              className="input sm" placeholder="Toque ou digite o exercício" value={e.name} style={{ flex: 1 }}
              onChange={(ev) => {
                const name = ev.target.value;
                const g = guessMuscle(name);
                setEx(i, { name, ...(g !== 'other' ? { muscle: g } : {}) });
              }}
            />
            <button type="button" className="btn ghost sm" style={{ padding: '6px 9px', fontSize: 12 }} onClick={() => setPickerTarget(i)}>Escolher</button>
            <button type="button" className="icon-btn plain" onClick={() => move(i, -1)} aria-label="Subir">↑</button>
            <button type="button" className="icon-btn plain" onClick={() => move(i, 1)} aria-label="Descer">↓</button>
            <button type="button" className="icon-btn plain" onClick={() => setW((x) => ({ ...x, exercises: x.exercises.filter((_, k) => k !== i) }))} aria-label="Remover"><ITrash /></button>
          </div>
          <div className="nums" style={{ gridTemplateColumns: '1.4fr 1fr 1fr' }}>
            <label>
              <span>Músculo</span>
              <select className="input sm" value={e.muscle} onChange={(ev) => setEx(i, { muscle: ev.target.value })}>
                {MUSCLE_KEYS.map((k) => <option key={k} value={k}>{MUSCLES[k].label}</option>)}
              </select>
            </label>
            <label><span>Séries</span><input className="input sm" type="number" inputMode="numeric" min="1" value={e.sets} onChange={(ev) => setEx(i, { sets: ev.target.value })} /></label>
            <label><span>Reps</span><input className="input sm" value={e.reps} placeholder="10 ou 8-12" onChange={(ev) => setEx(i, { reps: ev.target.value })} /></label>
          </div>
          <div className="nums" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <label><span>Carga inicial (kg)</span><input className="input sm" type="number" inputMode="decimal" value={e.weight} onChange={(ev) => setEx(i, { weight: ev.target.value })} /></label>
            <label><span>Descanso (s)</span><input className="input sm" type="number" inputMode="numeric" step="15" value={e.rest} onChange={(ev) => setEx(i, { rest: ev.target.value })} /></label>
          </div>
        </div>
      ))}
      <button type="button" className="btn ghost block" onClick={() => setPickerTarget('add')}>
        <IPlus width="16" height="16" /> Adicionar exercício
      </button>

      {pickerTarget !== null && (
        <ExercisePicker onClose={() => setPickerTarget(null)} onSelect={handlePick} />
      )}
    </>
  );
}

const SAMPLE = `Upper – Superiores (Segunda)
Supino reto 4x10 40kg
Puxada frontal 4x10
Desenvolvimento 3x12
Tríceps corda 3x12 60s

Lower – Inferiores (Quarta)
Agachamento livre 4x8
Leg press 4x10
Mesa flexora 3x12
Panturrilha em pé 4x15`;

function Importer({ onParsed }) {
  const [busy, setBusy] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const run = (t) => {
    const list = parseWorkoutText(t);
    if (!list.length) {
      setErr('Não encontrei exercícios no conteúdo. Confira o texto abaixo e ajuste, se precisar (ex.: "Supino reto 4x10").');
      setText(t);
      return;
    }
    toast(`${list.length} treino(s) e ${list.reduce((s, w) => s + w.exercises.length, 0)} exercícios encontrados`);
    onParsed(list);
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr('');
    try {
      const t = await extractText(f, setBusy);
      setBusy('');
      setText(t);
      run(t);
    } catch (ex) {
      console.error(ex);
      setBusy('');
      setErr(`Não foi possível ler o arquivo: ${ex.message || ex}`);
    }
  };

  return (
    <>
      <label className="dropzone card" style={{ padding: 26 }}>
        <input type="file" accept=".txt,text/plain,.pdf,application/pdf,image/*" onChange={onFile} disabled={!!busy} />
        <img src="./assets/avatars/cat-clipboard.png" alt="" className="pixel" style={{ width: 92, margin: '0 auto 8px' }} />
        <div className="row" style={{ justifyContent: 'center', gap: 6, color: 'var(--primary)', fontWeight: 700 }}>
          <IUpload width="18" height="18" /> {busy || 'Escolher arquivo ou tirar foto'}
        </div>
        <p className="muted tiny" style={{ marginTop: 6 }}>Aceita .txt, .pdf e fotos da ficha (JPG/PNG). O OCR de fotos precisa de internet na 1ª vez.</p>
      </label>

      {err && <p className="small" style={{ color: 'var(--danger)', margin: '0 0 12px' }}>{err}</p>}

      <div className="card">
        <div className="card-head">
          <div className="card-title">Ou cole o texto do treino</div>
          <button className="link small" onClick={() => setText(SAMPLE)}>Ver exemplo</button>
        </div>
        <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Treino A (Segunda)\nSupino reto 4x10 40kg\nCrucifixo 3x12'} />
        <button className="btn block" style={{ marginTop: 10 }} disabled={!text.trim()} onClick={() => run(text)}>Interpretar treino</button>
        <p className="muted tiny" style={{ marginTop: 8 }}>
          Dica: use uma linha por exercício no formato <b>Nome SériesxReps Carga</b>. Títulos como “Upper”, “Lower”, “Push”, “Superiores”, “Peito e Tríceps” ou “Treino A” separam automaticamente cada treino.
        </p>
      </div>
    </>
  );
}
