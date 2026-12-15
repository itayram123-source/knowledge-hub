/* =====================================================================
   מנוע חבילות הידע. משותף לכל החבילות; אין צורך לערוך כשמוסיפים חבילה.
   ניתוב:  #/                 ← רשימת החבילות
           #/<id>             ← דף החבילה
           #/<id>/cards/3     ← כרטיסייה 3 (או #/<id>/cards/<card-id>)
           #/<id>/drill | quiz | world
   ===================================================================== */
let REG = [], SITE = {};
const PK = {};
/* אייקונים (קו דק, צבע לפי הטקסט) במקום אימוג'ים – אחידים בכל מכשיר. חבילה יכולה להשתמש: KH.icon("calc") */
const ICONS = {
  flag:   `<path d="M5 21V4"/><path d="M5 4h12l-2.5 4 2.5 4H5"/>`,
  cards:  `<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>`,
  mic:    `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>`,
  quiz:   `<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>`,
  globe:  `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.5 15 0 18M12 3c-3 3-3.5 15 0 18"/>`,
  ruler:  `<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>`,
  clip:   `<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>`,
  lock:   `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  play:   `<path d="M7 4l13 8-13 8z" fill="currentColor"/>`,
  share:  `<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>`,
  back:   `<path d="M5 12h14M13 6l6 6-6 6"/>`,
  check:  `<path d="M5 12.5l4.5 4.5L19 7"/>`,
  x:      `<path d="M6 6l12 12M18 6L6 18"/>`,
  plane:  `<path d="M2 13l9-2 1.5-6.5a1.5 1.5 0 0 1 3 0V11l6 2v2l-6-1v4l2 2v1.5l-3.5-1-3.5 1V20l2-2v-4l-10 1z"/>`,
  calc:   `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>`,
  target: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  cal:    `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`,
  order:  `<path d="M4 6h10M4 12h10M4 18h10"/><path d="M19 5v14M16 16l3 3 3-3"/>`
};
const ic = k => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||""}</svg>`;
const KH = { register(p){ PK[p.id] = p; }, icon: ic };

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const pkgUrl = id => `packages/${id}/package.js`;
const baseUrl = () => location.href.split("#")[0];

/* ---------- state per package ---------- */
let P=null, ST=null, ci=0, D=null, Q=null;
const blank = () => ({seen:{}, drill:{}, best:null, oral:false, total:0});
function loadST(id){ try{ return Object.assign(blank(), JSON.parse(localStorage.getItem("kh:"+id)||"{}")); }catch(e){ return blank(); } }
function save(){ if(!P) return; try{ localStorage.setItem("kh:"+P.id, JSON.stringify(ST)); }catch(e){} }
function resetProgress(){ if(P && confirm("לאפס את ההתקדמות בחבילה הזו במכשיר הזה?")){ ST=blank(); ST.total=P.cards.length; save(); D=null; Q=null; route(); } }
const cardById = id => P.cards.find(c=>c.id===id);
/* נהלים לתרגול: כרטיסייה עם calls, או כרטיסייה עם drills:[{title,calls}] (כמה נהלים בכרטיסייה אחת) */
const procs = () => P.cards.flatMap(c => c.drills
  ? c.drills.map((d,k) => ({ id: c.id+"~"+k, title: d.title, section: c.section, group: c.group, calls: d.calls, card: c }))
  : (c.proc && c.calls && c.calls.length ? [c] : []));
const procById = id => procs().find(p => p.id===id);
const cardProcs = c => procs().filter(p => p===c || p.card===c);

/* ---------- helpers ---------- */
/* ---------- דיווח על טעות: חלון קטן באתר → טופס Google (הגדרה ב-registry.js → KH_SITE.report) ----------
   הטייס כותב רק "מה לא נכון". מיקום, חבילה, גרסה וקישור נשלחים לבד.
   בלי אינטרנט: הדיווח נשמר במכשיר ונשלח אוטומטית כשהחיבור חוזר. */
const strip = s => String(s).replace(/<[^>]*>/g,"");
const QKEY = "kh:reportQueue", NKEY = "kh:reporterName";
function reportCfg(){ const r = SITE.report; return r && r.formUrl && r.fields && r.fields.what ? r : null; }
function reportBtn(where){
  if(!reportCfg()) return "";
  return `<button type="button" class="report no-print" data-where="${esc(strip(where))}" onclick="openReport(this.dataset.where)">${ic("flag")} דווח על טעות</button>`;
}
function openReport(where){
  closeReport();
  let name=""; try{ name = localStorage.getItem(NKEY)||""; }catch(e){}
  const m = document.createElement("div"); m.id = "reportModal"; m.className = "modal no-print";
  m.innerHTML = `<form class="card modal-box" id="reportForm">
      <h2 style="margin-top:0">${ic("flag")} דיווח על טעות</h2>
      <div class="muted small" style="margin-bottom:8px">${P?esc(P.title)+" · ":""}${esc(where)}</div>
      <textarea id="rWhat" required rows="4" placeholder="מה לא נכון? (משפט אחד מספיק)"></textarea>
      ${name ? `<div class="muted small" id="rWho" style="margin:6px 0">מדווח: <b>${esc(name)}</b></div>` : ""}
      <input id="rName" ${name?'type="hidden"':'type="text"'} required placeholder="שם מלא (חובה – נשאל רק בפעם הראשונה)" value="${esc(name)}">
      <div class="pager" style="margin-bottom:0"><button type="button" class="btn ghost" onclick="closeReport()">ביטול</button><button class="btn acc" id="rSend">שלח</button></div>
    </form>`;
  m.addEventListener("click", e => { if(e.target===m) closeReport(); });
  document.body.appendChild(m);
  $("#reportForm").onsubmit = e => {
    e.preventDefault();
    const what = $("#rWhat").value.trim(); if(!what) return;
    const nm = $("#rName").value.trim(); if(!nm){ $("#rName").type="text"; $("#rName").focus(); return; }   // 14/12: דיווח שמי – השם נשמר במכשיר ונשאל רק פעם אחת
    try{ localStorage.setItem(NKEY, nm); }catch(e){}
    sendReport({ what, name:nm, where, pkg: P ? P.title : "דף הבית", ver: (P && P.meta && P.meta.version) || "", url: location.href });
    closeReport();
  };
  setTimeout(()=>$("#rWhat")?.focus(), 50);
}
/* דגל דיווח קבוע בפינת כל מסך – יודע לבד איפה הטייס נמצא (כרטיסייה, קריאה בנדב"ר, שאלה בבוחן) */
function whereNow(){
  if(!P) return "דף הבית";
  const tab = location.hash.split("/")[2] || "home";
  if(tab==="cards"){ const c = P.cards[ci]; return `כרטיסייה ${ci+1}: ${c ? strip(c.title) : ""}`; }
  if(tab==="drill") return D ? `נדב"ר: ${D.p.title} · קריאה ${Math.min(D.i+1, D.p.calls.length)}` : 'נדב"ר: רשימת הנהלים';
  if(tab==="quiz") return Q ? (Q.i < Q.items.length ? `בוחן: שאלה ${Q.i+1} – ${strip(Q.items[Q.i].q)}` : "בוחן: סיכום") : "בוחן: פתיחה";
  if(tab==="world") return "מהעולם";
  return "דף החבילה";
}
function mountReportFab(){
  if(!reportCfg() || $("#reportFab")) return;
  const b = document.createElement("button"); b.id = "reportFab"; b.type = "button"; b.className = "report-fab no-print";
  b.innerHTML = ic("flag") + " <span>דווח</span>"; b.setAttribute("aria-label", "דווח על טעות"); b.onclick = () => openReport(whereNow());
  document.body.appendChild(b);
}
function closeReport(){ const m=$("#reportModal"); if(m) m.remove(); }
const formPost = cfg => cfg.formUrl.split("?")[0].replace(/\/(viewform|formResponse).*$/,"") + "/formResponse";
function formResponseUrl(){ return formPost(reportCfg()); }
async function postReport(rep){
  const f = reportCfg().fields, body = new URLSearchParams();
  for(const k of ["what","name","where","pkg","ver","url"]) if(f[k] && rep[k]) body.append(f[k], rep[k]);
  await fetch(formResponseUrl(), { method:"POST", mode:"no-cors", body });   // Google לא מחזיר תשובה קריאה; שגיאת רשת = לא נשלח
}
function loadQueue(){ try{ return JSON.parse(localStorage.getItem(QKEY)||"[]"); }catch(e){ return []; } }
function saveQueue(q){ try{ localStorage.setItem(QKEY, JSON.stringify(q)); }catch(e){} }
async function sendReport(rep){
  if(navigator.onLine){ try{ await postReport(rep); toast("תודה! הדיווח נשלח"); return; }catch(e){} }
  const q = loadQueue(); q.push(rep); saveQueue(q);
  toast("אין חיבור – הדיווח נשמר וישלח לבד כשהאינטרנט יחזור");
}
async function flushReports(){
  if(!reportCfg() || !navigator.onLine) return;
  const q = loadQueue(); if(!q.length) return;
  const left = [];
  for(const rep of q){ try{ await postReport(rep); }catch(e){ left.push(rep); } }
  saveQueue(left);
  if(left.length < q.length) toast(`נשלחו ${q.length-left.length} דיווחים שנשמרו`);
}
window.addEventListener("online", flushReports);
document.addEventListener("keydown", e => { if(e.key==="Escape") closeReport(); });
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("on"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("on"),2200); }

/* ---------- נתוני למידה, אנונימיים (הגדרה ב-registry.js ← KH_SITE.stats; ראו תהליך/הקמת טופס נתונים.md) ----------
   נשלחים רק מזהים ומספרים – אף פעם לא טקסט של תוכן. "מכשיר" = מספר אקראי, בלי שם.
   כל עוד stats.formUrl ריק, או שהטייס כיבה את האיסוף במכשיר – לא נשלח כלום.
   הכל נכנס קודם לתור במכשיר, ונשלח כשיש אינטרנט (בלי אינטרנט – נשמר ונשלח אחר כך). פירוט השדות: stats-core.js */
const SQK = "kh:statsQueue", DEVK = "kh:dev", OFFK = "kh:noStats";
const VISIT = Math.random().toString(36).slice(2,10);
function statsCfg(){ const s = SITE.stats; return s && s.formUrl && s.fields && s.fields.data ? s : null; }
function statsOn(){ if(!statsCfg()) return false; try{ return !localStorage.getItem(OFFK); }catch(e){ return false; } }
function devId(){
  try{ let d = localStorage.getItem(DEVK); if(!d){ d = (Math.random().toString(36).slice(2,8) + Math.random().toString(36).slice(2,8)); localStorage.setItem(DEVK, d); } return d; }
  catch(e){ return "nostore"; }
}
const loadSQ = () => { try{ return JSON.parse(localStorage.getItem(SQK)||"[]"); }catch(e){ return []; } };
const saveSQ = q => { try{ localStorage.setItem(SQK, JSON.stringify(q.slice(-400))); }catch(e){} };
function statsBody(ev){
  const f = statsCfg().fields, b = new URLSearchParams();
  for(const k of ["type","pkg","ver","data","dev","visit"]) if(f[k] && ev[k]!=null) b.append(f[k], ev[k]);
  return b;
}
function track(type, data, pkg){
  if(!statsOn()) return;
  const p = pkg || P;
  const ev = { type, pkg: p ? p.id : "", ver: (p && p.meta && p.meta.version) || "", dev: devId(), visit: VISIT,
               data: JSON.stringify(Object.assign({ at: Date.now() }, data || {})) };
  const q = loadSQ(); q.push(ev); saveSQ(q);
  flushStats();
}
KH.track = (type, data) => track(type, data);   // לשימוש widgets בתוך חבילה (למשל משחק הארץ)
let flushing = false;
async function flushStats(){
  if(flushing || !statsCfg() || !navigator.onLine) return;
  flushing = true;
  try{
    for(;;){
      const q = loadSQ(); if(!q.length) break;
      const ev = q.shift(); saveSQ(q);
      try{ await fetch(formPost(statsCfg()), { method:"POST", mode:"no-cors", body: statsBody(ev), keepalive: true }); }
      catch(e){ saveSQ([ev].concat(loadSQ())); break; }   // שגיאת רשת – חוזר לתור
    }
  } finally { flushing = false; }
}
function beaconStats(){   // ביציאה מהדף: מה שנשאר בתור נשלח ב-sendBeacon
  if(!statsCfg() || !navigator.onLine || !navigator.sendBeacon) return;
  const left = loadSQ().filter(ev => !navigator.sendBeacon(formPost(statsCfg()), statsBody(ev)));
  saveSQ(left);
}
function toggleStats(){
  try{ if(localStorage.getItem(OFFK)) localStorage.removeItem(OFFK); else { localStorage.setItem(OFFK, "1"); localStorage.removeItem(SQK); } }catch(e){}
  toast(statsOn() ? "איסוף הנתונים הופעל במכשיר הזה" : "איסוף הנתונים כובה במכשיר הזה");
  route();
}
function statsNote(){
  if(!statsCfg()) return "";
  return `<div class="small muted no-print" style="margin-top:8px">${statsOn()
    ? `האתר שומר נתוני שימוש ותשובות בבוחן <b>בלי שם</b>, כדי לשפר את התוכן. <button class="linkbtn" onclick="toggleStats()">כיבוי במכשיר הזה</button>`
    : `איסוף הנתונים כבוי במכשיר הזה. <button class="linkbtn" onclick="toggleStats()">הפעלה</button>`}</div>`;
}

/* זמן בכרטיסיות: CS = { pkg, c: {cardId: [שניות, [סרגלים שנפתחו], להרחבה]}, last, cur: {id, t0} }
   נשלח כשיוצאים מהחבילה, כשהמסך נסגר/ננעל, או כשעוזבים את האתר. שורות מאותו ביקור מתאחדות בניתוח. */
let CS = null;
function csEntry(id){ return CS.c[id] || (CS.c[id] = [0, [], 0]); }
function csPause(){
  if(!CS || !CS.cur || !CS.cur.t0) return;
  const e = csEntry(CS.cur.id); e[0] = Math.min(300, e[0] + Math.round((Date.now() - CS.cur.t0) / 1000)); CS.cur.t0 = 0;
}
function csCard(){
  if(!statsOn() || !P) return;
  if(CS && CS.pkg !== P) csEnd();
  if(!CS) CS = { pkg: P, c: {}, last: 0, cur: null };
  csPause();
  const c = P.cards[ci]; csEntry(c.id);
  CS.cur = { id: c.id, t0: document.hidden ? 0 : Date.now() }; CS.last = Math.max(CS.last, ci);
}
function csOpened(kind, j){   // kind: "sec" (אינדקס הסרגל) או "more"
  if(!CS || !CS.cur) return;
  const e = csEntry(CS.cur.id);
  if(kind === "more") e[2] = 1; else if(!e[1].includes(j)) e[1].push(j);
}
function csEnd(){
  if(!CS) return;
  csPause();
  if(Object.keys(CS.c).length) track("cards", { c: CS.c, last: CS.last }, CS.pkg);
  CS = null;
}
function quizPartial(){   // בוחן שלא הסתיים: התשובות שכבר נענו נשלחות (done: 0). המשך הבוחן יישלח באותו מספר ניסיון.
  if(Q && Q.log && Q.log.length && Q.i < Q.items.length){ track("quiz", { a: Q.log, n: Q.n, done: 0 }); Q.log = []; }
}
function statsLeave(){ csEnd(); quizPartial(); flushStats(); beaconStats(); }
document.addEventListener("visibilitychange", () => {
  if(document.hidden) statsLeave();
  else if(P && (location.hash.split("/")[2] === "cards")) csCard();   // חזרה לאותה כרטיסייה – הזמן ממשיך
});
window.addEventListener("pagehide", statsLeave);
window.addEventListener("online", flushStats);
async function share(id){
  const meta = REG.find(r=>r.id===id) || {};
  const url = baseUrl() + "#/" + id, title = meta.title || SITE.title || "";
  if(navigator.share){ try{ await navigator.share({title, text:title, url}); return; }catch(e){ if(e && e.name==="AbortError") return; } }
  try{ await navigator.clipboard.writeText(url); toast("הקישור הועתק"); }
  catch(e){ prompt("העתק את הקישור:", url); }
}
function go(h){ if(location.hash===h) route(); else location.hash=h; }
function loadScript(src){ return new Promise((ok,bad)=>{ const s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=bad; document.head.appendChild(s); }); }

/* =====================================================================
   הצפנה: באתר המפורסם החבילות מוצפנות (data/*.enc, נוצרות ע"י build.sh).
   פורמט: OpenSSL "Salted__" + AES-256-CBC, מפתח מ-PBKDF2-SHA256.
   בתיקיית המקור (בלי data/) האתר עובד ישירות מהקבצים הגלויים.
   ===================================================================== */
const ITER = 200000, MARK = "/*KH1*/\n", PASS_KEY = "kh:pass";
let MODE = "plain", PASS = null, REGBUF = null;
const te = new TextEncoder(), td = new TextDecoder();
async function decryptBuf(buf, pass){
  const b = new Uint8Array(buf);
  if(td.decode(b.slice(0,8)) !== "Salted__") throw new Error("format");
  const base = await crypto.subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2", salt:b.slice(8,16), iterations:ITER, hash:"SHA-256"}, base, 384));
  const key = await crypto.subtle.importKey("raw", bits.slice(0,32), "AES-CBC", false, ["decrypt"]);
  const s = td.decode(await crypto.subtle.decrypt({name:"AES-CBC", iv:bits.slice(32,48)}, key, b.slice(16)));
  if(!s.startsWith(MARK)) throw new Error("password");
  return s.slice(MARK.length);
}
const runJS = code => (0, eval)(code);
async function encName(id){
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(id)));
  return "data/" + [...h].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,16) + ".enc";
}
async function pkgSrc(id){ return MODE==="enc" ? encName(id) : pkgUrl(id); }
async function loadPackage(id){
  if(MODE==="plain") return loadScript(pkgUrl(id));
  const r = await fetch(await encName(id), {cache:"no-cache"}); if(!r.ok) throw new Error("missing");   // no-cache: בודקים מול השרת שאין גרסה חדשה (אחרת אחרי החלפת סיסמה הדפדפן מגיש עד 10 דק' קובץ ישן)
  runJS(await decryptBuf(await r.arrayBuffer(), PASS));
}
async function unlock(pass, remember){
  try{
    runJS(await decryptBuf(REGBUF, pass));
    PASS = pass; REG = self.KH_REGISTRY || []; SITE = self.KH_SITE || {};
    try{ (remember ? localStorage : sessionStorage).setItem(PASS_KEY, pass); }catch(e){}
    return true;
  }catch(e){ return false; }
}
function lockSite(){ try{ localStorage.removeItem(PASS_KEY); sessionStorage.removeItem(PASS_KEY); }catch(e){} location.reload(); }
function renderLock(err){
  document.title = "חבילות ידע";
  $("#hdr").className = "hub";
  $("#hdr").innerHTML = `<h1>חבילות ידע</h1><div class="sub">הכניסה בסיסמה</div>`;
  $("#main").innerHTML = `<form class="card" id="lockForm" style="max-width:420px;margin:20px auto">
      <h2>${ic("lock")} כניסה</h2><p class="muted">הקלד את הסיסמה שקיבלת.</p>
      <input id="pw" type="password" autocomplete="current-password" required style="width:100%;font:inherit;padding:11px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink)">
      <label class="small" style="display:block;margin:10px 0"><input type="checkbox" id="rem" checked> לזכור במכשיר הזה</label>
      <div class="fb bad" id="pwErr">${err||""}</div>
      <button class="btn acc" id="pwBtn" style="width:100%;margin-top:6px">כניסה</button></form>`;
  $("#ftr").innerHTML = "";
  $("#lockForm").onsubmit = async e => {
    e.preventDefault(); const b=$("#pwBtn"); b.disabled=true; b.textContent="בודק...";
    if(await unlock($("#pw").value, $("#rem").checked)) start();
    else { b.disabled=false; b.textContent="כניסה"; $("#pwErr").textContent="סיסמה שגויה"; $("#pw").select(); }
  };
  setTimeout(()=>$("#pw")?.focus(), 50);
}

/* =====================================================================
   מסך מנהל: #/admin. הקוד שלו, כתובת הנתונים והמפתח נמצאים ב-data/admin.enc,
   מוצפנים בסיסמת מנהל נפרדת (build.sh). בלי הסיסמה אין לא קוד, לא כתובת ולא מפתח.
   בתיקיית המקור: admin/admin.js + admin/config.local.js (אם קיים; לא עולה לאתר).
   ===================================================================== */
const APASS_KEY = "kh:apass";
let ADMBUF = null;
async function openAdmin(){
  document.title = "מסך מנהל";
  $("#hdr").className = "hub";
  $("#hdr").innerHTML = `<div class="bar"><a class="back" href="#/" aria-label="כל החבילות">${ic("back")}</a><h1>מסך מנהל</h1></div>`;
  $("#ftr").innerHTML = "";
  if(!self.KH_ADMIN){
    if(MODE==="plain"){
      try{ await loadScript("admin/config.local.js"); }catch(e){}
      try{ await loadScript("admin/admin.js"); }catch(e){}
    } else {
      if(!ADMBUF){ try{ const r = await fetch("data/admin.enc", {cache:"no-cache"}); if(r.ok) ADMBUF = await r.arrayBuffer(); }catch(e){} }
      if(!ADMBUF){ $("#main").innerHTML = `<div class="empty">מסך המנהל לא זמין (צריך אינטרנט, או שהוא לא נבנה באתר הזה).<br><br><a class="btn" href="#/">לכל החבילות</a></div>`; return; }
      let saved = null; try{ saved = sessionStorage.getItem(APASS_KEY); }catch(e){}
      if(!(saved && await adminUnlock(saved))) return renderAdminLock();
    }
  }
  if(!self.KH_ADMIN){ $("#main").innerHTML = `<div class="empty">מסך המנהל לא נמצא.</div>`; return; }
  self.KH_ADMIN.open({ $, esc, ic, loadPackage, REG, SITE, PK, toast });
}
async function adminUnlock(pw){
  try{ runJS(await decryptBuf(ADMBUF, pw)); try{ sessionStorage.setItem(APASS_KEY, pw); }catch(e){} return !!self.KH_ADMIN; }
  catch(e){ try{ sessionStorage.removeItem(APASS_KEY); }catch(e2){} return false; }
}
function renderAdminLock(){
  $("#main").innerHTML = `<form class="card" id="admForm" style="max-width:420px;margin:20px auto">
      <h2>${ic("lock")} מסך מנהל</h2><p class="muted">הקלד את סיסמת המנהל. היא שונה מסיסמת האתר.</p>
      <input id="apw" type="password" autocomplete="off" required style="width:100%;font:inherit;padding:11px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink)">
      <div class="fb bad" id="apwErr"></div>
      <button class="btn acc" id="apwBtn" style="width:100%;margin-top:6px">כניסה</button></form>`;
  $("#admForm").onsubmit = async e => {
    e.preventDefault(); const b=$("#apwBtn"); b.disabled=true; b.textContent="בודק...";
    if(await adminUnlock($("#apw").value)) openAdmin();
    else { b.disabled=false; b.textContent="כניסה"; $("#apwErr").textContent="סיסמה שגויה"; $("#apw").select(); }
  };
  setTimeout(()=>$("#apw")?.focus(), 50);
}

/* =====================================================================
   ROUTER
   ===================================================================== */
async function route(){
  const parts = location.hash.replace(/^#\/?/,"").split("/").filter(Boolean);
  const id = parts[0], tab = parts[1] || "home", n = parts[2] || null;   // n = מספר כרטיסייה, או id שלה (#/heavy/cards/tkRun)
  $("#main").className = "";
  document.body.classList.toggle("in-admin", id==="admin");   // במסך המנהל אין כפתור ⚑
  if(!id || id==="admin" || (P && P.id!==id)){ csEnd(); quizPartial(); }   // יציאה מחבילה – שולחים את זמן הכרטיסיות
  else if(tab!=="cards") csPause();
  if(!id){ P=null; renderHub(); return; }
  if(id==="admin"){ P=null; openAdmin(); return; }
  if(!REG.find(r=>r.id===id)){ renderMissing(); return; }
  if(!PK[id]){ try{ await loadPackage(id); }catch(e){} }
  if(!PK[id]){ renderMissing(true); return; }
  if(!P || P.id!==id){ P=PK[id]; ST=loadST(id); ST.total=P.cards.length; save(); D=null; Q=null; ci=0; track("open"); }
  renderShell(tab);
  if(tab==="cards"){ if(n){ const k = /^\d+$/.test(n) ? +n-1 : P.cards.findIndex(c=>c.id===decodeURIComponent(n)); if(k>=0) ci=Math.min(k,P.cards.length-1); } renderCards(); if(n) scrollTo(0,0); }
  else if(tab==="drill"){ D ? renderDrill() : renderDrillList(); }
  else if(tab==="quiz"){ Q ? renderQuiz() : renderQuizHome(); }
  else if(tab==="world"){ renderWorld(); }
  else renderPkgHome();
  document.title = P.title;
}

/* =====================================================================
   HUB
   ===================================================================== */
/* ---------- דף הבית: 3 חלקים (טיסה · מורשת · ידיעת הארץ) ואריחי חבילות עם סמל ----------
   SITE.parts = [{id, title, icon, open}]  ·  כל חבילה ב-registry: part (ברירת מחדל "flight"), icon (ברירת מחדל = id).
   חלק סגור (open:false) מוצג באפור "בקרוב" ולא נפתח – חוץ מבתיקיית המקור (MODE plain), לצורך בדיקה. */
const HUB_ICONS = {
  formation: `<path d="M8 30l10-6M30 18l10-6"/><circle cx="20" cy="23" r="3.5"/><circle cx="42" cy="11" r="3.5"/><path d="M12 38l8-5 8 5M34 26l8-5 8 5" stroke-width="2.4"/>`,
  sling:     `<path d="M10 12h28M24 12v6"/><path d="M14 18h20l-3 7H17z"/><path d="M24 25v8"/><path d="M22 33h4l-2 3z"/><path d="M17 37l7-1 7 1"/><rect x="15" y="38" width="18" height="8" rx="1.5"/>`,
  sea:       `<circle cx="24" cy="20" r="11"/><circle cx="24" cy="20" r="5"/><path d="M16 12l4 4M32 12l-4 4M16 28l4-4M32 28l-4-4"/><path d="M6 38q4-3 8 0t8 0 8 0 8 0 8 0"/>`,
  rig:       `<path d="M8 26h32"/><path d="M12 26v16M36 26v16M12 34h24M12 42l24-8M36 42l-24-8"/><path d="M18 26v-6h16v6"/><path d="M23 20v-5M29 20v-5M23 17.5h6"/><path d="M4 46q4-3 8 0t8 0 8 0 8 0 8 0"/>`,
  hoza:      `<path d="M24 6l19 34H5z"/><path d="M24 18v11"/><circle cx="24" cy="34" r="1.6" fill="currentColor"/>`,
  weather:   `<path d="M14 30a8 8 0 0 1 1-16 11 11 0 0 1 21 3 6.5 6.5 0 0 1-1 13z"/><path d="M24 30l-4 8h6l-3 7"/>`,
  heavy:     `<path d="M3 42l14-22 8 11 6-8 14 19z"/><path d="M14 25l3-5 4 5"/><path d="M33 8h8v6h-8z"/><path d="M37 14v4"/>`,
  heritage:  `<path d="M24 44c-8 0-12-6-12-12 0-8 8-12 8-20 4 4 6 7 6 11 2-2 3-4 3-6 4 4 7 9 7 15 0 6-4 12-12 12z"/>`,
  fallen:    `<path d="M18 22h12v22H18z"/><path d="M24 22v-4"/><path d="M24 6c3 4 3 7 0 10-3-3-3-6 0-10z"/>`,
  land:      `<path d="M24 44s13-13 13-23a13 13 0 0 0-26 0c0 10 13 23 13 23z"/><circle cx="24" cy="21" r="5"/>`,
  flight:    `<path d="M6 16h36M24 16v5"/><path d="M14 21h20q6 0 6 6v3H16q-6 0-6-5z"/><path d="M40 26h6l2-4"/><path d="M16 36h22M20 30v6M34 30v6"/>`,
  map:       `<path d="M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5z"/><path d="M18 7v29M30 12v29"/>`
};
const hubIcon = (k, size = 40) => `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HUB_ICONS[k] || HUB_ICONS.flight}</svg>`;
const PARTS = () => (SITE.parts && SITE.parts.length) ? SITE.parts : [{ id: "flight", title: "טיסה", icon: "flight", open: true }];
let HUB_PART = null;
function renderHub(){
  document.title = SITE.title || "חבילות ידע";
  $("#hdr").className = "hub";
  $("#hdr").innerHTML = `<h1>${SITE.title||"חבילות ידע"}</h1><div class="sub">${SITE.subtitle||""}</div>`;
  const parts = PARTS(), canOpen = p => p.open || MODE === "plain";
  if(!HUB_PART){ try{ HUB_PART = localStorage.getItem("kh:part"); }catch(e){} }
  if(!parts.some(p => p.id === HUB_PART && canOpen(p))) HUB_PART = (parts.find(p => p.open) || parts[0]).id;
  const part = parts.find(p => p.id === HUB_PART);
  const list = REG.filter(r => (r.part || "flight") === part.id).sort((a,b)=>(b.featured?1:0)-(a.featured?1:0));
  $("#main").innerHTML = `
    <div class="parts">${parts.map(p => `<button class="part${p.id===part.id?" on":""}${p.open?"":" soon"}" data-part="${p.id}" type="button">
        ${hubIcon(p.icon, 26)}<span>${p.title}</span>${p.open?"":`<em>בקרוב</em>`}</button>`).join("")}</div>
    ${part.open ? "" : `<div class="warn" style="margin:10px 0">החלק הזה עוד בבנייה – מוצג כאן רק בתיקיית המקור.</div>`}
    ${list.length ? `<div class="tiles">${list.map(r => {
      const s = loadST(r.id), seen = Object.keys(s.seen).length, tot = s.total || 0, pct = tot ? Math.round(seen / tot * 100) : 0;
      const tag = r.draft ? `<span class="tag draft">טיוטה</span>` : r.eval ? `<span class="tag">אבלואציה</span>` : r.featured ? `<span class="tag star">השבוע</span>` : "";
      return `<a class="tile${r.featured?" featured":""}" href="#/${r.id}" title="${esc(r.description||"")}">
        ${tag}${(self.KH_VERSIONS||{})[r.id] ? `<span class="vtag">גרסה ${self.KH_VERSIONS[r.id]}</span>` : ""}<div class="ico">${hubIcon(r.icon || r.id)}</div><b>${r.title}</b>
        <div class="meter"><i style="width:${pct}%"></i></div><small>${r.kind==="game" ? "משחק" : tot ? (s.best!=null ? `בוחן ${s.best}%` : `${seen}/${tot} כרטיסיות`) : "חדש"}</small></a>`; }).join("")}</div>`
      : `<div class="empty">עדיין אין כאן חבילות.</div>`}`;
  $("#main").querySelectorAll(".part").forEach(b => b.onclick = () => {
    const p = parts.find(x => x.id === b.dataset.part);
    if(!canOpen(p)){ toast(`"${p.title}" – בקרוב`); return; }
    HUB_PART = p.id; try{ localStorage.setItem("kh:part", p.id); }catch(e){} renderHub();
  });
  $("#ftr").innerHTML = `<div>${SITE.footer||""}</div><div style="margin-top:8px">${reportBtn("דף הבית")}</div>${MODE==="enc"?`<div class="no-print" style="margin-top:8px"><button class="btn ghost small" onclick="lockSite()">${ic("lock")} נעילה (שכח את הסיסמה במכשיר)</button></div>`:""}${statsNote()}
    <div class="no-print" style="margin-top:10px"><a class="adminlink" href="#/admin">מסך מנהל</a></div>`;
}
function renderMissing(loadFailed){
  $("#hdr").className="hub";
  $("#hdr").innerHTML = `<div class="bar"><a class="back" href="#/" aria-label="כל החבילות">${ic("back")}</a><h1>${SITE.title||""}</h1></div>`;
  $("#main").innerHTML = `<div class="empty">${loadFailed?"לא הצלחנו לטעון את החבילה. אם אין חיבור, פתח אותה פעם אחת עם אינטרנט ונסה שוב.":"החבילה לא נמצאה."}<br><br><a class="btn" href="#/">לכל החבילות</a></div>`;
  $("#ftr").innerHTML="";
}

/* =====================================================================
   PACKAGE SHELL
   ===================================================================== */
function tabsFor(){
  const t=[["home","בית"],["cards",P.cardsTab||"כרטיסיות"]];   // cardsTab: שם אחר לטאב (למשל בחבילת משחק)
  if(procs().length) t.push(["drill",'נדב"ר']);
  if(P.quiz && P.quiz.length) t.push(["quiz","בוחן"]);
  if(P.videos && P.videos.length) t.push(["world","מהעולם"]);
  return t;
}
function renderShell(tab){
  $("#hdr").className="";
  $("#hdr").innerHTML = `<div class="bar"><a class="back" href="#/" aria-label="כל החבילות" title="כל החבילות">${ic("back")}</a>
    <h1>${P.title.replace(/^רענון יסודות:\s*/,"")}</h1><button class="share" onclick="share('${P.id}')" aria-label="שתף" title="שתף">${ic("share")}</button></div>
    <nav class="tabs">${tabsFor().map(([k,l])=>`<button data-t="${k}" class="${k===tab?"on":""}">${l}</button>`).join("")}</nav>`;
  document.querySelectorAll("#hdr nav button").forEach(b=>b.onclick=()=>{
    const t=b.dataset.t;
    if(t==="drill") D=null;
    if(t==="quiz" && Q && Q.i>=Q.items.length) Q=null;
    go(t==="cards" ? `#/${P.id}/cards/${ci+1}` : `#/${P.id}${t==="home"?"":"/"+t}`);
  });
  $("#main").innerHTML = `<section id="view"></section>`;
  $("#ftr").innerHTML = `<div>${P.disclaimer||SITE.footer||""}${P.meta&&P.meta.version?` · גרסה ${P.meta.version}`:""}</div>
    <div class="no-print" style="margin-top:8px"><button class="btn ghost small" onclick="resetProgress()">איפוס התקדמות</button> <button class="btn ghost small" onclick="printAll()">הדפסת כל הכרטיסיות</button>${MODE==="enc"?` <button class="btn ghost small" onclick="lockSite()">${ic("lock")} נעילה</button>`:""}</div>${statsNote()}`;
}
function printAll(){ $("#printAll").innerHTML = P.cards.map(cardHTML).join(""); $("#printAll").querySelectorAll("details").forEach(d=>d.open=true); window.print(); }

/* ---------- package home ---------- */
function renderPkgHome(){
  const seen=Object.keys(ST.seen).length, total=P.cards.length, drilled=Object.keys(ST.drill).length, pn=procs().length;
  const has = t => tabsFor().some(x=>x[0]===t);
  const chg = (P.meta && P.meta.changes) || [];   // meta.changes: [{d:"08/12", t:"מה עודכן", by:"בעקבות מה"}] – החדש ראשון
  $("#view").innerHTML=`<div class="card">${P.week?`<span class="chip">${P.week}</span>`:""}<h2>${P.title}</h2>${P.subtitle?`<div class="muted small">${P.subtitle}</div>`:""}
    ${chg.length?`<div class="changes"><b>עודכן בעקבותיכם</b>${chg.slice(0,2).map(x=>`<div>${esc(x.d||"")} · ${x.t}${x.by?` <span class="muted">(${x.by})</span>`:""}</div>`).join("")}</div>`:""}
    ${(REG.find(r=>r.id===P.id)||{}).eval?`<div class="warn" style="margin:8px 0">חבילה באבלואציה – כל טעות, ניסוח לא ברור או שאלה בעייתית: לחצו על הדגל ${ic("flag")} בפינת המסך, בכל מסך.</div>`:""}
    ${P.home ? (P.homeNote?`<p class="muted">${P.homeNote}</p>`:"") : `<p class="muted">כ-15 דקות: כרטיסיות${has("drill")?', תרגול נדב"ר':""}${has("quiz")?" ובוחן":""}. אחרי פתיחה ראשונה עובד גם בלי אינטרנט.</p>
    <div class="progress"><i style="width:${(seen/total*100).toFixed(0)}%"></i></div>
    <div class="small muted">כרטיסיות: ${seen}/${total}${pn?` · נהלים שתורגלו: ${drilled}/${pn}`:""}${ST.best!=null?` · בוחן: ${ST.best}%`:""}</div>`}
    <div class="home-grid">
      ${P.home ? P.home.map(b=>`<button onclick="openCard('${b.card}')"><b>${b.ico?ic(b.ico)+" ":""}${b.t}</b><span>${b.s||""}</span></button>`).join("")   /* home: [{t,s,card,ico}] – כפתורים משלה במקום "כרטיסיות" */
        : `<button onclick="go('#/${P.id}/cards/${ci+1}')"><b>${ic("cards")} כרטיסיות</b><span>${total} כרטיסיות</span></button>`}
      ${has("drill")?`<button onclick="D=null;go('#/${P.id}/drill')"><b>${ic("order")} תרגול נדב"ר</b><span>מסדרים את הקריאות לפי הסדר</span></button>`:""}
      ${has("quiz")?`<button onclick="go('#/${P.id}/quiz')"><b>${ic("quiz")} בוחן</b><span>${P.quiz.length} שאלות עם משוב</span></button>`:""}
      ${has("world")?`<button onclick="go('#/${P.id}/world')"><b>${ic("globe")} מהעולם</b><span>${P.videos.length} סרטונים נבחרים</span></button>`:""}
    </div>
    <div style="margin-top:12px">${reportBtn("דף החבילה")}</div></div>`;
}

/* =====================================================================
   CARDS
   ===================================================================== */
/* מי מדבר: ברירת מחדל מוביל/מובל; חבילה יכולה להגדיר speakers: {1:{short,name},2:{...}} */
function spk(w){ return (P && P.speakers && P.speakers[w]) || { short:String(w), name: w==1?"המוביל (1)":"המובל (2)" }; }
function callsHTML(calls){
  return `<div class="calls">${calls.map(c=>`<div class="call w${c.w}"><div class="who w${c.w}">${spk(c.w).short}</div><div class="bub">"${esc(c.t)}"${c.n?`<span class="note">(${esc(c.n)})</span>`:""}</div></div>`).join("")}</div>`;
}
/* תקן: [[ערך]] בכל טקסט = הדגשת תקן (אותו צבע ופונט בכל החבילות). */
const sx = s => String(s==null?"":s).replace(/\[\[(.+?)\]\]/g, (m,v) => `<span class="std">${typeof iso==="function"?iso(v):v}</span>`);
/* בלוק תקן: std: [["שם","ערך"], ...] */
function stdHTML(rows, t){ return `<div class="stdbox"><div class="stdlbl">${ic("ruler")} ${t || "תקן"}</div>${rows.map(r=>r.length===1 ? `<div class="stdsub">${sx(r[0])}</div>` : `<div class="stdrow"><span>${sx(r[0])}</span><b>${sx(r[1])}</b></div>`).join("")}</div>`; }   // שורה עם תא אחד = כותרת משנה
/* רצף שלבים מצויר: steps: [{d:"שם תרשים", t:"כיתוב"}, ...] */
function stepsHTML(steps, dg){ return `<div class="steps">${steps.map((s,i)=>`<figure class="step"><div class="stepn">${i+1}</div>${dg[s.d]?dg[s.d]():""}<figcaption>${sx(s.t)}</figcaption></figure>`).join("")}</div>`; }
function tableHTML(t){ return `<table class="cmp"><thead><tr>${t.head.map(x=>`<th>${sx(x)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map((x,i)=>i?`<td>${sx(x)}</td>`:`<th>${sx(x)}</th>`).join("")}</tr>`).join("")}</tbody></table>`; }
/* להרחבה (נפתח בלחיצה): more: [{t:"כותרת", note, img:"מפתח ב-P.assets", table:{head,rows}, href, hrefT}]
   תמונות נשמרות בתוך package.js (P.assets, data URI) – כך הן מוצפנות יחד עם החבילה. */
function moreHTML(m){
  const img = m.img && P.assets && P.assets[m.img];
  return `<details class="more"><summary>${ic("clip")} להרחבה: ${esc(m.t)}</summary>${m.note?`<p class="small muted">${sx(m.note)}</p>`:""}` +
    (img?`<div class="zoomwrap"><img src="${img}" alt="${esc(m.t)}" loading="lazy" onclick="this.classList.toggle('big')"></div><p class="small muted">לחיצה על התמונה – הגדלה / הקטנה</p>`:"") +
    (m.table?tableHTML(m.table):"") +
    (m.href?`<p><a href="${m.href}" target="_blank" rel="noopener">${esc(m.hrefT||"קישור חיצוני")} ${ic("share")}</a></p>`:"") + `</details>`;
}
/* כל חלק בכרטיסייה = סרגל נפתח (אחד פתוח בכל פעם), כדי שהכרטיסייה תיכנס במסך אחד של הטלפון.
   פתוח מראש: התקן (או החלק הראשון) – רק אם הכרטיסייה עדיין נכנסת במסך (ראו fitCard). כרטיסייה עם חלק אחד – בלי סרגל. */
function cardHTML(c){
  const dg = P.diagrams || {};
  const back = c.backTo && P.cards.find(x=>x.id===c.backTo);   // backTo: id של כרטיסייה כללית – כפתור חזרה אליה
  let h=`<article class="card"><span class="chip">${c.section}${c.tag?" · "+c.tag:""}</span>${back?`<a class="btn ghost small no-print" style="float:left" href="#/${P.id}/cards/${back.id}">→ ${esc(back.title.split(":")[0])}</a>`:""}<h2>${c.title}</h2>${c.oneLine?`<div class="oneline">${sx(c.oneLine)}</div>`:""}`;
  if(c.verify) h+=`<div class="warn">לאימות מול החוברת: ${c.verify}</div>`;
  const S = [];   // [כותרת הסרגל, תוכן]
  if(c.std) S.push([`${ic("ruler")} ${c.stdTitle || "תקן"}`, stdHTML(c.std, c.stdTitle)]);
  if(c.diagram && dg[c.diagram]) S.push(["תרשים", `<figure>${dg[c.diagram]()}<figcaption>תרשים עקרוני, לא בקנה מידה</figcaption></figure>`]);
  if(c.steps) S.push(["שלבים", stepsHTML(c.steps, dg)]);
  if(c.image) S.push(["תמונה", `<figure><img src="packages/${P.id}/${c.image}" alt="" style="max-width:100%;border-radius:8px"></figure>`]);
  if(c.points) S.push([c.pointsTitle||"דגשים", `<ul>${c.points.map(p=>`<li>${sx(p)}</li>`).join("")}</ul>`]);
  if(c.table) S.push([c.tableTitle || "טבלה", tableHTML(c.table)]);
  if(c.cond) S.push(["תנאי סף", `<div class="cond">${c.cond.map(x=>`<span>${sx(x)}</span>`).join("")}</div>`]);
  if(c.calls && !c.hideCalls) S.push(['נדב"ר', callsHTML(c.calls)]);
  if(c.extra) S.push([c.extraTitle||"הערה", `<div class="oneline">${c.extra}</div>`]);
  if(c.widget && P.widgets && P.widgets[c.widget]) S.push([c.widgetTitle||"כלי תרגול", `<div class="widget" id="w-${c.widget}">${P.widgets[c.widget].html()}</div>`]);   // כלי אינטראקטיבי בכרטיסייה (למשל מחשבון)
  h += S.length===1 ? S[0][1] : S.map(([t,b])=>`<details class="sec"><summary>${t}</summary><div class="secb">${b}</div></details>`).join("");
  if(c.more) h+=c.more.map(moreHTML).join("");
  return h+`</article>`;
}
function setCard(i){ ci=i; history.replaceState(null,"",`#/${P.id}/cards/${ci+1}`); renderCards(); scrollTo(0,0); }
function renderCards(){
  const c = P.cards[ci], N = P.cards.length;
  ST.seen[c.id]=1; save(); csCard();
  const secs = P.sections || [...new Set(P.cards.map(x=>x.section))];
  const last = ci===N-1, cps = cardProcs(c);
  $("#view").innerHTML = `
    <div class="cnav no-print"><button class="btn ghost" id="prev" ${ci===0?"disabled":""} aria-label="הקודם">→</button>
      <select class="jump" id="jump">${secs.map(s=>`<optgroup label="${s}">${P.cards.map((x,i)=>x.section===s?`<option value="${i}" ${i===ci?"selected":""}>${i+1}/${N} · ${ST.seen[x.id]&&i!==ci?"✓ ":""}${x.title}</option>`:"").join("")}</optgroup>`).join("")}</select>
      <button class="btn${last?" acc":""}" id="next" aria-label="הבא">${last?(P.quiz&&P.quiz.length?"לבוחן":"סיום"):"←"}</button></div>
    <div class="progress thin"><i style="width:${((ci+1)/N*100).toFixed(0)}%"></i></div>
    <div id="cardBox">${cardHTML(c)}</div>
    ${cps.length?`<div class="cdrills no-print">${cps.map(p=>`<button class="btn acc" onclick="startDrill('${p.id}')">${ic("order")} ${p===c?"תרגל את הנדב\"ר":"תרגול: "+p.title}</button>`).join("")}</div>`:""}`;
  fitCard();
  $("#jump").onchange = e => setCard(+e.target.value);
  if(c.widget && P.widgets && P.widgets[c.widget] && P.widgets[c.widget].mount) P.widgets[c.widget].mount($("#w-"+c.widget));
  $("#prev").onclick = () => { if(ci>0) setCard(ci-1); };
  $("#next").onclick = () => { if(ci<N-1) setCard(ci+1); else go(P.quiz&&P.quiz.length?`#/${P.id}/quiz`:`#/${P.id}`); };
  const box=$("#cardBox"); let sx=null,sy=null;   // swipe (RTL: swipe left = next)
  box.addEventListener("touchstart",e=>{ if(e.target.closest(".zoomwrap,.widget")){ sx=null; return; } sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
  box.addEventListener("touchend",e=>{ if(sx===null)return; const dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; sx=null;
    if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.5){ if(dx<0 && ci<N-1) setCard(ci+1); else if(dx>0 && ci>0) setCard(ci-1); } },{passive:true});
}
/* סרגלים נפתחים: אחד פתוח בכל פעם; התקן (או החלק הראשון) פתוח מראש רק אם הכרטיסייה נכנסת במסך */
function fitCard(){
  const box = $("#cardBox"), ds = [...box.querySelectorAll("article > details")];
  const secs = ds.filter(d => d.classList.contains("sec"));
  box.querySelectorAll("details.more").forEach(d => d.addEventListener("toggle", () => { if(d.open) csOpened("more"); }));
  ds.forEach(d => d.addEventListener("toggle", () => {
    if(d.open && d.classList.contains("sec")) csOpened("sec", secs.indexOf(d));   // נתוני למידה: איזה סרגל נפתח
    if(d.dataset.auto){ delete d.dataset.auto; return; }   // הפתיחה האוטומטית – בלי גלילה
    if(!d.open) return;
    ds.forEach(o => { if(o!==d) o.open=false; });
    const r = d.getBoundingClientRect(), top = $("#hdr").offsetHeight;
    if(r.top < top || r.top > innerHeight*0.55) scrollBy({top: r.top - top - 8, behavior:"smooth"});
  }));
  const first = box.querySelector("details.sec");
  if(!first) return;
  first.dataset.auto = 1; first.open = true;
  if(box.getBoundingClientRect().bottom + scrollY > innerHeight + 2) first.open = false;
}
function openCard(id){ ci = Math.max(0,P.cards.findIndex(c=>c.id===id)); go(`#/${P.id}/cards/${ci+1}`); scrollTo(0,0); }
document.addEventListener("keydown",e=>{ if(!P || !$("#cardBox") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if(e.key==="ArrowLeft") $("#next")?.click(); if(e.key==="ArrowRight") $("#prev")?.click(); });

/* =====================================================================
   DRILL – radio call practice
   ===================================================================== */
function renderDrillList(){
  $("#view").innerHTML = `
    <div class="card"><h2>תרגול נדב"ר</h2>
    <p class="muted">מסדרים את קריאות הנוהל לפי הסדר, מלמעלה למטה: מקישים על הקריאה הבאה.</p>
    <label class="small"><input type="checkbox" id="oral" ${ST.oral?"checked":""}> מצב בעל-פה (קודם אומרים את כל הנוהל בקול, אחר כך מסדרים)</label></div>
    <div class="list" style="margin-top:12px">${procs().map(p=>`<div class="card proc"><div><b>${p.title}</b><div class="muted small">${p.calls.length} קריאות · ${p.section}</div></div><div>${ST.drill[p.id]!=null?`<span class="done">${ic("check")} ${ST.drill[p.id]}/${p.calls.length} </span>`:""}<button class="btn" onclick="startDrill('${p.id}')">התחל</button></div></div>`).join("")}</div>`;
  $("#oral").onchange = e => { ST.oral=e.target.checked; save(); };
}
/* D = { p, i: כמה קריאות כבר סודרו, ok: קריאות שסודרו בניסיון הראשון, miss: טעויות בקריאה הנוכחית, pool: סדר הערבוב של מה שנשאר } */
function startDrill(id){
  const p = procById(id);
  D={p, i:0, ok:0, miss:0, pool:shuffle(p.calls.map((_,k)=>k)), revealed:!ST.oral, m:[], t0:Date.now()};
  if(!location.hash.endsWith("/drill")) go(`#/${P.id}/drill`); else renderDrill();
  scrollTo(0,0);
}
const sameCall = (a,b) => a.t===b.t && a.w===b.w;
function renderDrill(){
  const {p,i}=D, N=p.calls.length;
  if(i>=N){
    ST.drill[p.id]=Math.max(ST.drill[p.id]||0,D.ok); save();
    if(!D.sent){ D.sent=1; track("drill", { p:p.id, n:N, ok:D.ok, m:D.m, s:Math.min(1800, Math.round((Date.now()-D.t0)/1000)) }); }
    $("#view").innerHTML=`<div class="card"><span class="chip">תרגול נדב"ר</span><h2>${p.title}: סיום</h2>
      <div class="score">${D.ok}/${N}</div><p class="muted small" style="text-align:center;margin-top:0">קריאות שסודרו נכון בניסיון הראשון</p>${callsHTML(p.calls)}
      <div class="pager"><button class="btn ghost" onclick="D=null;renderDrillList()">→ לרשימה</button><button class="btn" onclick="startDrill('${p.id}')">שוב</button></div></div>`;
    return;
  }
  const cur=p.calls[i];
  $("#view").innerHTML = `<div class="card drill"><span class="chip">תרגול נדב"ר · ${p.section}</span><h2>${p.title}</h2>
    <div class="progress"><i style="width:${(i/N*100).toFixed(0)}%"></i></div>
    ${i?callsHTML(p.calls.slice(0,i)):""}
    <div class="slot">${i+1}. ${i?"מה הקריאה הבאה?":"מה פותח את הנוהל?"}</div>
    ${D.revealed?`<div class="pool" id="pool">${D.pool.map(k=>{ const c=p.calls[k]; return `<button class="opt call w${c.w}${D.miss>=2&&sameCall(c,cur)?" hint":""}" data-k="${k}"><span class="who w${c.w}">${spk(c.w).short}</span><span>"${esc(c.t)}"</span></button>`; }).join("")}</div><div class="fb" id="fb"></div>`
      :`<div class="pager"><span class="muted small">אמור בקול את כל הנוהל...</span><button class="btn acc" id="reveal">סדר את הקריאות</button></div>`}
    <div class="pager"><button class="btn ghost" onclick="D=null;renderDrillList()">→ לרשימה</button><span class="muted small">${i}/${N}</span></div></div>`;
  if(!D.revealed){ $("#reveal").onclick=()=>{D.revealed=true;renderDrill();}; return; }
  document.querySelectorAll("#pool .opt").forEach(b=>b.onclick=()=>{
    const k=+b.dataset.k;
    if(sameCall(p.calls[k],cur)){
      if(!D.miss) D.ok++;
      D.pool.splice(D.pool.indexOf(k),1); D.i++; D.miss=0; renderDrill();
      const pool=$("#pool"); if(pool){ const r=pool.getBoundingClientRect(), top=$("#hdr").offsetHeight; if(r.top>innerHeight*0.6 || r.top<top) scrollBy({top:r.top-innerHeight*0.45}); }
    } else {
      D.miss++; if(D.miss===1) D.m.push([i, k]); b.classList.remove("bad"); void b.offsetWidth; b.classList.add("bad");
      const fb=$("#fb"); fb.className="fb bad";
      fb.innerHTML = D.miss>=2 ? `הקריאה הנכונה מסומנת. אומר אותה: ${spk(cur.w).name}` : `לא זו. רמז: ${spk(cur.w).name} מדבר עכשיו`;
      if(D.miss>=2) document.querySelectorAll("#pool .opt").forEach(x=>{ if(sameCall(p.calls[+x.dataset.k],cur)) x.classList.add("hint"); });
    }
  });
}

/* =====================================================================
   QUIZ
   ===================================================================== */
function startQuiz(){
  quizPartial();
  let n = 1; try{ n = +(localStorage.getItem("kh:qn:"+P.id)||0) + 1; localStorage.setItem("kh:qn:"+P.id, n); }catch(e){}   // מספר הניסיון במכשיר (לנתוני "שיפור בין ניסיונות")
  Q={items:shuffle(P.quiz).map(q=>({...q, order:shuffle(q.o.map((t,k)=>({t,k})))})), i:0, ok:0, wrong:[], log:[], n, u:{}};
  renderQuiz();
}
function renderQuizHome(){
  $("#view").innerHTML=`<div class="card"><h2>בוחן עצמי</h2><p class="muted">${P.quiz.length} שאלות, משוב מיידי.</p>
    ${ST.best!=null?`<p>הציון הטוב שלך עד עכשיו: <b>${ST.best}%</b></p>`:""}
    <button class="btn acc" onclick="startQuiz()">התחל בוחן</button><div style="margin-top:12px">${reportBtn("בוחן: פתיחה")}</div></div>`;
}
function renderQuiz(){
  if(Q.i>=Q.items.length){
    const pct=Math.round(Q.ok/Q.items.length*100); ST.best=Math.max(ST.best||0,pct); save();
    if(!Q.sent){ Q.sent=1; if(Q.log.length) track("quiz", { a:Q.log, n:Q.n, done:1 }); Q.log=[]; }
    const revisit=[...new Set(Q.wrong.map(w=>w.c).filter(Boolean))];
    $("#view").innerHTML=`<div class="card"><h2>סיכום</h2><div class="score">${pct}%</div><p class="muted" style="text-align:center">${Q.ok} מתוך ${Q.items.length}</p>
      ${revisit.length?`<h3>כדאי לחזור על:</h3><div class="list">${revisit.map(id=>`<button class="opt" onclick="openCard('${id}')">${cardById(id).title} ←</button>`).join("")}</div>`:`<p style="text-align:center">${ic("plane")} מוכן לטיסה</p>`}
      <div class="pager"><span>${reportBtn("בוחן: סיכום")}</span><button class="btn" onclick="startQuiz()">בוחן חוזר</button></div></div>`;
    return;
  }
  const q=Q.items[Q.i];
  $("#view").innerHTML=`<div class="card"><span class="chip">שאלה ${Q.i+1} / ${Q.items.length}</span>
    <div class="progress" style="margin-top:8px"><i style="width:${(Q.i/Q.items.length*100).toFixed(0)}%"></i></div>
    <h2 style="font-size:1.15rem">${q.q}</h2>
    <div class="opts">${q.order.map(o=>`<button class="opt" data-k="${o.k}">${o.t}</button>`).join("")}</div>
    <div class="fb" id="qfb"></div>
    <div class="pager"><button class="btn ghost" id="qcard" style="visibility:hidden">לכרטיסייה</button><button class="btn" id="qn" style="visibility:hidden">הבא ←</button></div>${statsOn()?`<button type="button" class="report" id="qu">לא הבנתי את השאלה</button> `:""}${reportBtn(`בוחן, שאלה ${Q.i+1}: ${q.q}`)}</div>`;
  const id = KHCORE.qid(q), t0 = Date.now();
  if($("#qu")) $("#qu").onclick = () => {   // "לא הבנתי": לחיצה אחת, בלי לכתוב. נשלח יחד עם התשובה.
    Q.u[id]=1; const e = Q.log.find(x=>x[0]===id); if(e) e[3]=1;
    $("#qu").disabled=true; $("#qu").textContent="✓ סומן. תודה"; };
  document.querySelectorAll("#view .opt").forEach(b=>b.onclick=()=>{
    const right = +b.dataset.k===q.a;
    document.querySelectorAll("#view .opt").forEach(x=>{x.disabled=true; if(+x.dataset.k===q.a) x.classList.add("ok");});
    if(right) Q.ok++; else { b.classList.add("bad"); Q.wrong.push(q); }
    if(Q.log && !Q.log.some(x=>x[0]===id)) Q.log.push([id, +b.dataset.k, Math.min(600, Math.round((Date.now()-t0)/1000)), Q.u[id]?1:0]);
    const fb=$("#qfb"); fb.className="fb "+(right?"ok":"bad"); fb.innerHTML = right?ic("check")+" נכון":"לא נכון. התשובה הנכונה מסומנת בירוק.";
    $("#qn").style.visibility="visible"; $("#qn").onclick=()=>{Q.i++;renderQuiz();scrollTo(0,0);};
    if(q.c && cardById(q.c)){ $("#qcard").style.visibility="visible"; $("#qcard").textContent="לכרטיסייה: "+cardById(q.c).title; $("#qcard").onclick=()=>openCard(q.c); }
  });
}

/* =====================================================================
   WORLD – videos
   ===================================================================== */
function renderWorld(){
  $("#view").innerHTML=`<div class="banner">${P.videos.length} סרטונים שממחישים נקודות מהחבילה. אלה לא תורת הטייסת. צריך אינטרנט כדי לצפות.</div>
    <div class="list">${P.videos.map((v,i)=>`<div class="src"><span class="chip">${i+1}</span><h4 dir="ltr" style="margin-top:6px;text-align:right">${v.t}</h4><div class="meta">${v.by||""}${v.d?`<span class="vdate">${ic("cal")} פורסם ${v.d}</span>`:""}</div>
      ${v.look?`<div class="cmpnote">${v.look}</div>`:""}
      <div class="pager" style="margin-bottom:0;flex-wrap:wrap"><a class="btn acc" href="${v.u}" target="_blank" rel="noopener noreferrer">${ic("play")} צפייה ביוטיוב</a><span>${reportBtn(`סרטון ${i+1}: ${v.t}`)} ${(v.links||[]).filter(cardById).map(id=>`<button class="btn ghost small" onclick="openCard('${id}')">${cardById(id).title}</button>`).join(" ")}</span></div></div>`).join("")}</div>`;
}

/* =====================================================================
   OFFLINE: service worker + pre-caching every package in the registry
   ===================================================================== */
function onlineState(){ document.body.classList.toggle("is-offline", !navigator.onLine); }
window.addEventListener("online", onlineState); window.addEventListener("offline", onlineState);
function precacheAll(){
  if(!("serviceWorker" in navigator) || !location.protocol.startsWith("http")) return;
  navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).then(async()=>{
    if(!navigator.onLine || !self.caches) return;
    const urls = await Promise.all(REG.map(r=>pkgSrc(r.id)));
    const c = await caches.open("kh-cache");
    await Promise.all(urls.map(u=>c.add(u).catch(()=>{})));
  }).catch(()=>{});
}

/* ---------- startup ---------- */
let started = false;
function start(){
  if(!started){ started = true; window.addEventListener("hashchange", route); precacheAll(); flushReports(); flushStats(); mountReportFab(); }
  route();
}
async function boot(){
  onlineState();
  let r = null;
  try{ r = await fetch("data/registry.enc", {cache:"no-cache"}); }catch(e){}
  if(r && r.ok && self.crypto && crypto.subtle){
    MODE = "enc"; REGBUF = await r.arrayBuffer();
    let saved = null; try{ saved = localStorage.getItem(PASS_KEY) || sessionStorage.getItem(PASS_KEY); }catch(e){}
    if(saved && await unlock(saved, !!localStorage.getItem(PASS_KEY))) return start();
    if(saved){ try{ localStorage.removeItem(PASS_KEY); sessionStorage.removeItem(PASS_KEY); }catch(e){} return renderLock("הסיסמה התעדכנה – הקלד את הסיסמה החדשה שקיבלת."); }
    return renderLock();
  }
  try{ await loadScript("packages/registry.js"); }catch(e){}
  REG = self.KH_REGISTRY || []; SITE = self.KH_SITE || {};
  start();
}
boot();
