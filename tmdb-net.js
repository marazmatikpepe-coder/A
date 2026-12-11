// tmdb-net.js — запросы к данным TMDB (логотипы, актёры, трейлеры) с запасными путями.
// Порядок: воркер (PROXY_URL) -> api.tmdb.org (официальное зеркало TMDB, часто открыто в РФ) -> api.themoviedb.org.
// Какой путь сработал — запоминаем на 12 часов, чтобы не ждать таймаутов на каждом запросе.
import { PROXY_URL, TMDB_KEY } from "./firebase-config.js";

const ROUTE_KEY = "akur_tmdb_route";
const ROUTES = [PROXY_URL ? PROXY_URL + "/3" : "", "https://api.tmdb.org/3", "https://api.themoviedb.org/3"].filter(Boolean);
let pref = "";
try { const v = JSON.parse(localStorage.getItem(ROUTE_KEY) || "null"); if (v && ROUTES.includes(v.base) && Date.now() - v.at < 12 * 3600 * 1000) pref = v.base; } catch (e) {}
const remember = base => { if (base === pref) return; pref = base; try { localStorage.setItem(ROUTE_KEY, JSON.stringify({ base, at: Date.now() })); } catch (e) {} };

async function fetchTO(url, ms){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(to); }
}

// Ответ TMDB: 404/401 — это настоящий ответ (не сеть), повторять другим путём смысла нет
export async function tmdbApi(path, params = {}){
  const order = pref ? [pref, ...ROUTES.filter(b => b !== pref)] : ROUTES.slice();
  let lastErr = null;
  for (let i = 0; i < order.length; i++) {
    const u = new URL(order[i] + path);
    u.searchParams.set("api_key", TMDB_KEY);
    if (!("language" in params)) u.searchParams.set("language", "ru-RU");
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    try {
      const r = await fetchTO(u, i === 0 ? 7000 : 6000);
      if (r.status === 404 || r.status === 401) { const e = new Error("TMDB " + r.status); e.final = true; throw e; }
      if (!r.ok) throw new Error("TMDB " + r.status);
      const j = await r.json();
      remember(order[i]);
      return j;
    } catch (e) { lastErr = e; if (e.final) throw e; }
  }
  throw lastErr || new Error("TMDB недоступен");
}

// Короткие ответы воркера (/art, /plite): маленький JSON проходит даже там, где большие ответы режутся
export async function workerJson(path, params = {}, ms = 6000){
  if (!PROXY_URL) throw new Error("no proxy");
  const u = new URL(PROXY_URL + path);
  u.searchParams.set("api_key", TMDB_KEY);
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") u.searchParams.set(k, v); });
  const r = await fetchTO(u, ms);
  if (!r.ok || !/json/.test(r.headers.get("content-type") || "")) throw new Error("worker " + r.status);   // старый воркер без /art — пойдём обычным путём
  return r.json();
}
