import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { MUSCLES, MUSCLE_KEYS, EXERCISE_LIBRARY, guessMuscle } from '../lib/muscles.js';
import { fetchExercisesByMuscle, searchExerciseDb, translateInstructions } from '../lib/exercisedb.js';
import { Sheet, toast } from './UI.jsx';
import { IChevL, IPlus, ICheck } from './Icons.jsx';

const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

const StarIcon = ({ filled }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

/**
 * Seletor visual de exercícios inspirado em grade de grupos musculares + ExerciseDB (GIFs e instruções),
 * mantendo a identidade visual roxa do GymCats e compatibilidade total offline com a biblioteca PT-BR.
 */
export default function ExercisePicker({ onClose, onSelect }) {
  const { data, update } = useStore();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('all'); // 'popular' | 'all' | 'mine'
  const [favOnly, setFavOnly] = useState(false);
  const [group, setGroup] = useState(null); // muscle key when inside a muscle group
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('chest');
  const [preview, setPreview] = useState(null); // exercise detail modal (GIF + instructions)
  const [previewSteps, setPreviewSteps] = useState({ items: [], loading: false });
  const [apiState, setApiState] = useState({ items: [], loading: false, error: false });

  useEffect(() => {
    if (!preview?.instructions?.length) {
      setPreviewSteps({ items: [], loading: false });
      return;
    }
    const ctrl = new AbortController();
    setPreviewSteps({ items: preview.instructions, loading: true });
    translateInstructions(preview.instructions, { signal: ctrl.signal })
      .then((items) => setPreviewSteps({ items, loading: false }))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setPreviewSteps({ items: preview.instructions, loading: false });
      });
    return () => ctrl.abort();
  }, [preview]);

  const favorites = useMemo(() => new Set(data.favoriteExercises || []), [data.favoriteExercises]);
  const customExercises = useMemo(() => data.customExercises || [], [data.customExercises]);

  // Exercícios mais utilizados pelo usuário (a partir do histórico de treinos + fichas salvas)
  const mostUsed = useMemo(() => {
    const counts = new Map();
    const meta = new Map();
    const bump = (ex, weight = 1) => {
      if (!ex?.name) return;
      const k = norm(ex.name);
      counts.set(k, (counts.get(k) || 0) + weight);
      if (!meta.has(k)) {
        meta.set(k, {
          name: ex.name,
          muscle: ex.muscle || guessMuscle(ex.name),
          gifUrl: ex.gifUrl || '',
          equipment: ex.equipment || '',
          instructions: ex.instructions || [],
        });
      }
    };
    for (const l of data.logs || []) for (const e of l.exercises || []) bump(e, 2);
    for (const w of data.workouts || []) for (const e of w.exercises || []) bump(e, 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => meta.get(k));
  }, [data.logs, data.workouts]);

  // Busca online na ExerciseDB quando o usuário entra num grupo muscular ou digita uma busca
  useEffect(() => {
    const trimmed = q.trim();
    if (!group && trimmed.length < 2) {
      setApiState({ items: [], loading: false, error: false });
      return;
    }
    const ctrl = new AbortController();
    setApiState((s) => ({ ...s, loading: true, error: false }));
    const timer = setTimeout(() => {
      const req = trimmed.length >= 2
        ? searchExerciseDb(trimmed, { signal: ctrl.signal, limit: 25 })
        : fetchExercisesByMuscle(group, { signal: ctrl.signal, limit: 30 });
      req
        .then((items) => setApiState({ items, loading: false, error: false }))
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setApiState({ items: [], loading: false, error: true });
        });
    }, trimmed.length >= 2 ? 350 : 0);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [group, q]);

  const toggleFav = (e, name) => {
    e.stopPropagation();
    update((d) => {
      const list = d.favoriteExercises || [];
      d.favoriteExercises = list.includes(name) ? list.filter((x) => x !== name) : [...list, name];
    });
  };

  const pick = (ex) => {
    onSelect({
      name: ex.name,
      muscle: ex.muscle || guessMuscle(ex.name),
      ...(ex.gifUrl ? { gifUrl: ex.gifUrl } : {}),
      ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
    });
  };

  const handleCreate = (ev) => {
    ev.preventDefault();
    const clean = newName.trim();
    if (!clean) return toast('Digite o nome do exercício');
    const created = { name: clean, muscle: newMuscle, custom: true };
    update((d) => {
      const list = d.customExercises || [];
      if (!list.some((x) => norm(x.name) === norm(clean))) {
        d.customExercises = [created, ...list];
      }
    });
    toast(`“${clean}” adicionado!`);
    pick(created);
  };

  // Lista combinada para exibição (locais PT-BR + custom + ExerciseDB)
  const localPool = useMemo(() => {
    const seen = new Set();
    const all = [];
    for (const ex of [...customExercises, ...EXERCISE_LIBRARY]) {
      const k = norm(ex.name);
      if (seen.has(k)) continue;
      seen.add(k);
      all.push(ex);
    }
    return all;
  }, [customExercises]);

  const showMuscleGrid = tab === 'all' && !group && !q.trim() && !favOnly;

  const list = useMemo(() => {
    const trimmed = norm(q);
    let base = [];
    if (tab === 'mine') {
      base = customExercises;
    } else if (tab === 'popular' && !trimmed && !group) {
      base = mostUsed.length ? mostUsed : EXERCISE_LIBRARY.slice(0, 15);
    } else {
      const seen = new Set();
      const merged = [];
      const addIfNew = (ex) => {
        const k = norm(ex.name);
        if (seen.has(k)) return;
        seen.add(k);
        merged.push(ex);
      };
      for (const ex of localPool) {
        if (group && ex.muscle !== group) continue;
        if (trimmed && !norm(ex.name).includes(trimmed)) continue;
        addIfNew(ex);
      }
      for (const ex of apiState.items) {
        if (group && ex.muscle !== group) continue;
        addIfNew(ex);
      }
      base = merged;
    }
    if (trimmed && (tab === 'mine' || tab === 'popular')) {
      base = base.filter((ex) => norm(ex.name).includes(trimmed));
    }
    if (favOnly) {
      base = base.filter((ex) => favorites.has(ex.name));
    }
    return base;
  }, [tab, group, q, favOnly, customExercises, mostUsed, localPool, apiState.items, favorites]);

  if (preview) {
    return (
      <Sheet title={preview.name} onClose={() => setPreview(null)}>
        {preview.gifUrl && (
          <div className="ex-gif-box">
            <img src={preview.gifUrl} alt={preview.name} loading="lazy" />
          </div>
        )}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          <span className="tag">{MUSCLES[preview.muscle]?.label || 'Outro'}</span>
          {preview.equipment && <span className="tag" style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}>{preview.equipment}</span>}
        </div>
        {preview.instructions?.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="row between small muted" style={{ fontWeight: 700, marginBottom: 6 }}>
              <span>Execução</span>
              {previewSteps.loading && <span className="tiny">Traduzindo…</span>}
            </div>
            <ol className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
              {(previewSteps.items.length ? previewSteps.items : preview.instructions).map((step, i) => (
                <li key={i} style={{ marginBottom: 5 }}>{step}</li>
              ))}
            </ol>
          </div>
        )}
        <button className="btn block" onClick={() => pick(preview)}>
          <ICheck width="16" height="16" /> Selecionar exercício
        </button>
        <button className="btn outline block" style={{ marginTop: 8 }} onClick={() => setPreview(null)}>Voltar</button>
      </Sheet>
    );
  }

  if (creating) {
    return (
      <Sheet title="Criar exercício" onClose={() => setCreating(false)}>
        <form onSubmit={handleCreate}>
          <label className="field">
            <span>Nome do exercício</span>
            <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Supino inclinado máquina" autoFocus />
          </label>
          <label className="field">
            <span>Grupo muscular</span>
            <select className="input" value={newMuscle} onChange={(e) => setNewMuscle(e.target.value)}>
              {MUSCLE_KEYS.map((k) => <option key={k} value={k}>{MUSCLES[k].label}</option>)}
            </select>
          </label>
          <button className="btn block" type="submit"><IPlus width="16" height="16" /> Salvar e selecionar</button>
          <button className="btn outline block" type="button" style={{ marginTop: 8 }} onClick={() => setCreating(false)}>Voltar</button>
        </form>
      </Sheet>
    );
  }

  return (
    <Sheet title="Selecionar exercício" onClose={onClose}>
      {/* Barra de busca + Favoritos */}
      <div className="row" style={{ gap: 8, marginBottom: 10 }}>
        <input
          className="input"
          placeholder="Supino, remada, agachamento…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1 }}
        />
        <button
          type="button"
          className={`ex-fav-filter ${favOnly ? 'active' : ''}`}
          onClick={() => setFavOnly((v) => !v)}
          aria-label="Filtrar favoritos"
          title="Favoritos"
        >
          <StarIcon filled={favOnly} />
        </button>
      </div>

      {/* Abas: Mais Utilizados | Todos os exercícios */}
      <div className="segmented" style={{ marginBottom: 8 }}>
        <button type="button" className={tab === 'popular' ? 'active' : ''} onClick={() => { setTab('popular'); setGroup(null); }}>
          Mais Utilizados
        </button>
        <button type="button" className={tab === 'all' ? 'active' : ''} onClick={() => { setTab('all'); setGroup(null); }}>
          Todos os exercícios
        </button>
      </div>

      {/* Meus exercícios */}
      <button
        type="button"
        className={`btn block sm ${tab === 'mine' ? '' : 'outline'}`}
        style={{ marginBottom: 12 }}
        onClick={() => { setTab(tab === 'mine' ? 'all' : 'mine'); setGroup(null); }}
      >
        Meus exercícios {customExercises.length > 0 ? `(${customExercises.length})` : ''}
      </button>

      {/* Cabeçalho do grupo selecionado */}
      {group && (
        <div className="row between" style={{ marginBottom: 8 }}>
          <button type="button" className="btn ghost sm" onClick={() => setGroup(null)}>
            <IChevL width="15" height="15" /> {MUSCLES[group]?.label}
          </button>
          <span className="muted tiny">{apiState.loading ? 'Carregando ExerciseDB…' : `${list.length} exercício(s)`}</span>
        </div>
      )}

      {/* Grade 2 colunas de grupos musculares (como no anexo) */}
      {showMuscleGrid ? (
        <div className="ex-picker-grid">
          {MUSCLE_KEYS.map((k) => {
            const m = MUSCLES[k];
            const count = localPool.filter((e) => e.muscle === k).length;
            return (
              <button type="button" key={k} className="ex-muscle-card" onClick={() => setGroup(k)}>
                <div className="ex-muscle-preview">
                  {m.img ? (
                    <>
                      <img src={`./assets/anatomy/${m.side}_model.png`} alt="" className="base" />
                      <img src={`./assets/anatomy/${m.img}`} alt="" className="hi" />
                    </>
                  ) : (
                    <img src="./assets/avatars/cat-dumbbell.png" alt="" className="pixel" style={{ width: 52, height: 52, objectFit: 'contain' }} />
                  )}
                </div>
                <div className="ex-muscle-name">{m.label}</div>
                <div className="muted tiny">{count}+ exercícios</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ minHeight: 160 }}>
          {list.map((ex) => {
            const isFav = favorites.has(ex.name);
            return (
              <div className="list-item" key={ex.id || ex.name} style={{ cursor: 'pointer' }} onClick={() => pick(ex)}>
                {ex.gifUrl ? (
                  <img className="ex-thumb" src={ex.gifUrl} alt="" loading="lazy" />
                ) : (
                  <div className="ex-thumb placeholder">{(MUSCLES[ex.muscle]?.label || '?').slice(0, 2)}</div>
                )}
                <div className="grow">
                  <div className="small ellipsis" style={{ fontWeight: 600 }}>{ex.name}</div>
                  <div className="muted tiny">
                    {MUSCLES[ex.muscle]?.label || 'Outro'}
                    {ex.equipment ? ` · ${ex.equipment}` : ''}
                    {ex.source === 'exercisedb' ? ' · ExerciseDB' : ''}
                  </div>
                </div>
                {(ex.gifUrl || ex.instructions?.length > 0) && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    style={{ padding: '4px 8px', fontSize: 11.5 }}
                    onClick={(ev) => { ev.stopPropagation(); setPreview(ex); }}
                  >
                    Ver
                  </button>
                )}
                <button
                  type="button"
                  className={`icon-btn plain ${isFav ? 'ex-fav-on' : 'muted'}`}
                  onClick={(ev) => toggleFav(ev, ex.name)}
                  aria-label="Favoritar"
                >
                  <StarIcon filled={isFav} />
                </button>
              </div>
            );
          })}

          {apiState.loading && <div className="empty small">Carregando exercícios do ExerciseDB…</div>}
          {!apiState.loading && list.length === 0 && (
            <div className="empty small">
              {favOnly
                ? 'Nenhum exercício favorito ainda. Toque na estrela para favoritar.'
                : tab === 'mine'
                  ? 'Você ainda não criou exercícios personalizados.'
                  : 'Nenhum exercício encontrado. Crie o seu abaixo!'}
            </div>
          )}
        </div>
      )}

      {/* Rodapé com botão Criar exercício */}
      <div style={{ position: 'sticky', bottom: 0, paddingTop: 12, background: 'var(--surface)' }}>
        <button
          type="button"
          className="btn block"
          onClick={() => {
            setNewName(q.trim());
            setNewMuscle(group || guessMuscle(q) || 'chest');
            setCreating(true);
          }}
        >
          <IPlus width="16" height="16" /> Criar exercício
        </button>
        <p className="muted tiny center" style={{ marginTop: 6 }}>
          Catálogo expandido via ExerciseDB (AscendAPI)
        </p>
      </div>
    </Sheet>
  );
}
