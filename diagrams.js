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
