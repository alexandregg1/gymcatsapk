// Marcos de sequência (desbloqueio de compartilhamento a partir de 7 dias)
export const STREAK_MILESTONES = [
  { days: 7, title: '1 Semana de Fogo', subtitle: 'Primeiro marco desbloqueado' },
  { days: 14, title: '2 Semanas Imparável', subtitle: 'Hábito em construção' },
  { days: 30, title: '1 Mês de Disciplina', subtitle: 'Constância de aço' },
  { days: 60, title: '60 Dias Sem Falhar', subtitle: 'Ritmo de atleta' },
  { days: 100, title: 'Clube dos 100 Dias', subtitle: 'Elite GymCats' },
  { days: 180, title: 'Meio Ano de Ferro', subtitle: 'Transformação real' },
  { days: 365, title: '1 Ano Lendário', subtitle: 'Lenda absoluta' },
];

export const MIN_SHARE_STREAK = 7;

export function getMilestoneInfo(streak) {
  const unlocked = STREAK_MILESTONES.filter((m) => streak >= m.days);
  const current = unlocked[unlocked.length - 1] || null;
  const next = STREAK_MILESTONES.find((m) => streak < m.days) || null;
  return { unlocked, current, next, canShare: streak >= MIN_SHARE_STREAK };
}

const loadImg = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/** Gera card minimalista 1080x1080 apenas com o foguinho roxo, número da sequência e marco */
export async function renderStreakCardPng({ streak, user }) {
  const S = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const { current } = getMilestoneInfo(streak);

  // Fundo roxo escuro radial
  const bg = ctx.createRadialGradient(S * 0.5, S * 0.34, 40, S * 0.5, S * 0.45, S * 0.78);
  bg.addColorStop(0, '#6a3df0');
  bg.addColorStop(0.58, '#23114a');
  bg.addColorStop(1, '#100722');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Halo suave atrás do foguinho
  const halo = ctx.createRadialGradient(S * 0.5, 340, 10, S * 0.5, 340, 220);
  halo.addColorStop(0, 'rgba(196,168,255,0.42)');
  halo.addColorStop(1, 'rgba(196,168,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, S, S);

  // Desenha o foguinho roxo (mesmo path do componente Flame escalado para 260px)
  ctx.save();
  const scale = 11.5;
  ctx.translate(S / 2 - 12 * scale, 185);
  ctx.scale(scale, scale);

  const outer = new Path2D('M12 2.5c.6 3.1-1 5-2.6 6.8C7.8 11 6.5 12.7 6.5 15.2A5.5 5.5 0 0 0 12 21a5.5 5.5 0 0 0 5.5-5.8c-.1-2.7-1.6-4.2-2.6-5.6-.3 1.5-1 2.5-2 3 .5-3.5-.2-7.1-.9-10.1Z');
  const fg = ctx.createLinearGradient(0, 2, 0, 21);
  fg.addColorStop(0, '#e0d0ff');
  fg.addColorStop(0.5, '#a67cff');
  fg.addColorStop(1, '#7c4dff');
  ctx.fillStyle = fg;
  ctx.fill(outer);

  const inner = new Path2D('M12 13.3c.3 1.5-.6 2.3-1.2 3.1-.4.5-.7 1-.7 1.6A1.9 1.9 0 0 0 12 20a2 2 0 0 0 2-2.1c0-1.4-1.1-2.5-2-4.6Z');
  ctx.fillStyle = 'rgba(243,237,255,0.9)';
  ctx.fill(inner);
  ctx.restore();

  // Número da sequência
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 176px Inter, system-ui, sans-serif';
  ctx.fillText(String(streak), S / 2, 620);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  ctx.fillText(streak === 1 ? 'DIA DE SEQUÊNCIA' : 'DIAS DE SEQUÊNCIA', S / 2, 678);

  // Pill do marco
  if (current) {
    const label = `MARCO · ${current.title.toUpperCase()}`;
    ctx.font = '800 28px Inter, system-ui, sans-serif';
    const w = Math.min(S - 120, ctx.measureText(label).width + 72);
    roundRect(ctx, (S - w) / 2, 728, w, 64, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,185,255,0.38)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ede4ff';
    ctx.fillText(label, S / 2, 770);
  }

  // Logo GymCats + nome no rodapé
  const logo = await loadImg('./assets/logo-gymcat.png');
  if (logo) {
    const lh = 64;
    const lw = (logo.width / logo.height) * lh;
    ctx.save();
    ctx.filter = 'brightness(1.25)';
    ctx.drawImage(logo, (S - lw) / 2, 890, lw, lh);
    ctx.restore();
  }
  if (user?.name) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '600 26px Inter, system-ui, sans-serif';
    ctx.fillText(`${user.name} · gymcats 🐾`, S / 2, 996);
  }

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}
