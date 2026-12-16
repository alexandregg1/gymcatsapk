import { useEffect, useRef, useState } from 'react';
import { useStore, computeStreak } from '../lib/store.jsx';
import { fmtDuration, todayKey, uid } from '../lib/date.js';
import { MUSCLES } from '../lib/muscles.js';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { sessionExerciseFrom } from '../lib/session.js';
import { navigate } from '../lib/router.js';
import { pushWorkout, isNativeHealth } from '../lib/googleHealth.js';
import { notify } from '../lib/notifications.js';
import { toast } from '../components/UI.jsx';
import { ICheck, IPlus, ITrash, IX, ITimer } from '../components/Icons.jsx';

export default function Session() {
  const { data, update } = useStore();
  const s = data.activeSession;
  const [now, setNow] = useState(Date.now());
  const [rest, setRest] = useState(null); // { until, total }
  const [adding, setAdding] = useState(false);
  const beeped = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (rest && now >= rest.until && !beeped.current) {
      beeped.current = true;
      navigator.vibrate?.([200, 100, 200]);
      if (document.hidden) notify('Descanso finalizado', 'Bora para a próxima série! 💪', 'rest');
      setTimeout(() => setRest(null), 1500);
    }
  }, [now, rest]);

  if (!s) {
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <img src="./assets/avatars/cat-yogamat.png" alt="" />
        <p style={{ marginBottom: 12 }}>Nenhum treino em andamento.</p>
        <button className="btn" onClick={() => navigate('home')}>Voltar ao início</button>
      </div>
    );
  }

  const mut = (fn) => update((d) => fn(d.activeSession));
  const doneSets = s.exercises.reduce((t, e) => t + e.sets.filter((x) => x.done).length, 0);
  const totalSets = s.exercises.reduce((t, e) => t + e.sets.length, 0);

  const toggleSet = (ei, si) => {
    const ex = s.exercises[ei];
    const willBeDone = !ex.sets[si].done;
    mut((a) => { a.exercises[ei].sets[si].done = willBeDone; });
    if (willBeDone && ex.rest > 0) {
      beeped.current = false;
      setRest({ until: Date.now() + ex.rest * 1000, total: ex.rest });
    }
  };

  const finish = async () => {
    const exercises = s.exercises
      .map((e) => ({ name: e.name, muscle: e.muscle, sets: e.sets.filter((x) => x.done).map(({ reps, weight }) => ({ reps: +reps || 0, weight: +weight || 0 })) }))
      .filter((e) => e.sets.length);
    if (!exercises.length) {
      if (confirm('Nenhuma série foi marcada como feita. Descartar o treino?')) {
        update((d) => { d.activeSession = null; });
        navigate('home');
      }
      return;
    }
    if (doneSets < totalSets && !confirm(`Você concluiu ${doneSets} de ${totalSets} séries. Finalizar mesmo assim?`)) return;
    const endedAt = Date.now();
    const log = { id: uid(), workoutId: s.workoutId, name: s.name, date: todayKey(), startedAt: s.startedAt, endedAt, duration: Math.round((endedAt - s.startedAt) / 1000), exercises };
    update((d) => {
      // Atualiza a carga padrão do plano com a última usada (progressão automática)
      const plan = d.workouts.find((w) => w.id === s.workoutId);
      if (plan) for (const e of exercises) {
        const pe = plan.exercises.find((x) => x.name === e.name);
        if (pe) pe.weight = e.sets[e.sets.length - 1].weight || pe.weight;
      }
      d.logs.push(log);
      d.activeSession = null;
    });
    toast(`Treino concluído! 🔥 Sequência: ${computeStreak({ ...data, logs: [...data.logs, log] })} dia(s)`);
    navigate('compartilhar', { id: log.id });
    const g = data.settings.google;
    if ((isNativeHealth() || g.clientId) && g.connected && g.pushWorkouts) {
      pushWorkout(g.clientId, log).then(() => toast(isNativeHealth() ? 'Treino enviado ao Health Connect' : 'Treino enviado ao Google Health')).catch((e) => console.warn('Health:', e));
    }
  };

  const cancel = () => {
    if (confirm('Cancelar este treino? Nada será salvo.')) {
      update((d) => { d.activeSession = null; });
      navigate('home');
    }
  };

  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;

  return (
    <>
      <div className="session-head">
        <div className="row between">
          <button className="icon-btn" onClick={cancel} aria-label="Cancelar"><IX /></button>
          <div className="center">
            <div className="muted tiny">{s.name}</div>
            <div className="timer">{fmtDuration((now - s.startedAt) / 1000)}</div>
          </div>
          <button className="btn sm" onClick={finish}>Finalizar</button>
        </div>
        <div className="progress" style={{ marginTop: 10, height: 6 }}>
          <div style={{ width: `${totalSets ? (doneSets / totalSets) * 100 : 0}%` }} />
        </div>
        <p className="muted tiny center" style={{ marginTop: 4 }}>{doneSets}/{totalSets} séries</p>
      </div>

      {s.exercises.length === 0 && (
        <div className="card empty">
          <img src="./assets/avatars/cat-dumbbell.png" alt="" />
          Treino livre! Adicione o primeiro exercício.
        </div>
      )}

      {s.exercises.map((e, ei) => (
        <div className="card" key={e.id}>
          <div className="card-head">
            <div style={{ minWidth: 0 }}>
              <div className="card-title ellipsis">{e.name}</div>
              <span className="tag">{MUSCLES[e.muscle]?.label}</span>
              <span className="muted tiny"> · descanso {e.rest}s</span>
            </div>
            <button className="icon-btn plain" aria-label="Remover exercício" onClick={() => confirm(`Remover ${e.name}?`) && mut((a) => { a.exercises.splice(ei, 1); })}><ITrash /></button>
          </div>
          <div className="set-grid head"><span className="center">#</span><span>Carga (kg)</span><span>Reps</span><span /></div>
          {e.sets.map((st, si) => (
            <div className={`set-grid ${st.done ? 'set-row-done' : ''}`} key={si}>
              <span className="idx">{si + 1}</span>
              <input className="input sm" type="number" inputMode="decimal" step="0.5" value={st.weight}
                onChange={(ev) => mut((a) => { a.exercises[ei].sets[si].weight = ev.target.value; })} />
              <input className="input sm" type="number" inputMode="numeric" value={st.reps}
                onChange={(ev) => mut((a) => { a.exercises[ei].sets[si].reps = ev.target.value; })} />
              <button className={`check ${st.done ? 'on' : ''}`} onClick={() => toggleSet(ei, si)} aria-label="Série feita"><ICheck /></button>
            </div>
          ))}
          <div className="row" style={{ gap: 8, marginTop: 6 }}>
            <button className="btn ghost sm" style={{ flex: 1 }} onClick={() => mut((a) => {
              const last = a.exercises[ei].sets[a.exercises[ei].sets.length - 1] || { reps: 10, weight: 0 };
              a.exercises[ei].sets.push({ reps: last.reps, weight: last.weight, done: false });
            })}>+ Série</button>
            {e.sets.length > 1 && (
              <button className="btn outline sm" onClick={() => mut((a) => { a.exercises[ei].sets.pop(); })}>− Série</button>
            )}
          </div>
        </div>
      ))}

      <button className="btn ghost block" onClick={() => setAdding(true)}><IPlus width="16" height="16" /> Adicionar exercício</button>
      <div style={{ height: 70 }} />

      {rest && (
        <div className="rest-banner" style={{ bottom: 20 }}>
          <ITimer width="20" height="20" />
          <span>{restLeft > 0 ? `Descanso ${fmtDuration(restLeft)}` : 'Próxima série! 💪'}</span>
          <button className="btn sm" style={{ padding: '4px 10px' }} onClick={() => setRest({ ...rest, until: rest.until + 15000 })}>+15s</button>
          <button className="icon-btn plain" style={{ color: 'inherit', width: 28, height: 28 }} onClick={() => setRest(null)} aria-label="Pular"><IX /></button>
        </div>
      )}

      {adding && (
        <ExercisePicker
          onClose={() => setAdding(false)}
          onSelect={(ex) => { mut((a) => { a.exercises.push(sessionExerciseFrom({ ...ex, sets: 3, reps: 10, rest: 60 }, data.logs)); }); setAdding(false); }}
        />
      )}
    </>
  );
}
