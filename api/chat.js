
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST kerak" });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY sozlanmagan"
    });
  }

  try {
    const { message } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Savol yuborilmadi"
      });
    }

    if (message.length > 10000) {
      return res.status(413).json({
        error: "Xabar juda uzun"
      });
    }

    // 1. Google'dagi mavjud modellarni aniqlash
    const modelsResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?key=" +
      encodeURIComponent(apiKey)
    );

    const modelsData = await modelsResponse.json();

    if (!modelsResponse.ok) {
      console.error("Model list error:", modelsData);

      return res.status(502).json({
        error: "Gemini modellarini olishda xatolik",
        details: modelsData.error?.message || "Google API xatosi"
      });
    }

    const models = (modelsData.models || [])
      .filter(model =>
        model.supportedGenerationMethods?.includes("generateContent")
      )
      .sort((a, b) => {
        const af = a.name.includes("flash") ? 0 : 1;
        const bf = b.name.includes("flash") ? 0 : 1;
        return af - bf;
      });

    if (!models.length) {
      return res.status(502).json({
        error: "Ishlaydigan Gemini modeli topilmadi"
      });
    }

    const selectedModel = models[0].name;

    // 2. OSHXONA AI prompt
    const prompt = `
Sen OSHXONA AI — professional aqlli oshpazsan.

Vazifalaring:
- O'zbek tilida ravon gapir.
- O'zbek va jahon taomlarini bil.
- Retseptlarni aniq yoz.
- Masalliqlar miqdorini ko'rsat.
- Tayyorlash bosqichlarini raqamla.
- Pishirish vaqtini ko'rsat.
- Uyda bor mahsulotlardan taom taklif qil.
- Allergiya va oziq-ovqat xavfsizligiga e'tibor ber.
- Bilmagan narsangni to'qib chiqarmagin.
- Samimiy va tushunarli javob ber.

Foydalanuvchi savoli:
${message.trim()}
`;

    // 3. Aniqlangan modelga so'rov yuborish
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/" +
      selectedModel +
      ":generateContent?key=" +
      encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini generation error:", data);

      return res.status(502).json({
        error: "Gemini javob berishda xatolik",
        details: data.error?.message || "Google API xatosi"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Gemini bo'sh javob qaytardi"
      });
    }

    return res.status(200).json({
      success: true,
      reply,
      model: selectedModel
    });

  } catch (error) {
    console.error("OSHXONA AI error:", error);

    return res.status(500).json({
      error: "Serverda xatolik yuz berdi"
    });
  }
}
