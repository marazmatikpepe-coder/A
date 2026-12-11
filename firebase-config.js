// firebase-config.js — общая точка входа в Firebase для всех страниц AKUR
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail,
  signOut, signInAnonymously, GoogleAuthProvider, signInWithPopup, signInWithCustomToken,
  signInWithRedirect, getRedirectResult
} from "https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js";
import {
  getDatabase, ref, get, set, push, update, remove, onValue, runTransaction, increment
} from "https://www.gstatic.com/firebasejs/12.12.0/firebase-database.js";

// Новый Firebase-проект пользователя (akur-3bd63)
export const firebaseConfig = {
  apiKey: "AIzaSyDCVNDzesdBV3dNuqU8LfbKcKLImufx7cQ",
  authDomain: "akur-3bd63.firebaseapp.com",
  databaseURL: "https://akur-3bd63-default-rtdb.firebaseio.com",
  projectId: "akur-3bd63",
  storageBucket: "akur-3bd63.firebasestorage.app",
  messagingSenderId: "909845477878",
  appId: "1:909845477878:web:da831d733fda4f1f4cefd7",
  measurementId: "G-Z10ZJS0Z5L"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

export {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, signInAnonymously, GoogleAuthProvider, signInWithPopup, signInWithCustomToken,
  signInWithRedirect, getRedirectResult,
  ref, get, set, push, update, remove, onValue, runTransaction, increment
};

// ===== Список жанров, единый для всего приложения =====
export const GENRES = [
  "Боевик", "Драма", "Комедия", "Фантастика", "Фэнтези", "Ужасы",
  "Триллер", "Мелодрама", "Мультфильм", "Детектив", "Приключения",
  "Аниме", "Документальный", "Криминал", "Семейный"
];

// ===== Вспомогательные утилиты, общие для index/admin =====

// Качество VK Видео: hd=4 — 1080p. Если у ролика нет 1080p, VK сам берёт лучшее из имеющихся (например 720p).
export const VK_MAX_HD = 4;
// На ТВ и в лёгком режиме берём 720p (hd=3): 1080p на слабых приставках стартует очень долго
function vkHd() {
  try { if (window.AKUR_TV || document.documentElement.classList.contains("tv") || document.documentElement.classList.contains("lite")) return Math.min(VK_MAX_HD, 3); } catch (e) {}
  return VK_MAX_HD;
}
function withMaxQuality(u) {
  const q = vkHd();
  return /[?&]hd=\d+/.test(u) ? u.replace(/([?&])hd=\d+/, "$1hd=" + q) : u + (u.includes("?") ? "&" : "?") + "hd=" + q;
}

// Превращает произвольную ссылку (в т.ч. на VK Видео) в embed-ссылку для iframe
export function toEmbedUrl(url, startSeconds) {
  if (!url) return "";
  url = url.trim();
  let embed = url;
  // Уже готовая embed-ссылка VK
  if (/vk\.com\/video_ext\.php/.test(url)) {
    embed = withMaxQuality(url);
  } else {
    // https://vk.com/video-123456_789012 или https://vk.com/video123_456
    const m = url.match(/video(-?\d+)_(\d+)(?:\?.*hash=([\w]+))?/);
    if (m) {
      const oid = m[1];
      const id = m[2];
      const hash = m[3] ? `&hash=${m[3]}` : "";
      embed = `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=${vkHd()}${hash}`;
    } else if (/youtu\.?be/.test(url)) {
      const yt = url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
      if (yt) embed = `https://www.youtube.com/embed/${yt[1]}`;
    }
  }
  if (startSeconds) {
    embed += (embed.includes("?") ? "&" : "?") + "t=" + Math.max(0, Math.floor(startSeconds));
  }
  return embed;
}

export function formatTime(totalSeconds) {
  totalSeconds = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = n => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function timeToSeconds(str) {
  if (!str) return 0;
  const parts = str.split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  while (parts.length < 3) parts.unshift(0);
  const [h, m, s] = parts;
  return h * 3600 + m * 60 + s;
}


// Публичный ключ TMDB v3 (для клиентских приложений)
export const TMDB_KEY = "98cbd519b7ff20634b5c93328d5e77f3";

// ===== Прокси для TMDB (если у вас TMDB медленный или заблокирован) =====
// "" — напрямую, а при проблемах картинки сами пойдут через публичный wsrv.nl.
// Свой прокси: развернуть tmdb-proxy-worker.js и вписать адрес, например "https://tmdb.myname.workers.dev"
// ВАЖНО для России: пока здесь пусто, баннеры, логотипы, актёры и трейлеры (данные TMDB и YouTube) НЕ загрузятся, а постеры
// идут через запасной wsrv.nl. Впишите адрес вашего воркера Cloudflare (без слэша в конце), он же нужен для QR-входа на ТВ.
export const PROXY_URL = ("https://falling-butterfly-a495.marazmatikpepe.workers.dev/").trim().replace(/\/+$/, "");   // лишний слэш в конце не страшен

// ===== Загрузка фото в чате поддержки (ImgBB) =====
// UPLOAD_URL — необязательно: адрес proxy-upload.php на вашем хостинге (если ImgBB напрямую недоступен).
// Пусто — браузер грузит в ImgBB напрямую по ключу ниже.
export const IMGBB_KEY = "d8a9dad272290e9bd78173da55a97d77";
export const UPLOAD_URL = "";
