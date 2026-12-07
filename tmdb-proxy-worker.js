// Cloudflare Worker AKUR.
//  1) Прокси TMDB: картинки (/t/p/...) и API (/3/...), кэш на месяц.
//  2) QR-вход для ТВ: POST /qr/approve {code, idToken} — телефон подтверждает вход, воркер выдаёт ТВ «пропуск» Firebase.
//
// Для QR-входа в настройках воркера (Settings -> Variables and Secrets) нужно:
//   FIREBASE_API_KEY      (текст)  — apiKey из firebase-config.js
//   DATABASE_URL          (текст)  — databaseURL из firebase-config.js, без слэша в конце
//   SERVICE_ACCOUNT_JSON  (Secret) — весь JSON сервисного аккаунта Firebase (см. PROXY-README.txt)
// Без этих настроек прокси TMDB работает как раньше, а QR-вход отвечает понятной ошибкой.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const CODE_RE = /^[A-HJKMNP-Z2-9]{10}$/;
const QR_TTL_MS = 5 * 60 * 1000;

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
  const cur = await (await fetch(url + "?access_token=" + at)).json();
  if (!cur || !cur.created) return json({ error: "not_found", message: "Код не найден. Обновите QR-код на ТВ" }, 404);
  if (Date.now() - cur.created > QR_TTL_MS) return json({ error: "expired", message: "Код устарел. Обновите QR-код на ТВ" }, 410);
  if (cur.token) return json({ error: "used", message: "Этот код уже использован" }, 409);

  // 3. выдаём ТВ пропуск и кладём в его сессию
  const tok = await customToken(user.localId, sa);
  const w = await fetch(url + "?access_token=" + at, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: tok, uid: user.localId, email: user.email || "", approvedAt: Date.now() }) });
  if (!w.ok) return json({ error: "db", message: "Не удалось записать в базу (" + w.status + ")" }, 502);
  return json({ ok: true, email: user.email || "" });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (u.pathname === "/qr/approve" && req.method === "POST") {
      try { return await qrApprove(req, env || {}); } catch (e) { return json({ error: "server", message: "Ошибка сервера: " + (e && e.message || e) }, 500); }
    }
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
