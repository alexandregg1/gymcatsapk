import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, MEALS, mealsOn, nutritionTotals, latestWeightKg } from '../lib/store.jsx';
import { todayKey, toKey, fromKey, addDays, fmtLong, uid } from '../lib/date.js';
import { searchFoods, searchOpenFoodFacts, scaleFood } from '../lib/foods.js';
import { analyzeMealPhoto } from '../lib/foodVision.js';
import { Ring, Sheet, Progress, toast, fmtNum } from '../components/UI.jsx';
import { IChevL, IChevR, IPlus, ITrash, ISettings, ICamera, ICoffee, IUtensils, IMoon, IApple } from '../components/Icons.jsx';
import { WaterCard } from './Home.jsx';

const MEAL_ICONS = {
  breakfast: ICoffee,
  lunch: IUtensils,
  dinner: IMoon,
  snacks: IApple,
};

export default function Nutrition() {
  const { data, update } = useStore();
  const [day, setDay] = useState(todayKey());
  const [adding, setAdding] = useState(null); // chave da refeição
  const [photoMeal, setPhotoMeal] = useState(null); // chave da refeição para análise por foto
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
        const MealIcon = MEAL_ICONS[m.key] || IUtensils;
        return (
          <div className="card" key={m.key}>
            <div className="card-head" style={{ marginBottom: items.length ? 6 : 0 }}>
              <div className="row" style={{ gap: 10 }}>
                <span className="cardio-badge"><MealIcon width="17" height="17" /></span>
                <div>
                  <div className="card-title">{m.label}</div>
                  <div className="muted tiny">{fmtNum(kcal)} kcal</div>
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="icon-btn" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }} onClick={() => setPhotoMeal(m.key)} aria-label={`Foto em ${m.label}`} title="Registrar por foto (IA)"><ICamera /></button>
                <button className="btn ghost sm" onClick={() => setAdding(m.key)}><IPlus width="14" height="14" /> Adicionar</button>
              </div>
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

      {adding && <AddFood meal={adding} day={day} onClose={() => setAdding(null)} onPhoto={() => { const m = adding; setAdding(null); setPhotoMeal(m); }} />}
      {photoMeal && <PhotoFoodSheet meal={photoMeal} day={day} onClose={() => setPhotoMeal(null)} />}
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

function AddFood({ meal, day, onClose, onPhoto }) {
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

  const results = useMemo(() => searchFoods(q), [q]);
  const [offState, setOffState] = useState({ items: [], loading: false, error: false });

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 3 || results.length > 0) {
      setOffState({ items: [], loading: false, error: false });
      return;
    }
    const ctrl = new AbortController();
    setOffState({ items: [], loading: true, error: false });
    const timer = setTimeout(() => {
      searchOpenFoodFacts(trimmed, { signal: ctrl.signal })
        .then((items) => setOffState({ items, loading: false, error: false }))
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setOffState({ items: [], loading: false, error: true });
        });
    }, 450);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, results.length]);

  const list = results.length > 0 ? results : offState.items;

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
    const portions = picked.portions || [];
    return (
      <Sheet title={picked.name} onClose={onClose}>
        <p className="muted small" style={{ marginBottom: 10 }}>Porção sugerida: {picked.portionLabel} ({picked.portion} g)</p>
        {portions.length > 1 && (
          <div className="chips" style={{ marginBottom: 12 }}>
            {portions.map((p) => (
              <button
                key={`${p.label}-${p.grams}`}
                type="button"
                className={`chip ${g === p.grams ? 'active' : ''}`}
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={() => setGrams(String(p.grams))}
              >
                {p.label === `${p.grams} g` ? p.label : `${p.label} (${p.grams} g)`}
              </button>
            ))}
          </div>
        )}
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
      <div className="grid2" style={{ marginBottom: 10, gap: 8 }}>
        <button className="btn ghost sm" onClick={onPhoto}><ICamera width="15" height="15" /> Por foto (IA)</button>
        <button className="btn ghost sm" onClick={() => setCustom({ name: q, kcal: '', qty: '', protein: '', carbs: '', fat: '' })}>+ Personalizado</button>
      </div>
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
      {list.map((f) => (
        <div className="list-item" key={f.id || f.name} style={{ cursor: 'pointer' }} onClick={() => { setPicked(f); setGrams(''); }}>
          <div className="grow"><div className="small ellipsis" style={{ fontWeight: 600 }}>{f.name}</div><div className="muted tiny">{f.kcal} kcal / 100 g · {f.portionLabel}</div></div>
          <IChevR width="18" height="18" className="muted" />
        </div>
      ))}
      {q && !list.length && offState.loading && <div className="empty small">Buscando “{q.trim()}” online…</div>}
      {q && !list.length && !offState.loading && (
        <div className="empty small">
          {offState.error ? 'Sem conexão para busca online. Crie um alimento personalizado.' : 'Nada encontrado. Crie um alimento personalizado.'}
        </div>
      )}
    </Sheet>
  );
}

function PhotoFoodSheet({ meal, day, onClose }) {
  const { data, update } = useStore();
  const label = MEALS.find((m) => m.key === meal).label;
  const savedKey = data.settings.groqApiKey || '';
  const [apiKeyInput, setApiKeyInput] = useState(savedKey);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null); // { items, note, previewUrl }
  const camRef = useRef();
  const galRef = useRef();

  const saveKey = () => {
    const k = apiKeyInput.trim();
    if (!k) return toast('Cole sua chave da API Groq');
    update((d) => { d.settings.groqApiKey = k; });
    toast('Chave Groq salva!');
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    setBusy(true);
    try {
      const res = await analyzeMealPhoto(file, savedKey);
      setResult(res);
      if (!res.items.length) setErr(res.note || 'Nenhum alimento identificado na foto.');
    } catch (ex) {
      setErr(ex.message || 'Falha ao analisar a foto');
    }
    setBusy(false);
  };

  const setItem = (i, k, val) => setResult((r) => ({
    ...r,
    items: r.items.map((it, idx) => (idx === i ? { ...it, [k]: val } : it)),
  }));

  const removeItem = (i) => setResult((r) => ({ ...r, items: r.items.filter((_, idx) => idx !== i) }));

  const confirmAdd = () => {
    const valid = (result?.items || [])
      .filter((it) => String(it.name || '').trim())
      .map((it) => ({
        id: uid(),
        name: String(it.name).trim(),
        qty: +it.qty || null,
        kcal: Math.max(0, Math.round(+it.kcal || 0)),
        protein: Math.max(0, +it.protein || 0),
        carbs: Math.max(0, +it.carbs || 0),
        fat: Math.max(0, +it.fat || 0),
      }));
    if (!valid.length) return toast('Adicione ao menos um alimento');
    update((d) => {
      d.meals[day] = d.meals[day] || {};
      d.meals[day][meal] = [...(d.meals[day][meal] || []), ...valid];
    });
    toast(`${valid.length} alimento(s) adicionado(s) em ${label} 📷`);
    onClose();
  };

  const totalKcal = (result?.items || []).reduce((s, it) => s + (+it.kcal || 0), 0);

  if (!savedKey) {
    return (
      <Sheet title={`Foto · ${label}`} onClose={onClose}>
        <p className="small muted" style={{ marginBottom: 12 }}>
          Para estimar alimentos, calorias e macros pela foto, cole sua chave gratuita da <b>Groq</b> (cada usuário usa sua própria chave):
        </p>
        <label className="field">
          <span>Chave da API Groq</span>
          <input className="input" type="password" value={apiKeyInput} onChange={(e) => setApiKeyInput(e.target.value)} placeholder="gsk_..." autoFocus />
        </label>
        <button className="btn block" onClick={saveKey}>Salvar chave e continuar</button>
        <details style={{ marginTop: 12 }}>
          <summary className="small link">Como pegar minha chave gratuita?</summary>
          <ol className="small muted" style={{ paddingLeft: 18, marginBottom: 0 }}>
            <li>Acesse <b>console.groq.com/keys</b> (pode entrar com sua conta Google).</li>
            <li>Toque em <b>Create API Key</b> e dê qualquer nome (ex.: GymCats).</li>
            <li>Copie a chave que começa com <code>gsk_...</code> e cole acima.</li>
          </ol>
        </details>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Foto · ${label}`} onClose={onClose}>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFile} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={handleFile} />

      {!result && (
        <div className="center" style={{ padding: '12px 0 6px' }}>
          <div className="photo-prompt-ico"><ICamera width="26" height="26" /></div>
          <p className="small muted" style={{ marginBottom: 16 }}>
            {busy ? 'Analisando sua refeição…' : 'Tire uma foto do prato ou escolha da galeria para estimar calorias e macros.'}
          </p>
          <div className="grid2" style={{ gap: 8 }}>
            <button className="btn" disabled={busy} onClick={() => camRef.current.click()}><ICamera width="17" height="17" /> Tirar foto</button>
            <button className="btn ghost" disabled={busy} onClick={() => galRef.current.click()}>Galeria</button>
          </div>
        </div>
      )}

      {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</p>}

      {result && (
        <>
          {result.previewUrl && (
            <img src={result.previewUrl} alt="Refeição" style={{ width: '100%', maxHeight: 190, objectFit: 'cover', borderRadius: 14, marginBottom: 10 }} />
          )}
          {result.note && <p className="tiny muted" style={{ marginBottom: 10 }}>{result.note}</p>}

          {result.items.map((it, i) => (
            <div className="ex-edit" key={i}>
              <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                <input className="input sm" value={it.name} style={{ flex: 1 }} onChange={(e) => setItem(i, 'name', e.target.value)} />
                <button className="icon-btn plain" onClick={() => removeItem(i)} aria-label="Remover"><ITrash /></button>
              </div>
              <div className="grid2" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
                {[['qty', 'g'], ['kcal', 'kcal'], ['protein', 'P'], ['carbs', 'C'], ['fat', 'G']].map(([k, lbl]) => (
                  <label key={k}>
                    <span className="tiny muted" style={{ display: 'block', marginBottom: 2 }}>{lbl}</span>
                    <input className="input sm" type="number" inputMode="decimal" value={it[k]} style={{ padding: '6px 5px', fontSize: 13 }} onChange={(e) => setItem(i, k, e.target.value)} />
                  </label>
                ))}
              </div>
            </div>
          ))}

          {result.items.length > 0 && (
            <div className="row between small" style={{ margin: '10px 0 12px', fontWeight: 700 }}>
              <span>Total estimado</span>
              <span style={{ color: 'var(--primary)' }}>{fmtNum(totalKcal)} kcal</span>
            </div>
          )}

          <div className="stack">
            {result.items.length > 0 && (
              <button className="btn block" onClick={confirmAdd}>Adicionar {result.items.length} item(ns) em {label}</button>
            )}
            <button className="btn outline block" disabled={busy} onClick={() => { setResult(null); setErr(''); }}>Tirar outra foto</button>
          </div>
        </>
      )}
    </Sheet>
  );
}

export function GoalsSheet({ onClose }) {
  const { data, update } = useStore();
  const [v, setV] = useState({ ...data.settings, weightGoal: data.settings.weightGoal ?? '' });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const save = () => {
    const wg = v.weightGoal === '' || v.weightGoal == null ? null : Math.max(20, Math.min(350, +v.weightGoal || 0));
    update((d) => {
      d.settings.calorieGoal = Math.max(500, +v.calorieGoal || 2000);
      d.settings.waterGoal = Math.max(250, +v.waterGoal || 2500);
      d.settings.stepGoal = Math.max(500, +v.stepGoal || 8000);
      d.settings.cupSize = Math.max(50, +v.cupSize || 250);
      if (wg !== d.settings.weightGoal) {
        d.settings.weightGoal = wg;
        d.settings.weightGoalStart = wg != null ? latestWeightKg(d) : null;
      }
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
      <label className="field">
        <span>Meta de peso (kg · opcional, maior ou menor que o atual)</span>
        <input className="input" type="number" inputMode="decimal" step="0.1" placeholder="Ex.: 65 ou 82" value={v.weightGoal} onChange={set('weightGoal')} />
      </label>
      <button className="btn block" onClick={save}>Salvar metas</button>
    </Sheet>
  );
}
