export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Faqat POST" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const key = process.env.GEMINI_API_KEY?.trim();

    if (!key) {
      return res.status(500).json({ error: "GEMINI_API_KEY topilmadi" });
    }

    const text = body.message;
    if (!text) {
      return res.status(400).json({ error: "Xabar matni kelmadi" });
    }

    // Oldingi suhbat (saytdan keladi)
    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((m) => m?.text && (m.role === "user" || m.role === "model"))
      .slice(-10)
      .map((m) => ({ role: m.role, parts: [{ text: String(m.text) }] }));

    // Model band yoki xato bersa, keyingisi sinab ko'riladi
    const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
    let r, data;
    for (const model of models) {
      r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "Sen OSHXONA AI oshpazisan. Foydalanuvchi tilida qisqa va aniq javob ber. Markdown belgilarini (** va #) ishlatma. Foydalanuvchi biror taomni yoki retseptni so'rasa, javobning birinchi qatorida faqat shunday yoz: TAOM: <taomning inglizcha Wikipedia nomi> | <taomning o'zbekcha nomi>. Keyin masalliqlar va raqamlangan tayyorlash bosqichlarini yoz. Boshqa savollarda TAOM qatorini yozma. Avvalo foydalanuvchida bor masalliqlardan foydalan, yetishmaydiganini alohida ayt. Retsept oxirida 'Nima bilan almashtirsa bo'ladi?' deb 2-3 ta almashtirish yoz. Masalliq yo'q yoki qimmat deyilsa, taomni rad etma, retseptni almashtirib ber. Odamlarni boy yoki kambag'al deb ajratma va byudjetini so'rama." }],
            },
            generationConfig: { thinkingConfig: { thinkingLevel: "low" } },
            contents: [...history, { role: "user", parts: [{ text: String(text) }] }],
          }),
        }
      );
      data = await r.json();
      if (![429, 500, 503].includes(r.status)) break;
      console.warn("BAND:", model, r.status);
    }

    if (!r.ok) {
      console.error("GEMINI XATO:", r.status, data.error?.message);
      return res.status(r.status).json({ error: data.error?.message });
    }

    const reply =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ||
      "Javob bo'sh keldi.";

    return res.status(200).json({ reply });
  } catch (e) {
    console.error("SERVER XATO:", e.message);
    return res.status(500).json({ error: e.message });
  }
}
