// api/vision.js - rasmni Gemini aniqlaydi
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Faqat POST' });
  const { image } = req.body || {};
  if (!image) return res.status(400).json({ error: 'Rasm yoq' });
  const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY yoq' });
  const base64 = String(image).split(',')[1] || '';
  try {
    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: "Rasmdagi taomni aniqla. Faqat o'zbek tilida yoz: taom nomi, masalliqlar miqdori bilan, tayyorlash tartibi bosqichma-bosqich, pishish vaqti. Aniqlay olmasang, shuni ochiq ayt." },
              { inlineData: { mimeType: 'image/jpeg', data: base64 } }
            ]
          }]
        })
      }
    );
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(500).json({ error: 'Gemini ' + r.status + ': ' + (data.error?.message || 'xato') });
    const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    return res.status(200).json({ reply: reply || 'Tahlil natijasi bosh.' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
