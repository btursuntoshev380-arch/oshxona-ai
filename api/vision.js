

export default async function handler(req, res) {
  // Faqat POST so'rovlarini qabul qilish
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Faqat POST so'rovi mumkin"
    });
  }

  // Gemini API kaliti
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY sozlanmagan"
    });
  }

  try {
    const { image } = req.body || {};

    if (!image || typeof image !== "string") {
      return res.status(400).json({
        error: "Rasm yuborilmadi"
      });
    }

    // Rasm formatini tekshirish
    const match = image.match(
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "Faqat JPG, PNG yoki WEBP rasmlar qabul qilinadi"
      });
    }

    const mimeType = match[1];
    const imageData = match[2];

    // Maksimal rasm hajmi: 6 MB
    if (imageData.length > 6 * 1024 * 1024) {
      return res.status(413).json({
        error: "Rasm juda katta. Kichikroq rasm yuboring."
      });
    }

    // Gemini AI orqali tahlil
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
            parts: [
              {
                text: `
Sen OSHXONA AI — professional aqlli oshpazsan.

Yuklangan rasmni diqqat bilan tahlil qil.

Quyidagi ma'lumotlarni o'zbek tilida ber:

1. TAOM NOMI:
Rasmdagi taomning nomini aniqlashga harakat qil.

2. MAMLAKAT:
Qaysi davlat oshxonasiga tegishli ekanini ayt.

3. MASALLIQLAR:
Taom tarkibidagi ko'rinadigan va ehtimoliy mahsulotlar.

4. RETSEPT:
Taomni uy sharoitida tayyorlash usuli.

5. MIQDOR:
Masalliqlar miqdorini 4 kishilik qilib ko'rsat.

6. TAYYORLASH:
Bosqichma-bosqich tushuntir.

7. VAQT:
Tayyorlash uchun taxminiy vaqt.

8. MASLAHAT:
Mazali chiqishi uchun foydali maslahat ber.

Agar rasmda taom bo'lmasa, buni ochiq ayt.
Aniq bilmasang, taxmin ekanini bildir.
Hech qachon ko'rinmaydigan mahsulotlarni aniq fakt deb ko'rsatma.
`
              },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: imageData
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini Vision error:", data);

      return res.status(502).json({
        error: "AI rasmni tahlil qila olmadi"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "AI tahlil natijasini qaytarmadi"
      });
    }

    return res.status(200).json({
      success: true,
      reply: reply
    });

  } catch (error) {
    console.error("Vision server error:", error);

    return res.status(500).json({
      error: "Serverda xatolik yuz berdi"
    });
  }
}
