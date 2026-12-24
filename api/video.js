
export default async function handler(req, res) {
  const params = new URLSearchParams({
    part: "snippet", type: "video", videoEmbeddable: "true",
    maxResults: "1", q: String(req.query.q || "osh retsept"),
    key: process.env.YOUTUBE_API_KEY,
  });
  const r = await fetch("https://www.googleapis.com/youtube/v3/search?" + params);
  const data = await r.json();
  if (!r.ok) return res.status(r.status).json({ error: data.error?.message });
  res.json({ id: data.items?.[0]?.id?.videoId || null });
}
