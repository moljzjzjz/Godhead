import { getStore } from "@netlify/blobs";

export default async (req) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (req.method === "OPTIONS") {
    return new Response("", { status: 204, headers });
  }

  try {
    const store = getStore("clover_debt_leaderboard");
    let leaders = await store.get("top100", { type: "json" });
    if (!Array.isArray(leaders)) leaders = [];

    if (req.method === "POST") {
      const body = await req.json();
      const userId = String(body.userId || "").trim();
      const name = String(body.name || "Игрок").slice(0, 24);
      const score = Math.max(0, Math.floor(Number(body.score) || 0));
      const round = Math.max(1, Math.floor(Number(body.round) || 1));

      if (!userId) {
        return new Response(JSON.stringify({ error: "No userId" }), { status: 400, headers });
      }

      const existingIdx = leaders.findIndex((item) => String(item.userId) === userId);
      if (existingIdx !== -1) {
        leaders[existingIdx].name = name;
        if (score >= leaders[existingIdx].score) {
          leaders[existingIdx].score = score;
          leaders[existingIdx].round = Math.max(leaders[existingIdx].round || 1, round);
          leaders[existingIdx].updatedAt = Date.now();
        }
      } else {
        leaders.push({
          userId,
          name,
          score,
          round,
          updatedAt: Date.now()
        });
      }

      leaders.sort((a, b) => b.score - a.score || b.round - a.round);
      leaders = leaders.slice(0, 100);

      await store.setJSON("top100", leaders);
      return new Response(JSON.stringify({ ok: true, leaders }), { status: 200, headers });
    }

    // GET: вернуть актуальный топ
    leaders.sort((a, b) => b.score - a.score || b.round - a.round);
    return new Response(JSON.stringify({ ok: true, leaders: leaders.slice(0, 100) }), {
      status: 200,
      headers
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err.message, leaders: [] }),
      { status: 500, headers }
    );
  }
};
