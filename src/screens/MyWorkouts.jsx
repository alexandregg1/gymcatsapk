import { useState } from 'react';
import { useStore, sortByDate } from '../lib/store.jsx';
import { WEEKDAYS_SHORT, fmtShort, fmtDuration, uid } from '../lib/date.js';
import { MUSCLES } from '../lib/muscles.js';
import { navigate } from '../lib/router.js';
import { startSession } from '../lib/session.js';
import { IPlay, IEdit, ICopy, ITrash, IPlus, IChevL, IShare } from '../components/Icons.jsx';
import { toast } from '../components/UI.jsx';

export default function MyWorkouts({ onCreate }) {
  const { data, update } = useStore();
  const [tab, setTab] = useState('plans');
  const logs = sortByDate(data.logs).reverse();

  const duplicate = (w) => {
    update((d) => d.workouts.push({ ...structuredClone(w), id: uid(), name: `${w.name} (cópia)`, days: [] }));
    toast('Treino duplicado');
  };
  const remove = (w) => {
    if (confirm(`Excluir "${w.name}"? O histórico de treinos realizados é mantido.`)) update((d) => { d.workouts = d.workouts.filter((x) => x.id !== w.id); });
  };

  return (
    <>
      <div className="page-title">
        <button className="icon-btn" onClick={() => navigate('home')} aria-label="Voltar"><IChevL /></button>
        <h1 style={{ fontSize: 20 }}>Meus treinos</h1>
        <button className="icon-btn" onClick={onCreate} aria-label="Criar"><IPlus /></button>
      </div>

      <div className="segmented">
        <button className={tab === 'plans' ? 'active' : ''} onClick={() => setTab('plans')}>Planos ({data.workouts.length})</button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Histórico ({data.logs.length})</button>
      </div>

      {tab === 'plans' && (
        data.workouts.length === 0 ? (
          <div className="card empty">
            <img src="./assets/avatars/cat-clipboard.png" alt="" />
            <p style={{ marginBottom: 12 }}>Você ainda não tem treinos.</p>
            <button className="btn" onClick={onCreate}>Criar treino</button>
          </div>
        ) : (
          data.workouts.map((w) => {
            const muscles = [...new Set(w.exercises.map((e) => e.muscle))].filter((m) => m !== 'other');
            return (
              <div className="card" key={w.id}>
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: 16 }}>{w.name}</h3>
                    <p className="muted tiny" style={{ marginTop: 2 }}>
                      {w.exercises.length} exercícios · {w.exercises.reduce((s, e) => s + (+e.sets || 0), 0)} séries
                    </p>
                  </div>
                  <button className="btn sm" onClick={() => startSession(update, data, w)}><IPlay width="14" height="14" /> Iniciar</button>
                </div>
                <div className="chips" style={{ margin: '10px 0' }}>
                  {w.days.length ? [...w.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => <span key={d} className="tag">{WEEKDAYS_SHORT[d]}</span>) : <span className="muted tiny">Sem dia definido</span>}
                </div>
                {muscles.length > 0 && <p className="muted tiny" style={{ marginBottom: 8 }}>{muscles.map((m) => MUSCLES[m].label).join(' · ')}</p>}
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn outline sm" onClick={() => navigate('editor', { id: w.id })}><IEdit width="14" height="14" /> Editar</button>
                  <button className="btn outline sm" onClick={() => duplicate(w)}><ICopy width="14" height="14" /> Duplicar</button>
                  <span className="spacer" />
                  <button className="icon-btn plain" onClick={() => remove(w)} aria-label="Excluir"><ITrash /></button>
                </div>
              </div>
            );
          })
        )
      )}

      {tab === 'history' && (
        logs.length === 0 ? (
          <div className="card empty">Nenhum treino registrado ainda.</div>
        ) : (
          <div className="card">
            {logs.map((l) => (
              <details key={l.id} className="list-item" style={{ display: 'block' }}>
                <summary className="row" style={{ cursor: 'pointer', listStyle: 'none' }}>
                  <div className="grow" style={{ flex: 1, minWidth: 0 }}>
                    <b className="ellipsis">{l.name}</b>
                    <div className="muted tiny">{fmtShort(l.date)} · {fmtDuration(l.duration)} · {l.exercises.reduce((s, e) => s + e.sets.length, 0)} séries</div>
                  </div>
                  <button className="icon-btn plain" aria-label="Compartilhar" onClick={(e) => {
                    e.preventDefault();
                    navigate('compartilhar', { id: l.id });
                  }}><IShare /></button>
                  <button className="icon-btn plain" aria-label="Excluir registro" onClick={(e) => {
                    e.preventDefault();
                    if (confirm('Excluir este registro de treino?')) update((d) => { d.logs = d.logs.filter((x) => x.id !== l.id); });
                  }}><ITrash /></button>
                </summary>
                <div style={{ padding: '8px 0 2px' }}>
                  {l.exercises.map((e, i) => (
                    <div key={i} className="small" style={{ padding: '3px 0' }}>
                      <b>{e.name}</b>
                      <span className="muted"> — {e.sets.map((s) => `${s.weight || 0}kg×${s.reps}`).join(', ')}</span>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )
      )}
    </>
  );
}
