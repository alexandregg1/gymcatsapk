import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useStore } from '../lib/store.jsx';
import { STREAK_MILESTONES, MIN_SHARE_STREAK, getMilestoneInfo, renderStreakCardPng } from '../lib/milestones.js';
import { Flame, IDownload, ILock, IShare, ICheck } from './Icons.jsx';
import { Progress, Sheet, toast } from './UI.jsx';

export default function StreakShareModal({ streak, onClose }) {
  const { user } = useStore();
  const [busy, setBusy] = useState(false);
  const { current, next, canShare } = getMilestoneInfo(streak);

  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });

  const downloadBlob = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymcats-sequencia-${streak}d.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const shareText = current
    ? `🔥 ${streak} dias seguidos no GymCats! Marco: ${current.title} 🐾`
    : `🔥 ${streak} dias seguidos no GymCats! 🐾`;

  const handleShare = async () => {
    if (!canShare) return;
    setBusy(true);
    try {
      const blob = await renderStreakCardPng({ streak, user });
      if (Capacitor.isNativePlatform()) {
        const path = `gymcats-streak-${streak}-${Date.now()}.png`;
        const saved = await Filesystem.writeFile({ path, data: await blobToBase64(blob), directory: Directory.Cache });
        await Share.share({ title: `GymCats · ${streak} dias`, text: shareText, files: [saved.uri], dialogTitle: 'Compartilhar sequência' });
      } else {
        const file = new File([blob], `gymcats-sequencia-${streak}d.png`, { type: 'image/png' });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: `GymCats · ${streak} dias`, text: shareText, files: [file] });
        } else {
          downloadBlob(blob);
          toast('Card salvo! Agora é só compartilhar 🔥');
        }
      }
    } catch (e) {
      if (e?.name !== 'AbortError') toast('Não foi possível compartilhar');
    }
    setBusy(false);
  };

  const handleDownload = async () => {
    if (!canShare) return;
    setBusy(true);
    try {
      downloadBlob(await renderStreakCardPng({ streak, user }));
      toast('Imagem PNG baixada!');
    } catch {
      toast('Erro ao gerar imagem');
    }
    setBusy(false);
  };

  return (
    <Sheet title="Sequência & Marcos" onClose={onClose}>
      {/* Card minimalista do foguinho */}
      <div className="streak-card">
        <Flame active={streak > 0} width="76" height="76" style={{ margin: '0 auto 6px' }} />
        <div className="sc-num">{streak}</div>
        <div className="small" style={{ opacity: 0.8, fontWeight: 700, letterSpacing: '.06em', marginTop: 4 }}>
          {streak === 1 ? 'DIA DE SEQUÊNCIA' : 'DIAS DE SEQUÊNCIA'}
        </div>
        {current ? (
          <div style={{ display: 'inline-block', marginTop: 12, padding: '5px 14px', borderRadius: 99, background: 'rgba(255,255,255,.15)', fontSize: 12.5, fontWeight: 700 }}>
            Marco · {current.title}
          </div>
        ) : (
          <div className="tiny" style={{ opacity: 0.72, marginTop: 10 }}>
            Faltam {Math.max(1, MIN_SHARE_STREAK - streak)} dia(s) para desbloquear o compartilhamento
          </div>
        )}
        <div className="tiny" style={{ opacity: 0.65, marginTop: 10 }}>
          Conta qualquer registro no GymCats: treino, nutrição, cardio, água, passos ou medidas.
        </div>
      </div>

      {/* Botões de compartilhamento (liberados a partir de 7 dias) */}
      {canShare ? (
        <div className="row" style={{ gap: 8, marginBottom: 14 }}>
          <button className="btn" style={{ flex: 1 }} onClick={handleShare} disabled={busy}>
            <IShare width="17" height="17" /> {busy ? 'Gerando…' : 'Compartilhar sequência'}
          </button>
          <button className="btn ghost" onClick={handleDownload} disabled={busy} aria-label="Baixar PNG">
            <IDownload width="18" height="18" />
          </button>
        </div>
      ) : (
        <button className="btn outline block" disabled style={{ marginBottom: 14 }}>
          <ILock width="15" height="15" /> Compartilhar libera com {MIN_SHARE_STREAK} dias
        </button>
      )}

      {/* Próximo marco */}
      {next && (
        <div style={{ marginBottom: 14 }}>
          <div className="row between tiny" style={{ marginBottom: 5 }}>
            <span className="muted">Próximo marco: <b>{next.title}</b></span>
            <span className="muted">{streak} / {next.days}d</span>
          </div>
          <Progress value={streak} max={next.days} />
        </div>
      )}

      {/* Lista de marcos */}
      <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Marcos de constância</div>
      <div>
        {STREAK_MILESTONES.map((m) => {
          const hit = streak >= m.days;
          return (
            <div className="milestone-row" key={m.days}>
              <div className={`milestone-badge ${hit ? 'on' : ''}`}>{m.days}d</div>
              <div className="grow">
                <b className="small">{m.title}</b>
                <div className="muted tiny">{m.subtitle}</div>
              </div>
              {hit ? <ICheck width="18" height="18" style={{ color: 'var(--primary)' }} /> : <ILock width="15" height="15" className="muted" />}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
