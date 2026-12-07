// support.js — поддержка AKUR: «Сообщить о проблеме» у фильма и чат в «Настройки → Поддержка».
// Данные: support/threads/{uid} и support/messages/{uid}/{msgId} {from:user|admin|system, text, img, ts, titleId?}
// Модуль самодостаточный: все зависимости передаёт index.html через initSupport(ctx).

let C = null;          // контекст
let unsub = null;      // отписка от чата
let chatUid = null;

const MAX_TEXT = 2000;
const MAX_IMG_SIDE = 1600;

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- загрузка фото в ImgBB (сжатие в браузере, чтобы быстрее и надёжнее) ----------
function fileToJpegBase64(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      try {
        const k = Math.min(1, MAX_IMG_SIDE / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        cv.getContext("2d").drawImage(im, 0, 0, w, h);
        const d = cv.toDataURL("image/jpeg", 0.85);
        URL.revokeObjectURL(url);
        resolve(d.split(",")[1]);
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Не удалось прочитать картинку")); };
    im.src = url;
  });
}

export async function uploadImage(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Выберите изображение");
  if (file.size > 25 * 1024 * 1024) throw new Error("Файл слишком большой (максимум 25 МБ)");
  const b64 = await fileToJpegBase64(file);
  let r, j;
  if (C.uploadUrl) {
    r = await fetch(C.uploadUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageBase64: b64 }) });
    j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) throw new Error(j.error || "Не удалось загрузить фото");
    return j.url;
  }
  const fd = new FormData(); fd.append("key", C.imgbbKey); fd.append("image", b64);
  r = await fetch("https://api.imgbb.com/1/upload", { method: "POST", body: fd });
  j = await r.json().catch(() => ({}));
  if (!r.ok || !(j.data && j.data.url)) throw new Error((j.error && j.error.message) || "Не удалось загрузить фото");
  return j.data.url;
}

// ---------- запись сообщения ----------
export async function sendMessage({ text, img, titleId }) {
  const u = C.user();
  text = String(text || "").trim().slice(0, MAX_TEXT);
  if (!u || (!text && !img)) return false;
  const ts = Date.now();
  const msg = { from: "user", ts };
  if (text) msg.text = text;
  if (img) msg.img = img;
  if (titleId) msg.titleId = titleId;
  const key = C.push(C.ref(C.db, `support/messages/${u.uid}`)).key;
  await C.set(C.ref(C.db, `support/messages/${u.uid}/${key}`), msg);
  await C.update(C.ref(C.db, `support/threads/${u.uid}`), {
    name: u.displayName || (u.email ? u.email.split("@")[0] : "Пользователь"),
    email: u.email || "",
    last: text ? text.slice(0, 120) : "Фото",
    lastFrom: "user",
    ts,
    unreadAdmin: true
  });
  return true;
}

// ---------- окно «Сообщить о проблеме» (только текст) ----------
export function openReport(titleId, titleName) {
  if (!C.requireAuth()) return;
  const ov = $("#report-overlay"), m = $("#report-modal");
  m.innerHTML = `<button class="detail-close" id="rp-close" type="button" aria-label="Закрыть">${C.ic("close", 16)}</button>
    <div class="detail-body"><h2>Сообщить о проблеме</h2>
    <p class="mu" style="margin:6px 0 14px">${esc(titleName || "")}</p>
    <textarea id="rp-text" class="sup-input focusable" rows="5" maxlength="${MAX_TEXT}" placeholder="Опишите проблему: не грузится видео, нет звука, неверное описание…"></textarea>
    <div class="detail-actions" style="margin-top:14px"><button class="btn btn-primary focusable" id="rp-send" type="button">${C.ic("send", 15)} Отправить</button></div>
    <p class="mu" style="font-size:12.5px">Ответ придёт в «Настройки → Поддержка».</p></div>`;
  ov.classList.add("show");
  const ta = $("#rp-text"); setTimeout(() => ta && ta.focus(), 50);
  $("#rp-close").onclick = () => ov.classList.remove("show");
  $("#rp-send").onclick = async () => {
    const t = ta.value.trim();
    if (!t) { C.toast("Опишите проблему"); ta.focus(); return; }
    const b = $("#rp-send"); b.disabled = true;
    try {
      await sendMessage({ text: `Жалоба на «${titleName}»: ${t}`, titleId });
      ov.classList.remove("show"); C.toast("Спасибо! Сообщение отправлено в поддержку");
    } catch (e) { C.toast("Не удалось отправить, попробуйте ещё раз"); b.disabled = false; }
  };
}

// ---------- чат ----------
const fmtTime = ts => { const d = new Date(ts); const p = n => String(n).padStart(2, "0"); const today = new Date(); return (d.toDateString() === today.toDateString() ? "" : p(d.getDate()) + "." + p(d.getMonth() + 1) + " ") + p(d.getHours()) + ":" + p(d.getMinutes()); };

function renderMessages(list) {
  const box = $("#sup-list"); if (!box) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const items = Object.entries(list || {}).map(([id, m]) => ({ id, ...m })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  if (!items.length) { box.innerHTML = `<div class="sup-empty">${C.ic("chat", 30)}<p>Напишите нам — мы ответим здесь.<br>Можно прикрепить фото проблемы.</p></div>`; return; }
  box.innerHTML = items.map(m => {
    const mine = m.from === "user";
    const who = m.from === "system" ? "Система" : m.from === "admin" ? "Поддержка" : "";
    return `<div class="sup-msg ${mine ? "me" : m.from === "system" ? "sys" : "them"}">
      ${who ? `<div class="sup-who">${who}</div>` : ""}
      ${m.img ? `<a href="${esc(m.img)}" target="_blank" rel="noopener"><img class="sup-img" src="${esc(m.img)}" alt="Фото" loading="lazy"></a>` : ""}
      ${m.text ? `<div class="sup-text">${esc(m.text)}</div>` : ""}
      <div class="sup-time">${fmtTime(m.ts || 0)}</div></div>`;
  }).join("");
  if (near || !box.dataset.init) { box.scrollTop = box.scrollHeight; box.dataset.init = "1"; }
}

async function markRead(uid) {
  try { await C.update(C.ref(C.db, `support/threads/${uid}`), { unreadUser: false }); } catch (e) {}
}

export function openChat() {
  if (!C.requireAuth()) return;
  const u = C.user(); chatUid = u.uid;
  const ov = $("#support-overlay"), m = $("#support-modal");
  m.innerHTML = `<div class="sup-head"><b>${C.ic("chat", 18)} Поддержка AKUR</b>
      <button class="detail-close" id="sup-close" type="button" aria-label="Закрыть" style="position:static">${C.ic("close", 16)}</button></div>
    <div class="sup-list" id="sup-list"></div>
    <div class="sup-preview" id="sup-preview" style="display:none"></div>
    <div class="sup-bar">
      <button class="sup-btn focusable" id="sup-attach" type="button" aria-label="Прикрепить фото">${C.ic("image", 20)}</button>
      <input type="file" id="sup-file" accept="image/*" hidden>
      <textarea id="sup-text" class="sup-input focusable" rows="1" maxlength="${MAX_TEXT}" placeholder="Сообщение…"></textarea>
      <button class="sup-btn sup-go focusable" id="sup-send" type="button" aria-label="Отправить">${C.ic("send", 20)}</button>
    </div>`;
  ov.classList.add("show");
  let pending = null;   // {url} загруженное фото, ожидающее отправки

  const setPreview = url => {
    pending = url ? { url } : null;
    const pv = $("#sup-preview");
    pv.style.display = url ? "flex" : "none";
    pv.innerHTML = url ? `<img src="${esc(url)}" alt=""><button type="button" class="sup-btn" id="sup-unpin" aria-label="Убрать фото">${C.ic("close", 16)}</button>` : "";
    const un = $("#sup-unpin"); if (un) un.onclick = () => setPreview(null);
  };

  $("#sup-close").onclick = closeChat;
  $("#sup-attach").onclick = () => $("#sup-file").click();
  $("#sup-file").onchange = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    const b = $("#sup-attach"); b.disabled = true; C.toast("Загружаем фото…");
    try { setPreview(await uploadImage(f)); } catch (err) { C.toast(err.message || "Не удалось загрузить фото"); }
    b.disabled = false;
  };
  const send = async () => {
    const ta = $("#sup-text"), t = ta.value.trim();
    if (!t && !pending) return;
    const b = $("#sup-send"); b.disabled = true;
    try { await sendMessage({ text: t, img: pending && pending.url }); ta.value = ""; ta.style.height = ""; setPreview(null); }
    catch (err) { C.toast("Не отправилось, попробуйте ещё раз"); }
    b.disabled = false; ta.focus();
  };
  $("#sup-send").onclick = send;
  $("#sup-text").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
  $("#sup-text").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; });

  if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
  const r = C.ref(C.db, `support/messages/${u.uid}`);
  const first = C.get(r).then(s => renderMessages(s.val())).catch(() => renderMessages(null));
  unsub = C.onValue(r, s => { renderMessages(s.val()); markRead(u.uid); }, () => {}) || null;
  first.then(() => markRead(u.uid));
}

export function closeChat() {
  const ov = $("#support-overlay"); if (ov) ov.classList.remove("show");
  if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
}

// Красная точка в настройках, когда есть ответ, который пользователь ещё не прочитал
export function watchUnread(cb) {
  const u = C.user(); if (!u) return;
  try { C.onValue(C.ref(C.db, `support/threads/${u.uid}/unreadUser`), s => cb(!!s.val()), () => {}); } catch (e) {}
}

export function initSupport(ctx) { C = ctx; }
