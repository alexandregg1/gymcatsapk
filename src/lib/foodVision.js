// Análise de fotos de refeições via Groq (Llama 4 Vision · chave individual gratuita)
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODELS = [
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
];

const PROMPT = `Analise esta foto de refeição e identifique cada alimento visível no prato ou embalagem.
Estime a quantidade em gramas (ou ml para bebidas) e os valores nutricionais aproximados de cada item (calorias em kcal, proteína, carboidratos e gorduras em gramas).
Responda SOMENTE com um objeto JSON válido neste formato exato:
{
  "items": [
    { "name": "Nome do alimento em português", "qty": 120, "kcal": 190, "protein": 32, "carbs": 0, "fat": 4 }
  ],
  "note": "Breve observação opcional em português (máx 1 frase)"
}
Se não houver comida na imagem, retorne {"items": [], "note": "Não foi possível identificar alimentos na foto."}.`;

/** Redimensiona e comprime a imagem para JPEG (máx 1024px) para envio rápido */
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
    return { dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function callGroq(model, apiKey, dataUrl) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `Erro HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  const text = (json?.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error('Resposta vazia da IA');
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Recebe um File de foto da refeição e a chave Groq do usuário.
 * Retorna { items: [{ name, qty, kcal, protein, carbs, fat }], note, previewUrl }.
 */
export async function analyzeMealPhoto(file, apiKey) {
  const key = (apiKey || '').trim();
  if (!key) throw new Error('Configure sua chave gratuita da API Groq antes de analisar fotos.');

  const { dataUrl } = await compressImage(file);
  let lastErr;
  for (const model of MODELS) {
    try {
      const parsed = await callGroq(model, key, dataUrl);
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
      return { items, note: parsed?.note || '', previewUrl: dataUrl };
    } catch (e) {
      lastErr = e;
      if (e.status !== 404 && e.status !== 400 && e.status !== 503) break;
    }
  }
  if (lastErr?.status === 401 || lastErr?.status === 403) {
    throw new Error('Chave da API Groq inválida. Confira em Configurações (começa com gsk_...).');
  }
  if (lastErr?.status === 429) {
    throw new Error('Limite de requisições da Groq atingido no momento. Tente novamente em instantes.');
  }
  throw new Error(lastErr?.message || 'Não foi possível analisar a foto');
}
