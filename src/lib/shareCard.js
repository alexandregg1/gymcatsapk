// Gera imagem JPEG (1080x1350) do resumo de treino para compartilhamento rápido
import { MUSCLES } from './muscles.js';
import { fmtDuration, fmtLong } from './date.js';
import { avatarUrl } from './store.jsx';

const imgCache = new Map();

const loadImg = (src) => {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imgCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  imgCache.set(src, p);
  return p;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const PALETTES = {
  purple: {
    bg1: '#5b2ee8', bg2: '#231347', card: 'rgba(255,255,255,0.10)', cardBorder: 'rgba(255,255,255,0.16)',
    text: '#ffffff', muted: 'rgba(255,255,255,0.75)', accent: '#d1baff', tagBg: 'rgba(255,255,255,0.16)', tagText: '#ffffff',
    lightModel: true,
  },
  dark: {
    bg1: '#181422', bg2: '#0f0c16', card: '#231e30', cardBorder: '#352e47',
    text: '#f4f0fc', muted: '#a59cb8', accent: '#a88bff', tagBg: '#2f254a', tagText: '#cbb8ff',
    lightModel: true,
  },
  light: {
    bg1: '#f6f3fc', bg2: '#eae3f8', card: '#ffffff', cardBorder: '#e2daf2',
    text: '#1c1726', muted: '#6b647d', accent: '#7c4dff', tagBg: '#ede7ff', tagText: '#6a3df0',
    lightModel: false,
  },
};

export function formatDurationReadable(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m} min`;
  return `${s}s`;
}

export function workoutStats(log) {
  const muscleCounts = {};
  let sets = 0;
  let volume = 0;
  for (const e of log.exercises) {
    const m = e.muscle || 'other';
    muscleCounts[m] = (muscleCounts[m] || 0) + e.sets.length;
    sets += e.sets.length;
    for (const s of e.sets) volume += (+s.weight || 0) * (+s.reps || 0);
  }
  const muscles = Object.entries(muscleCounts)
    .filter(([k]) => k !== 'other')
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  return { muscleCounts, muscles, sets, volume };
}

export function buildShareText(log, streak) {
  const { muscles, sets, volume } = workoutStats(log);
  const lines = [
    `🐾 GymCats · ${log.name}`,
    `⏱ Duração: ${formatDurationReadable(log.duration)} (${fmtDuration(log.duration)})`,
    muscles.length ? `🎯 Músculos: ${muscles.map((m) => MUSCLES[m].label).join(', ')}` : null,
    `💪 ${sets} séries${volume ? ` · ${Math.round(volume).toLocaleString('pt-BR')} kg` : ''}${streak ? ` · 🔥 ${streak}d` : ''}`,
    '',
    'Exercícios:',
    ...log.exercises.map((e) => {
      const maxW = Math.max(0, ...e.sets.map((s) => +s.weight || 0));
      return `• ${e.name} — ${e.sets.length}x${maxW ? ` (máx ${maxW} kg)` : ''}`;
    }),
  ].filter((x) => x !== null);
  return lines.join('\n');
}

function collectAssetUrls(log, user) {
  const { muscleCounts } = workoutStats(log);
  const layerKeys = Object.entries(MUSCLES)
    .filter(([k, m]) => m.img && muscleCounts[k])
    .map(([k, m]) => [k, `./assets/anatomy/${m.img}`]);
  return {
    logo: './assets/logo-gymcat.png',
    frontBase: './assets/anatomy/front_model.png',
    backBase: './assets/anatomy/back_model.png',
    avatar: avatarUrl(user?.avatar),
    layerKeys,
  };
}

/** Pré-carrega em paralelo todos os assets da imagem assim que a tela de compartilhamento abre */
export function preloadShareAssets(log, user) {
  if (!log) return;
  const { logo, frontBase, backBase, avatar, layerKeys } = collectAssetUrls(log, user);
  Promise.all([
    loadImg(logo),
    loadImg(frontBase),
    loadImg(backBase),
    loadImg(avatar),
    ...layerKeys.map(([, src]) => loadImg(src)),
  ]).catch(() => {});
}

async function renderShareCanvas({ log, user, streak, theme = 'purple' }) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const pal = PALETTES[theme] || PALETTES.purple;
  const { muscleCounts, muscles, sets, volume } = workoutStats(log);

  // Carrega TODAS as imagens em paralelo (e aproveita o cache em memória)
  const urls = collectAssetUrls(log, user);
  const [logo, frontBase, backBase, av, ...layerImgs] = await Promise.all([
    loadImg(urls.logo),
    loadImg(urls.frontBase),
    loadImg(urls.backBase),
    loadImg(urls.avatar),
    ...urls.layerKeys.map(([, src]) => loadImg(src)),
  ]);
  const layerMap = Object.fromEntries(urls.layerKeys.map(([k], i) => [k, layerImgs[i]]));

  // Fundo com gradiente
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1);
  bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Detalhe luminoso sutil no fundo
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.12, 20, W * 0.85, H * 0.12, 420);
  glow.addColorStop(0, 'rgba(179,136,255,0.22)');
  glow.addColorStop(1, 'rgba(179,136,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const P = 64;

  // Cabeçalho: logo + sequência
  if (logo) {
    const lh = 76;
    const lw = (logo.width / logo.height) * lh;
    ctx.drawImage(logo, P, 54, lw, lh);
  }
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'right';
  ctx.fillText(fmtLong(log.date), W - P, 88);
  if (streak > 0) {
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.accent;
    ctx.fillText(`🔥 ${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}`, W - P, 128);
  }
  ctx.textAlign = 'left';

  // Título do treino
  ctx.font = '800 54px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.text;
  const title = log.name.length > 28 ? `${log.name.slice(0, 27)}…` : log.name;
  ctx.fillText(title, P, 210);

  // 3 métricas (Duração, Séries, Volume)
  const statW = (W - P * 2 - 32) / 3;
  const stats = [
    ['DURAÇÃO', formatDurationReadable(log.duration)],
    ['SÉRIES', String(sets)],
    ['VOLUME', volume >= 1000 ? `${(volume / 1000).toFixed(1).replace('.', ',')} t` : `${Math.round(volume)} kg`],
  ];
  stats.forEach(([label, val], i) => {
    const x = P + i * (statW + 16);
    roundRect(ctx, x, 244, statW, 118, 24);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.strokeStyle = pal.cardBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.fillText(label, x + 24, 286);
    ctx.font = '800 40px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.text;
    ctx.fillText(val, x + 24, 338);
  });

  // Seção Músculos alvo + Mapa muscular
  const mapTop = 392;
  const mapH = 380;
  roundRect(ctx, P, mapTop, W - P * 2, mapH, 28);
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.strokeStyle = pal.cardBorder;
  ctx.stroke();

  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.fillText('MÚSCULOS ALVO', P + 28, mapTop + 46);

  const maxC = Math.max(1, ...Object.entries(muscleCounts).filter(([k]) => k !== 'other').map(([, v]) => v));

  const drawBody = (baseImg, side, cx) => {
    const size = 300;
    const x = cx - size / 2;
    const y = mapTop + 62;
    if (baseImg) {
      ctx.save();
      // Evita ctx.filter (lento em Skia/Android WebView): usa composição simples com alpha
      ctx.globalAlpha = pal.lightModel ? 0.92 : 0.85;
      ctx.drawImage(baseImg, x, y, size, size);
      if (pal.lightModel) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.25;
        ctx.drawImage(baseImg, x, y, size, size);
      }
      ctx.restore();
    }
    for (const [k, m] of Object.entries(MUSCLES)) {
      if (m.side !== side || !muscleCounts[k]) continue;
      const layer = layerMap[k];
      if (!layer) continue;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * (muscleCounts[k] / maxC);
      ctx.drawImage(layer, x, y, size, size);
      ctx.restore();
    }
  };
  drawBody(frontBase, 'front', P + 190);
  drawBody(backBase, 'back', P + 440);

  // Lista de tags dos músculos à direita do mapa
  const tagX = P + 600;
  let tagY = mapTop + 96;
  const displayMuscles = muscles.length ? muscles : ['other'];
  ctx.font = '700 26px Inter, system-ui, sans-serif';
  for (const m of displayMuscles.slice(0, 6)) {
    const lbl = MUSCLES[m]?.label || m;
    const count = muscleCounts[m] || 0;
    const text = `${lbl} · ${count}x`;
    const tw = ctx.measureText(text).width + 36;
    roundRect(ctx, tagX, tagY - 30, Math.min(tw, W - P - tagX - 24), 44, 14);
    ctx.fillStyle = pal.tagBg;
    ctx.fill();
    ctx.fillStyle = pal.tagText;
    ctx.fillText(text, tagX + 18, tagY);
    tagY += 54;
  }

  // Seção Exercícios realizados
  const exTop = mapTop + mapH + 28;
  const exH = 420;
  roundRect(ctx, P, exTop, W - P * 2, exH, 28);
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.strokeStyle = pal.cardBorder;
  ctx.stroke();

  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.fillText(`EXERCÍCIOS REALIZADOS (${log.exercises.length})`, P + 28, exTop + 46);

  const maxRows = 7;
  const shown = log.exercises.slice(0, maxRows);
  shown.forEach((e, i) => {
    const y = exTop + 98 + i * 44;
    ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.text;
    const ename = e.name.length > 28 ? `${e.name.slice(0, 27)}…` : e.name;
    ctx.fillText(ename, P + 28, y);

    const maxW = Math.max(0, ...e.sets.map((s) => +s.weight || 0));
    const detail = `${e.sets.length} ${e.sets.length === 1 ? 'série' : 'séries'}${maxW ? ` · máx ${maxW} kg` : ''}`;
    ctx.font = '600 25px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.accent;
    ctx.textAlign = 'right';
    ctx.fillText(detail, W - P - 28, y);
    ctx.textAlign = 'left';
  });
  if (log.exercises.length > maxRows) {
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.fillText(`+${log.exercises.length - maxRows} exercício(s)`, P + 28, exTop + exH - 22);
  }

  // Rodapé com avatar (suporta avatares padrão e foto da galeria) e nome
  const footY = H - 72;
  if (av) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(P + 28, footY, 28, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(av, P, footY - 28, 56, 56);
    ctx.restore();
  }
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.text;
  ctx.fillText(user?.name || 'GymCats', P + 72, footY + 9);
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'right';
  ctx.fillText('gymcats 🐾', W - P, footY + 8);

  return canvas;
}

/** Gera base64 JPEG direto (muito mais rápido no Android Capacitor: evita PNG pesado + FileReader) */
export async function renderShareCardBase64(opts) {
  const canvas = await renderShareCanvas(opts);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  return { base64: dataUrl.split(',')[1], mime: 'image/jpeg', ext: 'jpg' };
}

/** Gera Blob JPEG otimizado para compartilhamento/download na Web */
export async function renderShareCardPng(opts) {
  const canvas = await renderShareCanvas(opts);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9));
}
