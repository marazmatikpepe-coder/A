// tmdb-net.js — запросы к данным TMDB (логотипы, актёры, трейлеры) с запасными путями.
// Порядок: воркер (PROXY_URL) -> api.tmdb.org (официальное зеркало TMDB, часто открыто в РФ) -> api.themoviedb.org.
// Какой путь сработал — запоминаем на 12 часов, чтобы не ждать таймаутов на каждом запросе.
import { PROXY_URL, TMDB_KEY } from "./firebase-config.js";

const ROUTE_KEY = "akur_tmdb_route";
// Регион обхода блокировок (РФ/РБ). В остальных странах данные TMDB берём напрямую — воркер Cloudflare только как запасной путь.
const RU_TZ = /^(Europe\/(Moscow|Kaliningrad|Samara|Volgograd|Kirov|Astrakhan|Saratov|Ulyanovsk|Minsk|Simferopol)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Vladivostok|Magadan|Sakhalin|Kamchatka|Anadyr|Srednekolymsk|Khandyga|Ust-Nera))$/;
export function bypassRegion(){
  try { const g = JSON.parse(localStorage.getItem("akur_geo") || "null"); if (g && Date.now() - g.at < 24 * 3600 * 1000) return !!g.b; } catch (e) {}
  try { return RU_TZ.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch (e) { return false; }
}
const WORKER = PROXY_URL ? PROXY_URL + "/3" : "";
const routesNow = () => bypassRegion()
  ? [WORKER, "https://api.tmdb.org/3", "https://api.themoviedb.org/3"].filter(Boolean)
  : ["https://api.themoviedb.org/3", "https://api.tmdb.org/3", WORKER].filter(Boolean);
let pref = "";
try { const v = JSON.parse(localStorage.getItem(ROUTE_KEY) || "null"); if (v && Date.now() - v.at < 12 * 3600 * 1000) pref = v.base; } catch (e) {}
const remember = base => { if (base === pref) return; pref = base; try { localStorage.setItem(ROUTE_KEY, JSON.stringify({ base, at: Date.now() })); } catch (e) {} };

async function fetchTO(url, ms){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(to); }
}

// Ответ TMDB: 404/401 — это настоящий ответ (не сеть), повторять другим путём смысла нет
export async function tmdbApi(path, params = {}){
  const ROUTES = routesNow(), direct = !bypassRegion();
  // запомненный путь берём только если он есть в списке и (вне РФ) это не воркер — иначе первый же запрос идёт через лишний прыжок
  const okPref = pref && ROUTES.includes(pref) && !(direct && pref === WORKER);
  const order = okPref ? [pref, ...ROUTES.filter(b => b !== pref)] : ROUTES.slice();
  let lastErr = null;
  for (let i = 0; i < order.length; i++) {
    const u = new URL(order[i] + path);
    u.searchParams.set("api_key", TMDB_KEY);
    if (!("language" in params)) u.searchParams.set("language", "ru-RU");
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    try {
      const r = await fetchTO(u, i === 0 ? (direct ? 5000 : 7000) : 6000);
      if (r.status === 404 || r.status === 401) { const e = new Error("TMDB " + r.status); e.final = true; throw e; }
      if (!r.ok) throw new Error("TMDB " + r.status);
      const j = await r.json();
      remember(order[i]);
      try { window.__akurNet = { route: order[i], ok: 1, at: Date.now() }; } catch (x) {}
      return j;
    } catch (e) { lastErr = e; try { window.__akurNet = { route: order[i], err: String((e && e.message) || e), at: Date.now() }; } catch (x) {} if (e.final) throw e; }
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
