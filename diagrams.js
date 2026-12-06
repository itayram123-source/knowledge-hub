/* עזרי שרטוט SVG משותפים לכל החבילות. כחול = ינשוף 1 (מוביל), אדום = ינשוף 2 (מובל). */
function heli(x,y,rot,n){
  const c = n==1?"h1":"h2";
  return `<g transform="translate(${x} ${y}) rotate(${rot})" class="heli ${c}">
    <line x1="-12" y1="-12" x2="12" y2="12"/><line x1="12" y1="-12" x2="-12" y2="12"/>
    <ellipse rx="4.5" ry="8" fill="currentColor" class="${c}" style="fill:var(--${n==1?'c1':'c2'})"/>
    <line x1="0" y1="7" x2="0" y2="20"/><line x1="-4" y1="20" x2="4" y2="20"/></g>
    <text x="${x+15}" y="${y-12}" class="n${n}">${n}</text>`;
}
const S = (inner,vb="0 0 320 240") => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img">${inner}</svg>`;
const path = (d,cls="") => `<path d="${d}" fill="none" stroke="#4a90d9" stroke-width="2" stroke-dasharray="4 4" marker-end="url(#arw)" ${cls}/>`;
const dim = (x1,y1,x2,y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7a8696" stroke-width="1.3" marker-start="url(#arwk)" marker-end="url(#arwk)"/>`;
const bubble = (cx,cy,r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--bubble)" stroke-width="2" stroke-dasharray="5 4"/>`;
const T = (x,y,s,cls="lbl") => `<text x="${x}" y="${y}" class="${cls}" text-anchor="middle">${s}</text>`;

/* ---------- מבט צד (לשלבים מצוירים) ----------
   heliSide(x,y,dir)  מסוק במבט צד; (x,y) = נקודת המתלה בבטן. dir=1 אף ימינה, -1 אף שמאלה.
   ground(y)          קו קרקע.  load(x,y,w,h) חבילה שתחתיתה ב-y.  person(x,y,c) סמן/איש קרקע עומד ב-y.
   sling(x1,y1,x2,y2,taut) רצועה: מתוחה = קו מלא, רפויה = קו מקווקו מעוקל.
   hgt(x,y1,y2,txt)   חץ גובה עם תקן מודגש.  stdT(x,y,s) טקסט תקן בצבע האחיד. */
function heliSide(x,y,dir=1){
  const s=dir;
  return `<g transform="translate(${x} ${y}) scale(${s} 1)">
    <line x1="-48" y1="-30" x2="48" y2="-30" stroke="var(--c1)" stroke-width="3" stroke-linecap="round"/>
    <line x1="0" y1="-30" x2="0" y2="-24" stroke="var(--c1)" stroke-width="3"/>
    <path d="M-22 -24 Q 22 -26 30 -14 Q 32 -4 20 0 L -22 0 Q -28 -12 -22 -24 Z" fill="color-mix(in srgb,var(--c1) 22%,transparent)" stroke="var(--c1)" stroke-width="2"/>
    <path d="M-22 -16 L -62 -18 L -66 -28 L -60 -18" fill="none" stroke="var(--c1)" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="-18" y1="4" x2="18" y2="4" stroke="var(--c1)" stroke-width="2"/>
    <circle cx="0" cy="0" r="2.5" fill="var(--c1)"/></g>`;
}
const ground = (y,x1=10,x2=310) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#7a8696" stroke-width="3"/>`;
const load = (x,y,w=40,h=26) => `<rect x="${x-w/2}" y="${y-h}" width="${w}" height="${h}" rx="3" fill="color-mix(in srgb,var(--c2) 18%,transparent)" stroke="var(--c2)" stroke-width="2"/><circle cx="${x}" cy="${y-h-4}" r="4" fill="none" stroke="var(--c2)" stroke-width="2"/>`;
function person(x,y,c="var(--warn)"){
  return `<g stroke="${c}" stroke-width="2.2" stroke-linecap="round" fill="none">
    <circle cx="${x}" cy="${y-30}" r="4.5"/><line x1="${x}" y1="${y-25}" x2="${x}" y2="${y-11}"/>
    <line x1="${x}" y1="${y-11}" x2="${x-5}" y2="${y}"/><line x1="${x}" y1="${y-11}" x2="${x+5}" y2="${y}"/>
    <line x1="${x}" y1="${y-21}" x2="${x-8}" y2="${y-29}"/><line x1="${x}" y1="${y-21}" x2="${x+8}" y2="${y-29}"/></g>`;
}
const sling = (x1,y1,x2,y2,taut=true) => taut
  ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="2"/>`
  : `<path d="M${x1} ${y1} Q ${x1+14} ${(y1+y2)/2} ${x2} ${y2}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/>`;
/* בידוד מספרים וטווחים לכיוון LTR, כדי ש-10–20 לא יתהפך בתוך עברית */
const iso = s => String(s).replace(/([±+]?\d[\d.,]*(?:[A-Za-z]+|['’°%])?(?:\s?[–-]\s?[±+]?\d[\d.,]*(?:[A-Za-z]+|['’°%])?)?)/g, "\u2066$1\u2069");
const stdT = (x,y,s,size=13) => `<text x="${x}" y="${y}" text-anchor="middle" style="fill:var(--std);font-weight:800;font-size:${size}px">${iso(s)}</text>`;
function hgt(x,y1,y2,txt){ return dim(x,y1,x,y2) + stdT(x+ (x>200?-26:26), (y1+y2)/2+4, txt); }
const arrowUp = (x,y,len=26) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y-len}" stroke="#4a90d9" stroke-width="2.4" marker-end="url(#arw)"/>`;
const arrowDown = (x,y,len=26) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y+len}" stroke="#4a90d9" stroke-width="2.4" marker-end="url(#arw)"/>`;
const arrowSide = (x,y,len=30) => `<line x1="${x}" y1="${y}" x2="${x+len}" y2="${y}" stroke="#4a90d9" stroke-width="2.4" marker-end="url(#arw)"/>`;

/* ---------- ים ---------- */
function water(y, x1=0, x2=320){ let d=`M${x1} ${y}`; for(let x=x1;x<x2;x+=16){ d+=` q 4 -4 8 0 t 8 0`; } return `<rect x="${x1}" y="${y}" width="${x2-x1}" height="40" fill="color-mix(in srgb,#4a90d9 14%,transparent)"/><path d="${d}" fill="none" stroke="#4a90d9" stroke-width="1.8"/>`; }
/* ניצול במים (ראש ושתי ידיים) */
const survivor = (x,y,c="var(--c2)") => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><circle cx="${x}" cy="${y-6}" r="4.5"/><line x1="${x-9}" y1="${y-1}" x2="${x-4}" y2="${y-3}"/><line x1="${x+9}" y1="${y-1}" x2="${x+4}" y2="${y-3}"/></g>`;
/* לוחם על הכבל */
const diver = (x,y,c="var(--warn)") => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><circle cx="${x}" cy="${y-16}" r="3.8"/><line x1="${x}" y1="${y-12}" x2="${x}" y2="${y}"/><line x1="${x}" y1="${y}" x2="${x-4}" y2="${y+8}"/><line x1="${x}" y1="${y}" x2="${x+4}" y2="${y+8}"/></g>`;
const cable = (x,y1,y2,slack=false) => slack ? `<path d="M${x} ${y1} Q ${x+12} ${(y1+y2)/2} ${x} ${y2}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="4 3"/>` : `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="var(--ink)" stroke-width="1.6"/>`;
