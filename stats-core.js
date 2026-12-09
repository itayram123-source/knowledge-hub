/* =====================================================================
   stats-core.js – חישוב נתוני הלמידה. משותף לאתר (מזהי שאלות) ולמסך המנהל (כל החישובים).
   פונקציות טהורות בלבד, בלי DOM. אין כאן שום סוד – הקובץ ציבורי.

   שורת נתונים (כפי שמגיעה מהגיליון דרך ה-Web App):
     { t: זמן (ms), type, pkg, ver, dev: מכשיר אקראי, visit: ביקור אקראי, data: {...} }
   סוגים:
     open   {}                                        כניסה לחבילה
     cards  { c: {cardId: [שניות, [סרגלים שנפתחו], להרחבה 0/1]}, last: אינדקס הכרטיסייה הרחוקה }
     quiz   { a: [[qid, תשובה (אינדקס ב-q.o המקורי), שניות, לא-הבנתי 0/1], …], n: מספר ניסיון במכשיר, done: 0/1 }
     drill  { p: procId, n: קריאות, ok: נכונות בניסיון ראשון, m: [[מיקום, הקריאה שנבחרה בטעות]], s: שניות }
     game   { r: [[placeId, גזרה נכונה 0/1, ק"מ], …], s: שניות }
   ===================================================================== */
(function (G) {
const txt = s => String(s == null ? "" : s).replace(/\[\[(.+?)\]\]/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const hash4 = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36).slice(-4); };
/* מזהה שאלה: <כרטיסייה>.<hash של הנוסח>. שינוי נוסח = שאלה חדשה (הסטטיסטיקה מתחילה מאפס) */
const qid = q => (q.c || "q") + "." + hash4(txt(q.q));
/* נהלי נדב"ר – בדיוק כמו procs() ב-app.js */
const procs = P => P.cards.flatMap(c => c.drills
  ? c.drills.map((d, k) => ({ id: c.id + "~" + k, title: d.title, calls: d.calls, card: c }))
  : (c.proc && c.calls && c.calls.length ? [{ id: c.id, title: c.title, calls: c.calls, card: c }] : []));
/* שמות הסרגלים בכרטיסייה – באותו סדר כמו cardHTML ב-app.js */
const cardSections = c => {
  const S = [];
  if (c.std) S.push("תקן"); if (c.diagram) S.push("תרשים"); if (c.steps) S.push("שלבים"); if (c.image) S.push("תמונה");
  if (c.points) S.push(txt(c.pointsTitle) || "דגשים"); if (c.table) S.push("טבלה"); if (c.cond) S.push("תנאי סף");
  if (c.calls && !c.hideCalls) S.push('נדב"ר'); if (c.extra) S.push(txt(c.extraTitle) || "הערה"); if (c.widget) S.push(txt(c.widgetTitle) || "כלי תרגול");
  return S;
};
const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const MIN_N = 5;   // שאלה עם פחות טייסים מזה: "מעט נתונים", לא נכנסת לדירוג

/* כמה שורות cards מאותו ביקור ואותה חבילה (למשל אחרי שהטלפון ננעל וחזר) = צפייה אחת */
function mergeCards(rows) {
  const m = {};
  rows.forEach(r => {
    const k = r.visit + "|" + r.pkg;
    const x = m[k] = m[k] || { ...r, data: { c: {}, last: 0 } };
    x.data.last = Math.max(x.data.last, r.data.last || 0);
    Object.entries(r.data.c || {}).forEach(([id, v]) => {
      const e = x.data.c[id] = x.data.c[id] || [0, [], 0];
      e[0] = Math.min(600, e[0] + (+v[0] || 0)); (v[1] || []).forEach(j => { if (!e[1].includes(j)) e[1].push(j); }); e[2] = e[2] || v[2] || 0;
    });
  });
  return Object.values(m);
}
/* בוחן שנשלח בכמה חלקים (יציאה באמצע וחזרה) = ניסיון אחד: לפי מכשיר + חבילה + מספר ניסיון */
function mergeQuiz(rows) {
  const m = {};
  rows.forEach(r => {
    const k = r.dev + "|" + r.pkg + "|" + (r.data.n || 1);
    const x = m[k] = m[k] || { ...r, data: { a: [], n: r.data.n || 1 } };
    const seen = new Set(x.data.a.map(a => a[0]));
    (r.data.a || []).forEach(a => { if (!seen.has(a[0])) x.data.a.push(a); else if (a[3]) { const e = x.data.a.find(b => b[0] === a[0]); e[3] = 1; } });
    x.t = Math.min(x.t, r.t);
  });
  return Object.values(m);
}

/* opt: { from, to, pkg, places: {sectorKey: [[שם, lat, lon, id], …]}, sectors: {key: שם}, reports: [...] } */
function aggregate(allRows, PKGS, opt) {
  opt = opt || {};
  const byId = Object.fromEntries(PKGS.map(P => [P.id, P]));
  let rows = allRows.filter(r => r && byId[r.pkg] && r.data && (!opt.from || r.t >= opt.from) && (!opt.to || r.t <= opt.to) && (!opt.pkg || r.pkg === opt.pkg));
  const cardsRows = mergeCards(rows.filter(r => r.type === "cards"));
  const quizRows = mergeQuiz(rows.filter(r => r.type === "quiz"));
  const R = { rows: rows.length };
  const secOf = r => r.type === "cards" ? Object.values(r.data.c).reduce((x, v) => x + (+v[0] || 0), 0)
    : r.type === "quiz" ? r.data.a.reduce((x, v) => x + (+v[2] || 0), 0)
    : (r.type === "drill" || r.type === "game") ? (+r.data.s || 0) : 0;
  const timed = cardsRows.concat(quizRows, rows.filter(r => r.type === "drill" || r.type === "game"));

  /* ---------- שימוש ---------- */
  const devs = new Set(rows.map(r => r.dev)), visits = new Set(rows.map(r => r.visit));
  const day = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const perDay = {};
  rows.forEach(r => { const k = day(r.t); const x = perDay[k] = perDay[k] || { visits: new Set(), devs: new Set() }; x.visits.add(r.visit); x.devs.add(r.dev); });
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0)), seenVisit = new Set();
  rows.slice().sort((a, b) => a.t - b.t).forEach(r => { if (seenVisit.has(r.visit)) return; seenVisit.add(r.visit); const d = new Date(r.t); heat[d.getDay()][d.getHours()]++; });
  const devVisits = {}; rows.forEach(r => { (devVisits[r.dev] = devVisits[r.dev] || new Set()).add(r.visit); });
  const perDevAll = {}; timed.forEach(r => { perDevAll[r.dev] = (perDevAll[r.dev] || 0) + secOf(r); });
  const minsAll = Object.values(perDevAll).map(s => s / 60);
  R.usage = {
    devices: devs.size, visits: visits.size,
    returning: Object.values(devVisits).filter(s => s.size > 1).length,
    minsMean: mean(minsAll), minsMedian: median(minsAll),
    perDay: Object.entries(perDay).map(([k, v]) => ({ t: +k, visits: v.visits.size, devices: v.devs.size })).sort((a, b) => a.t - b.t),
    heat,
    pkgs: PKGS.map(P => {
      const rs = rows.filter(r => r.pkg === P.id), d = t => new Set(rs.filter(r => r.type === t).map(r => r.dev));
      const done = new Set(cardsRows.filter(r => r.pkg === P.id && r.data.last >= P.cards.length - 1).map(r => r.dev));
      const opened = new Set(rs.map(r => r.dev));   // כל פעולה בחבילה = פתח אותה
      return { id: P.id, title: P.title, opened: opened.size, cardsDone: done.size, drill: d("drill").size, quiz: d("quiz").size, game: d("game").size, nCards: P.cards.length, hasQuiz: !!(P.quiz && P.quiz.length), hasDrill: procs(P).length > 0 };
    })
  };

  /* ---------- זמן ---------- */
  R.time = { pkgs: [], cards: {} };
  PKGS.forEach(P => {
    const perDev = {};
    timed.filter(r => r.pkg === P.id).forEach(r => { perDev[r.dev] = (perDev[r.dev] || 0) + secOf(r); });
    const mins = Object.values(perDev).map(s => s / 60).filter(m => m > 0);
    R.time.pkgs.push({ id: P.id, title: P.title, n: mins.length, median: median(mins), mean: mean(mins), total: mins.reduce((a, b) => a + b, 0) });
    const cv = cardsRows.filter(r => r.pkg === P.id), nv = cv.length;
    R.time.cards[P.id] = P.cards.map((C, i) => {
      const views = cv.filter(r => r.data.c[C.id]).map(r => r.data.c[C.id]);
      const secs = cardSections(C);
      return {
        id: C.id, i, title: txt(C.title), section: C.section, views: views.length,
        reached: nv ? views.length / nv : 0,
        median: median(views.map(v => v[0])), mean: mean(views.map(v => v[0])),
        secs: secs.length > 1 ? secs.map((s, j) => ({ name: s, rate: views.length ? views.filter(v => (v[1] || []).includes(j)).length / views.length : 0 })) : [],
        more: C.more ? (views.length ? views.filter(v => v[2] === 1).length / views.length : 0) : null,
        exits: cv.filter(r => r.data.last === i && i < P.cards.length - 1).length
      };
    });
  });

  /* ---------- ידע ---------- */
  const K = R.knowledge = { pkgs: [], questions: [], drill: [], game: null, improve: [] };
  const devPkg = {}, devAll = {};   // ציון לכל טייס: כל התשובות שלו בתקופה
  PKGS.forEach(P => {
    const qs = (P.quiz || []).map(q => ({ q, id: qid(q) })), qById = Object.fromEntries(qs.map(x => [x.id, x.q]));
    const qr = quizRows.filter(r => r.pkg === P.id);
    const st = {};
    qr.forEach(r => r.data.a.forEach(([id, k, s, u]) => {
      const Q = qById[id]; if (!Q) return;   // שאלה שנוסחה מחדש או נמחקה
      const x = st[id] = st[id] || { n: 0, ok: 0, devs: new Set(), pick: {}, unclear: 0, secs: [] };
      const right = k === Q.a ? 1 : 0;
      x.n++; x.devs.add(r.dev); x.secs.push(+s || 0); if (u) x.unclear++;
      if (right) x.ok++; else x.pick[k] = (x.pick[k] || 0) + 1;
      const dp = (devPkg[P.id] = devPkg[P.id] || {})[r.dev] = (devPkg[P.id][r.dev] || { ok: 0, n: 0 }); dp.ok += right; dp.n++;
      const da = devAll[r.dev] = devAll[r.dev] || { ok: 0, n: 0 }; da.ok += right; da.n++;
    }));
    let pOk = 0, pN = 0;
    qs.forEach(({ q, id }) => {
      const x = st[id]; if (!x) return;
      const card = P.cards.find(c => c.id === q.c);
      const wrong = Object.entries(x.pick).sort((a, b) => b[1] - a[1])[0];
      K.questions.push({
        pkg: P.id, pkgTitle: P.title, id, q: txt(q.q), correct: txt(q.o[q.a]), card: card ? card.id : null, cardTitle: card ? txt(card.title) : "", section: card ? card.section : "",
        n: x.n, devs: x.devs.size, rate: x.ok / x.n, unclear: x.unclear / x.n, unclearN: x.unclear, secs: median(x.secs),
        topWrong: wrong ? { text: txt(q.o[+wrong[0]]), share: wrong[1] / x.n, ofWrong: wrong[1] / (x.n - x.ok) } : null,
        lowN: x.devs.size < MIN_N
      });
      pOk += x.ok; pN += x.n;
    });
    if (pN) K.pkgs.push({ id: P.id, title: P.title, rate: pOk / pN, n: pN, devs: new Set(qr.map(r => r.dev)).size });
    /* שיפור: ניסיון ראשון מול אחרון, לטייסים עם 2 ניסיונות ומעלה */
    const att = {};
    qr.slice().sort((a, b) => a.data.n - b.data.n).forEach(r => {
      const a = r.data.a.filter(([id]) => qById[id]); if (!a.length) return;
      (att[r.dev] = att[r.dev] || []).push(a.filter(([id, k]) => k === qById[id].a).length / a.length);
    });
    const multi = Object.values(att).filter(a => a.length > 1);
    if (multi.length) K.improve.push({ pkg: P.id, title: P.title, n: multi.length, first: mean(multi.map(a => a[0])), last: mean(multi.map(a => a[a.length - 1])) });
    /* נדב"ר */
    procs(P).forEach(p => {
      const dr = rows.filter(r => r.pkg === P.id && r.type === "drill" && r.data.p === p.id); if (!dr.length) return;
      const pos = {}; dr.forEach(r => (r.data.m || []).forEach(([i]) => { pos[i] = (pos[i] || 0) + 1; }));
      const worst = Object.entries(pos).sort((a, b) => b[1] - a[1]).slice(0, 2).filter(([i]) => p.calls[+i]).map(([i, c]) => ({ i: +i, call: txt(p.calls[+i].t), rate: c / dr.length }));
      K.drill.push({ pkg: P.id, pkgTitle: P.title, id: p.id, title: txt(p.title), runs: dr.length, devs: new Set(dr.map(r => r.dev)).size, firstTry: mean(dr.map(r => r.data.n ? r.data.ok / r.data.n : 0)), worst });
    });
  });
  const ranked = K.questions.filter(q => !q.lowN);
  K.weak = ranked.slice().sort((a, b) => a.rate - b.rate).slice(0, 5);
  K.strong = ranked.slice().sort((a, b) => b.rate - a.rate).slice(0, 5);
  K.overall = K.pkgs.length ? K.pkgs.reduce((a, p) => a + p.rate * p.n, 0) / K.pkgs.reduce((a, p) => a + p.n, 0) : null;
  /* התפלגות ציונים לפי טייסים: מתחת ל-60% · בין 60% ל-80% · 80% ומעלה */
  const buckets = o => { const b = [0, 0, 0]; Object.values(o || {}).forEach(v => { const r = v.ok / v.n; b[r < .6 ? 0 : r < .8 ? 1 : 2]++; }); return b; };
  K.dist = { all: buckets(devAll), pkgs: Object.fromEntries(Object.keys(devPkg).map(k => [k, buckets(devPkg[k])])) };

  /* משחק הארץ */
  const g = rows.filter(r => r.type === "game");
  if (g.length && opt.places) {
    const meta = {}; Object.entries(opt.places).forEach(([s, l]) => l.forEach(p => { meta[p[3]] = { name: p[0], sec: s }; }));
    const pl = {}, sc = {};
    g.forEach(r => (r.data.r || []).forEach(([id, hit, km]) => {
      const m = meta[id]; if (!m) return;
      const x = pl[id] = pl[id] || { name: m.name, sec: m.sec, n: 0, hit: 0, km: [] }; x.n++; x.hit += hit ? 1 : 0; if (hit && km >= 0) x.km.push(+km);
      const s = sc[m.sec] = sc[m.sec] || { n: 0, hit: 0 }; s.n++; s.hit += hit ? 1 : 0;
    }));
    K.game = {
      devs: new Set(g.map(r => r.dev)).size, rounds: g.length,
      sectors: Object.entries(sc).map(([k, v]) => ({ k, name: (opt.sectors || {})[k] || k, rate: v.hit / v.n, n: v.n })).sort((a, b) => a.rate - b.rate),
      weakPlaces: Object.values(pl).filter(p => p.n >= 3).map(p => ({ ...p, rate: p.hit / p.n, km: median(p.km) })).sort((a, b) => a.rate - b.rate || (b.km || 0) - (a.km || 0)).slice(0, 10)
    };
  }

  /* ---------- איכות תוכן ---------- */
  R.quality = {
    unclear: K.questions.filter(q => q.unclearN > 0).sort((a, b) => b.unclear - a.unclear),
    tooEasy: K.questions.filter(q => !q.lowN && q.rate >= .97)
  };
  return R;
}
G.KHCORE = { txt, qid, procs, cardSections, aggregate, median, mean, MIN_N };
})(typeof self !== "undefined" ? self : this);
