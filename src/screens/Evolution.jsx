import { useMemo, useState } from 'react';
import { useStore, logsInRange, sortByDate } from '../lib/store.jsx';
import { fmtShort, todayKey, WEEKDAYS_SHORT, uid, fromKey } from '../lib/date.js';
import { MUSCLES } from '../lib/muscles.js';
import { LineChart, BarChart } from '../components/Charts.jsx';
import MuscleMap from '../components/MuscleMap.jsx';
import { Sheet, toast, fmtNum } from '../components/UI.jsx';
import { ITrash, IPlus } from '../components/Icons.jsx';

export default function Evolution() {
  const [tab, setTab] = useState('progress');
  return (
    <>
      <h1 className="page-title">Evolução</h1>
      <div className="segmented">
        <button className={tab === 'progress' ? 'active' : ''} onClick={() => setTab('progress')}>Treinos</button>
        <button className={tab === 'measures' ? 'active' : ''} onClick={() => setTab('measures')}>Medidas</button>
      </div>
      {tab === 'progress' ? <Progress /> : <Measures />}
    </>
  );
}

const PERIODS = [
  { v: 7, l: '7 dias' },
  { v: 30, l: '30 dias' },
  { v: 90, l: '90 dias' },
  { v: 0, l: 'Tudo' },
];

function Progress() {
  const { data } = useStore();
  const [period, setPeriod] = useState(30);
  const [metric, setMetric] = useState('max');
  const logs = useMemo(() => sortByDate(logsInRange(data.logs, period)), [data.logs, period]);

  // Lista de exercícios com histórico (mais frequentes primeiro)
  const exercises = useMemo(() => {
    const c = {};
    for (const l of data.logs) for (const e of l.exercises) if (e.sets.some((s) => +s.weight > 0)) c[e.name] = (c[e.name] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([n]) => n);
  }, [data.logs]);
  const [ex, setEx] = useState(null);
  const current = ex && exercises.includes(ex) ? ex : exercises[0];

  const points = useMemo(() => {
    if (!current) return [];
    const out = [];
    for (const l of logs) {
      const e = l.exercises.find((x) => x.name === current);
      if (!e || !e.sets.length) continue;
      const max = Math.max(...e.sets.map((s) => +s.weight || 0));
      const vol = e.sets.reduce((t, s) => t + (+s.weight || 0) * (+s.reps || 0), 0);
      out.push({ label: fmtShort(l.date), value: metric === 'max' ? max : vol });
    }
    return out;
  }, [logs, current, metric]);

  const muscleCounts = useMemo(() => {
    const c = {};
    for (const l of logs) for (const e of l.exercises) c[e.muscle || 'other'] = (c[e.muscle || 'other'] || 0) + e.sets.length;
    return c;
  }, [logs]);
  const ranked = Object.entries(muscleCounts).sort((a, b) => b[1] - a[1]);
  const maxCount = ranked[0]?.[1] || 1;

  // Seg → Dom
  const weekdayData = useMemo(() => {
    const c = Array(7).fill(0);
    for (const l of logs) c[fromKey(l.date).getDay()]++;
    const todayWd = new Date().getDay();
    return [1, 2, 3, 4, 5, 6, 0].map((wd) => ({ label: WEEKDAYS_SHORT[wd], value: c[wd], highlight: wd === todayWd ? true : undefined }));
  }, [logs]);

  const totalSets = logs.reduce((t, l) => t + l.exercises.reduce((s, e) => s + e.sets.length, 0), 0);
  const totalVol = logs.reduce((t, l) => t + l.exercises.reduce((s, e) => s + e.sets.reduce((v, x) => v + (+x.weight || 0) * (+x.reps || 0), 0), 0), 0);

  return (
    <>
      <div className="chips" style={{ marginBottom: 14 }}>
        {PERIODS.map((p) => (
          <button key={p.v} className={`chip ${period === p.v ? 'active' : ''}`} onClick={() => setPeriod(p.v)}>{p.l}</button>
        ))}
      </div>

      <div className="grid3" style={{ marginBottom: 14 }}>
        <Stat label="Treinos" value={logs.length} />
        <Stat label="Séries" value={totalSets} />
        <Stat label="Volume" value={totalVol >= 1000 ? `${fmtNum(totalVol / 1000, 1)}t` : `${fmtNum(totalVol)}kg`} />
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Evolução de carga</div>
          <div className="segmented" style={{ margin: 0, padding: 3 }}>
            <button className={metric === 'max' ? 'active' : ''} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setMetric('max')}>Máx.</button>
            <button className={metric === 'vol' ? 'active' : ''} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setMetric('vol')}>Volume</button>
          </div>
        </div>
        {exercises.length ? (
          <>
            <select className="input sm" value={current} onChange={(e) => setEx(e.target.value)} style={{ marginBottom: 10 }}>
              {exercises.map((n) => <option key={n}>{n}</option>)}
            </select>
            <LineChart series={[{ name: current, color: 'var(--primary)', points }]} unit={metric === 'max' ? 'kg' : ''} />
            {points.length > 1 && (
              <p className="small center" style={{ marginTop: 6 }}>
                {(() => {
                  const diff = points[points.length - 1].value - points[0].value;
                  return diff === 0 ? 'Carga estável no período' : <span className={diff > 0 ? 'up' : 'down'}>{diff > 0 ? '▲' : '▼'} {fmtNum(Math.abs(diff), 1)} {metric === 'max' ? 'kg' : 'kg de volume'} no período</span>;
                })()}
              </p>
            )}
          </>
        ) : (
          <div className="empty small">Registre treinos com carga para ver sua evolução 📈</div>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Mapa muscular</div>
          <span className="muted tiny">séries por músculo</span>
        </div>
        <MuscleMap counts={muscleCounts} />
        {ranked.length > 0 && (
          <div className="muscle-bars" style={{ marginTop: 12 }}>
            {ranked.slice(0, 6).map(([k, v]) => (
              <div className="mrow" key={k}>
                <span>{MUSCLES[k]?.label || k}</span>
                <div className="progress"><div style={{ width: `${(v / maxCount) * 100}%` }} /></div>
                <b className="small" style={{ textAlign: 'right' }}>{v}</b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Treinos por dia da semana</div>
        </div>
        <BarChart data={weekdayData} />
      </div>
    </>
  );
}

const Stat = ({ label, value }) => (
  <div className="card" style={{ margin: 0, padding: 12, textAlign: 'center' }}>
    <div style={{ fontWeight: 800, fontSize: 20 }}>{value}</div>
    <div className="muted tiny">{label}</div>
  </div>
);

/* ------------------------- Medidas corporais ------------------------- */

export const MEASURE_FIELDS = [
  { k: 'weight', l: 'Peso', u: 'kg', group: 'Composição' },
  { k: 'height', l: 'Altura', u: 'cm', group: 'Composição' },
  { k: 'bodyFat', l: '% Gordura', u: '%', group: 'Composição' },
  { k: 'muscle', l: 'Massa magra', u: 'kg', group: 'Composição' },
  { k: 'neck', l: 'Pescoço', u: 'cm', group: 'Circunferências' },
  { k: 'shoulders', l: 'Ombros', u: 'cm', group: 'Circunferências' },
  { k: 'chest', l: 'Peitoral', u: 'cm', group: 'Circunferências' },
  { k: 'waist', l: 'Cintura', u: 'cm', group: 'Circunferências' },
  { k: 'abdomen', l: 'Abdômen', u: 'cm', group: 'Circunferências' },
  { k: 'hip', l: 'Quadril', u: 'cm', group: 'Circunferências' },
  { k: 'armL', l: 'Braço E', u: 'cm', group: 'Membros' },
  { k: 'armR', l: 'Braço D', u: 'cm', group: 'Membros' },
  { k: 'forearmL', l: 'Antebraço E', u: 'cm', group: 'Membros' },
  { k: 'forearmR', l: 'Antebraço D', u: 'cm', group: 'Membros' },
  { k: 'thighL', l: 'Coxa E', u: 'cm', group: 'Membros' },
  { k: 'thighR', l: 'Coxa D', u: 'cm', group: 'Membros' },
  { k: 'calfL', l: 'Panturrilha E', u: 'cm', group: 'Membros' },
  { k: 'calfR', l: 'Panturrilha D', u: 'cm', group: 'Membros' },
];
const FIELD = Object.fromEntries(MEASURE_FIELDS.map((f) => [f.k, f]));

function Measures() {
  const { data, update } = useStore();
  const [form, setForm] = useState(null);
  const [metric, setMetric] = useState('weight');
  const list = sortByDate(data.measurements);
  const last = list[list.length - 1];

  // Valor mais recente / anterior de cada campo (medições podem ser parciais)
  const latest = {};
  const previous = {};
  for (const m of list) {
    for (const f of MEASURE_FIELDS) {
      if (m[f.k] != null && m[f.k] !== '') {
        if (latest[f.k] != null) previous[f.k] = latest[f.k];
        latest[f.k] = +m[f.k];
      }
    }
  }
  const height = latest.height;
  const bmi = latest.weight && height ? latest.weight / (height / 100) ** 2 : null;
  const available = MEASURE_FIELDS.filter((f) => list.filter((m) => m[f.k] != null && m[f.k] !== '').length >= 1);
  const series = list.filter((m) => m[metric] != null && m[metric] !== '').map((m) => ({ label: fmtShort(m.date), value: +m[metric] }));

  const openNew = () => {
    const base = { id: null, date: todayKey() };
    if (latest.height) base.height = latest.height;
    setForm(base);
  };

  const save = () => {
    const clean = { id: form.id || uid(), date: form.date };
    let any = false;
    for (const f of MEASURE_FIELDS) {
      const v = form[f.k];
      if (v !== undefined && v !== '' && !isNaN(+v)) { clean[f.k] = +v; if (f.k !== 'height') any = true; }
    }
    if (!any) return toast('Preencha ao menos uma medida');
    update((d) => {
      const i = d.measurements.findIndex((m) => m.id === clean.id);
      if (i >= 0) d.measurements[i] = clean;
      else d.measurements.push(clean);
    });
    setForm(null);
    toast('Medidas salvas');
  };

  const groups = [...new Set(MEASURE_FIELDS.map((f) => f.group))];

  return (
    <>
      <button className="btn block" style={{ marginBottom: 14 }} onClick={openNew}><IPlus width="16" height="16" /> Nova medição</button>

      {!last ? (
        <div className="card empty">
          <img src="./assets/avatars/cat-clipboard.png" alt="" />
          Registre suas medidas corporais para acompanhar seu histórico.
        </div>
      ) : (
        <>
          <div className="card">
            <div className="card-head">
              <div className="card-title">Atual</div>
              <span className="muted tiny">última: {fmtShort(last.date)}</span>
            </div>
            <div className="measure-grid">
              {bmi && <Cell label="IMC" value={fmtNum(bmi, 1)} />}
              {MEASURE_FIELDS.filter((f) => latest[f.k] != null).map((f) => {
                const delta = previous[f.k] != null ? latest[f.k] - previous[f.k] : null;
                return <Cell key={f.k} label={f.l} value={`${fmtNum(latest[f.k], 1)}${f.u === '%' ? '%' : ''}`} unit={f.u !== '%' ? f.u : ''} delta={delta} />;
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div className="card-title">Histórico corporal</div>
              <select className="input sm" style={{ width: 'auto' }} value={metric} onChange={(e) => setMetric(e.target.value)}>
                {available.map((f) => <option key={f.k} value={f.k}>{f.l}</option>)}
              </select>
            </div>
            <LineChart series={[{ name: metric, color: 'var(--primary)', points: series }]} unit={FIELD[metric]?.u === 'kg' ? 'kg' : ''} />
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: 6 }}>Registros</div>
            {[...list].reverse().map((m) => (
              <div className="list-item" key={m.id}>
                <div className="grow" onClick={() => setForm({ ...m })} style={{ cursor: 'pointer' }}>
                  <b>{fmtShort(m.date)} {fromKey(m.date).getFullYear()}</b>
                  <div className="muted tiny ellipsis">
                    {MEASURE_FIELDS.filter((f) => m[f.k] != null && f.k !== 'height').map((f) => `${f.l} ${fmtNum(m[f.k], 1)}${f.u}`).join(' · ')}
                  </div>
                </div>
                <button className="icon-btn plain" aria-label="Excluir" onClick={() => confirm('Excluir esta medição?') && update((d) => { d.measurements = d.measurements.filter((x) => x.id !== m.id); })}><ITrash /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {form && (
        <Sheet title={form.id ? 'Editar medição' : 'Nova medição'} onClose={() => setForm(null)}>
          <label className="field">
            <span>Data</span>
            <input className="input" type="date" value={form.date} max={todayKey()} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          {groups.map((g) => (
            <div key={g}>
              <p className="small muted" style={{ fontWeight: 700, margin: '6px 0 8px' }}>{g}</p>
              <div className="grid2" style={{ gap: 8 }}>
                {MEASURE_FIELDS.filter((f) => f.group === g).map((f) => (
                  <label className="field" key={f.k} style={{ marginBottom: 4 }}>
                    <span>{f.l} ({f.u})</span>
                    <input className="input sm" type="number" inputMode="decimal" step="0.1" value={form[f.k] ?? ''}
                      placeholder={latest[f.k] != null ? String(latest[f.k]) : ''}
                      onChange={(e) => setForm({ ...form, [f.k]: e.target.value })} />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button className="btn block" style={{ marginTop: 12 }} onClick={save}>Salvar medidas</button>
        </Sheet>
      )}
    </>
  );
}

const Cell = ({ label, value, unit, delta }) => (
  <div className="measure-cell">
    <div className="muted tiny">{label}</div>
    <div className="v">{value}<span className="muted tiny"> {unit}</span></div>
    {delta != null && delta !== 0 && <div className="d muted">{delta > 0 ? '▲' : '▼'} {fmtNum(Math.abs(delta), 1)}</div>}
  </div>
);
