import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useStore, computeStreak, avatarUrl, isCustomAvatar } from '../lib/store.jsx';
import { fmtLong } from '../lib/date.js';
import { MUSCLES } from '../lib/muscles.js';
import { buildShareText, formatDurationReadable, preloadShareAssets, renderShareCardBase64, renderShareCardPng, workoutStats } from '../lib/shareCard.js';
import { navigate } from '../lib/router.js';
import MuscleMap from '../components/MuscleMap.jsx';
import { Flame, IChevL, ICopy, IDownload, IShare } from '../components/Icons.jsx';
import { toast, fmtNum } from '../components/UI.jsx';

export default function WorkoutShare({ id }) {
  const { data, user } = useStore();
  const [cardTheme, setCardTheme] = useState('purple');
  const [busy, setBusy] = useState(false);

  const log = (id ? data.logs.find((l) => l.id === id) : null) || data.logs[data.logs.length - 1];

  useEffect(() => {
    if (log) preloadShareAssets(log, user);
  }, [log, user]);

  if (!log) {
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <img src="./assets/avatars/cat-dumbbell.png" alt="" />
        <p style={{ marginBottom: 12 }}>Nenhum treino encontrado para compartilhar.</p>
        <button className="btn" onClick={() => navigate('home')}>Voltar ao início</button>
      </div>
    );
  }

  const streak = computeStreak(data);
  const { muscleCounts, muscles, sets, volume } = workoutStats(log);

  const downloadBlob = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymcats-${log.date}.jpg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const text = buildShareText(log, streak);
      if (Capacitor.isNativePlatform()) {
        const { base64, ext } = await renderShareCardBase64({ log, user, streak, theme: cardTheme });
        const path = `gymcats-share.${ext}`;
        const saved = await Filesystem.writeFile({ path, data: base64, directory: Directory.Cache });
        await Share.share({ title: `GymCats · ${log.name}`, text, files: [saved.uri], dialogTitle: 'Compartilhar treino' });
      } else {
        const blob = await renderShareCardPng({ log, user, streak, theme: cardTheme });
        const file = new File([blob], `gymcats-${log.date}.jpg`, { type: 'image/jpeg' });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: `GymCats · ${log.name}`, text, files: [file] });
        } else {
          downloadBlob(blob);
          toast('Imagem salva! Agora é só compartilhar 🐾');
        }
      }
    } catch (e) {
      if (e?.name !== 'AbortError') toast('Não foi possível gerar a imagem');
    }
    setBusy(false);
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await renderShareCardPng({ log, user, streak, theme: cardTheme });
      downloadBlob(blob);
      toast('Imagem baixada!');
    } catch {
      toast('Erro ao gerar imagem');
    }
    setBusy(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText(log, streak));
      toast('Resumo copiado!');
    } catch {
      toast('Não foi possível copiar');
    }
  };

  return (
    <>
      <div className="page-title">
        <button className="icon-btn" onClick={() => navigate('home')} aria-label="Início"><IChevL /></button>
        <h1 style={{ fontSize: 19 }}>Treino concluído!</h1>
        <span style={{ width: 36 }} />
      </div>

      {/* Seletor do estilo do card */}
      <div className="segmented" style={{ marginBottom: 12 }}>
        {[['purple', 'Roxo'], ['dark', 'Escuro'], ['light', 'Claro']].map(([v, l]) => (
          <button key={v} className={cardTheme === v ? 'active' : ''} onClick={() => setCardTheme(v)}>{l}</button>
        ))}
      </div>

      {/* Pré-visualização do cartão de compartilhamento */}
      <div className={`share-card share-${cardTheme}`}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <img className="logo" src="./assets/logo-gymcat.png" alt="GymCats" style={{ height: 34 }} />
          <div style={{ textAlign: 'right' }}>
            <div className="sc-muted tiny">{fmtLong(log.date)}</div>
            {streak > 0 && (
              <div className="row" style={{ justifyContent: 'flex-end', gap: 3, fontWeight: 800, fontSize: 13 }}>
                <Flame active width="16" height="16" /> {streak} {streak === 1 ? 'dia' : 'dias'}
              </div>
            )}
          </div>
        </div>

        <h2 style={{ fontSize: 21, marginBottom: 12 }}>{log.name}</h2>

        <div className="grid3" style={{ marginBottom: 12 }}>
          <div className="sc-box">
            <div className="sc-muted tiny">Duração</div>
            <div className="sc-val">{formatDurationReadable(log.duration)}</div>
          </div>
          <div className="sc-box">
            <div className="sc-muted tiny">Séries</div>
            <div className="sc-val">{sets}</div>
          </div>
          <div className="sc-box">
            <div className="sc-muted tiny">Volume</div>
            <div className="sc-val">{volume >= 1000 ? `${fmtNum(volume / 1000, 1)}t` : `${fmtNum(volume)}kg`}</div>
          </div>
        </div>

        {/* Músculos alvo */}
        <div className="sc-box" style={{ marginBottom: 12 }}>
          <div className="sc-muted tiny" style={{ fontWeight: 700, marginBottom: 8 }}>MÚSCULOS ALVO</div>
          <MuscleMap counts={muscleCounts} />
          <div className="chips" style={{ marginTop: 10 }}>
            {(muscles.length ? muscles : ['other']).map((m) => (
              <span key={m} className="sc-tag">{MUSCLES[m]?.label || m} · {muscleCounts[m]}x</span>
            ))}
          </div>
        </div>

        {/* Exercícios feitos */}
        <div className="sc-box" style={{ marginBottom: 14 }}>
          <div className="sc-muted tiny" style={{ fontWeight: 700, marginBottom: 8 }}>EXERCÍCIOS ({log.exercises.length})</div>
          {log.exercises.map((e, i) => {
            const maxW = Math.max(0, ...e.sets.map((s) => +s.weight || 0));
            return (
              <div className="sc-ex" key={i}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{e.name}</span>
                <span className="sc-muted tiny" style={{ flex: 'none' }}>
                  {e.sets.length} {e.sets.length === 1 ? 'série' : 'séries'}{maxW ? ` · máx ${maxW}kg` : ''}
                </span>
              </div>
            );
          })}
        </div>

        <div className="row between">
          <div className="row" style={{ gap: 8 }}>
            <img className={isCustomAvatar(user.avatar) ? '' : 'pixel'} src={avatarUrl(user.avatar)} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} />
            <b className="small">{user.name}</b>
          </div>
          <span className="sc-muted tiny">gymcats 🐾</span>
        </div>
      </div>

      {/* Botões de ação */}
      <button className="btn block" onClick={handleShare} disabled={busy} style={{ marginBottom: 10 }}>
        <IShare width="18" height="18" /> {busy ? 'Gerando imagem…' : 'Compartilhar treino'}
      </button>
      <div className="grid2" style={{ marginBottom: 12 }}>
        <button className="btn ghost" onClick={handleDownload} disabled={busy}><IDownload width="16" height="16" /> Baixar imagem</button>
        <button className="btn outline" onClick={handleCopy}><ICopy width="16" height="16" /> Copiar texto</button>
      </div>
      <button className="btn outline block" onClick={() => navigate('home')}>Ir para o início</button>
    </>
  );
}
