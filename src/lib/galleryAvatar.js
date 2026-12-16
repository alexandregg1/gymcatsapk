import { Capacitor, registerPlugin } from '@capacitor/core';

const GalleryAccess = registerPlugin('GalleryAccess');

export const GALLERY_LEVEL_LABELS = {
  full: 'Acesso total',
  limited: 'Acesso limitado',
  none: 'Sem acesso',
};

export async function requestGalleryAccess(level) {
  if (level === 'none') return { granted: false, level: 'none' };
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      return await GalleryAccess.requestAccess({ level });
    } catch {
      return { granted: level === 'limited', level };
    }
  }
  return { granted: true, level };
}

/** Recorta em quadrado central e comprime a foto de perfil para 256×256 JPEG (leve para localStorage e backup) */
export async function compressAvatarFile(file, size = 256, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada'));
      i.src = url;
    });
    const side = Math.min(img.width, img.height);
    const sx = Math.round((img.width - side) / 2);
    const sy = Math.round((img.height - side) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
