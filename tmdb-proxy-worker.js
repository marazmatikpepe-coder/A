// Cloudflare Worker AKUR (версия 4: /art, /plite, /ping, /qr/new, /qr/poll, /qr/diag).
//  1) Прокси TMDB: картинки (/t/p/...) и API (/3/...), кэш на месяц.
//  2) Трейлеры для РФ: GET /yt/<id ролика YouTube> отдаёт обычный видеофайл (ЭКСПЕРИМЕНТАЛЬНО, см. PROXY-README.txt).
//  3) QR-вход для ТВ: POST /qr/approve {code, idToken} — телефон подтверждает вход, воркер выдаёт ТВ «пропуск» Firebase.
//
// Для QR-входа в настройках воркера (Settings -> Variables and Secrets) нужно:
//   FIREBASE_API_KEY      (текст)  — apiKey из firebase-config.js
//   DATABASE_URL          (текст)  — databaseURL из firebase-config.js, без слэша в конце
//   SERVICE_ACCOUNT_JSON  (Secret) — весь JSON сервисного аккаунта Firebase (см. PROXY-README.txt)
// Без этих настроек прокси TMDB работает как раньше, а QR-вход отвечает понятной ошибкой.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, range, x-admin-key",
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const CODE_RE = /^[A-HJKMNP-Z2-9]{10}$/;
const QR_TTL_MS = 5.5 * 60 * 1000;
// чтение из базы с проверкой ответа: раньше ошибка базы выглядела как «Код не найден»
async function dbRead(url){
  const r = await fetch(url), j = await r.json().catch(() => null);
  if (!r.ok) throw new Error("база ответила " + r.status + " " + ((j && j.error) || "") + " (проверьте DATABASE_URL и SERVICE_ACCOUNT_JSON)");
  return j;
}

const b64u = buf => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const b64uText = s => b64u(new TextEncoder().encode(s));

async function signJwt(claims, sa) {
  const head = b64uText(JSON.stringify({ alg: "RS256", typ: "JWT" })), body = b64uText(JSON.stringify(claims));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + body));
  return head + "." + body + "." + b64u(sig);
}

let tokenCache = null;
async function dbAccessToken(sa) {
  if (tokenCache && tokenCache.exp > Date.now() + 60000) return tokenCache.t;
  const iat = Math.floor(Date.now() / 1000);
  const jwt = await signJwt({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email", aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600 }, sa);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + jwt });
  const j = await r.json();
  if (!j.access_token) throw new Error("service account token: " + (j.error_description || j.error || r.status));
  tokenCache = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return tokenCache.t;
}

async function customToken(uid, sa) {
  const iat = Math.floor(Date.now() / 1000);
  return signJwt({ iss: sa.client_email, sub: sa.client_email, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat, exp: iat + 3600, uid }, sa);
}

// ---------- Трейлеры YouTube как обычное видео (для регионов, где YouTube недоступен) ----------
const YT_UA = "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";
const ytCache = new Map();   // id -> {url, exp}
async function ytResolve(id) {
  const hit = ytCache.get(id);
  if (hit && hit.exp > Date.now()) return hit.url;
  const body = {
    context: { client: { clientName: "ANDROID_VR", clientVersion: "1.60.19", deviceMake: "Oculus", deviceModel: "Quest 3", androidSdkVersion: 32, osName: "Android", osVersion: "12L", hl: "en", gl: "US" } },
    videoId: id, contentCheckOk: true, racyCheckOk: true,
  };
  const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": YT_UA, "x-youtube-client-name": "28", "x-youtube-client-version": "1.60.19" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => null);
  const sd = j && j.streamingData; if (!sd) return null;
  const mp4 = f => f.url && /^video\/mp4/.test(f.mimeType || "");
  const prog = (sd.formats || []).filter(mp4).sort((a, b) => (b.height || 0) - (a.height || 0));
  let pick = prog.find(f => (f.height || 0) <= 480) || prog[prog.length - 1];   // лёгкий ролик: быстрый старт, меньше трафика
  if (!pick) pick = (sd.adaptiveFormats || []).filter(f => mp4(f) && /avc1/.test(f.mimeType) && (f.height || 0) <= 720).sort((a, b) => (b.height || 0) - (a.height || 0))[0];
  if (!pick) return null;
  ytCache.set(id, { url: pick.url, exp: Date.now() + 20 * 60 * 1000 });
  return pick.url;
}
async function ytStream(req, id) {
  if (!/^[\w-]{11}$/.test(id)) return json({ error: "bad_id" }, 400);
  let url; try { url = await ytResolve(id); } catch (e) { url = null; }
  if (!url) return json({ error: "no_stream", message: "Не удалось получить трейлер" }, 404);
  const h = { "user-agent": YT_UA }; const range = req.headers.get("range"); if (range) h.range = range;
  const up = await fetch(url, { headers: h });
  if (!up.ok && up.status !== 206) { ytCache.delete(id); return json({ error: "upstream", status: up.status }, 502); }
  const out = new Headers(CORS);
  ["content-type", "content-length", "content-range", "accept-ranges"].forEach(k => { const v = up.headers.get(k); if (v) out.set(k, v); });
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
  out.set("cache-control", "public, max-age=3600");
  return new Response(up.body, { status: up.status, headers: out });
}


// ---------- Короткие ответы для сайта (РФ: большие ответы через Cloudflare могут обрываться, маленькие проходят) ----------
// GET /art/<movie|tv>?id=<tmdbId> | ?query=<название>&year=<год>  -> {t, b, l, v, cast:[...16]}
// GET /plite/<personId>                                            -> {name, birthday, place_of_birth, profile_path, biography, combined_credits:{cast:[...18]}}
const WEEK = 604800;
function tmdbJ(path, params, key){
  const u = new URL("https://api.themoviedb.org/3" + path);
  u.searchParams.set("api_key", key);
  Object.entries(params || {}).forEach(([k, v]) => u.searchParams.set(k, v));
  return fetch(u.toString(), { cf: { cacheEverything: true, cacheTtl: WEEK } }).then(r => r.ok ? r.json() : null).catch(() => null);
}
const small = (obj, ttl) => new Response(JSON.stringify(obj), { headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + ttl } });
async function cached(req, ctx, make){
  const cache = caches.default, key = new Request(req.url, { method: "GET" });
  const hit = await cache.match(key); if (hit) return hit;
  const res = await make();
  if (res.status === 200 && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
async function artLite(u){
  const type = u.pathname.split("/")[2], key = u.searchParams.get("api_key") || "";
  if (!/^(movie|tv)$/.test(type) || !/^\w{16,64}$/.test(key)) return json({ error: "bad_request" }, 400);
  let tid = +u.searchParams.get("id") || 0;
  const query = u.searchParams.get("query") || "", year = u.searchParams.get("year") || "";
  if (!tid && query) {
    const q = { query, language: "ru-RU" }; if (year) q[type === "movie" ? "year" : "first_air_date_year"] = year;
    let r = await tmdbJ("/search/" + type, q, key); let res = (r && r.results) || [];
    if (!res.length && year) { r = await tmdbJ("/search/" + type, { query, language: "ru-RU" }, key); res = (r && r.results) || []; }
    tid = res[0] ? res[0].id : 0;
  }
  if (!tid) return small({ t: 0 }, 86400);
  const [im, vids, det] = await Promise.all([
    tmdbJ(`/${type}/${tid}/images`, { include_image_language: "ru,en,null", language: "ru" }, key),
    tmdbJ(`/${type}/${tid}/videos`, { include_video_language: "ru,en", language: "ru-RU" }, key),
    tmdbJ(`/${type}/${tid}`, { append_to_response: "credits", language: "ru-RU" }, key),
  ]);
  const out = { t: tid };
  if (im) {
    const bs = (im.backdrops || []).filter(x => !x.iso_639_1);
    const bl = (bs.length ? bs : (im.backdrops || [])).sort((x, y) => (y.vote_average || 0) - (x.vote_average || 0));
    if (bl[0]) out.b = bl[0].file_path;
    const lg = im.logos || [], byLang = l => lg.filter(x => x.iso_639_1 === l).sort((x, y) => (y.vote_average || 0) - (x.vote_average || 0))[0];
    const L = byLang("ru") || byLang("en") || lg[0]; if (L) out.l = L.file_path;
  }
  if (vids) {
    const yt = (vids.results || []).filter(x => x.site === "YouTube");
    const ordered = [...yt.filter(x => x.iso_639_1 === "ru"), ...yt.filter(x => x.iso_639_1 === "en"), ...yt];
    const best = ordered.find(x => x.type === "Trailer") || ordered.find(x => x.type === "Teaser"); if (best) out.v = best.key;
  }
  if (det && det.credits) out.cast = (det.credits.cast || []).slice(0, 16).map(c => ({ id: c.id, name: c.name, character: c.character || "", profile_path: c.profile_path || null }));
  return small(out, WEEK);
}
async function personLite(u){
  const pid = +u.pathname.split("/")[2], key = u.searchParams.get("api_key") || "";
  if (!pid || !/^\w{16,64}$/.test(key)) return json({ error: "bad_request" }, 400);
  const d = await tmdbJ("/person/" + pid, { append_to_response: "combined_credits", language: "ru-RU" }, key);
  if (!d) return json({ error: "not_found" }, 404);
  let bio = d.biography;
  if (!bio) { const en = await tmdbJ("/person/" + pid, { language: "en-US" }, key); bio = en && en.biography || ""; }
  const seen = new Set();
  const cast = ((d.combined_credits && d.combined_credits.cast) || []).filter(c => c.poster_path).sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .filter(c => { const k = c.media_type + c.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 18)
    .map(c => ({ id: c.id, media_type: c.media_type, title: c.title || c.name || "", poster_path: c.poster_path, popularity: c.popularity || 0 }));
  return small({ name: d.name, birthday: d.birthday, place_of_birth: d.place_of_birth, profile_path: d.profile_path, biography: bio || "", combined_credits: { cast } }, WEEK);
}

// ---------- QR для ТВ через воркер (ТВ не нужен ни вход гостем, ни правила базы) ----------
function qrConf(env){ return !!(env.SERVICE_ACCOUNT_JSON && env.FIREBASE_API_KEY && env.DATABASE_URL); }
async function qrNew(req, env) {
  if (!qrConf(env)) return json({ error: "config", message: "QR-вход не настроен на сервере (см. PROXY-README.txt)" }, 501);
  let body; try { body = await req.json(); } catch { return json({ error: "bad_request", message: "Некорректный запрос" }, 400); }
  const code = String(body.code || "").toUpperCase();
  if (!CODE_RE.test(code)) return json({ error: "bad_code", message: "Неверный код" }, 400);
  const sa = JSON.parse(env.SERVICE_ACCOUNT_JSON), at = await dbAccessToken(sa);
  const url = env.DATABASE_URL.replace(/\/$/, "") + "/qr/" + code + ".json?access_token=" + at;
  const cur = await dbRead(url);
  if (cur) return json({ ok: true, existed: true });
  const w = await fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ created: Date.now() }) });
  if (!w.ok) return json({ error: "db", message: "Не удалось записать в базу (" + w.status + ")" }, 502);
  return json({ ok: true });
}
async function qrPoll(u, env) {
  if (!qrConf(env)) return json({ error: "config", message: "QR-вход не настроен" }, 501);
  const code = String(u.searchParams.get("code") || "").toUpperCase();
  if (!CODE_RE.test(code)) return json({ error: "bad_code", message: "Неверный код" }, 400);
  const sa = JSON.parse(env.SERVICE_ACCOUNT_JSON), at = await dbAccessToken(sa);
  const url = env.DATABASE_URL.replace(/\/$/, "") + "/qr/" + code + ".json?access_token=" + at;
  const cur = await dbRead(url);
  if (!cur) return json({ error: "not_found" }, 404);
  if (cur.token) { await fetch(url, { method: "DELETE" }); return json({ token: cur.token }); }
  return json({ wait: true });
}

async function qrApprove(req, env) {
  if (!env.SERVICE_ACCOUNT_JSON || !env.FIREBASE_API_KEY || !env.DATABASE_URL) return json({ error: "config", message: "QR-вход не настроен на сервере (см. PROXY-README.txt)" }, 501);
  let body; try { body = await req.json(); } catch { return json({ error: "bad_request", message: "Некорректный запрос" }, 400); }
  const code = String(body.code || "").toUpperCase().replace(/[\s-]/g, ""), idToken = String(body.idToken || "");
  if (!CODE_RE.test(code)) return json({ error: "bad_code", message: "Неверный код" }, 400);
  if (!idToken) return json({ error: "no_token", message: "Войдите в аккаунт" }, 401);
  let sa; try { sa = JSON.parse(env.SERVICE_ACCOUNT_JSON); } catch { return json({ error: "config", message: "Ключ сервисного аккаунта задан неверно" }, 501); }

  // 1. кто это: проверяем ID-токен телефона через Firebase
  const lk = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(env.FIREBASE_API_KEY), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const lj = await lk.json().catch(() => ({}));
  const user = lj.users && lj.users[0];
  if (!user) return json({ error: "bad_token", message: "Сессия устарела. Войдите на телефоне заново" }, 401);
  if (user.disabled) return json({ error: "disabled", message: "Аккаунт отключён" }, 403);
  if (!(user.providerUserInfo && user.providerUserInfo.length) && !user.email) return json({ error: "anonymous", message: "Войдите в аккаунт (не гостем)" }, 403);

  // 2. сессия ТВ должна существовать, быть свежей и ещё не подтверждённой
  const at = await dbAccessToken(sa);
  const url = env.DATABASE_URL.replace(/\/$/, "") + "/qr/" + code + ".json";
  const cur = await dbRead(url + "?access_token=" + at);
  if (!cur || !cur.created) return json({ error: "not_found", message: "Код не найден. Обновите QR-код на ТВ" }, 404);
  if (Date.now() - cur.created > QR_TTL_MS) return json({ error: "expired", message: "Код устарел. Обновите QR-код на ТВ" }, 410);
  if (cur.token) return json({ error: "used", message: "Этот код уже использован" }, 409);

  // 3. выдаём ТВ пропуск и кладём в его сессию
  const tok = await customToken(user.localId, sa);
  const w = await fetch(url + "?access_token=" + at, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: tok, uid: user.localId, email: user.email || "", approvedAt: Date.now() }) });
  if (!w.ok) return json({ error: "db", message: "Не удалось записать в базу (" + w.status + ")" }, 502);
  return json({ ok: true, email: user.email || "" });
}


// ИИ-помощник админки: серии и длительности сериала. Секреты воркера: OPENROUTER_KEY, ADMIN_KEY (пароль админки); необязательно AI_MODEL.
async function aiSeries(req, env) {
  if (!env.OPENROUTER_KEY || !env.ADMIN_KEY) return json({ error: "config", message: "ИИ не настроен: добавьте секреты OPENROUTER_KEY и ADMIN_KEY в воркер" }, 501);
  if (req.headers.get("x-admin-key") !== env.ADMIN_KEY) return json({ error: "forbidden" }, 403);
  let body; try { body = await req.json(); } catch { return json({ error: "bad", message: "ожидался JSON" }, 400); }
  const title = String(body.title || "").slice(0, 120).trim(), year = Number(body.year) || null;
  if (!title) return json({ error: "bad", message: "нет названия" }, 400);
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + env.OPENROUTER_KEY, "content-type": "application/json", "x-title": "AKUR" },
    body: JSON.stringify({
      model: env.AI_MODEL || "openai/gpt-4o-mini:online", temperature: 0, max_tokens: 6000,
      messages: [
        { role: "system", content: "Ты помощник кинобазы. Найди точные данные о телесериале и ответь ТОЛЬКО JSON без пояснений и без markdown: {\"seasons\":[{\"n\":1,\"episodes\":[{\"n\":1,\"title\":\"название серии по-русски, если есть\",\"minutes\":47}]}]}. Только реальные сезоны (без спецвыпусков), minutes — длительность серии в минутах целым числом. Если данных о серии нет — не выдумывай, пропусти серию." },
        { role: "user", content: `Сериал «${title}»${year ? ` (${year})` : ""}: перечисли все сезоны, серии и их длительность.` },
      ],
    }),
  });
  if (!r.ok) return json({ error: "upstream", message: "OpenRouter ответил " + r.status }, 502);
  const data = await r.json().catch(() => null);
  const text = String(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || "");
  const m = text.match(/\{[\s\S]*\}/);
  let parsed; try { parsed = JSON.parse(m ? m[0] : text); } catch { return json({ error: "parse", message: "ИИ вернул не JSON" }, 502); }
  const seasons = [];
  for (const se of Array.isArray(parsed.seasons) ? parsed.seasons : []) {
    const n = Number(se.n); if (!(n > 0)) continue;
    const episodes = [];
    for (const e of Array.isArray(se.episodes) ? se.episodes : []) {
      const en = Number(e.n), mins = Math.round(Number(e.minutes));
      if (en > 0 && mins >= 1 && mins <= 400) episodes.push({ n: en, title: String(e.title || "").slice(0, 160), minutes: mins });
    }
    if (episodes.length) seasons.push({ n, episodes });
  }
  return json({ seasons });
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    u.pathname = u.pathname.replace(/\/{2,}/g, "/");   // «//t/p/...» (лишний слэш в адресе) считаем как «/t/p/...»
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (u.pathname === "/ai/series" && req.method === "POST") {
      try { return await aiSeries(req, env || {}); } catch (e) { return json({ error: "server", message: String(e && e.message || e) }, 500); }
    }
    if (u.pathname === "/qr/approve" && req.method === "POST") {
      try { return await qrApprove(req, env || {}); } catch (e) { return json({ error: "server", message: "Ошибка сервера: " + (e && e.message || e) }, 500); }
    }
    if (u.pathname === "/qr/new" && req.method === "POST") {
      try { return await qrNew(req, env || {}); } catch (e) { return json({ error: "server", message: "Ошибка сервера: " + (e && e.message || e) }, 500); }
    }
    if (u.pathname === "/qr/poll" && req.method === "GET") {
      try { return await qrPoll(u, env || {}); } catch (e) { return json({ error: "server", message: "Ошибка сервера: " + (e && e.message || e) }, 500); }
    }
    if (u.pathname === "/qr/diag") {
      const e = env || {}; let sa = false, tok = "нет";
      try { JSON.parse(e.SERVICE_ACCOUNT_JSON); sa = true; if (qrConf(e)) { await dbAccessToken(JSON.parse(e.SERVICE_ACCOUNT_JSON)); tok = "ok"; } } catch (x) { tok = String(x && x.message || x).slice(0, 120); }
      let dbRes = "нет"; try { if (tok === "ok") { await dbRead(e.DATABASE_URL.replace(/\/$/, "") + "/qr/AAAAAAAAAA.json?access_token=" + await dbAccessToken(JSON.parse(e.SERVICE_ACCOUNT_JSON))); dbRes = "ok"; } } catch (x) { dbRes = String(x && x.message || x).slice(0, 160); }
      return json({ v: 5, dbRead: dbRes, dbHost: String(e.DATABASE_URL || "").replace(/^https?:\/\//, "").split("/")[0], FIREBASE_API_KEY: !!e.FIREBASE_API_KEY, DATABASE_URL: !!e.DATABASE_URL, SERVICE_ACCOUNT_JSON: sa, dbToken: tok });
    }
    if (u.pathname.startsWith("/yt/") && req.method === "GET") {
      try { return await ytStream(req, decodeURIComponent(u.pathname.slice(4))); } catch (e) { return json({ error: "server", message: String(e && e.message || e) }, 500); }
    }
    if (req.method === "GET" && u.pathname.startsWith("/art/")) { try { return await cached(req, ctx, () => artLite(u)); } catch (e) { return json({ error: "server" }, 500); } }
    if (req.method === "GET" && u.pathname.startsWith("/plite/")) { try { return await cached(req, ctx, () => personLite(u)); } catch (e) { return json({ error: "server" }, 500); } }
    if (u.pathname === "/ping") return json({ ok: true, v: 4, ts: Date.now(), country: (req.cf && req.cf.country) || "" });
    let target;
    if (u.pathname.startsWith("/t/p/")) target = "https://image.tmdb.org" + u.pathname;
    else if (u.pathname.startsWith("/3/")) target = "https://api.themoviedb.org" + u.pathname + u.search;
    else return new Response("tmdb proxy ok", { headers: { "access-control-allow-origin": "*" } });
    const r = await fetch(target, { cf: { cacheEverything: true, cacheTtl: 2592000 } });
    const h = new Headers(r.headers);
    h.set("access-control-allow-origin", "*");
    h.set("cache-control", "public, max-age=2592000");
    return new Response(r.body, { status: r.status, headers: h });
  },
};
