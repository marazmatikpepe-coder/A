// admin-messages.js — вкладка «Сообщения» в админке: список людей слева, переписка справа (как в мессенджере).
// Данные: support/threads/{uid} {name,email,last,lastFrom,ts,unreadAdmin,unreadUser}
//         support/messages/{uid}/{msgId} {from:user|admin|system, text, img, ts, titleId?}
// Ветка uid "_system" — служебные сообщения от программы проверки ссылок (от имени «Система»).
import { initSupport, uploadImage } from "./support.js";

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, r) => (r || document).querySelector(s);
const SYSTEM_UID = "_system";

const CSS = `
.am{grid-column:1/-1; display:grid; grid-template-columns:320px 1fr; height:min(680px,calc(100vh - 230px)); min-height:420px; border:1px solid var(--line); border-radius:14px; overflow:hidden; background:var(--panel);}
.am-side{border-right:1px solid var(--line); display:flex; flex-direction:column; min-height:0;}
.am-search{padding:12px; border-bottom:1px solid var(--line);}
.am-search input{width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--line); background:#0a1810; color:var(--text); font:inherit; font-size:14px;}
.am-threads{overflow-y:auto; flex:1;}
.am-th{display:flex; gap:11px; padding:12px 14px; cursor:pointer; border-bottom:1px solid rgba(29,51,40,.55); align-items:center;}
.am-th:hover{background:rgba(47,158,107,.08);} .am-th.active{background:rgba(47,158,107,.18);}
.am-av{flex:none; width:40px; height:40px; border-radius:50%; background:linear-gradient(135deg,var(--accent),var(--accent2)); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px; color:#fff;}
.am-av.sys{background:linear-gradient(135deg,#b8892b,#e8b74b);}
.am-mid{flex:1; min-width:0;}
.am-name{font-weight:800; font-size:14px; display:flex; justify-content:space-between; gap:8px;}
.am-name span{white-space:nowrap; overflow:hidden; text-overflow:ellipsis;}
.am-name small{color:var(--muted); font-weight:600; font-size:11.5px; flex:none;}
.am-last{color:var(--muted); font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;}
.am-badge{flex:none; min-width:20px; height:20px; border-radius:10px; background:#ff5a6a; color:#fff; font-size:12px; font-weight:800; display:flex; align-items:center; justify-content:center; padding:0 6px;}
.am-main{display:flex; flex-direction:column; min-width:0; min-height:0;}
.am-top{padding:13px 18px; border-bottom:1px solid var(--line); display:flex; align-items:center; justify-content:space-between; gap:12px;}
.am-top b{font-size:15px;} .am-top small{color:var(--muted); display:block; font-weight:600; font-size:12.5px;}
.am-del{background:none; border:1px solid var(--line); color:var(--muted); border-radius:8px; padding:7px 12px; cursor:pointer; font:inherit; font-size:13px; font-weight:700;}
.am-del:hover{color:#ff8a95; border-color:#ff8a95;}
.am-msgs{flex:1; overflow-y:auto; padding:16px 18px; display:flex; flex-direction:column; gap:9px;}
.am-m{max-width:74%; padding:9px 12px; border-radius:14px; background:#162b20; align-self:flex-start; font-size:14.5px; line-height:1.45; word-break:break-word;}
.am-m.admin{align-self:flex-end; background:linear-gradient(135deg,var(--accent),#27895c);}
.am-m.system{align-self:center; background:rgba(232,183,75,.12); border:1px solid rgba(232,183,75,.3); color:#f1d9a0; font-size:13.5px;}
.am-m img{display:block; max-width:100%; max-height:300px; border-radius:10px; margin-bottom:5px;}
.am-m .am-t{white-space:pre-wrap;} .am-m .am-tm{font-size:11px; opacity:.6; margin-top:3px; text-align:right;}
.am-ref{font-size:12px; color:var(--accent2); font-weight:700; margin-bottom:3px;}
.am-bar{display:flex; gap:8px; align-items:flex-end; padding:12px 14px; border-top:1px solid var(--line);}
.am-bar textarea{flex:1; resize:none; max-height:120px; padding:11px 13px; border-radius:12px; border:1px solid var(--line); background:#0a1810; color:var(--text); font:inherit; font-size:14.5px;}
.am-btn{flex:none; width:44px; height:44px; border-radius:12px; border:1px solid var(--line); background:#0a1810; color:#fff; cursor:pointer; font-size:18px;}
.am-btn.go{background:linear-gradient(135deg,var(--accent),var(--accent2)); border:none;}
.am-btn:disabled{opacity:.5;}
.am-pv{padding:8px 14px 0; display:none; align-items:center; gap:10px;} .am-pv img{height:60px; border-radius:8px;}
.am-empty{margin:auto; color:var(--muted); text-align:center; line-height:1.7;}
.am-tabdot{display:inline-block; min-width:18px; height:18px; line-height:18px; border-radius:9px; background:#ff5a6a; color:#fff; font-size:11px; font-weight:800; text-align:center; padding:0 5px; margin-left:7px;}
@media (max-width:760px){ .am{grid-template-columns:1fr;} .am.chat-open .am-side{display:none;} .am:not(.chat-open) .am-main{display:none;} .am-back{display:inline-block !important;} }
.am-back{display:none; background:none; border:none; color:var(--accent2); font:inherit; font-weight:800; cursor:pointer; margin-right:8px;}
`;

const fmt = ts => { if (!ts) return ""; const d = new Date(ts), n = new Date(), p = x => String(x).padStart(2, "0"); return d.toDateString() === n.toDateString() ? p(d.getHours()) + ":" + p(d.getMinutes()) : p(d.getDate()) + "." + p(d.getMonth() + 1); };
const fmtFull = ts => { const d = new Date(ts || 0), p = x => String(x).padStart(2, "0"); return p(d.getDate()) + "." + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); };

export function initAdminMessages(ctx) {
  // ctx: { db, ref, get, set, update, remove, push, onValue, titles: () => ({id: {title}}), tabBtn, host, imgbbKey, uploadUrl }
  initSupport({ imgbbKey: ctx.imgbbKey, uploadUrl: ctx.uploadUrl });
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const host = ctx.host;
  host.innerHTML = `<div class="am" id="am">
    <div class="am-side"><div class="am-search"><input id="am-q" placeholder="Поиск по имени, почте, тексту…" autocomplete="off"></div><div class="am-threads" id="am-threads"></div></div>
    <div class="am-main" id="am-main"><div class="am-empty">Выберите диалог слева</div></div></div>`;

  let threads = {}, cur = null, curMsgs = {}, offMsgs = null, pending = null, q = "";

  const nameOf = (uid, t) => uid === SYSTEM_UID ? "Система" : (t && (t.name || t.email)) || "Пользователь";

  function renderThreads() {
    const box = $("#am-threads", host);
    const arr = Object.entries(threads).map(([uid, t]) => ({ uid, ...t }))
      .filter(t => !q || (nameOf(t.uid, t) + " " + (t.email || "") + " " + (t.last || "")).toLowerCase().includes(q))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));
    box.innerHTML = arr.length ? arr.map(t => {
      const sys = t.uid === SYSTEM_UID, nm = nameOf(t.uid, t);
      return `<div class="am-th${t.uid === cur ? " active" : ""}" data-uid="${esc(t.uid)}">
        <div class="am-av${sys ? " sys" : ""}">${sys ? "⚙" : esc(nm.trim().charAt(0).toUpperCase() || "?")}</div>
        <div class="am-mid"><div class="am-name"><span>${esc(nm)}</span><small>${fmt(t.ts)}</small></div>
        <div class="am-last">${t.lastFrom === "admin" ? "Вы: " : ""}${esc(t.last || "")}</div></div>
        ${t.unreadAdmin ? `<div class="am-badge">●</div>` : ""}</div>`;
    }).join("") : `<div class="am-empty" style="padding:30px 10px">Сообщений пока нет</div>`;
    const n = Object.values(threads).filter(t => t.unreadAdmin).length;
    if (ctx.tabBtn) { const old = $(".am-tabdot", ctx.tabBtn); if (old) old.remove(); if (n) { const d = document.createElement("span"); d.className = "am-tabdot"; d.textContent = n; ctx.tabBtn.appendChild(d); } }
  }

  function renderMsgs() {
    const box = $("#am-msgs", host); if (!box) return;
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    const titles = ctx.titles();
    const items = Object.entries(curMsgs || {}).map(([id, m]) => ({ id, ...m })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    box.innerHTML = items.length ? items.map(m => {
      const tt = m.titleId && titles[m.titleId];
      return `<div class="am-m ${m.from === "admin" ? "admin" : m.from === "system" ? "system" : ""}">
        ${m.titleId ? `<div class="am-ref">🎬 ${esc(tt ? tt.title : m.titleId)}</div>` : ""}
        ${m.img ? `<a href="${esc(m.img)}" target="_blank" rel="noopener"><img src="${esc(m.img)}" alt="Фото" loading="lazy"></a>` : ""}
        ${m.text ? `<div class="am-t">${esc(m.text)}</div>` : ""}
        <div class="am-tm">${fmtFull(m.ts)}</div></div>`;
    }).join("") : `<div class="am-empty">Пока пусто</div>`;
    if (near || !box.dataset.init) { box.scrollTop = box.scrollHeight; box.dataset.init = "1"; }
  }

  async function markRead(uid) {
    if (threads[uid] && threads[uid].unreadAdmin) { try { await ctx.update(ctx.ref(ctx.db, `support/threads/${uid}`), { unreadAdmin: false }); } catch (e) {} }
  }

  function openThread(uid) {
    cur = uid; pending = null;
    if (offMsgs) { try { offMsgs(); } catch (e) {} offMsgs = null; }
    const t = threads[uid] || {}, sys = uid === SYSTEM_UID;
    const main = $("#am-main", host);
    $("#am", host).classList.add("chat-open");
    main.innerHTML = `<div class="am-top"><div><button class="am-back" id="am-back" type="button">← Назад</button><b>${esc(nameOf(uid, t))}</b><small>${esc(sys ? "Служебные сообщения программы проверки ссылок" : t.email || "")}</small></div>
        <button class="am-del" id="am-del" type="button">Удалить диалог</button></div>
      <div class="am-msgs" id="am-msgs"></div>
      <div class="am-pv" id="am-pv"></div>
      <div class="am-bar">
        <button class="am-btn" id="am-attach" type="button" title="Прикрепить фото">🖼</button><input type="file" id="am-file" accept="image/*" hidden>
        <textarea id="am-text" rows="1" maxlength="2000" placeholder="${sys ? "Заметка в системном чате…" : "Ответить…"}"></textarea>
        <button class="am-btn go" id="am-send" type="button" title="Отправить">➤</button></div>`;
    renderThreads();
    const setPv = url => { pending = url ? { url } : null; const pv = $("#am-pv", host); pv.style.display = url ? "flex" : "none"; pv.innerHTML = url ? `<img src="${esc(url)}" alt=""><button class="am-btn" id="am-unpin" type="button">✕</button>` : ""; const u = $("#am-unpin", host); if (u) u.onclick = () => setPv(null); };
    $("#am-back", host).onclick = () => { $("#am", host).classList.remove("chat-open"); };
    $("#am-attach", host).onclick = () => $("#am-file", host).click();
    $("#am-file", host).onchange = async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      const b = $("#am-attach", host); b.disabled = true;
      try { setPv(await uploadImage(f)); } catch (err) { alert(err.message || "Не удалось загрузить фото"); }
      b.disabled = false;
    };
    const send = async () => {
      const ta = $("#am-text", host), text = ta.value.trim(); if (!text && !pending) return;
      const btn = $("#am-send", host); btn.disabled = true;
      const ts = Date.now(), msg = { from: sys ? "system" : "admin", ts };
      if (text) msg.text = text; if (pending) msg.img = pending.url;
      try {
        const key = ctx.push(ctx.ref(ctx.db, `support/messages/${uid}`)).key;
        await ctx.set(ctx.ref(ctx.db, `support/messages/${uid}/${key}`), msg);
        await ctx.update(ctx.ref(ctx.db, `support/threads/${uid}`), sys
          ? { last: text || "Фото", lastFrom: "system", ts, unreadAdmin: false }
          : { last: text || "Фото", lastFrom: "admin", ts, unreadAdmin: false, unreadUser: true });
        ta.value = ""; ta.style.height = ""; setPv(null);
      } catch (err) { alert("Не отправилось: " + (err.message || err)); }
      btn.disabled = false; ta.focus();
    };
    $("#am-send", host).onclick = send;
    $("#am-text", host).addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
    $("#am-text", host).addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; });
    $("#am-del", host).onclick = async () => {
      if (!confirm("Удалить весь диалог с «" + nameOf(uid, t) + "»? Это нельзя отменить.")) return;
      try { await ctx.remove(ctx.ref(ctx.db, `support/messages/${uid}`)); await ctx.remove(ctx.ref(ctx.db, `support/threads/${uid}`)); } catch (e) { alert("Не удалось удалить"); return; }
      cur = null; if (offMsgs) { try { offMsgs(); } catch (e) {} offMsgs = null; }
      $("#am", host).classList.remove("chat-open"); main.innerHTML = `<div class="am-empty">Выберите диалог слева</div>`;
    };
    const r = ctx.ref(ctx.db, `support/messages/${uid}`);
    ctx.get(r).then(s => { curMsgs = s.val() || {}; renderMsgs(); });
    offMsgs = ctx.onValue(r, s => { if (cur !== uid) return; curMsgs = s.val() || {}; renderMsgs(); markRead(uid); }, () => {}) || null;
    markRead(uid);
  }

  $("#am-threads", host).addEventListener("click", e => { const t = e.target.closest(".am-th"); if (t) openThread(t.dataset.uid); });
  $("#am-q", host).addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); renderThreads(); });

  const tr = ctx.ref(ctx.db, "support/threads");
  ctx.get(tr).then(s => { threads = s.val() || {}; renderThreads(); }).catch(() => {});
  ctx.onValue(tr, s => { threads = s.val() || {}; renderThreads(); }, () => {});
  return { open: openThread };
}
