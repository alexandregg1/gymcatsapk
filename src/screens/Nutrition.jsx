import { useMemo, useState } from 'react';
import { useStore, MEALS, mealsOn, nutritionTotals } from '../lib/store.jsx';
import { todayKey, toKey, fromKey, addDays, fmtLong, uid } from '../lib/date.js';
import { FOODS, scaleFood } from '../lib/foods.js';
import { Ring, Sheet, Progress, toast, fmtNum } from '../components/UI.jsx';
import { IChevL, IChevR, IPlus, ITrash, ISettings } from '../components/Icons.jsx';
import { WaterCard } from './Home.jsx';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function Nutrition() {
  const { data, update } = useStore();
  const [day, setDay] = useState(todayKey());
  const [adding, setAdding] = useState(null); // chave da refeição
  const [goals, setGoals] = useState(false);
  const meals = mealsOn(data, day);
  const totals = nutritionTotals(meals);
  const goal = data.settings.calorieGoal;
  const left = goal - totals.kcal;
  const isToday = day === todayKey();

  const shift = (n) => {
    const next = toKey(addDays(fromKey(day), n));
    if (next <= todayKey()) setDay(next);
  };

  const remove = (meal, id) => update((d) => {
    d.meals[day][meal] = d.meals[day][meal].filter((f) => f.id !== id);
  });

  // Macros alvo derivadas da meta de calorias (30% P / 45% C / 25% G)
  const macroGoal = { protein: (goal * 0.3) / 4, carbs: (goal * 0.45) / 4, fat: (goal * 0.25) / 9 };

  return (
    <>
      <div className="page-title">
        <h1>Nutrição</h1>
        <button className="icon-btn" onClick={() => setGoals(true)} aria-label="Metas"><ISettings /></button>
      </div>

      <div className="row between" style={{ marginBottom: 12 }}>
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Dia anterior"><IChevL /></button>
        <b>{isToday ? 'Hoje' : fmtLong(day)}</b>
        <button className="icon-btn" onClick={() => shift(1)} disabled={isToday} style={{ opacity: isToday ? 0.3 : 1 }} aria-label="Próximo dia"><IChevR /></button>
      </div>

      <div className="card">
        <div className="row" style={{ gap: 18 }}>
          <Ring value={totals.kcal} max={goal} size={124} stroke={12} color={left < 0 ? 'var(--danger)' : 'var(--primary)'}>
            <div style={{ fontWeight: 800, fontSize: 22, lineHeight: 1 }}>{fmtNum(Math.abs(left))}</div>
            <div className="muted tiny">{left >= 0 ? 'kcal restantes' : 'kcal acima'}</div>
          </Ring>
          <div style={{ flex: 1 }} className="stack">
            <div className="row between small"><span className="muted">Meta</span><b>{fmtNum(goal)} kcal</b></div>
            <div className="row between small"><span className="muted">Consumido</span><b>{fmtNum(totals.kcal)} kcal</b></div>
            <Macro label="Proteína" v={totals.protein} g={macroGoal.protein} />
            <Macro label="Carbo" v={totals.carbs} g={macroGoal.carbs} />
            <Macro label="Gordura" v={totals.fat} g={macroGoal.fat} />
          </div>
        </div>
      </div>

      {MEALS.map((m) => {
        const items = meals[m.key];
        const kcal = items.reduce((t, f) => t + (+f.kcal || 0), 0);
        return (
          <div className="card" key={m.key}>
            <div className="card-head" style={{ marginBottom: items.length ? 6 : 0 }}>
              <div className="row" style={{ gap: 8 }}>
                <span style={{ fontSize: 20 }}>{m.icon}</span>
                <div>
                  <div className="card-title">{m.label}</div>
                  <div className="muted tiny">{fmtNum(kcal)} kcal</div>
                </div>
              </div>
              <button className="btn ghost sm" onClick={() => setAdding(m.key)}><IPlus width="14" height="14" /> Adicionar</button>
            </div>
            {items.map((f) => (
              <div className="list-item" key={f.id}>
                <div className="grow">
                  <div className="ellipsis small" style={{ fontWeight: 600 }}>{f.name}</div>
                  <div className="muted tiny">
                    {f.qty ? `${fmtNum(f.qty)} g · ` : ''}P {fmtNum(f.protein, 1)} · C {fmtNum(f.carbs, 1)} · G {fmtNum(f.fat, 1)}
                  </div>
                </div>
                <b className="small">{fmtNum(f.kcal)} kcal</b>
                <button className="icon-btn plain" onClick={() => remove(m.key, f.id)} aria-label="Remover"><ITrash /></button>
              </div>
            ))}
          </div>
        );
      })}

      <WaterCard dateKey={day} />

      {adding && <AddFood meal={adding} day={day} onClose={() => setAdding(null)} />}
      {goals && <GoalsSheet onClose={() => setGoals(false)} />}
    </>
  );
}

const Macro = ({ label, v, g }) => (
  <div>
    <div className="row between tiny"><span className="muted">{label}</span><span>{fmtNum(v)} / {fmtNum(g)} g</span></div>
    <Progress value={v} max={g} />
  </div>
);

function AddFood({ meal, day, onClose }) {
  const { data, update } = useStore();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);
  const [grams, setGrams] = useState('');
  const [custom, setCustom] = useState(null);
  const label = MEALS.find((m) => m.key === meal).label;

  // Alimentos já usados (para registrar de novo com 1 toque)
  const recents = useMemo(() => {
    const seen = new Map();
    const days = Object.keys(data.meals).sort().reverse();
    for (const d of days) for (const list of Object.values(data.meals[d])) for (const f of list) if (!seen.has(f.name)) seen.set(f.name, f);
    return [...seen.values()].slice(0, 8);
  }, [data.meals]);

  const results = q ? FOODS.filter((f) => norm(f.name).includes(norm(q))) : FOODS.slice(0, 12);

  const add = (item) => {
    update((d) => {
      d.meals[day] = d.meals[day] || {};
      d.meals[day][meal] = [...(d.meals[day][meal] || []), { ...item, id: uid() }];
    });
    toast(`${item.name} adicionado`);
    onClose();
  };

  if (custom) {
    const set = (k) => (e) => setCustom({ ...custom, [k]: e.target.value });
    return (
      <Sheet title="Alimento personalizado" onClose={onClose}>
        <label className="field"><span>Nome</span><input className="input" value={custom.name} onChange={set('name')} autoFocus /></label>
        <div className="grid2" style={{ gap: 8 }}>
          <label className="field"><span>Calorias (kcal)</span><input className="input" type="number" inputMode="decimal" value={custom.kcal} onChange={set('kcal')} /></label>
          <label className="field"><span>Quantidade (g)</span><input className="input" type="number" inputMode="decimal" value={custom.qty} onChange={set('qty')} /></label>
          <label className="field"><span>Proteína (g)</span><input className="input" type="number" inputMode="decimal" value={custom.protein} onChange={set('protein')} /></label>
          <label className="field"><span>Carboidrato (g)</span><input className="input" type="number" inputMode="decimal" value={custom.carbs} onChange={set('carbs')} /></label>
          <label className="field"><span>Gordura (g)</span><input className="input" type="number" inputMode="decimal" value={custom.fat} onChange={set('fat')} /></label>
        </div>
        <button className="btn block" disabled={!custom.name || custom.kcal === ''} onClick={() => add({
          name: custom.name, qty: +custom.qty || null, kcal: +custom.kcal || 0, protein: +custom.protein || 0, carbs: +custom.carbs || 0, fat: +custom.fat || 0,
        })}>Adicionar em {label}</button>
      </Sheet>
    );
  }

  if (picked) {
    const g = grams === '' ? picked.portion : +grams;
    const s = scaleFood(picked, g || 0);
    return (
      <Sheet title={picked.name} onClose={onClose}>
        <p className="muted small" style={{ marginBottom: 10 }}>Porção sugerida: {picked.portionLabel} ({picked.portion} g)</p>
        <label className="field">
          <span>Quantidade (g ou ml)</span>
          <input className="input" type="number" inputMode="decimal" value={grams} placeholder={String(picked.portion)} onChange={(e) => setGrams(e.target.value)} autoFocus />
        </label>
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginBottom: 14 }}>
          {[['kcal', s.kcal], ['Prot.', s.protein], ['Carb.', s.carbs], ['Gord.', s.fat]].map(([l, v]) => (
            <div className="measure-cell center" key={l}><div className="v">{fmtNum(v, 1)}</div><div className="muted tiny">{l}</div></div>
          ))}
        </div>
        <button className="btn block" onClick={() => add(s)}>Adicionar em {label}</button>
        <button className="btn outline block" style={{ marginTop: 8 }} onClick={() => setPicked(null)}>Voltar</button>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Adicionar em ${label}`} onClose={onClose}>
      <input className="input" placeholder="Buscar alimento (ex.: frango, arroz)" value={q} onChange={(e) => setQ(e.target.value)} autoFocus style={{ marginBottom: 10 }} />
      <button className="btn ghost block sm" style={{ marginBottom: 10 }} onClick={() => setCustom({ name: q, kcal: '', qty: '', protein: '', carbs: '', fat: '' })}>
        + Criar alimento personalizado
      </button>
      {!q && recents.length > 0 && (
        <>
          <p className="small muted" style={{ fontWeight: 700, margin: '6px 0' }}>Recentes</p>
          {recents.map((f) => (
            <div className="list-item" key={'r' + f.name} style={{ cursor: 'pointer' }} onClick={() => add({ name: f.name, qty: f.qty, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat })}>
              <div className="grow"><div className="small ellipsis" style={{ fontWeight: 600 }}>{f.name}</div><div className="muted tiny">{f.qty ? `${f.qty} g · ` : ''}{f.kcal} kcal</div></div>
              <IPlus width="18" height="18" style={{ color: 'var(--primary)' }} />
            </div>
          ))}
          <p className="small muted" style={{ fontWeight: 700, margin: '12px 0 6px' }}>Alimentos</p>
        </>
      )}
      {results.map((f) => (
        <div className="list-item" key={f.name} style={{ cursor: 'pointer' }} onClick={() => { setPicked(f); setGrams(''); }}>
          <div className="grow"><div className="small ellipsis" style={{ fontWeight: 600 }}>{f.name}</div><div className="muted tiny">{f.kcal} kcal / 100 g · {f.portionLabel}</div></div>
          <IChevR width="18" height="18" className="muted" />
        </div>
      ))}
      {q && !results.length && <div className="empty small">Nada encontrado. Crie um alimento personalizado.</div>}
    </Sheet>
  );
}

export function GoalsSheet({ onClose }) {
  const { data, update } = useStore();
  const [v, setV] = useState({ ...data.settings });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const save = () => {
    update((d) => {
      d.settings.calorieGoal = Math.max(500, +v.calorieGoal || 2000);
      d.settings.waterGoal = Math.max(250, +v.waterGoal || 2500);
      d.settings.stepGoal = Math.max(500, +v.stepGoal || 8000);
      d.settings.cupSize = Math.max(50, +v.cupSize || 250);
    });
    toast('Metas atualizadas');
    onClose();
  };
  return (
    <Sheet title="Metas diárias" onClose={onClose}>
      <label className="field"><span>Meta de calorias (kcal)</span><input className="input" type="number" value={v.calorieGoal} onChange={set('calorieGoal')} /></label>
      <label className="field"><span>Meta de água (ml)</span><input className="input" type="number" step="250" value={v.waterGoal} onChange={set('waterGoal')} /></label>
      <label className="field"><span>Tamanho do copo (ml)</span><input className="input" type="number" step="50" value={v.cupSize} onChange={set('cupSize')} /></label>
      <label className="field"><span>Meta de passos</span><input className="input" type="number" step="500" value={v.stepGoal} onChange={set('stepGoal')} /></label>
      <button className="btn block" onClick={save}>Salvar metas</button>
    </Sheet>
  );
}
