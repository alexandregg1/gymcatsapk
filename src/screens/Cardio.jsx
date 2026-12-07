import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, latestWeightKg } from '../lib/store.jsx';
import { CARDIO_TYPES, INTENSITIES, cardioById, calcCardio } from '../lib/cardio.js';
import { fmtDuration, fmtShort, todayKey, uid } from '../lib/date.js';
import { notify } from '../lib/notifications.js';
import { IPlay, IPause, IStop, ITrash, IFoot, ICheck } from '../components/Icons.jsx';
import { toast, fmtNum } from '../components/UI.jsx';

const PRESETS = [10, 15, 20, 30, 45];

export default function Cardio() {
  const { data, update } = useStore();
  const today = todayKey();
  const [typeId, setTypeId] = useState('treadmill_walk');
  const [intensityId, setIntensityId] = useState('moderate');
  const [mode, setMode] = useState('stopwatch'); // stopwatch | timer | manual
  const [weight, setWeight] = useState(() => String(latestWeightKg(data)));

  // Estado do cronômetro / temporizador
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0); // segundos acumulados
  const [targetMin, setTargetMin] = useState(20);
  const [manualMin, setManualMin] = useState('25');
  const tickRef = useRef(null);
  const finishedRef = useRef(false);

  const type = cardioById(typeId);
  const intensity = INTENSITIES.find((i) => i.id === intensityId) || INTENSITIES[1];
  const weightKg = Math.max(30, parseFloat(String(weight).replace(',', '.')) || 70);
  const targetSec = Math.max(60, (+targetMin || 1) * 60);

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const base = elapsed;
    tickRef.current = setInterval(() => {
      const next = base + Math.floor((Date.now() - started) / 1000);
      if (mode === 'timer' && next >= targetSec) {
        setElapsed(targetSec);
        setRunning(false);
        if (!finishedRef.current) {
          finishedRef.current = true;
          navigator.vibrate?.([250, 100, 250]);
          notify('Cardio concluído! 🏃', `Você completou ${targetMin} min de ${type.label}. Salve sua sessão!`, 'cardio');
          toast('Tempo concluído! Toque em Salvar para registrar.');
        }
      } else {
        setElapsed(next);
      }
    }, 250);
    return () => clearInterval(tickRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode, targetSec]);

  const activeSeconds = mode === 'manual' ? Math.max(0, (+manualMin || 0) * 60) : elapsed;
  const { kcal, steps } = calcCardio({ type, seconds: activeSeconds, weightKg, intensityMult: intensity.mult });

  const displayTime = mode === 'timer' ? fmtDuration(Math.max(0, targetSec - elapsed)) : fmtDuration(elapsed);

  const persistWeight = () => {
    const w = parseFloat(String(weight).replace(',', '.'));
    if (w >= 30 && w <= 300) {
      update((d) => { d.settings.weightKg = w; });
    }
  };

  const reset = () => {
    setRunning(false);
    setElapsed(0);
    finishedRef.current = false;
  };

  const saveSession = () => {
    const secs = Math.round(activeSeconds);
    if (secs < 10) return toast('Registre ao menos 10 segundos de cardio');
    const calc = calcCardio({ type, seconds: secs, weightKg, intensityMult: intensity.mult });
    const entry = {
      id: uid(),
      date: today,
      typeId: type.id,
      name: type.label,
      emoji: type.emoji,
      duration: secs,
      kcal: calc.kcal,
      steps: calc.steps,
      weightKg,
      intensity: intensity.label,
      createdAt: Date.now(),
    };
    update((d) => {
      d.cardioLogs = d.cardioLogs || [];
      d.cardioLogs.push(entry);
      d.settings.weightKg = weightKg;
      if (calc.steps > 0) {
        d.steps[today] = (d.steps[today] || 0) + calc.steps;
      }
    });
    reset();
    toast(
      calc.steps > 0
        ? `Cardio salvo! ${fmtNum(calc.kcal)} kcal e +${fmtNum(calc.steps)} passos na meta 👣`
        : `Cardio salvo! ${fmtNum(calc.kcal)} kcal gastas 🔥`
    );
  };

  const removeLog = (log) => {
    if (!confirm(`Excluir "${log.name}"?`)) return;
    update((d) => {
      d.cardioLogs = (d.cardioLogs || []).filter((x) => x.id !== log.id);
      if (log.steps > 0 && d.steps[log.date]) {
        d.steps[log.date] = Math.max(0, d.steps[log.date] - log.steps);
      }
    });
  };

  const logs = useMemo(() => [...(data.cardioLogs || [])].reverse(), [data.cardioLogs]);
  const todayStats = useMemo(() => {
    return (data.cardioLogs || [])
      .filter((l) => l.date === today)
      .reduce((acc, l) => ({ min: acc.min + Math.round(l.duration / 60), kcal: acc.kcal + l.kcal, steps: acc.steps + (l.steps || 0) }), { min: 0, kcal: 0, steps: 0 });
  }, [data.cardioLogs, today]);

  return (
    <>
      <h1 className="page-title">Cardio</h1>

      {/* Resumo de hoje */}
      <div className="grid3" style={{ marginBottom: 14 }}>
        <div className="card" style={{ margin: 0, padding: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: 19 }}>{fmtNum(todayStats.min)} min</div>
          <div className="muted tiny">Hoje</div>
        </div>
        <div className="card" style={{ margin: 0, padding: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: 19, color: 'var(--primary)' }}>{fmtNum(todayStats.kcal)}</div>
          <div className="muted tiny">kcal gastas</div>
        </div>
        <div className="card" style={{ margin: 0, padding: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: 19 }}>{fmtNum(todayStats.steps)}</div>
          <div className="muted tiny">Passos cardio</div>
        </div>
      </div>

      {/* Timer / Cronômetro / Manual */}
      <div className="card">
        <div className="segmented" style={{ marginBottom: 10 }}>
          {[['stopwatch', 'Cronômetro'], ['timer', 'Temporizador'], ['manual', 'Manual']].map(([v, l]) => (
            <button key={v} className={mode === v ? 'active' : ''} onClick={() => { setRunning(false); setElapsed(0); finishedRef.current = false; setMode(v); }}>{l}</button>
          ))}
        </div>

        {mode === 'timer' && !running && elapsed === 0 && (
          <div className="chips" style={{ justifyContent: 'center', marginBottom: 8 }}>
            {PRESETS.map((m) => (
              <button key={m} className={`chip ${+targetMin === m ? 'active' : ''}`} onClick={() => setTargetMin(m)}>{m} min</button>
            ))}
            <input
              className="input sm" type="number" inputMode="numeric" min="1" max="240"
              style={{ width: 68, textAlign: 'center' }} value={targetMin}
              onChange={(e) => setTargetMin(Math.max(1, +e.target.value || 1))}
              aria-label="Minutos do temporizador"
            />
          </div>
        )}

        {mode === 'manual' ? (
          <label className="field" style={{ marginTop: 6 }}>
            <span>Tempo de exercício (minutos)</span>
            <input className="input" type="number" inputMode="numeric" min="1" value={manualMin} onChange={(e) => setManualMin(e.target.value)} />
          </label>
        ) : (
          <div className="cardio-timer">{displayTime}</div>
        )}

        {/* Calorias e passos em tempo real */}
        <div className="grid2" style={{ margin: '12px 0 14px' }}>
          <div className="measure-cell center">
            <div className="muted tiny">Calorias estimadas</div>
            <div className="v" style={{ color: 'var(--primary)' }}>{fmtNum(kcal)} <span className="tiny muted">kcal</span></div>
          </div>
          <div className="measure-cell center">
            <div className="muted tiny">{type.countsSteps ? 'Passos (+ meta diária)' : 'Passos'}</div>
            <div className="v">{type.countsSteps ? `+${fmtNum(steps)}` : '—'}</div>
          </div>
        </div>

        {mode === 'manual' ? (
          <button className="btn block" onClick={saveSession}><ICheck width="16" height="16" /> Registrar cardio</button>
        ) : (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => { finishedRef.current = false; setRunning((r) => !r); }}>
              {running ? <><IPause width="16" height="16" /> Pausar</> : <><IPlay width="16" height="16" /> {elapsed ? 'Retomar' : 'Iniciar'}</>}
            </button>
            {elapsed > 0 && (
              <>
                <button className="btn ghost" onClick={saveSession}><ICheck width="16" height="16" /> Salvar</button>
                <button className="icon-btn" onClick={reset} aria-label="Zerar"><IStop /></button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Modalidade, Intensidade e Peso */}
      <div className="card">
        <div className="card-head">
          <div className="card-title">Modalidade</div>
          <span className="muted tiny">👣 soma nos passos</span>
        </div>
        <div className="cardio-grid" style={{ marginBottom: 14 }}>
          {CARDIO_TYPES.map((c) => (
            <button key={c.id} className={`cardio-opt ${typeId === c.id ? 'on' : ''}`} onClick={() => setTypeId(c.id)}>
              <span className="em">{c.emoji}</span>
              <span className="nm">{c.label}{c.countsSteps ? ' 👣' : ''}</span>
            </button>
          ))}
        </div>

        <div className="grid2" style={{ alignItems: 'end' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <span>Intensidade</span>
            <div className="segmented" style={{ marginBottom: 0, padding: 3 }}>
              {INTENSITIES.map((i) => (
                <button key={i.id} className={intensityId === i.id ? 'active' : ''} style={{ padding: '7px 4px', fontSize: 12 }} onClick={() => setIntensityId(i.id)}>{i.label}</button>
              ))}
            </div>
          </div>
          <label className="field" style={{ marginBottom: 0 }}>
            <span>Seu peso (kg)</span>
            <input className="input sm" type="number" inputMode="decimal" step="0.5" value={weight}
              onChange={(e) => setWeight(e.target.value)} onBlur={persistWeight} />
          </label>
        </div>
        <p className="muted tiny" style={{ marginTop: 8 }}>
          Cálculo baseado em MET ({type.met}) × intensidade ({intensity.label}) × peso ({fmtNum(weightKg, 1)} kg).
          {type.countsSteps && ' Os passos são somados automaticamente à sua meta diária.'}
        </p>
      </div>

      {/* Histórico de cardio */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 6 }}>Histórico de cardio</div>
        {logs.length === 0 ? (
          <div className="empty small">Nenhum cardio registrado ainda.</div>
        ) : (
          logs.slice(0, 15).map((l) => (
            <div className="list-item" key={l.id}>
              <span style={{ fontSize: 22 }}>{l.emoji || '🏃'}</span>
              <div className="grow">
                <b className="small ellipsis">{l.name}</b>
                <div className="muted tiny">
                  {fmtShort(l.date)} · {fmtDuration(l.duration)} · {fmtNum(l.kcal)} kcal
                  {l.steps > 0 && <> · <IFoot width="11" height="11" style={{ display: 'inline', verticalAlign: '-1px' }} /> +{fmtNum(l.steps)}</>}
                </div>
              </div>
              <button className="icon-btn plain" onClick={() => removeLog(l)} aria-label="Excluir"><ITrash /></button>
            </div>
          ))
        )}
      </div>
    </>
  );
}
