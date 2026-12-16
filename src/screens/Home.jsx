import { useEffect, useState } from 'react';
import { useStore, computeStreak, workoutsForWeekday, waterOn, stepsOn, avatarUrl, isCustomAvatar } from '../lib/store.jsx';
import { weekOf, toKey, todayKey, WEEKDAYS_SHORT, fmtLong, fmtDuration } from '../lib/date.js';
import { Flame, IDrop, IFoot, IPlay, IRefresh, IEdit, ICheck } from '../components/Icons.jsx';
import { Progress, Ring, Sheet, toast, fmtNum } from '../components/UI.jsx';
import { startSession } from '../lib/session.js';
import { navigate } from '../lib/router.js';
import { syncSteps, isNativeHealth } from '../lib/googleHealth.js';
import {
  isNativeStepSensor,
  getStepSensorAvailability,
  hasStepSensorPermission,
  requestStepSensorPermission,
  startStepSensor,
} from '../lib/stepSensor.js';
import StreakShareModal from '../components/StreakShareModal.jsx';

export default function Home({ onPlus }) {
  const { data, update, user } = useStore();
  const today = todayKey();
  const [sel, setSel] = useState(today);
  const [pick, setPick] = useState(0);
  const [showStreak, setShowStreak] = useState(false);
  const week = weekOf(new Date());
  const streak = computeStreak(data);
  const trained = new Set(data.logs.map((l) => l.date));
  const selDate = week.find((d) => toKey(d) === sel) || new Date();
  const planned = workoutsForWeekday(data.workouts, selDate.getDay());
  const doneLogs = data.logs.filter((l) => l.date === sel);
  const w = planned[Math.min(pick, planned.length - 1)];
  const isToday = sel === today;
  const isFuture = sel > today;

  return (
    <>
      <header className="topbar">
        <img className="logo" src="./assets/logo-gymcat.png" alt="GymCats" />
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="streak" onClick={() => setShowStreak(true)} title={`${streak} dia(s) seguidos no GymCats — toque para ver marcos`}>
            <Flame active={streak > 0} />
            {streak}
          </button>
          <button className="avatar-btn" onClick={() => navigate('config')} aria-label="Perfil e configurações">
            <img className={`avatar ${isCustomAvatar(user.avatar) ? '' : 'pixel'}`} src={avatarUrl(user.avatar)} alt="" />
          </button>
        </div>
      </header>

      <p className="muted small" style={{ marginBottom: 2 }}>Olá, {user.name.split(' ')[0]} 👋</p>
      <h2 style={{ fontSize: 22, marginBottom: 12 }}>{fmtLong(today)}</h2>

      {/* Calendário da semana */}
      <div className="week">
        {week.map((d) => {
          const k = toKey(d);
          const cls = ['day'];
          if (k === today) cls.push('today');
          if (k === sel) cls.push('selected');
          if (trained.has(k)) cls.push('done');
          else if (workoutsForWeekday(data.workouts, d.getDay()).length) cls.push('planned');
          return (
            <button key={k} className={cls.join(' ')} onClick={() => { setSel(k); setPick(0); }}>
              <span className="wd">{WEEKDAYS_SHORT[d.getDay()]}</span>
              <span className="dn">{d.getDate()}</span>
              <span className="dot" />
            </button>
          );
        })}
      </div>

      {/* Treino do dia */}
      {doneLogs.length > 0 ? (
        <div className="card hero">
          <div className="row" style={{ marginBottom: 6 }}><ICheck width="18" height="18" /><b>Treino concluído</b></div>
          {doneLogs.map((l) => (
            <div key={l.id} style={{ marginBottom: 6 }}>
              <h3>{l.name}</h3>
              <p className="muted small">
                {l.exercises.length} exercícios · {l.exercises.reduce((s, e) => s + e.sets.length, 0)} séries · {fmtDuration(l.duration)}
              </p>
            </div>
          ))}
          <img className="hero-cat pixel" src="./assets/avatars/cat-dumbbell.png" alt="" />
          <div style={{ height: 50 }} />
        </div>
      ) : w ? (
        <div className="card hero">
          <p className="muted small">{isToday ? 'Treino do dia' : isFuture ? 'Treino planejado' : 'Treino não realizado'}</p>
          <h3 style={{ fontSize: 20, margin: '2px 0 0' }}>{w.name}</h3>
          {planned.length > 1 && (
            <div className="chips" style={{ marginTop: 8 }}>
              {planned.map((p, i) => (
                <button key={p.id} className="chip" style={i === pick ? { background: '#fff', color: 'var(--primary-strong)', borderColor: '#fff' } : { background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,.5)' }} onClick={() => setPick(i)}>{p.name}</button>
              ))}
            </div>
          )}
          <ul className="ex-list">
            {w.exercises.slice(0, 5).map((e) => (
              <li key={e.id}><b>{e.sets}×{e.reps}</b> {e.name}</li>
            ))}
            {w.exercises.length > 5 && <li className="muted">+{w.exercises.length - 5} exercícios</li>}
          </ul>
          {isToday && (
            <button className="btn" onClick={() => startSession(update, data, w)}><IPlay width="16" height="16" /> Iniciar treino</button>
          )}
          <img className="hero-cat pixel" src="./assets/avatars/cat-dumbbell.png" alt="" />
        </div>
      ) : (
        <div className="card">
          <div className="row">
            <img src="./assets/avatars/cat-yogamat.png" alt="" className="pixel" style={{ width: 84 }} />
            <div style={{ flex: 1 }}>
              <b>{data.workouts.length ? 'Dia de descanso' : 'Nenhum treino criado'}</b>
              <p className="muted small" style={{ margin: '2px 0 10px' }}>
                {data.workouts.length ? 'Nada planejado para este dia. Que tal um treino livre?' : 'Crie seu primeiro treino ou importe sua ficha.'}
              </p>
              <button className="btn sm" onClick={onPlus}>+ Treinos</button>
            </div>
          </div>
        </div>
      )}

      {data.activeSession && (
        <button className="btn ghost block" style={{ marginBottom: 14 }} onClick={() => navigate('sessao')}>
          ⏱ Continuar “{data.activeSession.name}”
        </button>
      )}

      <WaterCard />
      <StepsCard />
      {showStreak && <StreakShareModal streak={streak} onClose={() => setShowStreak(false)} />}
    </>
  );
}

export function WaterCard({ dateKey }) {
  const { data, update } = useStore();
  const k = dateKey || todayKey();
  const ml = waterOn(data, k);
  const goal = data.settings.waterGoal;
  const cup = data.settings.cupSize;
  const add = (n) => update((d) => { d.water[k] = Math.max(0, (d.water[k] || 0) + n); });
  return (
    <div className="card">
      <div className="card-head">
        <div className="row" style={{ gap: 8 }}>
          <span className="icon-btn" style={{ background: 'var(--water-soft)', color: 'var(--water)' }}><IDrop /></span>
          <div>
            <div className="card-title">Água</div>
            <div className="muted tiny">Meta {fmtNum(goal)} ml</div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="big-num" style={{ color: 'var(--water)' }}>{fmtNum(ml)}</span>
          <span className="muted small"> ml</span>
        </div>
      </div>
      <Progress value={ml} max={goal} water />
      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        <button className="btn water sm" onClick={() => add(-cup)} disabled={!ml}>−</button>
        <button className="btn water sm" style={{ flex: 1 }} onClick={() => add(cup)}>+{cup} ml</button>
        <button className="btn water sm" style={{ flex: 1 }} onClick={() => add(500)}>+500 ml</button>
      </div>
      {ml >= goal && <p className="small center" style={{ marginTop: 10, color: 'var(--water)' }}>Meta de água batida! 💧</p>}
    </div>
  );
}

function StepsCard() {
  const { data, update } = useStore();
  const k = todayKey();
  const steps = stepsOn(data, k);
  const goal = data.settings.stepGoal;
  const g = data.settings.google;
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [sensor, setSensor] = useState({ available: false, granted: false });
  const sensorOn = !!data.settings.stepSensor?.enabled;

  useEffect(() => {
    if (!isNativeStepSensor()) return;
    let active = true;
    (async () => {
      const avail = await getStepSensorAvailability();
      const granted = avail.available ? await hasStepSensorPermission() : false;
      if (active) setSensor({ available: !!avail.available, granted });
    })();
    return () => { active = false; };
  }, [sensorOn]);

  const enableSensor = async () => {
    try {
      const granted = await requestStepSensorPermission();
      if (!granted) return toast('Permissão de atividade física negada');
      update((d) => { d.settings.stepSensor.enabled = true; });
      const res = await startStepSensor().catch(() => null);
      if (res?.steps) {
        update((d) => { d.steps[k] = Math.max(d.steps[k] || 0, res.steps); });
      }
      setSensor((s) => ({ ...s, granted: true }));
      window.dispatchEvent(new Event('gymcats:step-sensor-start'));
      toast('Sensor de passos ativado!');
    } catch (e) {
      toast(e?.message || 'Não foi possível ativar o sensor');
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      const n = await syncSteps(data.settings.google.clientId);
      update((d) => { d.steps[k] = n; d.settings.google.lastSync = Date.now(); d.settings.google.connected = true; });
      toast(`Passos sincronizados: ${fmtNum(n)}`);
    } catch (e) {
      toast(e.message || 'Falha ao sincronizar');
    }
    setBusy(false);
  };

  return (
    <div className="card">
      <div className="row" style={{ gap: 16 }}>
        <Ring value={steps} max={goal} size={104} stroke={10}>
          <IFoot width="20" height="20" style={{ color: 'var(--primary)', margin: '0 auto' }} />
          <div style={{ fontWeight: 800, fontSize: 13 }}>{Math.round(Math.min(100, (steps / goal) * 100))}%</div>
        </Ring>
        <div style={{ flex: 1 }}>
          <div className="card-title">Passos de hoje</div>
          <div><span className="big-num">{fmtNum(steps)}</span><span className="muted small"> / {fmtNum(goal)}</span></div>
          <p className="muted tiny" style={{ margin: '2px 0 10px' }}>
            {steps >= goal ? 'Meta diária atingida! 🎉' : `Faltam ${fmtNum(goal - steps)} passos`}
            {sensor.available && sensorOn && sensor.granted ? ' · Sensor ativo' : ''}
          </p>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {sensor.available && (!sensor.granted || !sensorOn) && (
              <button className="btn sm" onClick={enableSensor}>Ativar sensor</button>
            )}
            {isNativeHealth() || g.clientId ? (
              <button className="btn ghost sm" onClick={sync} disabled={busy}><IRefresh width="14" height="14" /> {busy ? 'Sincronizando…' : isNativeHealth() ? 'Health Connect' : 'Google Health'}</button>
            ) : (
              <button className="btn ghost sm" onClick={() => navigate('config')}>Conectar Google</button>
            )}
            <button className="icon-btn" onClick={() => { setVal(steps || ''); setEdit(true); }} aria-label="Editar passos"><IEdit /></button>
          </div>
        </div>
      </div>
      {edit && (
        <Sheet title="Registrar passos" onClose={() => setEdit(false)}>
          <label className="field">
            <span>Passos de hoje</span>
            <input className="input" type="number" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
          </label>
          <button className="btn block" onClick={() => { update((d) => { d.steps[k] = Math.max(0, +val || 0); }); setEdit(false); }}>Salvar</button>
        </Sheet>
      )}
    </div>
  );
}
