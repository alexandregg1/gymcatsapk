// Análise de fotos de refeições via Google Gemini (chave individual do usuário)
const MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];

const PROMPT = `Analise esta foto de refeição e identifique cada alimento visível no prato ou embalagem.
Estime a quantidade em gramas (ou ml para bebidas) e os valores nutricionais de cada item (calorias em kcal, proteína, carboidratos e gorduras em gramas).
Responda SOMENTE com um JSON válido neste formato exato:
{
  "items": [
    { "name": "Nome do alimento em português", "qty": 120, "kcal": 190, "protein": 32, "carbs": 0, "fat": 4 }
  ],
  "note": "Breve observação opcional em português (máx 1 frase)"
}
Se não houver comida na imagem, retorne {"items": [], "note": "Não foi possível identificar alimentos na foto."}.`;

/** Redimensiona e comprime a imagem para JPEG (máx 1024px) para economizar dados e tokens */
async function compressImage(file, maxDim = 1024, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Não foi possível ler a imagem'));
      i.src = url;
    });
    const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * ratio));
    const h = Math.max(1, Math.round(img.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { base64: dataUrl.split(',')[1], mimeType: 'image/jpeg', previewUrl: dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function callGemini(model, apiKey, base64, mimeType) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: PROMPT },
          { inlineData: { mimeType, data: base64 } },
        ],
      }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `Erro HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
  if (!text) throw new Error('Resposta vazia da IA');
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Recebe um File de foto da refeição e a chave Gemini do usuário.
 * Retorna { items: [{ name, qty, kcal, protein, carbs, fat }], note, previewUrl }.
 */
export async function analyzeMealPhoto(file, apiKey) {
  const key = (apiKey || '').trim();
  if (!key) throw new Error('Configure sua chave da API do Gemini antes de analisar fotos.');

  const { base64, mimeType, previewUrl } = await compressImage(file);
  let lastErr;
  for (const model of MODELS) {
    try {
      const parsed = await callGemini(model, key, base64, mimeType);
      const items = (Array.isArray(parsed?.items) ? parsed.items : [])
        .filter((it) => it && it.name)
        .map((it) => ({
          name: String(it.name).trim(),
          qty: Math.max(0, Math.round(+it.qty || 0)),
          kcal: Math.max(0, Math.round(+it.kcal || 0)),
          protein: Math.max(0, Math.round((+it.protein || 0) * 10) / 10),
          carbs: Math.max(0, Math.round((+it.carbs || 0) * 10) / 10),
          fat: Math.max(0, Math.round((+it.fat || 0) * 10) / 10),
        }));
      return { items, note: parsed?.note || '', previewUrl };
    } catch (e) {
      lastErr = e;
      // Só tenta o modelo reserva se o erro for modelo indisponível (404/400)
      if (e.status !== 404 && e.status !== 400) break;
    }
  }
  if (lastErr?.status === 401 || lastErr?.status === 403) {
    throw new Error('Chave da API do Gemini inválida ou sem permissão. Confira em Configurações.');
  }
  if (lastErr?.status === 429) {
    throw new Error('Limite gratuito de requisições do Gemini atingido agora. Tente novamente em instantes.');
  }
  throw new Error(lastErr?.message || 'Não foi possível analisar a foto');
}
