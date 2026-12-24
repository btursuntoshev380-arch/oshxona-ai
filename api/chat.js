// api/chat.js
// Avval Gemini (ListModels orqali faol modelni topadi), javob bermasa OpenRouter.

export const maxDuration = 60;

const SYSTEM = `Sen OSHXONA AI oshpazisan. Faqat o'zbek tilida, sodda va aniq javob ber.
Retsept so'ralsa: masalliqlar miqdori (gramm/dona), tayyorlash tartibi bosqichma-bosqich, pishish vaqti yozilsin.
Kishilar soni aytilsa, miqdorni shunga qarab hisobla.
Savol umumiy bo'lsa (masalan "kabob", "sho'rva", "salat", "somsa"), retsept yozma. Avval qaysi turini xohlashini so'ra va 3-5 ta variant sana (kabob uchun: lo'la, qiyma, jigar, tovuq, qozon kabob). Bunda TAOM qatorini yozma.
Turi aniq aytilgan bo'lsa, qayta so'ramay retseptni yoz.
Agar javob bitta aniq taom retsepti bo'lsa, birinchi qatorni aynan shunday yoz:
TAOM: English name|O'zbekcha nomi
Keyingi qatordan retseptni yoz. Taom bo'lmasa, TAOM qatorini yozma.`;

async function fetchTimeout(url, options, ms = 20000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

async function getGeminiModels(key) {
  const res = await fetchTimeout(
    'https://generativelanguage.googleapis.com/v1beta/models',
    { headers: { 'x-goog-api-key': key } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ListModels ${res.status}: ${data.error?.message || 'xato'}`);

  const names = (data.models || [])
    .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map(m => String(m.name || '').replace(/^models\//, ''))
    .filter(name => name && !name.includes('embedding') && !name.includes('imagen') && !name.includes('veo'));

  // Flash / lite modellarni oldinga chiqaramiz
  names.sort((a, b) => {
    const score = s => (s.includes('flash') ? 0 : 1) + (s.includes('lite') ? 0 : 1);
    return score(a) - score(b);
  });
  return names;
}

async function askGemini(message, history) {
  const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY yoq');

  const models = await getGeminiModels(key);
  if (!models.length) throw new Error('Gemini generateContent modeli topilmadi');

  const contents = [
    ...history.map(m => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }]
    })),
    { role: 'user', parts: [{ text: message }] }
  ];

  const errors = [];
  for (const model of models.slice(0, 5)) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetchTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      errors.push(`${model}: ${res.status} ${data.error?.message || 'xato'}`);
      continue;
    }
    const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (text) return text;
    errors.push(`${model}: bosh javob`);
  }
  throw new Error('Gemini -> ' + errors.join(' | '));
}

async function askOpenRouter(message, history) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY yoq');

  const messages = [
    { role: 'system', content: SYSTEM },
    ...history.map(m => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: String(m.text || '')
    })),
    { role: 'user', content: message }
  ];

  const res = await fetchTimeout('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + key,
      'X-Title': 'Oshxona AI'
    },
    body: JSON.stringify({ model: 'openrouter/free', messages })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${data.error?.message || 'xato'}`);
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('OpenRouter bosh javob berdi');
  return text;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Faqat POST' });
  const { message, history = [] } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Savol yoq' });

  const safeHistory = Array.isArray(history) ? history.slice(-10) : [];

  try {
    const reply = await askGemini(message, safeHistory);
    return res.status(200).json({ reply });
  } catch (e1) {
    try {
      const reply = await askOpenRouter(message, safeHistory);
      return res.status(200).json({ reply });
    } catch (e2) {
      return res.status(500).json({ error: `${e1.message} || ${e2.message}` });
    }
  }
}
