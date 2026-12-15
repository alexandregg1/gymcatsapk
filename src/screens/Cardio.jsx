import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, latestWeightKg } from '../lib/store.jsx';
import { CARDIO_TYPES, INTENSITIES, cardioById, calcCardio } from '../lib/cardio.js';
import { fmtDuration, fmtShort, todayKey, uid } from '../lib/date.js';
import { notify } from '../lib/notifications.js';
import {
  IPlay, IPause, IStop, ITrash, IFoot, ICheck,
  IRun, IWalk, IBike, IStairs, IRope, IElliptical, IFlameStroke,
} from '../components/Icons.jsx';
import { toast, fmtNum } from '../components/UI.jsx';

const PRESETS = [10, 15, 20, 30, 45];

const CARDIO_ICONS = {
  run: IRun,
  walk: IWalk,
  bike: IBike,
  stairs: IStairs,
  rope: IRope,
  elliptical: IElliptical,
  hiit: IFlameStroke,
};

function CardioIcon({ name, size = 18 }) {
  const Comp = CARDIO_ICONS[name] || IRun;
  return <Comp width={size} height={size} />;
}

export default function Cardio() {
  const { data, update } = useStore();
  const today = todayKey();
  const [typeId, setTypeId] = useState('treadmill_walk');
  const [intensityId, setIntensityId] = useState('moderate');
  const [mode, setMode] = useState('stopwatch'); // stopwatch | timer | manual
  const [weight, setWeight] = useState(() => String(latestWeightKg(data)));

  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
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
          notify('Cardio concluído', `${targetMin} min de ${type.label}. Salve sua sessão no GymCats.`, 'cardio');
          toast('Tempo concluído. Toque em Salvar para registrar.');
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
  const timerPct = mode === 'timer' ? Math.min(100, (elapsed / targetSec) * 100) : 0;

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
      icon: type.icon,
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
        ? `Salvo · ${fmtNum(calc.kcal)} kcal e +${fmtNum(calc.steps)} passos`
        : `Salvo · ${fmtNum(calc.kcal)} kcal gastas`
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
      <div className="page-title">
        <h1>Cardio</h1>
        {todayStats.min > 0 && (
          <span className="cardio-today-pill">
            {fmtNum(todayStats.min)} min · {fmtNum(todayStats.kcal)} kcal
          </span>
        )}
      </div>

      {/* Trilha horizontal de modalidades (sem grid de emojis) */}
      <div className="cardio-rail" role="listbox" aria-label="Modalidade de cardio">
        {CARDIO_TYPES.map((c) => {
          const active = typeId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="option"
              aria-selected={active}
              className={`cardio-pill ${active ? 'on' : ''}`}
              onClick={() => setTypeId(c.id)}
            >
              <CardioIcon name={c.icon} size={16} />
              <span>{c.shortLabel}</span>
              {c.countsSteps && <IFoot width="12" height="12" className="step-dot" aria-label="Conta passos" />}
            </button>
          );
        })}
      </div>

      {/* Palco principal do cronômetro / temporizador */}
      <section className={`card cardio-stage ${running ? 'is-running' : ''}`}>
        <div className="cardio-stage-top">
          <div className="row" style={{ gap: 8 }}>
            <span className="cardio-badge"><CardioIcon name={type.icon} size={16} /></span>
            <div style={{ minWidth: 0 }}>
              <div className="card-title ellipsis">{type.label}</div>
              <div className="muted tiny">
                {intensity.label}{type.countsSteps ? ' · soma na meta de passos' : ''}
              </div>
            </div>
          </div>
          {running && <span className="live-indicator" aria-label="Em andamento"><i />Ativo</span>}
        </div>

        <div className="segmented cardio-mode-tabs">
          {[['stopwatch', 'Cronômetro'], ['timer', 'Timer'], ['manual', 'Manual']].map(([v, l]) => (
            <button key={v} type="button" className={mode === v ? 'active' : ''} onClick={() => { setRunning(false); setElapsed(0); finishedRef.current = false; setMode(v); }}>{l}</button>
          ))}
        </div>

        {mode === 'timer' && !running && elapsed === 0 && (
          <div className="cardio-presets">
            {PRESETS.map((m) => (
              <button key={m} type="button" className={`chip ${+targetMin === m ? 'active' : ''}`} onClick={() => setTargetMin(m)}>{m}m</button>
            ))}
            <input
              className="input sm" type="number" inputMode="numeric" min="1" max="240"
              style={{ width: 60, textAlign: 'center' }} value={targetMin}
              onChange={(e) => setTargetMin(Math.max(1, +e.target.value || 1))}
              aria-label="Minutos do temporizador"
            />
          </div>
        )}

        {mode === 'manual' ? (
          <div className="cardio-manual-box">
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Duração (minutos)</span>
              <input className="input cardio-manual-input" type="number" inputMode="numeric" min="1" value={manualMin} onChange={(e) => setManualMin(e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="cardio-readout">
            <div className="cardio-timer">{displayTime}</div>
            {mode === 'timer' && (
              <div className="progress" style={{ height: 4, marginTop: 10 }}>
                <div style={{ width: `${timerPct}%` }} />
              </div>
            )}
          </div>
        )}

        {/* Telemetria em linha com divisores sutis (sem cartões aninhados) */}
        <div className="telemetry-strip">
          <div className="tel-col">
            <span className="tel-val accent">{fmtNum(kcal)}</span>
            <span className="tel-lbl">kcal</span>
          </div>
          <div className="tel-col">
            <span className="tel-val">{type.countsSteps ? `+${fmtNum(steps)}` : '—'}</span>
            <span className="tel-lbl">passos</span>
          </div>
          <div className="tel-col">
            <span className="tel-val">{fmtNum(weightKg, 1)}</span>
            <span className="tel-lbl">kg base</span>
          </div>
        </div>

        {/* Controles */}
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
      </section>

      {/* Ajustes rápidos em linha: Intensidade + Peso */}
      <section className="cardio-params">
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="param-lbl">Intensidade</span>
          <div className="segmented" style={{ marginBottom: 0, padding: 3 }}>
            {INTENSITIES.map((i) => (
              <button key={i.id} type="button" className={intensityId === i.id ? 'active' : ''} style={{ padding: '7px 6px', fontSize: 12.5 }} onClick={() => setIntensityId(i.id)}>{i.label}</button>
            ))}
          </div>
        </div>
        <label style={{ width: 92, flex: 'none' }}>
          <span className="param-lbl">Peso (kg)</span>
          <input className="input sm" type="number" inputMode="decimal" step="0.5" value={weight}
            onChange={(e) => setWeight(e.target.value)} onBlur={persistWeight} style={{ textAlign: 'center', fontWeight: 700 }} />
        </label>
      </section>

      {/* Histórico limpo sem caixas extras */}
      <section className="cardio-history">
        <div className="row between" style={{ marginBottom: 8 }}>
          <h2 style={{ fontSize: 15 }}>Recentes</h2>
          {todayStats.steps > 0 && <span className="muted tiny">Hoje: +{fmtNum(todayStats.steps)} passos</span>}
        </div>
        {logs.length === 0 ? (
          <p className="muted small" style={{ padding: '14px 0' }}>
            Escolha uma modalidade acima e inicie o cronômetro para registrar seu primeiro cardio.
          </p>
        ) : (
          <div className="card" style={{ padding: '4px 14px' }}>
            {logs.slice(0, 15).map((l) => {
              const iconKey = l.icon || cardioById(l.typeId)?.icon || 'run';
              return (
                <div className="list-item" key={l.id}>
                  <span className="cardio-badge"><CardioIcon name={iconKey} size={16} /></span>
                  <div className="grow">
                    <div className="small ellipsis" style={{ fontWeight: 600 }}>{l.name}</div>
                    <div className="muted tiny">
                      {fmtShort(l.date)} · {fmtDuration(l.duration)} · {fmtNum(l.kcal)} kcal
                      {l.steps > 0 && ` · +${fmtNum(l.steps)} passos`}
                    </div>
                  </div>
                  <button className="icon-btn plain" onClick={() => removeLog(l)} aria-label="Excluir"><ITrash /></button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
