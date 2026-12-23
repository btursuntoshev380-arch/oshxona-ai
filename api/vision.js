
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Faqat POST so'rovi mumkin" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY sozlanmagan" });
  }

  try {
    const { image } = req.body || {};
    const match = typeof image === "string" && image.match(
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
    );
    if (!match) {
      return res.status(400).json({ error: "JPG, PNG yoki WEBP rasm yuboring" });
    }

    const prompt = `Sen OSHXONA AI oshpazisan. Rasmni tahlil qilib, o'zbek tilida yoz:
taom nomi, qaysi mamlakat oshxonasi, 4 kishilik masalliqlar va miqdori,
bosqichma-bosqich tayyorlash, vaqti va bitta foydali maslahat.
Markdown belgilarini (** va #) ishlatma.
Rasmda taom bo'lmasa, ochiq ayt. Aniq bilmasang, taxmin ekanini bildir.`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: match[1], data: match[2] } }
            ]
          }],
          generationConfig: { maxOutputTokens: 8192 }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini Vision error:", response.status, data);
      return res.status(502).json({
        error: "Gemini " + response.status + ": " + (data.error?.message || "noma'lum xato")
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "").join("").trim();

    if (!reply) {
      return res.status(502).json({ error: "AI natija qaytarmadi" });
    }

    return res.status(200).json({ success: true, reply });
  } catch (error) {
    console.error("Vision server error:", error);
    return res.status(500).json({ error: "Server xatosi: " + error.message });
  }
}
