const fs = require('fs');
const path = require('path');

const TMP_FILE = path.join('/tmp', 'clover_leaderboard_store.json');

function getBlobsConfig() {
  try {
    const raw = process.env.NETLIFY_BLOBS_CONTEXT;
    if (!raw) return null;
    const decoded = Buffer.from(raw, 'base64').toString('utf8');
    const ctx = JSON.parse(decoded);
    if (ctx && ctx.apiURL && ctx.token && ctx.deployID) {
      return ctx;
    }
  } catch (e) {}
  return null;
}

async function readRoomEntries(roomId) {
  const safeRoom = String(roomId || 'clover_debt_tg_global').replace(/[^a-zA-Z0-9_-]/g, '_');
  const ctx = getBlobsConfig();
  if (ctx) {
    try {
      const siteId = process.env.SITE_ID || ctx.siteID || 'default';
      const url = `${ctx.apiURL}/api/v1/blobs/${encodeURIComponent(siteId)}/clover_leaderboard/${encodeURIComponent(safeRoom)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${ctx.token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') return data;
      }
    } catch (e) {}
  }

  try {
    if (fs.existsSync(TMP_FILE)) {
      const all = JSON.parse(fs.readFileSync(TMP_FILE, 'utf8'));
      return (all && all[safeRoom]) ? all[safeRoom] : {};
    }
  } catch (e) {}
  return {};
}

async function writeRoomEntries(roomId, entriesMap) {
  const safeRoom = String(roomId || 'clover_debt_tg_global').replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    let all = {};
    if (fs.existsSync(TMP_FILE)) {
      all = JSON.parse(fs.readFileSync(TMP_FILE, 'utf8')) || {};
    }
    all[safeRoom] = entriesMap;
    fs.writeFileSync(TMP_FILE, JSON.stringify(all), 'utf8');
  } catch (e) {}

  const ctx = getBlobsConfig();
  if (ctx) {
    try {
      const siteId = process.env.SITE_ID || ctx.siteID || 'default';
      const url = `${ctx.apiURL}/api/v1/blobs/${encodeURIComponent(siteId)}/clover_leaderboard/${encodeURIComponent(safeRoom)}`;
      await fetch(url, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${ctx.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(entriesMap)
      });
    } catch (e) {}
  }
}

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || !raw.playerId) return null;
  const playerId = String(raw.playerId).slice(0, 64);
  return {
    playerId: playerId,
    name: String(raw.name || 'Игрок').slice(0, 48),
    username: String(raw.username || '').replace(/^@/, '').slice(0, 40),
    photoUrl: String(raw.photoUrl || '').slice(0, 300),
    isTelegram: Boolean(raw.isTelegram),
    debtsCleared: Math.max(0, Math.min(1000000, Number(raw.debtsCleared) || 0)),
    maxRound: Math.max(1, Math.min(100000, Number(raw.maxRound) || 1)),
    currentRound: Math.max(1, Math.min(100000, Number(raw.currentRound) || 1)),
    bestCoins: Math.max(0, Math.min(1e15, Number(raw.bestCoins) || 0)),
    totalEarned: Math.max(0, Math.min(1e15, Number(raw.totalEarned) || 0)),
    achievementsCount: Math.max(0, Math.min(50, Number(raw.achievementsCount) || 0)),
    contractName: String(raw.contractName || '').slice(0, 40),
    difficultyName: String(raw.difficultyName || '').slice(0, 40),
    artifacts: Array.isArray(raw.artifacts) ? raw.artifacts.slice(0, 6).map(x => String(x).slice(0, 32)) : [],
    updatedAt: Date.now()
  };
}

exports.handler = async (event) => {
  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders, body: '' };
  }

  const qs = event.queryStringParameters || {};
  let roomId = qs.room || 'clover_debt_tg_global';

  try {
    let entriesMap = await readRoomEntries(roomId);

    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}');
      if (body.room) roomId = String(body.room);
      entriesMap = await readRoomEntries(roomId);

      const clean = sanitizeEntry(body.entry || body);
      if (clean) {
        const prev = entriesMap[clean.playerId];
        if (prev) {
          clean.debtsCleared = Math.max(prev.debtsCleared || 0, clean.debtsCleared);
          clean.maxRound = Math.max(prev.maxRound || 1, clean.maxRound);
          clean.bestCoins = Math.max(prev.bestCoins || 0, clean.bestCoins);
          clean.totalEarned = Math.max(prev.totalEarned || 0, clean.totalEarned);
          clean.achievementsCount = Math.max(prev.achievementsCount || 0, clean.achievementsCount);
        }
        entriesMap[clean.playerId] = clean;

        // Keep top 100 players by debtsCleared / maxRound / bestCoins
        const sortedList = Object.values(entriesMap)
          .sort((a, b) => (b.debtsCleared - a.debtsCleared) || (b.maxRound - a.maxRound) || (b.bestCoins - a.bestCoins))
          .slice(0, 100);
        const trimmedMap = {};
        for (const item of sortedList) {
          trimmedMap[item.playerId] = item;
        }
        entriesMap = trimmedMap;
        await writeRoomEntries(roomId, entriesMap);
      }
    }

    const entries = Object.values(entriesMap)
      .sort((a, b) => (b.debtsCleared - a.debtsCleared) || (b.maxRound - a.maxRound) || (b.bestCoins - a.bestCoins))
      .slice(0, 100);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ ok: true, room: roomId, entries })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ ok: false, error: error.message, entries: [] })
    };
  }
};
