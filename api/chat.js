export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Faqat POST" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const key = process.env.GEMINI_API_KEY?.trim();
    console.log("KELDI:", JSON.stringify(body).slice(0, 500), "KALIT:", !!key);

    if (!key) {
      return res.status(500).json({ error: "GEMINI_API_KEY topilmadi" });
    }

    const text =
      body.message || body.prompt || body.text || body.question ||
      body.messages?.at(-1)?.content || body.messages?.at(-1)?.text;

    if (!text) {
      return res.status(400).json({ error: "Xabar matni kelmadi" });
    }

    // Model band bo'lsa (429/503), keyingisi sinab ko'riladi
    const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
    let r, data;
    for (const model of models) {
      r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "Sen OSHXONA AI oshpazisan. Foydalanuvchi tilida qisqa va aniq javob ber." }],
            },
            generationConfig: { thinkingConfig: { thinkingLevel: "low" } },
            contents: [{ role: "user", parts: [{ text: String(text) }] }],
          }),
        }
      );
      data = await r.json();
      if (r.status !== 429 && r.status !== 503) break;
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
