/* Objets de jeu en 3D devant la scène (planches, tonneaux, cartes) et grand panneau des scores planté dans l'eau. Positions en pixels, centre = 0,0. Expose window.Hud */
(() => {
const D = window.Decor; if (!D?.ok) { window.Hud = { ok:false, set(){}, board(){} }; return; }
const T = D.T, calm = D.calm, scene = new T.Scene(), cam = new T.PerspectiveCamera(28,1,10,9000);
scene.add(new T.HemisphereLight(0xffffff,0xb08a60,.62)); const li = new T.DirectionalLight(0xfff0d0,.62); li.position.set(-.55,.9,.9); scene.add(li);
const HEAD = '"Grenze Gotisch",Georgia,serif', TXT = '"Fira Sans",system-ui,sans-serif';

/* ---------- Matières calculées une fois : bois veiné et parchemin ---------- */
const noise = (() => { const P = new Uint8Array(512); let s = 11; for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { s = (s*16807)%2147483647; const j = s%(i+1), t = P[i]; P[i] = P[j]; P[j] = t; } P.copyWithin(256,0,256);
  return (x,y) => { const X = Math.floor(x), Y = Math.floor(y), u = x-X, v = y-Y, a = u*u*(3-2*u), b = v*v*(3-2*v), h = (i,j) => P[P[i&255]+(j&255)]/255; return (h(X,Y)*(1-a)+h(X+1,Y)*a)*(1-b)+(h(X,Y+1)*(1-a)+h(X+1,Y+1)*a)*b; }; })();
const tile = (w,h,f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w,h); f(im.data,w,h); g.putImageData(im,0,0); return c; };
const WOODT = tile(1024,512,(d,w,h) => {
  const K = [[180,120,34],[560,330,26],[860,90,30],[380,450,22],[930,400,24]], hgt = new Float32Array(w*h), tone = new Float32Array(w*h);   /* nœuds */
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = y*.052+noise(x*.0042,y*.012)*5.2+noise(x*.017,y*.05)*.55, near = 0;
    for (const [a,b,r] of K) { const dx = (x-a)/(r*2.7), dy = (y-b)/r, q = dx*dx+dy*dy; if (q < 9) { const e = Math.exp(-q*.75); v += (dy < 0 ? -1 : 1)*e*2.1*(1-e*.4); near = Math.max(near,Math.exp(-q*3.2)); } }
    const f = v-Math.floor(v), ring = f < .72 ? f/.72 : 1-(f-.72)/.28, fib = noise(x*.03,y*1.15)*.6+noise(x*.09,y*2.3)*.4, pore = noise(x*.05+70,y*1.6) > .8 ? 1 : 0, i = y*w+x;
    tone[i] = .5*ring*ring+.27*fib+.2*noise(x*.004+9,y*.01)+near*.75+pore*.15; hgt[i] = -ring*ring*.9-fib*.8-pore*1.1-near*.6; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y*w+x, j = Math.max(0,y-1)*w+x, k = y*w+Math.max(0,x-1), em = (hgt[i]-hgt[j])*24+(hgt[i]-hgt[k])*10, t = Math.min(1.15,tone[i]); d[i*4] = 176-t*92-em; d[i*4+1] = 120-t*74-em*.9; d[i*4+2] = 72-t*52-em*.7; d[i*4+3] = 255; } });
const PAPERT = tile(512,512,(d,w,h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = noise(x*.011,y*.011), b = noise(x*.04+30,y*.04), c = noise(x*.5,y*.09)*.5+noise(x*.11,y*.6)*.5, e = Math.random(), s = Math.pow(Math.max(0,a-.42)*1.7,1.5)*46+b*13+c*13+e*5, fold = Math.abs(((x+y*.03)%171)-85) < .8 ? 13 : 0, i = (y*w+x)*4; d[i] = 243-s*.72-fold; d[i+1] = 223-s*1.02-fold; d[i+2] = 175-s*1.35-fold; d[i+3] = 255; } });

/* teinte appliquée au même bois : tout reste brun */
const SHADE = { wood:null, light:'rgba(255,214,150,.30)', dark:'rgba(28,13,4,.52)', deep:'rgba(20,9,3,.30)' };
const isPaper = t => t === 'paper' || t === 'warn', ink = t => t === 'warn' ? '#8c1c08' : isPaper(t) ? '#34200f' : t === 'dark' ? '#b89c7e' : '#fff1d2';
const rng = seed => { let s = seed%2147483646+1; return () => (s = (s*16807)%2147483647)/2147483647; };
const seedOf = o => { let h = 7; for (const c of String(o.id)) h = (h*31+c.charCodeAt(0))%99991; return h+1; };
function wood(g,x,y,w,h,tone,seed,scale=1){   /* une planche : fil horizontal, chants usés, fentes aux bouts */
  const r = rng(seed*13), sw = Math.min(1000,w*1.5/scale), sh = Math.min(500,h*1.5/scale), sx = r()*(1024-sw), sy = r()*(512-sh); g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip(); g.drawImage(WOODT,sx,sy,sw,sh,x,y,w,h);
  if (SHADE[tone]) { g.fillStyle = SHADE[tone]; g.fillRect(x,y,w,h); }
  const e = Math.min(9,h*.2), top = g.createLinearGradient(0,y,0,y+e), bot = g.createLinearGradient(0,y+h-e*1.3,0,y+h); top.addColorStop(0,'rgba(255,226,170,.42)'); top.addColorStop(1,'rgba(255,226,170,0)'); bot.addColorStop(0,'rgba(20,8,0,0)'); bot.addColorStop(1,'rgba(20,8,0,.55)'); g.fillStyle = top; g.fillRect(x,y,w,e); g.fillStyle = bot; g.fillRect(x,y+h-e*1.3,w,e*1.3);
  for (const s of [0,1]) { const q = Math.min(16,w*.12), q0 = s ? x+w : x, side = g.createLinearGradient(q0,0,q0+(s ? -q : q),0); side.addColorStop(0,'rgba(18,7,0,.5)'); side.addColorStop(1,'rgba(18,7,0,0)'); g.fillStyle = side; g.fillRect(x,y,w,h);
    if (w > 60) for (let i = 0; i < 3; i++) { const l = 8+r()*Math.min(42,w*.13), yy = y+h*(.15+.7*r()), k = s ? -1 : 1; g.beginPath(); g.moveTo(q0,yy-1.2); g.quadraticCurveTo(q0+k*l*.5,yy+r()*3-1.5,q0+k*l,yy+r()*2); g.lineTo(q0,yy+1.3); g.fillStyle = 'rgba(15,5,0,.75)'; g.fill(); g.strokeStyle = 'rgba(255,220,160,.22)'; g.lineWidth = .7; g.beginPath(); g.moveTo(q0,yy+1.9); g.lineTo(q0+k*l*.8,yy+1.4); g.stroke(); } }
  g.restore();
}
function paper(g,x,y,w,h,tone,seed){
  const r = rng(seed*7), k = Math.min(1,480/Math.max(w,h)), sw = w*k, sh = h*k; g.drawImage(PAPERT,r()*(512-sw),r()*(512-sh),sw,sh,x,y,w,h); if (tone === 'warn') { g.fillStyle = 'rgba(226,120,60,.22)'; g.fillRect(x,y,w,h); }
  g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip(); for (const [b,c] of [[Math.min(20,h*.4),'rgba(120,66,18,.55)'],[6,'rgba(62,28,6,.65)']]) { g.shadowColor = c; g.shadowBlur = b*2; g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(x-1.5,y-1.5,w+3,h+3); } g.restore();
}
function lines(g,t,w){ const o = []; let l = ''; for (const x of t.split(' ')) { const n = l ? l+' '+x : x; if (l && g.measureText(n).width > w) { o.push(l); l = x; } else l = n; } o.push(l); return o; }
/* texte : gravé et peint dans le bois, à l'encre sur le papier */
function write(g,t,x,y,w,h,max,o={}){
  const { font = TXT, weight = 800, tone = 'wood', color = ink(tone), align = 'center', rows = 1, min = 10 } = o; t = String(t); let f = max, l; g.textBaseline = 'middle'; g.textAlign = align;
  for (;; f--) { g.font = `${weight} ${f}px ${font}`; l = rows > 1 ? lines(g,t,w) : [t]; if (f <= min || (l.length <= rows && l.length*f*1.12 <= h && l.every(q => g.measureText(q).width <= w))) break; }
  l.slice(0,rows).forEach((q,i,a) => { const yy = y+(i-(a.length-1)/2)*f*1.12; if (!isPaper(tone)) { const k = Math.max(1,f*.055); g.fillStyle = 'rgba(18,6,0,.9)'; g.fillText(q,x-k*.6,yy-k,w); g.fillText(q,x,yy-k*.5,w); g.fillStyle = 'rgba(255,222,165,.35)'; g.fillText(q,x+k*.5,yy+k*1.1,w); } g.fillStyle = color; g.fillText(q,x,yy,w); }); return f;
}
const ICON = { undo:'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo:'m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', menu:'M4 6h16M4 12h16M4 18h16', walk:'M12 3v3M12 18v3M3 12h3M18 12h3M15.5 8.5l-2 5-5 2 2-5zM12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15' };
function stroke(g,d,x,y,s,c,lw=2.4,dy=0){ g.save(); g.translate(x-s/2,y-s/2+dy); g.scale(s/24,s/24); g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); g.restore(); }
const EMB = {
  b14(g,x,y,s){ ['#2f8a3b','#c79215','#6f3fa3'].forEach((c,i) => { g.fillStyle = c; g.beginPath(); g.arc(x+(i-1)*s*.27,y,s*.33,0,7); g.fill(); }); write(g,'14',x,y,s,s,s*.5,{ font:HEAD, tone:'paper', color:'#fff' }); },
  black(g,x,y,s){ g.fillStyle = '#17191c'; g.beginPath(); g.arc(x,y,s*.44,0,7); g.fill(); write(g,'14',x,y,s,s,s*.52,{ font:HEAD, tone:'paper', color:'#f4e4bd' }); },
  mer(g,x,y,s){ g.save(); g.translate(x,y); g.scale(s/24,s/24); g.fillStyle = '#187a70'; g.fill(new Path2D('M-1 11C-6 5 3 1-1-4c-3-1-8-2-9-7 4 0 8 1 10 4 2-3 6-4 10-4-1 5-5 6-8 7 4 6-5 10-3 15z')); g.strokeStyle = '#d7f0e4'; g.lineWidth = 1; g.stroke(new Path2D('M-3 6c1 1 3 1 4 0M-2 2c1 1 3 1 4 0')); g.restore(); },
  pir(g,x,y,s){ g.save(); g.translate(x,y); g.scale(s/24,s/24); for (const k of [1,-1]) { g.save(); g.scale(k,1); g.lineCap = 'round'; g.strokeStyle = '#5d6a72'; g.lineWidth = 2.6; g.stroke(new Path2D('M-8 8C-1 4 6-2 9-10')); g.strokeStyle = '#7a2a18'; g.lineWidth = 3; g.stroke(new Path2D('M-10 5-5 10M-9 9l-2 2')); g.restore(); } g.restore(); },
  king(g,x,y,s){ g.save(); g.translate(x,y); g.scale(s/24,s/24); g.fillStyle = '#b9811a'; g.strokeStyle = '#4f3305'; g.lineWidth = 1; const p = new Path2D('M-10 7-11-6-5 0 0-9 5 0 11-6 10 7z'); g.fill(p); g.stroke(p); g.fillStyle = '#8f2415'; for (const a of [-5,0,5]) { g.beginPath(); g.arc(a,3.4,1.5,0,7); g.fill(); } g.restore(); },
  loot(g,x,y,s){ g.save(); g.translate(x,y); g.scale(s/24,s/24); for (const [a,b] of [[-5,7],[5,7],[-5,3.5],[5,3.5],[0,0],[0,-3.5],[0,-7]]) { g.fillStyle = '#c9921f'; g.strokeStyle = '#4f3305'; g.lineWidth = 1; g.beginPath(); g.ellipse(a,b,5.4,2.6,0,0,7); g.fill(); g.stroke(); } g.restore(); },
  bet(g,x,y,s){ g.save(); g.translate(x,y); g.rotate(-.2); const q = s*.68; g.fillStyle = '#fbf3de'; g.strokeStyle = '#5a2114'; g.lineWidth = 2; g.beginPath(); g.rect(-q/2,-q/2,q,q); g.fill(); g.stroke(); g.fillStyle = '#7a2a18'; for (const [a,b] of [[-1,-1],[1,1],[0,0],[1,-1],[-1,1]]) { g.beginPath(); g.arc(a*q*.27,b*q*.27,q*.09,0,7); g.fill(); } g.restore(); },
  harry(g,x,y,s){ stroke(g,'M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4',x,y,s*.86,'#34546e',3); },
  more(g,x,y,s){ write(g,'+10',x,y,s*1.2,s,s*.6,{ font:HEAD, tone:'paper', color:'#2b5a2c' }); }, less(g,x,y,s){ write(g,'−10',x,y,s*1.2,s,s*.6,{ font:HEAD, tone:'paper', color:'#8c1c08' }); }
};
const base = (g,w,h,o,tone=o.tone) => (isPaper(tone) ? paper : wood)(g,0,0,w,h,tone,seedOf(o));
const dot = (g,x,y,r,c) => { g.fillStyle = 'rgba(15,5,0,.6)'; g.beginPath(); g.arc(x,y,r+2.4,0,7); g.fill(); const q = g.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r); q.addColorStop(0,'#fff'); q.addColorStop(.3,c); q.addColorStop(1,c); g.fillStyle = q; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); };
const DRAW = {
  plank(g,w,h,o){ base(g,w,h,o); const tone = o.tone, pad = isPaper(tone) ? 14 : 20, x0 = o.dot ? pad+24 : pad; if (o.dot) dot(g,pad+8,h/2,8,o.dot); const left = o.dot || o.left; if (o.sub) { write(g,o.text,x0+2,h*.34,w-x0-20,h*.5,o.size||20,{ tone, align:'left' }); write(g,o.sub,x0+2,h*.7,w-x0-20,h*.4,15,{ tone, align:'left', weight:700 }); } else write(g,o.text,left ? x0+2 : w/2,h/2+1,w-(left ? x0+16 : w > 70 ? pad*2 : 10),h*.9,o.size||20,{ tone, align:left ? 'left' : 'center', rows:o.rows||1, font:o.head ? HEAD : TXT, color:o.cur ? '#fff1d2' : ink(tone) }); if (o.cur) { g.fillStyle = 'rgba(255,241,210,.9)'; g.fillRect(w*.3,h-7,w*.4,2.6); } },
  icon(g,w,h,o){ base(g,w,h,o); stroke(g,ICON[o.icon],w/2,h/2,w*.54,'rgba(18,6,0,.85)',3,-1.2); stroke(g,ICON[o.icon],w/2,h/2,w*.54,ink(o.tone)); },
  barrel(g,w,h,o){ const r = rng(+o.text+3); for (let i = 0; i < 6; i++) wood(g,0,i*h/6,w,h/6+.5,o.tone,o.v*7+i+2,.8); g.fillStyle = 'rgba(15,5,0,.75)'; for (let i = 1; i < 6; i++) g.fillRect(0,i*h/6-1,w,1.8); const q = g.createRadialGradient(w/2,h/2,w*.26,w/2,h/2,w*.5); q.addColorStop(0,'rgba(0,0,0,0)'); q.addColorStop(1,'rgba(15,5,0,.75)'); g.fillStyle = q; g.fillRect(0,0,w,h); write(g,o.text,w/2,h/2+2,w*.7,h*.7,w*.56,{ tone:'wood' }); },
  card(g,w,h,o){ paper(g,0,0,w,h,'paper',seedOf(o)); g.globalAlpha = o.off ? .35 : 1; EMB[o.emb]?.(g,w/2,h*.31,Math.min(w*.52,h*.42)); write(g,o.text,w/2,h*.67,w-14,h*.29,15,{ tone:'paper', rows:2, weight:700, min:10 }); write(g,o.val,w/2,h*.88,w-14,h*.18,16,{ tone:'paper', color:'#7a2a18' }); g.globalAlpha = 1;
    if (o.count) { const r = Math.min(16,w*.2), x = w-r-4, y = r+4; g.fillStyle = '#6e1a10'; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i/18*6.283, q = r+(i%2 ? 0 : 1.8); g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q); } g.fill(); g.strokeStyle = 'rgba(255,190,160,.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x,y,r*.72,0,7); g.stroke(); write(g,o.count,x,y+1,r*1.5,r*2,18,{ tone:'paper', color:'#fff2dc' }); } },   /* sceau de cire */
  score(g,w,h,o){ const tone = o.tone; base(g,w,h,o); const c = g.createLinearGradient(0,0,12,0); g.fillStyle = 'rgba(15,5,0,.6)'; g.fillRect(9,0,3,h); g.fillStyle = o.dot; g.globalAlpha = .88; g.fillRect(0,0,9,h); g.globalAlpha = 1; const pill = o.role, nx = 21, nw = o.cols[0]-nx-4; write(g,o.text,nx,pill ? h*.31 : h/2+1,nw,h*.6,pill ? Math.min(18,h*.42) : 20,{ tone, align:'left' });
    if (pill) write(g,pill,nx,h*.74,nw,h*.4,Math.min(14,h*.31),{ tone, align:'left', weight:700, color:'#f0d3a0' }); write(g,o.val,o.cols[1],h/2+1,60,h*.8,Math.min(25,h*.56),{ tone, align:'right' }); },
  head(g,w,h,o){ paper(g,0,0,w,h,'paper',4); o.labels.forEach(([t,x,al]) => write(g,t,x,h/2+1,90,h,w < 420 ? 13 : 15,{ tone:'paper', align:al })); },
  chip(g,w,h,o){ base(g,w,h,o); write(g,o.text,w/2,h/2+1,w-10,h*.92,o.size||26,{ tone:o.tone, rows:o.rows||1 }); }
};

/* ---------- Géométries : planches sciées à la main, papier aux bords déchirés ---------- */
const geos = new Map();
function slab(w,h,kind,seed){
  const k = [w,h,kind,seed%5].join(); if (geos.has(k)) return geos.get(k); const r = rng((seed%5)*31+w), pap = kind === 'paper', b = pap ? 0 : Math.min(4,h*.09), s = new T.Shape(), X = w/2-b, Y = h/2-b, pts = [], j = pap ? 2.6 : 1.6, nx = Math.max(2,Math.round(w/(pap ? 13 : 60))), ny = Math.max(2,Math.round(h/(pap ? 11 : 13)));
  for (let i = 0; i < nx; i++) pts.push([-X+2*X*i/nx,-Y+r()*j*(pap ? 1 : .5)]); for (let i = 0; i < ny; i++) pts.push([X-r()*j*1.4,-Y+2*Y*i/ny]); for (let i = 0; i < nx; i++) pts.push([X-2*X*i/nx,Y-r()*j*(pap ? 1 : .5)]); for (let i = 0; i < ny; i++) pts.push([-X+r()*j*1.4,Y-2*Y*i/ny]);
  pts.forEach(([x,y],i) => i ? s.lineTo(x,y) : s.moveTo(x,y)); s.closePath(); const d = pap ? 1.6 : Math.min(13,h*.3), g = new T.ExtrudeGeometry(s,{ depth:d, bevelEnabled:!pap, bevelThickness:b, bevelSize:b, bevelSegments:2, curveSegments:1 }); g.translate(0,0,-d/2);
  const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i,Math.min(.999,Math.max(.001,(p.getX(i)+w/2)/w)),Math.min(.999,Math.max(.001,(p.getY(i)+h/2)/h))); g.userData.top = d/2+b; if (geos.size > 160) geos.clear(); geos.set(k,g); return g;
}
const shadeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.shadowColor = '#000'; g.shadowBlur = 11; g.shadowOffsetX = 100; g.fillRect(-86,14,36,36); return new T.CanvasTexture(c); })();
const shadeMat = new T.MeshBasicMaterial({ map:shadeTex, transparent:true, opacity:.5, depthWrite:false }), sheet = new T.PlaneGeometry(1,1);
const iron = new T.MeshPhongMaterial({ color:0x4a4a4c, shininess:60, specular:0x999999 }), nail = new T.SphereGeometry(1,10,6).scale(1,1,.5);
const tubTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.translate(256,64); g.rotate(Math.PI/2); for (let i = 0; i < 14; i++) wood(g,-64,-256+i*36.6,128,36.6,'deep',i+3,1); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
const tub = (() => { const p = []; for (let i = 0; i <= 8; i++) { const v = i/8*2-1; p.push(new T.Vector2(.5*(1-.13*v*v),v*.5)); } return new T.LatheGeometry(p,26).rotateX(Math.PI/2); })(), TUB = new T.MeshLambertMaterial({ map:tubTex }), lid = new T.CircleGeometry(.405,30), hoop = new T.TorusGeometry(.5,.028,8,34);

const live = new Map(), dying = []; let W = D.W || 800, H = D.H || 600, hot = null;
function face(o){ const c = document.createElement('canvas'), k = Math.min(2.5,Math.max(2,devicePixelRatio||1)); c.width = Math.round(o.w*k); c.height = Math.round(o.h*k); const g = c.getContext('2d'); g.scale(k,k); DRAW[o.kind](g,o.w,o.h,o); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.anisotropy = 4; return t; }
const keyOf = o => JSON.stringify([o.kind,o.w,o.h,o.text,o.sub,o.tone,o.dot,o.icon,o.val,o.count,o.off,o.role,o.cols,o.labels,o.emb,o.size,o.rows,o.cur]);
function build(o){
  const g = new T.Group(), mat = new T.MeshLambertMaterial({ map:face(o) }), sh = new T.Mesh(sheet,shadeMat), pap = o.kind === 'card' || o.kind === 'head' || isPaper(o.tone); let hit; sh.raycast = () => {}; g.add(sh);
  if (o.kind === 'barrel') {
    hit = new T.Mesh(tub,TUB); hit.scale.set(o.w,o.h,o.w*.8); const l = new T.Mesh(lid,mat); l.scale.set(o.w,o.h,1); l.position.z = o.w*.385; g.add(hit,l); for (const [z,k] of [[.395,.885],[.2,.985],[-.2,.985]]) { const q = new T.Mesh(hoop,iron); q.scale.set(o.w*k,o.h*k,o.w); q.position.z = o.w*z; g.add(q); }
    sh.scale.set(o.w*1.75,o.h*1.75,1); sh.position.set(5,-12,-o.w*.45);
  } else { const q = slab(o.w,o.h,pap ? 'paper' : 'wood',seedOf(o)); hit = new T.Mesh(q,mat); g.add(hit); sh.scale.set(o.w+Math.min(60,o.h*.9),o.h+Math.min(46,o.h*.8),1); sh.scale.x = o.w*1.78; sh.scale.y = o.h*1.78; sh.position.set(3,-6,-10); sh.scale.multiplyScalar(1); if (o.w > o.h*3) sh.scale.set(o.w*1.76,o.h*2,1);
    const top = q.userData.top, r = o.kind === 'chip' ? 0 : pap ? (o.kind === 'head' ? 0 : 3.2) : Math.min(3.6,o.w*.07); if (r) for (const x of pap && o.w < 130 ? [0] : [-o.w/2+(pap ? 9 : 10),o.w/2-(pap ? 9 : 10)]) for (const y of !pap && o.h > 52 && o.w > 90 ? [-o.h*.28,o.h*.28] : [pap ? o.h/2-8 : 0]) { if (o.kind === 'icon' || (o.kind === 'score' && x < 0)) continue; const n = new T.Mesh(nail,iron); n.scale.setScalar(r); n.position.set(x,y,top); g.add(n); } }
  return { g, mat, hit };
}
function drop(e){ scene.remove(e.g); e.mat.map.dispose(); e.mat.dispose(); }
let fontsOk = 0;
function set(items){
  const seen = new Set();
  items.forEach((o,i) => { seen.add(o.id); const k = keyOf(o)+fontsOk; let e = live.get(o.id);
    if (!e || e.key !== k) { const n = build(o), first = !e; if (e) { n.g.position.copy(e.g.position); n.g.rotation.copy(e.g.rotation); n.g.scale.copy(e.g.scale); drop(e); } e = Object.assign(e || { s:0, born:-(o.delay ?? i*.02), kick:0 },n,{ key:k }); if (first) { e.g.position.set(o.x,o.y-50,-80); e.g.rotation.x = -.7; } scene.add(e.g); live.set(o.id,e); }
    e.o = o; e.n = i; e.hit.userData.e = e; });
  for (const [id,e] of live) if (!seen.has(id)) { live.delete(id); dying.push(e); }
}
D.pickHud = (() => { const r = new T.Raycaster(); return ndc => { r.setFromCamera(ndc,cam); const h = r.intersectObjects([...live.values()].map(e => e.hit),false)[0]; if (!h) return null; const e = h.object.userData.e; return e.o.a && !e.o.off ? { id:e.o.id, a:e.o.a, v:e.o.v } : { a:'none', id:null }; }; })();
D.hoverHud = id => { hot = id; };
D.after = (R,dt,t) => {
  const e1 = calm ? 1 : 1-Math.exp(-dt*11);
  for (const e of live.values()) { const o = e.o; e.born += dt; if (e.born < 0 && !calm) { e.g.visible = false; continue; } e.g.visible = true; e.kick = Math.max(0,e.kick-dt*4);
    const up = (hot === o.id && o.a && !o.off ? 1.04 : 1)*(1-e.kick*.12); e.s += (up-e.s)*e1; e.g.scale.setScalar(Math.max(.001,e.s));
    const bob = calm || !['barrel','card'].includes(o.kind) ? 0 : 1; e.g.position.x += (o.x-e.g.position.x)*e1; e.g.position.y += (o.y+bob*Math.sin(t*1.8+e.n*.9)*2-e.g.position.y)*e1; e.g.position.z += ((o.z||0)-e.kick*8-e.g.position.z)*e1;
    e.g.rotation.x += ((bob ? Math.sin(t*1.3+e.n)*.06-.06 : -.03)-e.g.rotation.x)*e1; e.g.rotation.y += ((bob ? Math.sin(t*1.1+e.n*1.7)*.1 : 0)-e.g.rotation.y)*e1; }
  for (let i = dying.length; i--;) { const e = dying[i]; e.s -= dt*7; if (e.s <= 0 || calm) { drop(e); dying.splice(i,1); } else { e.g.scale.setScalar(e.s); e.g.position.y -= dt*220; } }
  R.render(scene,cam);
};
function size(w,h){ W = w; H = h; cam.aspect = w/h; cam.position.z = h/2/Math.tan(cam.fov*Math.PI/360); cam.updateProjectionMatrix(); window.Hud.onSize?.(); }

/* ---------- Le grand panneau des scores, planté dans l'eau à côté de l'île ---------- */
const K = D.kit, BX = -70, BZ = 22, YAW = .3, SB = 2.7; let bd = null, bdKey = '';
function board({ rows, title, n }){   /* rows : [{ p, name, color, score, gain }] ou null pour une ligne encore cachée */
  const key = JSON.stringify([rows,title,fontsOk]); if (key === bdKey) return; bdKey = key; const cw = 1100, hh = 170, rh = n > 6 ? 112 : 128, ch = hh+n*rh+30, bw = 12, bh = bw*ch/cw;
  if (!bd || bd.n !== n) {
    if (bd) K.scene.remove(bd.g); const g = new T.Group(), b = new K.Build(), y0 = 1.5, top = y0+bh;
    for (const s of [-1,1]) { const x = s*(bw/2+.35); b.add(K.cyl(9),K.WOOD,x,top/2-.9,-.12,0,0,s*.012,.34,top+3.4,.34); b.add(K.cyl(9),K.TIP,x,top+.86,-.12,0,0,0,.4,.16,.4); for (const y of [y0+.7,top-.7]) for (let i = 0; i < 4; i++) b.add(new T.TorusGeometry(.38,.055,5,12),'#c9a56a',x,y+i*.11,-.12,Math.PI/2,0,0); b.add(K.ico,'#8f8a7a',x+s*.3,-.1,.5,1,2,0,.95,.6,.8); b.add(K.ico,'#a8a28f',x-s*.5,-.15,.7,2,1,0,.6,.5,.6);
      b.add(K.box,K.DARK,x+s*.55,top-1.5,.2,0,0,0,.9,.1,.1); b.add(K.box,'#39332c',x+s*.9,top-1.92,.2,0,0,0,.42,.08,.42); b.add(K.box,'#39332c',x+s*.9,top-2.5,.2,0,0,0,.42,.08,.42); }
    b.add(K.box,K.WOOD,0,top+.2,-.1,0,0,0,bw+1.6,.3,.5); b.add(K.box,K.WOOD,0,y0-.16,-.1,0,0,0,bw+1.3,.26,.5);
    for (let i = 0; i < 3; i++) b.add(K.pyr,['#cda95f','#d9b872','#e3c684'][i],0,top+.85+i*.42,-.1,0,0,0,(bw/2+1.5)*(1-i*.16),.95,1.5*(1-i*.24),.03);
    g.add(b.mesh()); const lamp = new K.Build(); for (const s of [-1,1]) lamp.add(K.box,'#ffc75a',s*(bw/2+1.25),top-2.21,.2,0,0,0,.32,.5,.32); const lm = lamp.mesh(new T.MeshBasicMaterial({ vertexColors:true })); lm.castShadow = false; g.add(lm);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(bw,bh),new T.MeshLambertMaterial({ map:tex })), back = new T.Mesh(new T.BoxGeometry(bw,bh,.3),new T.MeshLambertMaterial({ color:0x4a2a15 })); m.position.set(0,y0+bh/2,.17); back.position.set(0,y0+bh/2,0); back.castShadow = true; g.add(back,m);
    g.position.set(BX,0,BZ); g.rotation.y = YAW; g.scale.setScalar(SB); K.scene.add(g); bd = { g, c, tex, m, n }; D.boardMesh = m; D.board = { x:BX, y:(y0+bh/2+.55)*SB, z:BZ, yaw:YAW, w:(bw+2.4)*SB, h:(bh+2.8)*SB };
  }
  const g = bd.c.getContext('2d'); g.clearRect(0,0,cw,ch); wood(g,0,0,cw,hh-6,'deep',5,2.4); g.fillStyle = '#120600'; g.fillRect(0,hh-6,cw,6); write(g,title,cw/2,hh/2,cw-120,hh,96,{ font:HEAD });
  for (let i = 0; i < n; i++) { const y = hh+i*rh, q = rows[i], cy = y+rh/2; wood(g,0,y,cw,rh-5,i%2 ? 'wood' : 'deep',i*3+8,2.4); g.fillStyle = '#120600'; g.fillRect(0,y+rh-5,cw,5); if (!q) continue;
    if (q.p) { const c = ['#f0c244','#cfd6da','#cf8d4c'][q.p-1]; if (c) { dot(g,78,cy-2,41,c); write(g,q.p,78,cy,70,90,62,{ font:HEAD, tone:'paper', color:'#2b180c' }); } else write(g,q.p,78,cy,70,90,64,{ font:HEAD }); }
    dot(g,166,cy-2,19,q.color); write(g,q.name,206,cy,470,90,62,{ align:'left' }); if (q.gain) write(g,q.gain,838,cy,140,80,44,{ align:'right', weight:700, color:'#f0d3a0' }); write(g,q.score,cw-46,cy,170,90,70,{ align:'right' }); }
  wood(g,0,hh+n*rh,cw,30,'deep',9,2.4); g.fillStyle = '#2a2a2c'; for (const x of [22,cw-22]) for (let i = 0; i <= n; i++) { const y = i ? hh+(i-.5)*rh : hh/2; g.beginPath(); g.arc(x,y,8,0,7); g.fill(); } bd.tex.needsUpdate = true;
}
D.boardRow = v => { if (!bd) return -1; const ch = bd.c.height, rh = bd.n > 6 ? 112 : 128, i = Math.floor((v*ch-170)/rh); return i >= 0 && i < bd.n ? i : -1; };
/* les panneaux refont leur entrée quand l'écran de chargement s'en va */
D.renait = () => { let i = 0; for (const e of live.values()) e.born = -.25-(i++)*.05; };
D.boardShow = on => { if (bd) bd.g.visible = on; D.boardMesh = on && bd ? bd.m : null; };
window.Hud = { ok:true, set, board, press(id){ const e = live.get(id); if (e) e.kick = 1; } };
D.onSize = size; size(W,H);
document.fonts?.load && Promise.all([document.fonts.load('800 20px "Fira Sans"'),document.fonts.load('700 20px "Grenze Gotisch"')]).then(() => { fontsOk = 1; D.relabel(); window.Hud.onSize?.(); }).catch(() => {});
})();
