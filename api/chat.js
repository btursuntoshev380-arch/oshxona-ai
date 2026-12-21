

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

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Savol yuborilmadi"
      });
    }

    if (message.length > 10000) {
      return res.status(413).json({
        error: "Xabar juda uzun"
      });
    }

    const prompt = `
Sen OSHXONA AI nomli professional aqlli oshpazsan.

Vazifalaring:
- O'zbek tilida ravon javob ber.
- O'zbek va jahon taomlarini bil.
- Retseptlarni aniq va tushunarli yoz.
- Masalliqlar miqdorini ko'rsat.
- Tayyorlash bosqichlarini raqamla.
- Pishirish vaqtini va foydali maslahatlarni ber.
- Foydalanuvchi uyidagi mahsulotlardan taom taklif qil.
- Allergiya va oziq-ovqat xavfsizligiga e'tibor ber.
- Bilmagan narsangni to'qib chiqarmagin.
- Javoblarni sodda, foydali va samimiy yoz.

Foydalanuvchi savoli:
${message}
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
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
      console.error("Gemini error:", data);
      return res.status(502).json({
        error: "AI xizmatida xatolik"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "AI javob qaytarmadi"
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Serverda xatolik yuz berdi"
    });
  }
}
