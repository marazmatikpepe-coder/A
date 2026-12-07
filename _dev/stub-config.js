const MEM = window.__MEM = JSON.parse(sessionStorage.getItem("__MEM") || "null") || JSON.parse(JSON.stringify(window.__SEED || {}));
const persist=()=>sessionStorage.setItem("__MEM",JSON.stringify(MEM));
function getPath(p){ return p.split("/").filter(Boolean).reduce((o,k)=>o==null?undefined:o[k], MEM); }
function setPath(p,v){ const ks=p.split("/").filter(Boolean); let o=MEM; ks.slice(0,-1).forEach(k=>{ if(typeof o[k]!=="object"||o[k]==null) o[k]={}; o=o[k]; }); if(v===null) delete o[ks[ks.length-1]]; else o[ks[ks.length-1]]=v; }
export const db = {};
export const ref = (d,p="")=>({path:p});
export const get = async r => { const v=getPath(r.path); return { val:()=> v===undefined?null:JSON.parse(JSON.stringify(v)), exists:()=>v!==undefined }; };
export const set = async (r,v)=>{ setPath(r.path,JSON.parse(JSON.stringify(v))); persist(); };
export const increment = n=>({__inc:n});
export const runTransaction = async (r,fn)=>{ if(window.__txFail) throw new Error('permission_denied'); const cur=getPath(r.path); const nv=fn(cur===undefined?null:JSON.parse(JSON.stringify(cur))); setPath(r.path,nv); persist(); return {committed:true}; };
export const update = async (r,v)=>{ Object.entries(v).forEach(([k,val])=>{ const full=(r.path?r.path+"/":"")+k; if(val&&val.__inc!==undefined){ setPath(full,(getPath(full)||0)+val.__inc) } else setPath(full,JSON.parse(JSON.stringify(val))); }); persist(); };
export const remove = async r=>{ setPath(r.path,null); persist(); };
export const push = r=>({key:"k"+Math.random().toString(36).slice(2,8), path:r.path});
export const onValue = ()=>{};
export const auth = { currentUser: null };
export const onAuthStateChanged = (a,cb)=>{ if(window.__NOAUTH){ setTimeout(()=>cb(null),30); return ()=>{}; } const u={uid:"u1",email:"tester@mail.ru",isAnonymous:false}; auth.currentUser=u; setTimeout(()=>cb(u),30); return ()=>{}; };
export const signOut = async()=>{};
export const signInWithEmailAndPassword=async()=>{}, createUserWithEmailAndPassword=async()=>{}, sendPasswordResetEmail=async()=>{}, signInAnonymously=async()=>{};
export const GENRES=["Боевик","Драма","Комедия","Фантастика","Приключения","Мультфильм","Семейный"];
export const TMDB_KEY="x";
export const timeToSeconds = s=>0;
export const formatTime = sec=>{ sec=Math.max(0,Math.round(sec)); const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60; const p=n=>String(n).padStart(2,"0"); return h?`${h}:${p(m)}:${p(s)}`:`${m}:${p(s)}`; };
export const toEmbedUrl = (u,t)=> { if(/\.(mp4|webm|m3u8)/i.test(u)) return u; return "https://vk.com/video_ext.php?oid=-1&id="+encodeURIComponent(u).slice(-8)+"&t="+(t||0); };
export const PROXY_URL="";
export class GoogleAuthProvider {}
export const signInWithPopup = async()=>({user:{uid:"g1",email:"g@mail.ru"}});

export const IMGBB_KEY="x", UPLOAD_URL="";
