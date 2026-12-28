/* Moteur 3D : rendu HDR, ciel, mer, jour et nuit, construction des formes, collisions. Expose window.M3 */
(() => {
const T = window.THREE, stage = document.getElementById('stage'), M = window.M3 = { ok:false };
if (!T) return;
let R; try { R = new T.WebGLRenderer({ antialias:!matchMedia('(pointer:coarse)').matches, powerPreference:'high-performance' }); } catch (e) { return; }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.autoClear = false; R.info.autoReset = false; stage.prepend(R.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50,1,.12,2600); scene.fog = new T.FogExp2(0xbfe6f2,.0021);

const mix = (a,b,t) => a+(b-a)*t, clamp = (v,a,b) => v < a ? a : v > b ? b : v, smooth = (a,b,x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const rng = s => { s = (s*7919+13)%2147483646+1; return () => (s = (s*16807)%2147483647)/2147483647; };
const hash = (x,y) => { const s = Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); };
const noise = (x,y) => { const X = Math.floor(x), Y = Math.floor(y), u = x-X, v = y-Y, a = u*u*(3-2*u), b = v*v*(3-2*v); return mix(mix(hash(X,Y),hash(X+1,Y),a),mix(hash(X,Y+1),hash(X+1,Y+1),a),b); };
const fbm = (x,y,n=4) => { let a = .5, s = 0, k = 0; for (let i = 0; i < n; i++) { s += a*noise(x,y); k += a; x = x*2.03+17; y = y*2.01+9; a *= .5; } return s/k; };
const cc = new Map(), C = c => { let q = cc.get(c); if (!q) { q = new T.Color(c).convertSRGBToLinear(); cc.set(c,q); } return q; };

/* ---------- Constructeur : tout objet = formes simples déformées, fusionnées ---------- */
const prim = new WeakMap(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), S3 = new T.Vector3(), M4 = new T.Matrix4();
function data(g){ let d = prim.get(g); if (!d) { const n = g.index ? g.toNonIndexed() : g; if (g.userData.smooth && !n.attributes.normal) n.computeVertexNormals(); d = { p:n.attributes.position.array, n:g.userData.smooth ? n.attributes.normal.array : null }; prim.set(g,d); } return d; }
let seed = 7; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;
class Build {
  constructor(){ this.p = []; this.n = []; this.c = []; this.m = [new T.Matrix4()]; this.sw = null; this.d = []; this.z = 0; }
  /* début d'une pièce (planche, poutre, tuile) : sert à ne pas dessiner de loin ce qui ferait moins d'un pixel */
  piece(){ if (!this.z) this.d.push(this.p.length/3); }
  at(x,y,z,ry,s,fn,rx=0,rz=0){ const k = s || 1; this.piece(); this.m.push(this.m[this.m.length-1].clone().multiply(new T.Matrix4().compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry||0,rz,'YXZ')),S3.set(k,k,k)))); fn(this); this.m.pop(); return this; }
  add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx,jit=.05){
    this.piece(); const d = data(g), a = d.p, na = d.n, e = M4.compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'XYZ')),S3.set(sx,sy,sz)).premultiply(this.m[this.m.length-1]).elements, c = color.isColor ? color : C(color), k = 1+(rnd()-.5)*2*jit, P = this.p, N = this.n, L = this.c, r = c.r*k, gg = c.g*k, b = c.b*k;
    let ix, iy, iz; if (na) { ix = 1/(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]); iy = 1/(e[4]*e[4]+e[5]*e[5]+e[6]*e[6]); iz = 1/(e[8]*e[8]+e[9]*e[9]+e[10]*e[10]); }
    for (let i = 0; i < a.length; i += 9) { const q = [];
      for (let j = i; j < i+9; j += 3) { const X = a[j], Y = a[j+1], Z = a[j+2]; q.push(e[0]*X+e[4]*Y+e[8]*Z+e[12],e[1]*X+e[5]*Y+e[9]*Z+e[13],e[2]*X+e[6]*Y+e[10]*Z+e[14]);
        if (na) { const nx = na[j]*ix, ny = na[j+1]*iy, nz = na[j+2]*iz, ox = e[0]*nx+e[4]*ny+e[8]*nz, oy = e[1]*nx+e[5]*ny+e[9]*nz, oz = e[2]*nx+e[6]*ny+e[10]*nz, l = Math.hypot(ox,oy,oz) || 1; N.push(ox/l,oy/l,oz/l); } }
      if (!na) this.face(q); for (let j = 0; j < 9; j++) P.push(q[j]); L.push(r,gg,b,r,gg,b,r,gg,b); }
    return this; }
  face(q){ const ax = q[3]-q[0], ay = q[4]-q[1], az = q[5]-q[2], bx = q[6]-q[0], by = q[7]-q[1], bz = q[8]-q[2]; let x = ay*bz-az*by, y = az*bx-ax*bz, z = ax*by-ay*bx; const l = Math.hypot(x,y,z) || 1; x /= l; y /= l; z /= l; this.n.push(x,y,z,x,y,z,x,y,z); }
  /* triangle ou quadrilatère libre, dans le repère courant */
  poly(l,color,jit=.05){ this.piece(); const e = this.m[this.m.length-1].elements, w = l.map(([X,Y,Z]) => [e[0]*X+e[4]*Y+e[8]*Z+e[12],e[1]*X+e[5]*Y+e[9]*Z+e[13],e[2]*X+e[6]*Y+e[10]*Z+e[14]]), c = color.isColor ? color : C(color), k = 1+(rnd()-.5)*2*jit; for (let i = 1; i < w.length-1; i++) { const q = [...w[0],...w[i],...w[i+1]]; this.face(q); this.p.push(...q); for (let j = 0; j < 3; j++) this.c.push(c.r*k,c.g*k,c.b*k); } return this; }
  /* planche sciée à la main : boîte dont les coins sont un peu faux */
  plank(color,x,y,z,sx,sy,sz,o={}){ const j = o.j ?? .035, r = () => (rnd()-.5)*2, X = sx/2, Y = sy/2, Z = sz/2, m = Math.min(sx,sy,sz), jj = Math.min(j,m*.35), c = []; for (let i = 0; i < 8; i++) c.push([(i&1 ? X : -X)+r()*jj,(i&2 ? Y : -Y)+r()*jj*.7,(i&4 ? Z : -Z)+r()*jj]);
    const f = [[0,1,3,2],[5,4,6,7],[4,0,2,6],[1,5,7,3],[2,3,7,6],[4,5,1,0]], go = () => { this.piece(); this.z++; const base = color.isColor ? color : C(color), k = 1+r()*(o.c ?? .11), q = new T.Color(base.r*k,base.g*k,base.b*k); for (const a of f) this.poly([c[a[0]],c[a[3]],c[a[2]],c[a[1]]].reverse(),q,0); this.z--; };
    return o.rx || o.ry || o.rz || x || y || z ? this.at(x,y,z,o.ry||0,1,go,o.rx||0,o.rz||0) : (go(),this); }
  /* poutre ou cordage d'un point à un autre */
  rod(a,b,r,color,n=5,r2=r,jit=.05){ const v = new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), l = v.length(); if (l < 1e-4) return this; v.divideScalar(l); const u = Math.abs(v.y) > .9 ? new T.Vector3(1,0,0) : new T.Vector3(0,1,0), s = new T.Vector3().crossVectors(v,u).normalize(), t = new T.Vector3().crossVectors(s,v), at = (p,R,i) => { const q = i/n*6.2832, x = Math.cos(q)*R, y = Math.sin(q)*R; return [p[0]+s.x*x+t.x*y,p[1]+s.y*x+t.y*y,p[2]+s.z*x+t.z*y]; }; const c = color.isColor ? color : C(color), k = 1+(rnd()-.5)*2*jit, q = new T.Color(c.r*k,c.g*k,c.b*k); this.piece(); this.z++; for (let i = 0; i < n; i++) this.poly([at(a,r,i),at(b,r2,i),at(b,r2,i+1),at(a,r,i+1)],q,0); if (r > .05) { this.poly(Array.from({length:n},(_,i) => at(b,r2,n-i)),q,0); this.poly(Array.from({length:n},(_,i) => at(a,r,i)),q,0); } this.z--; return this; }
  /* cordage qui pend */
  rope(a,b,sag,r=.022,color='#c9b284',n=7){ let p = a; for (let i = 1; i <= n; i++) { const t = i/n, q = [mix(a[0],b[0],t),mix(a[1],b[1],t)-Math.sin(t*Math.PI)*sag,mix(a[2],b[2],t)]; this.rod(p,q,r,color,4,r,0); p = q; } return this; }
  geo(){ const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(this.p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3)); g.setAttribute('color',new T.Float32BufferAttribute(this.c,3)); g.userData.parts = Uint32Array.from(this.d); this.p = []; this.n = []; this.c = []; this.d = []; return g; }
  mesh(mat,parent,shadow=true){ const m = new T.Mesh(this.geo(),mat || MAT); m.castShadow = m.receiveShadow = shadow; m.matrixAutoUpdate = true; if (parent) parent.add(m); return m; }
}
/* version allégée d'un maillage : les triangles plus petits que s m² disparaissent (vue de loin, ombres) */
const allege = (g,s) => { const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, p = [], n = [], c = [], D = g.userData.parts || [], d = []; let u = 0; for (let i = 0; i < P.length; i += 9) { let neuf = 0; while (u < D.length && D[u]*3 <= i) { u++; neuf = 1; } if (neuf) d.push(p.length/3); const ax = P[i+3]-P[i], ay = P[i+4]-P[i+1], az = P[i+5]-P[i+2], bx = P[i+6]-P[i], by = P[i+7]-P[i+1], bz = P[i+8]-P[i+2]; if (Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx) < 2*s) continue; for (let j = i; j < i+9; j++) { p.push(P[j]); n.push(N[j]); c.push(K[j]); } } const q = new T.BufferGeometry(); q.setAttribute('position',new T.Float32BufferAttribute(p,3)); q.setAttribute('normal',new T.Float32BufferAttribute(n,3)); q.setAttribute('color',new T.Float32BufferAttribute(c,3)); q.userData.parts = Uint32Array.from(d); return q; };
const sm = g => { g.userData.smooth = true; return g; };
const G = { box:new T.BoxGeometry(1,1,1), pyr:new T.ConeGeometry(Math.SQRT2,1,4).rotateY(Math.PI/4), ico:new T.IcosahedronGeometry(1,0), ball:new T.IcosahedronGeometry(1,1), sph:sm(new T.SphereGeometry(1,14,10)), cy5:new T.CylinderGeometry(1,1,1,5), cy6:new T.CylinderGeometry(1,1,1,6), cy8:new T.CylinderGeometry(1,1,1,8), cy12:sm(new T.CylinderGeometry(1,1,1,14)), cy16:new T.CylinderGeometry(1,1,1,16), co4:new T.ConeGeometry(1,1,4), co5:new T.ConeGeometry(1,1,5), co8:new T.ConeGeometry(1,1,8), tor:new T.TorusGeometry(1,.12,6,18), torT:new T.TorusGeometry(1,.05,5,20), half:new T.SphereGeometry(1,12,6,0,6.2832,0,1.5708) };
/* tonneau et caisse réutilisés partout */
function barrel(b,x,y,z,s=1,ry=0,lie=0,col='#8a5a34'){ b.at(x,y+(lie ? .42*s : 0),z,ry,s,() => { const P = [[.33,0],[.4,.22],[.43,.48],[.4,.74],[.33,.96]], n = 11; for (let i = 0; i < n; i++) { const a = i/n*6.2832, e = (i+1)/n*6.2832, k = C(col).clone().multiplyScalar(.86+.28*hash(i,3)); for (let j = 0; j < 4; j++) { const [r,h] = P[j], [q,g] = P[j+1]; b.poly([[Math.cos(a)*r,h,Math.sin(a)*r],[Math.cos(a)*q,g,Math.sin(a)*q],[Math.cos(e)*q,g,Math.sin(e)*q],[Math.cos(e)*r,h,Math.sin(e)*r]],k,0); } } b.add(G.cy12,'#a87546',0,.93,0,0,0,0,.315,.03,.315); b.add(G.cy12,'#6d4426',0,.02,0,0,0,0,.315,.03,.315); for (const [h,r] of [[.1,.385],[.3,.432],[.66,.43],[.86,.385]]) b.add(G.torT,'#4a4d52',0,h,0,Math.PI/2,0,0,r-.012,r-.012,.75); },0,lie ? Math.PI/2 : 0); }
function crate(b,x,y,z,s=1,ry=0,open=0,col='#a9794a'){ b.at(x,y,z,ry,s,() => { const d = '#7a5230'; for (const q of [-1,1]) for (let i = 0; i < 4; i++) { b.plank(col,0,.12+i*.21,q*.4,.86,.19,.05); b.plank(col,q*.4,.12+i*.21,0,.05,.19,.78); } for (const q of [-1,1]) for (const e of [-1,1]) b.plank(d,q*.41,.43,e*.41,.1,.88,.1); for (const q of [-1,1]) for (const h of [.05,.81]) { b.plank(d,0,h,q*.435,.92,.1,.05); b.plank(d,q*.435,h,0,.05,.1,.9); } if (!open) for (let i = 0; i < 4; i++) b.plank(col,0,.86,-.31+i*.207,.84,.05,.19); else b.add(G.box,'#5b3c22',0,.5,0,0,0,0,.76,.03,.76); }); }

/* ---------- Textures calculées : veines d'eau, bruit, normales ---------- */
const TX = (() => { const n = 256, r = rng(5), k = 9, P = []; for (let i = 0; i < k*k; i++) P.push([(i%k+.15+r()*.7)/k,(Math.floor(i/k)+.15+r()*.7)/k]);
  const lat = q => { const a = Array.from({length:q*q},r); return (x,y) => { x = x*q; y = y*q; const X = Math.floor(x), Y = Math.floor(y), u = x-X, v = y-Y, s = u*u*(3-2*u), t = v*v*(3-2*v), g = (i,j) => a[((i%q+q)%q)+((j%q+q)%q)*q]; return mix(mix(g(X,Y),g(X+1,Y),s),mix(g(X,Y+1),g(X+1,Y+1),s),t); }; }, O = [4,8,16,32,64].map(lat), O2 = [3,6,12,24].map(lat), f = (O,x,y) => O.reduce((s,q,i) => s+q(x,y)*.5**(i+1),0)/(1-.5**O.length);
  const d = new Uint8Array(n*n*4), h = new Float32Array(n*n), e = new Uint8Array(n*n*4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x/n, v = y/n, wx = u+(O2[2](u,v)-.5)*.07, wy = v+(O2[2](v+.31,u)-.5)*.07, cx = Math.floor(wx*k), cy = Math.floor(wy*k); let a = 9, b = 9; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const X = cx+i, Y = cy+j, p = P[((X%k+k)%k)+((Y%k+k)%k)*k], q = Math.hypot(p[0]+Math.floor(X/k)-wx,p[1]+Math.floor(Y/k)-wy)*k; if (q < a) { b = a; a = q; } else if (q < b) b = q; } const i = (y*n+x)*4; d[i] = clamp((b-a)*255,0,255); d[i+1] = f(O,u,v)*255; d[i+2] = f(O2,u,v)*255; d[i+3] = 255; h[y*n+x] = f(O2,u,v)*1.2+f(O,v,u)*.9; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const g = (i,j) => h[((y+j+n)%n)*n+(x+i+n)%n], i = (y*n+x)*4; e[i] = clamp(128+(g(-1,0)-g(1,0))*1100,0,255); e[i+1] = clamp(128+(g(0,-1)-g(0,1))*1100,0,255); e[i+2] = h[y*n+x]*110; e[i+3] = 255; }
  const tex = a => { const t = new T.DataTexture(a,n,n,T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; return [tex(d),tex(e)]; })();

/* ---------- Valeurs partagées par tous les matériaux ---------- */
const U = { uT:{ value:0 }, uTex:{ value:TX[0] }, uNor:{ value:TX[1] }, uNight:{ value:0 }, uSunD:{ value:new T.Vector3(0,1,0) }, uSunC:{ value:new T.Color(1,1,1) }, uTop:{ value:new T.Color(.1,.4,.9) }, uLow:{ value:new T.Color(.7,.9,1) }, uHero:{ value:new T.Vector3(0,-99,0) }, uWind:{ value:1 }, uMap:{ value:null }, uMapS:{ value:460 }, uIsl:{ value:Array.from({length:5},() => new T.Vector4(0,0,0,0)) }, uHull:{ value:Array.from({length:6},() => new T.Vector4(0,0,1,0)) }, uHullS:{ value:Array.from({length:6},() => new T.Vector2(0,0)) }, uWake:{ value:Array.from({length:24},() => new T.Vector4(0,0,0,0)) }, uRip:{ value:Array.from({length:8},() => new T.Vector4(0,0,-99,0)) }, uSea:{ value:1 }, uLamp:{ value:1 }, uIn:{ value:0 }, uHit:{ value:new T.Vector4(0,0,-99,0) }, uSous:{ value:0 }, uEau:{ value:new T.Color(.02,.2,.26) }, uGz:{ value:null }, uEye:{ value:new T.Vector3() }, uHb:{ value:0 } };
const WAVE = [[.045,.032,.62,.17],[-.03,.058,.81,.12],[.11,-.07,1.25,.055]];
const FX = /* glsl */`uniform float uT,uNight,uIn,uSous;uniform sampler2D uTex;uniform vec3 uSunC,uSunD;varying vec3 vW;
float caus(vec2 p){float a=texture2D(uTex,p*.045+vec2(uT*.012,uT*.008)).r,b=texture2D(uTex,p*.036-vec2(uT*.010,-uT*.011)).r;return pow(1.-min(a,1.),6.)*pow(1.-min(b,1.),3.)*3.2+pow(1.-min(b,1.),9.)*.7;}`;
function patch(mat,o={}){ mat.onBeforeCompile = s => { Object.assign(s.uniforms,U,o.un||{});
  s.vertexShader = s.vertexShader.replace('#include <common>',`#include <common>\nvarying vec3 vW;uniform vec3 uSunD;${o.sway ? 'uniform float uT,uWind;uniform vec3 uHero;uniform vec4 uHit;attribute float sway;' : ''}${o.vdec||''}`)
    .replace('#include <project_vertex>',`${o.pre||''}vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
wp=modelMatrix*wp;${o.sway ? `float sw=sway;float ph=wp.x*.11+wp.z*.13;vec2 wd=vec2(sin(uT*1.1+ph)+.5*sin(uT*2.7+ph*2.3),cos(uT*.9+ph*1.3))*.055*uWind;wp.xz+=wd*sw;wp.y+=sin(uT*3.1+wp.x*1.7+wp.z)*.012*sw;vec2 hd=wp.xz-uHero.xz;float hl=length(hd);float push=(1.-smoothstep(.3,1.5,hl))*step(abs(wp.y-uHero.y-.8),1.5)*min(sw,1.);wp.xz+=hd/max(hl,.05)*push*.5;float ht=uT-uHit.z;if(ht>=0.&&ht<2.5){float q=(1.-smoothstep(2.5,5.,length(wp.xz-uHit.xy)))*exp(-ht*2.)*min(sw,2.);wp.xz+=vec2(sin(ht*16.),cos(ht*13.)*.5)*q*.16;}wp.y-=push*.22;` : ''}${o.vtx||''}
vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`)
    .replace('#include <shadowmap_vertex>',T.ShaderChunk.shadowmap_vertex.replace('vec4 shadowWorldPosition;','if(dot(shadowWorldNormal,uSunD)<0.)shadowWorldNormal=-shadowWorldNormal;vec4 shadowWorldPosition;'))
    .replace('#include <worldpos_vertex>',o.sway ? 'vec4 worldPosition=wp;' : `#include <worldpos_vertex>`);
  if (o.nrm) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);geometryNormal=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\n'+FX+(o.uni||'')).replace('#include <color_fragment>','#include <color_fragment>\n'+(o.col||''))
    .replace('#include <output_fragment>',`float dp=${o.sec ? '-9.' : '-vW.y'};
/* vu sous l'eau : le rouge s'éteint avec la profondeur, la lumière danse sur le fond */
if(uSous>.5){if(dp>0.){vec3 at=exp(-dp*vec3(.082,.024,.018));float up=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.5+.5;float c=caus(vW.xz+vW.y*.4)*exp(-dp*.045)*smoothstep(0.,.5,dp)*up*up;outgoingLight=(outgoingLight+diffuseColor.rgb*uSunC*c*1.5*max(uSunD.y,0.))*at;}}else{if(dp>-.35){float wet=smoothstep(-.35,-.02,dp);outgoingLight*=mix(1.,.72,wet);}if(dp>0.){float c=caus(vW.xz+vW.y*.4)*exp(-dp*.16)*smoothstep(0.,.5,dp);outgoingLight+=diffuseColor.rgb*uSunC*c*1.5*max(uSunD.y,0.);outgoingLight=mix(outgoingLight,vec3(.015,.21,.26)*(uSunC*.42+.02+uNight*.02),1.-exp(-dp*vec3(.30,.12,.13).g*1.5));outgoingLight*=mix(vec3(1.),vec3(.45,.95,1.),1.-exp(-dp*.5));}}${o.out||''}
outgoingLight=clamp(outgoingLight,vec3(0.),vec3(40.));
#include <output_fragment>`);
  }; mat.customProgramCacheKey = () => 'cap'+(o.key||'')+(o.sway ? 'S' : ''); return mat; }
const MAT = patch(new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }),{ key:'m' });
const SOLID = patch(new T.MeshLambertMaterial({ vertexColors:true }),{ key:'s' });
/* feuillage : lumière qui traverse */
const LEAF = patch(new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }),{ key:'l', sway:1, out:'float tr=pow(max(dot(normalize(vW-cameraPosition),uSunD),0.),3.);outgoingLight+=diffuseColor.rgb*uSunC*tr*.22*(1.-uIn);' });
const swayDepth = new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking, side:T.DoubleSide }); swayDepth.onBeforeCompile = s => { Object.assign(s.uniforms,U); s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT,uWind;attribute float sway;').replace('#include <project_vertex>',`vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
wp=modelMatrix*wp;float ph=wp.x*.11+wp.z*.13;wp.xz+=vec2(sin(uT*1.1+ph)+.5*sin(uT*2.7+ph*2.3),cos(uT*.9+ph*1.3))*.055*uWind*sway;gl_Position=projectionMatrix*viewMatrix*wp;`); };
/* lampes et fenêtres allumées */
const lampMat = (day) => { const m = new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms,U); s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNight,uT;').replace('#include <output_fragment>',`outgoingLight*=${day ? '2.6+.25*sin(uT*11.)+.2*sin(uT*17.3)' : 'mix(.2,2.4,uNight)'};\n#include <output_fragment>`); }; m.customProgramCacheKey = () => 'lamp'+day; return m; };
const FLAME = lampMat(1), LAMP = lampMat(0);
/* carreaux vus de l'intérieur : la couleur du ciel du moment */
const PANE = new T.MeshBasicMaterial({ side:T.DoubleSide }); PANE.onBeforeCompile = s => { Object.assign(s.uniforms,U); s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uLow,uTop;').replace('#include <output_fragment>','outgoingLight=mix(uLow,uTop,.18)*1.25;\n#include <output_fragment>'); };
const CLOTH = patch(new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }),{ key:'c', sway:1, out:'float tc=max(dot(-normalize(vNormal),(viewMatrix*vec4(uSunD,0.)).xyz)*(gl_FrontFacing?1.:-1.),0.);outgoingLight+=diffuseColor.rgb*uSunC*tc*.3;' });

/* ---------- Lumières ---------- */
const sun = new T.DirectionalLight(0xffffff,2), hemi = new T.HemisphereLight(0xffffff,0x887755,.9); sun.castShadow = true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun,sun.target,hemi);
const POOL = Array.from({length:touch ? 3 : 5},() => { const l = new T.PointLight(0xffa24a,0,14,1.8); l.userData = { s:null, k:0 }; scene.add(l); return l; }), lamps = [];
/* lampe : allumée la nuit, ou toujours si `always` (bougies, feu, intérieurs) */
function lamp(o){ const l = { x:0,y:0,z:0,color:'#ffb374',power:1.5,range:12,fire:0,always:0,room:null,parent:null,...o }; l.col = C(l.color); lamps.push(l); return l; }
const wp = new T.Vector3(); let poolAt = 0;
const lampPos = (l,v=wp) => { v.set(l.x,l.y,l.z); if (l.parent) l.parent.localToWorld(v); return v; };
function lights(dt,t,focus,room){ const n = U.uNight.value; poolAt -= dt;
  if (poolAt <= 0) { poolAt = .3; for (const l of lamps) { const on = l.always ? 1 : n; l.on = on; l.score = on < .05 || (l.room || null) !== (room || null) && l.room ? -1 : on*l.power/(1+lampPos(l).distanceTo(focus)**2*.02); if (room && !l.room) l.score *= .2; } const best = lamps.filter(l => l.score > .004).sort((a,b) => b.score-a.score).slice(0,POOL.length); for (const p of POOL) if (!best.includes(p.userData.s)) p.userData.next = null; else best.splice(best.indexOf(p.userData.s),1); for (const p of POOL) if (p.userData.next === null) p.userData.next = best.shift() || 0; }
  for (const p of POOL) { const u = p.userData; if (u.next !== undefined) { u.k = Math.max(0,u.k-dt*4); if (u.k <= 0) { u.s = u.next || null; u.next = undefined; } } else u.k = Math.min(1,u.k+dt*3); const s = u.s; if (!s) { p.intensity = 0; continue; } lampPos(s,p.position); p.color.copy(s.col); p.distance = s.range; const f = s.fire ? 1+.13*Math.sin(t*11+s.x*9)+.09*Math.sin(t*17.7+s.z*7) : 1+.03*Math.sin(t*6+s.x); p.intensity = s.power*f*u.k*(s.always ? 1 : n); if (s.fire) p.position.x += Math.sin(t*9)*.05; } }
/* halos : un seul nuage de points par décor */
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32,32,0,32,32,32); q.addColorStop(0,'rgba(255,255,255,1)'); q.addColorStop(.18,'rgba(255,255,255,.42)'); q.addColorStop(.5,'rgba(255,255,255,.1)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0,0,64,64); return new T.CanvasTexture(c); })();
function halos(parent){ const l = lamps.filter(q => q.parent === parent || !q.parent && parent === scene).filter(q => !q.halo && (q.halo = 1)); if (!l.length) return; const p = [], c = [], z = []; for (const q of l) { p.push(q.x,q.y,q.z); c.push(q.col.r,q.col.g,q.col.b); z.push((q.size || 1)*(q.fire ? 3.6 : 2.2),q.always ? 1 : 0); }
  const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setAttribute('color',new T.Float32BufferAttribute(c,3)); g.setAttribute('hz',new T.Float32BufferAttribute(z,2));
  const m = new T.ShaderMaterial({ uniforms:{ ...U, map:{ value:haloTex }, uH:HP }, transparent:true, depthWrite:false, blending:T.AdditiveBlending, vertexShader:`attribute vec2 hz;attribute vec3 color;uniform float uNight,uH,uT,uSous;varying vec4 c;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float d=-v.z;gl_PointSize=min(hz.x*uH/max(d,.5),uH*.8);float n=mix(uNight,max(uNight,.35),hz.y);c=vec4(color,n*(.42+.05*sin(uT*9.+position.x*5.))*exp(-d*mix(.004,.07,uSous))*smoothstep(.4,2.5,d));vec4 q=projectionMatrix*vec4(v.xy,v.z+.5,1.);gl_Position.z=min(gl_Position.z,q.z/q.w*gl_Position.w);}`, fragmentShader:`uniform sampler2D map;varying vec4 c;void main(){gl_FragColor=vec4(c.rgb*texture2D(map,gl_PointCoord).a*c.a,1.);}` }); const o = new T.Points(g,m); o.renderOrder = 9; parent.add(o); return o; }
const HP = { value:700 };

/* ---------- Jour et nuit ---------- */
/* heure, zénith, horizon, soleil, force, ambiance ciel, ambiance sol, force ambiance */
const K = (h,...c) => [h,...c.map(q => typeof q === 'string' ? C(q) : q)];
const DAY = [K(0,'#060c24','#183258','#8fb2ff',.75,'#5476bc','#22344a',.62),K(4.6,'#070d26','#1d3558','#8fb2ff',.5,'#4d6cb0','#1c2a3c',.5),K(5.7,'#24366a','#e08a6c','#ff9a5c',.0,'#8a86b0','#4a3c40',.55),K(6.5,'#3f74b8','#ffc79a','#ffb071',1.3,'#b5bfe0','#8a6a50',.75),K(8.2,'#2a7ccc','#b4dcec','#ffdba6',2.3,'#b4d2f0','#ab8c64',.86),K(12,'#1a6cc8','#9cd4ee','#ffedc8',2.6,'#b8d6f4','#b29a72',.9),K(16.5,'#2674c8','#b4d8e6','#ffdca6',2.6,'#b2d0ee','#ae8c62',.86),K(18.6,'#38619f','#ffbf86','#ffa055',1.75,'#c0b4d0','#a0704c',.8),K(19.7,'#26356e','#e88a5c','#ff7440',.0,'#7f7fb0','#54404a',.6),K(20.25,'#131d49','#6a5c80','#8fb2ff',.12,'#5f74b4','#2c2f48',.6),K(21,'#0a1332','#22386a','#8fb2ff',.55,'#5878c0','#22304a',.62),K(24,'#060c24','#183258','#8fb2ff',.75,'#5476bc','#22344a',.62)];
const sky0 = new T.Color(), sunDir = new T.Vector3(), moonDir = new T.Vector3(), sunCol = new T.Color(); let hour = 9;
function setHour(h){ h = ((h%24)+24)%24; hour = h; let i = 0; while (i < DAY.length-2 && h > DAY[i+1][0]) i++; const a = DAY[i], b = DAY[i+1], k = smooth(a[0],b[0],h), L = j => (tmp[j] ??= new T.Color()).copy(a[j]).lerp(b[j],k);
  U.uTop.value.copy(L(1)); U.uLow.value.copy(L(2)); const day = h > 5.7 && h < 19.7, ang = (h-5.6)/14.1*Math.PI, si = mix(a[4],b[4],k); sunDir.set(-Math.cos(ang)*.86,Math.sin(ang)*.86+.015,.5).normalize(); const am = ((h < 12 ? h+24 : h)-19.6)/10*Math.PI; moonDir.set(-Math.cos(am)*.8,Math.sin(am)*.75+.12,.55).normalize();
  sunCol.copy(L(3)); sun.color.copy(sunCol); sun.intensity = si; const d = day ? sunDir : moonDir; U.uSunD.value.copy(d); U.uSunC.value.copy(sunCol).multiplyScalar(si/2.4); hemi.color.copy(L(5)); hemi.groundColor.copy(L(6)); hemi.userData.i = mix(a[7],b[7],k); U.uNight.value = h > 12 ? smooth(18.7,20.4,h) : 1-smooth(4.9,6.5,h); scene.fog.color.copy(U.uLow.value).lerp(U.uTop.value,.18); skyM.uniforms.uSun.value.copy(sunDir); skyM.uniforms.uMoon.value.copy(moonDir); }
const tmp = [];
const skyM = new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, depthTest:true, fog:false, uniforms:{ uTop:U.uTop, uLow:U.uLow, uNight:U.uNight, uT:U.uT, uTex:U.uTex, uSunC:U.uSunC, uSous:U.uSous, uEau:U.uEau, uSun:{ value:new T.Vector3() }, uMoon:{ value:new T.Vector3() } },
  vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*900.,1.);gl_Position=p.xyww;gl_Position.z=p.w*.99999;}`,
  fragmentShader:`varying vec3 d;uniform vec3 uTop,uLow,uSun,uMoon,uSunC,uEau;uniform float uNight,uT,uSous;uniform sampler2D uTex;
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 v=normalize(d);if(uSous>.5){gl_FragColor=vec4(uEau*(1.+.55*max(v.y,0.)-.35*max(-v.y,0.)),1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
return;}float y=max(v.y,0.);vec3 c=mix(uLow,uTop,pow(y,.52));c=mix(c,uLow*1.08,exp(-y*9.)*.55);
float s=max(dot(v,uSun),0.);c+=vec3(1.,.72,.42)*(pow(s,6.)*.10+pow(s,60.)*.28)*(1.-uNight);c+=vec3(1.,.93,.78)*smoothstep(.99925,.9996,s)*9.*(1.-uNight);
if(uNight>.01){vec3 p=v*150.,i=floor(p),f=fract(p)-.5;float r=h1(i);float st=step(.968,r)*smoothstep(.36,.0,length(f))*(.55+.45*sin(uT*(1.5+r*3.)+r*90.));vec3 p2=v*330.,i2=floor(p2);float r2=h1(i2+7.);st+=step(.975,r2)*smoothstep(.5,.1,length(fract(p2)-.5))*.35;
float mw=exp(-pow(dot(v,normalize(vec3(.55,.45,-.7)))*3.2,2.))*(texture2D(uTex,v.xz*.55+v.y*.2).g*.9+.1);c+=(vec3(.85,.92,1.)*st*1.7+vec3(.20,.24,.42)*mw*.34+vec3(.35,.3,.5)*mw*step(.93,r2)*.35)*uNight*smoothstep(.0,.22,v.y);
float m=dot(v,uMoon);vec3 q=normalize(cross(uMoon,vec3(0.,1.,0.)));vec2 mp=vec2(dot(v,q),dot(v,cross(q,uMoon)));float md=smoothstep(.9989,.9991,m);c=mix(c,vec3(1.,.97,.86)*(1.45-.55*texture2D(uTex,mp*4.+.3).g*step(.5,texture2D(uTex,mp*6.).b+.1)),md*uNight);c+=vec3(.45,.6,1.)*(pow(max(m,0.),220.)*.5+pow(max(m,0.),14.)*.10)*uNight;}
if(v.y>.015){vec2 p=v.xz/(v.y+.16);float a=texture2D(uTex,p*.075+uT*.0009).g*.62+texture2D(uTex,p*.21-uT*.0013).b*.26+texture2D(uTex,p*.62+uT*.002).g*.12;float cl=smoothstep(.50,.74,a)*smoothstep(.015,.2,v.y);float b=texture2D(uTex,(p+uSun.xz*.35)*.075+uT*.0009).g;vec3 lit=mix(uLow*1.05+uSunC*.42,uTop*.5+uLow*.42,smoothstep(.45,.75,b));lit=mix(lit,uLow*.8+vec3(.02),uNight*.9);c=mix(c,lit,cl*.78);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}` });
const sky = new T.Mesh(new T.SphereGeometry(1,32,20),skyM); sky.frustumCulled = false; sky.renderOrder = 2; scene.add(sky);

/* ---------- La mer ---------- */
const seaG = (() => { const N = touch ? 92 : 150, A = touch ? 88 : 128, p = [0,0,0], ix = []; for (let k = 0; k < N; k++) { const j = k*149/(N-1), r = 1.1*Math.exp(j*.0512)+j*.55; for (let i = 0; i < A; i++) { const a = (i+(k%2)*.5)/A*6.28318; p.push(Math.cos(a)*r,0,Math.sin(a)*r); } } for (let i = 0; i < A; i++) ix.push(0,1+(i+1)%A,1+i); for (let j = 0; j < N-1; j++) for (let i = 0; i < A; i++) { const a = 1+j*A+i, b = 1+j*A+(i+1)%A, c = a+A, d = b+A; ix.push(a,b,d,a,d,c); } const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i) => i%3 === 1 ? 1 : 0),3)); g.setIndex(ix); return g; })();
const seaMat = new T.MeshLambertMaterial({ transparent:true, side:T.DoubleSide });
const DEPTH = `uniform sampler2D uMap;uniform float uMapS;uniform vec4 uIsl[5];
vec2 dmap(vec2 p){vec2 q=p/(2.*uMapS)+.5;vec2 r=vec2(-16.,9.);if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){r=texture2D(uMap,q).rg;float e=max(abs(q.x-.5),abs(q.y-.5))*2.;r.x=mix(r.x,-16.,smoothstep(.93,1.,e));}for(int i=0;i<5;i++)if(uIsl[i].z>0.){float k=length(p-uIsl[i].xy)/uIsl[i].z;r.x=max(r.x,mix(1.2,-16.,smoothstep(.72,2.1,k)));}return r;}`;
const WGL = WAVE.map(w => `h+=sin(p.x*${w[0].toFixed(4)}*6.2832+p.y*${w[1].toFixed(4)}*6.2832+uT*${w[2].toFixed(3)}*2.)*${w[3].toFixed(4)};`).join('');
seaMat.onBeforeCompile = s => { Object.assign(s.uniforms,U);
  s.vertexShader = s.vertexShader.replace('#include <common>',`#include <common>\nuniform float uT,uSea;varying vec3 vW;varying float vH;${DEPTH}`).replace('#include <project_vertex>',`vec4 wq=modelMatrix*vec4(transformed,1.);vec2 p=wq.xz;float h=0.;${WGL}float dk=smoothstep(.2,7.,-dmap(p).x);h*=mix(.28,1.,dk)*uSea;wq.y=h;vH=h;vW=wq.xyz;vec4 mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;`).replace('#include <worldpos_vertex>','vec4 worldPosition=wq;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uT,uNight,uSous;uniform sampler2D uTex,uNor;uniform vec3 uTop,uLow,uSunD,uSunC,uEau;uniform vec4 uHull[6];uniform vec2 uHullS[6];uniform vec4 uWake[24];uniform vec4 uRip[8];varying vec3 vW;varying float vH;${DEPTH}`)
  .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
  .replace('#include <output_fragment>',`
vec2 P=vW.xz;for(int i=0;i<6;i++){if(uHullS[i].x>0.){vec2 q=P-uHull[i].xy;q=vec2(q.x*uHull[i].z-q.y*uHull[i].w,q.x*uHull[i].w+q.y*uHull[i].z);q/=uHullS[i];if(pow(abs(q.x),2.6)+q.y*q.y<1.)discard;}}
/* la surface vue d'en dessous : le ciel dans un disque clair, miroir sombre autour */
if(uSous>.5){vec3 d=normalize(vW-cameraPosition);vec2 m1=texture2D(uNor,P*.021+vec2(uT*.010,uT*.007)).rg-.5,m2=texture2D(uNor,P*.071-vec2(uT*.014,-uT*.017)).rg-.5,m3=texture2D(uNor,P*.23+vec2(-uT*.03,uT*.024)).rg-.5;vec2 mm=m1*1.1+m2*1.+m3*.45;vec3 N=normalize(vec3(mm.x*.62,1.,mm.y*.62));float ct=dot(d,N);vec3 rr=refract(d,-N,1.33);float k=smoothstep(.60,.76,ct);vec3 sk=mix(uLow,uTop,pow(max(rr.y,0.),.6))*1.15+uSunC*(pow(max(dot(rr,uSunD),0.),240.)*7.+pow(max(dot(rr,uSunD),0.),14.)*.35);float vn=pow(1.-min(texture2D(uTex,(P+mm*3.)*.05+uT*.006).r*2.2,1.),4.);vec3 c=mix(uEau*(.75+.9*vn),sk*vec3(.62,.93,.98),k)+uEau*vn*.5;outgoingLight=c;diffuseColor.a=1.;}else{
vec2 dm=dmap(P);float dep=max(-dm.x+vH,0.);vec3 V=cameraPosition-vW;float D=length(V);V/=D;float far=smoothstep(30.,420.,D);
vec2 n1=texture2D(uNor,P*.021+vec2(uT*.010,uT*.007)).rg-.5,n2=texture2D(uNor,P*.071-vec2(uT*.014,-uT*.017)).rg-.5,n3=texture2D(uNor,P*.23+vec2(-uT*.03,uT*.024)).rg-.5;
vec2 nn=(n1*.9+n2*.8+n3*.26*(1.-far))*mix(.5,.26,far);float rp=0.;
for(int i=0;i<8;i++){float a=uT-uRip[i].z;if(a>=0.&&a<3.2){vec2 q=P-uRip[i].xy;float l=length(q),r=a*(1.7+uRip[i].w*.8);float w=exp(-pow((l-r)*2.6,2.))*(1.-a/3.2)*uRip[i].w;nn+=q/max(l,.1)*w*.55*sin((l-r)*9.);rp+=w*.5+uRip[i].w*exp(-l*l*2.)*exp(-a*2.2)*.9;}}
vec3 N=normalize(vec3(nn.x,1.,nn.y));float sh=receiveShadow?getShadowMask():1.;
float pat=texture2D(uTex,P*.0045+uT*.0007).b;vec3 sha=vec3(.20,.86,.78),mid=vec3(.028,.56,.62),deep=vec3(.012,.235,.42);vec3 body=mix(sha,mid,smoothstep(.0,3.2,dep));body=mix(body,deep,smoothstep(2.6,13.5,dep+(pat-.5)*5.));
float li=.30+.62*sh;vec3 sk=mix(uLow,uTop,.45);vec3 sw=mix(vec3(dot(uSunC,vec3(.36,.36,.28))),uSunC,.28);body*=sw*li*.92+mix(sk,uTop+.12,.45)*.38+vec3(.004,.007,.014);
body+=vec3(.05,.55,.48)*uSunC*max(vH,0.)*.55;
float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 Rf=reflect(-V,N);Rf.y=abs(Rf.y);vec3 rs=mix(uLow,uTop,pow(Rf.y,.40)*.9+.1);float cl=texture2D(uTex,Rf.xz/(Rf.y+.25)*.075+uT*.0009).g;rs=mix(rs,uLow*1.05+uSunC*.25,smoothstep(.5,.74,cl)*.5)*vec3(.74,.93,1.);vec3 c=mix(body,rs,F*mix(.55,.58,far)*(.45+.55*sh));
vec3 Hh=normalize(uSunD+V);float sp=pow(max(dot(N,Hh),0.),260.);float gl=pow(max(dot(normalize(vec3(nn.x*2.4,1.,nn.y*2.4)),Hh),0.),900.);c+=uSunC*(sp*1.6+gl*2.6)*sh*mix(1.,2.2,uNight);
#if NUM_POINT_LIGHTS > 0
for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 lp=(vec4(pointLights[i].position-viewMatrix[3].xyz,0.)*viewMatrix).xyz;vec3 Ld=lp-vW;float l=length(Ld);Ld/=l;float at=pow(clamp(1.-l/(pointLights[i].distance*2.2),0.,1.),1.5);vec3 hh=normalize(Ld+V);c+=pointLights[i].color*at*(pow(max(dot(normalize(vec3(nn.x*1.3,1.,nn.y*1.3)),hh),0.),90.)*1.3+.05*body*max(Ld.y,0.)*8.);}
#endif
/* veines blanches à la surface, puis écume au bord et autour des objets */
vec2 wa=(texture2D(uTex,P*.016+uT*.004).gb-.5)*5.;float L1=texture2D(uTex,(P+wa)*.0135+vec2(uT*.0022,uT*.0014)).r,L2=texture2D(uTex,(P-wa)*.030-vec2(uT*.0030,-uT*.0020)).r,br=texture2D(uTex,P*.011-uT*.0011).g;
float ln=smoothstep(.038,.008,L1)*smoothstep(.48,.64,br)*.75+smoothstep(.075,.02,L2)*smoothstep(.55,.70,texture2D(uTex,P*.019+.4).b)*.42*(1.-far);ln*=(1.-smoothstep(50.,280.,D))*mix(1.,.5,smoothstep(5.,14.,dep));
float bn=texture2D(uTex,P*.085+uT*.012).g,edge=dep+(bn-.5)*.55;float wv=sin(dep*3.6-uT*1.15+bn*5.+texture2D(uTex,P*.02).b*6.);
float fm=smoothstep(.34,.06,edge)*.95+smoothstep(.72,1.,wv)*smoothstep(1.7,.25,dep)*smoothstep(.38,.6,bn)*.62;
float ob=dm.y;fm+=smoothstep(.62,.08,ob+(bn-.5)*.8+sin(uT*1.4+P.x)*.10)*.6*step(.0,8.9-ob);
float wk=0.;for(int i=0;i<24;i++){if(uWake[i].w>0.){float l=length(P-uWake[i].xy)/uWake[i].z;wk+=uWake[i].w*smoothstep(1.,.35,l)*(.35+smoothstep(.5,.95,l)*.9);}}fm+=min(wk,1.)*smoothstep(.40,.66,bn+wk*.12);
for(int i=0;i<6;i++){if(uHullS[i].x>0.){vec2 q=P-uHull[i].xy;q=vec2(q.x*uHull[i].z-q.y*uHull[i].w,q.x*uHull[i].w+q.y*uHull[i].z);float m=min(uHullS[i].x,uHullS[i].y);q/=uHullS[i]+.35;float e=(pow(pow(abs(q.x),2.6)+q.y*q.y,.5)-1.)*m;fm+=smoothstep(.5,.0,e)*smoothstep(.36,.62,bn+smoothstep(.3,.0,e)*.3)*.7;}}
fm+=min(rp,1.)*smoothstep(.35,.6,bn+rp*.25);
vec3 fc=vec3(.96,.99,1.)*(uSunC*(.35+.65*sh)*.95+sk*.42+.01);c=mix(c,fc,clamp(ln*.55+fm,0.,.93));
float a=mix(.30,.97,smoothstep(.0,5.2,dep));a=max(a,F*.9);a=clamp(max(a,min(fm+ln,1.)*.95),0.,1.);a*=smoothstep(.0,.05,dep);a=mix(a,1.,far);outgoingLight=c;diffuseColor.a=a;}
#include <output_fragment>`); };
seaMat.customProgramCacheKey = () => 'mer';
const sea = new T.Mesh(seaG,seaMat); sea.frustumCulled = false; sea.receiveShadow = true; sea.renderOrder = 4; scene.add(sea);
/* fond marin lointain, sous tout */
const floorDeep = new T.Mesh(new T.CircleGeometry(2400,40).rotateX(-Math.PI/2),patch(new T.MeshLambertMaterial({ color:C('#b7a77a') }),{ key:'fond', col:'if(max(abs(vW.x),abs(vW.z))<459.9)discard;diffuseColor.rgb*=.72+.3*texture2D(uTex,vW.xz*.021).g+.2*texture2D(uTex,vW.xz*.13).b;' })); floorDeep.position.y = -22; floorDeep.receiveShadow = false; scene.add(floorDeep); U.floor = floorDeep;
const swell = (x,z,t,h=-16) => { let s = 0; for (const w of WAVE) s += Math.sin(x*w[0]*6.2832+z*w[1]*6.2832+t*w[2]*2)*w[3]; return s*mix(.28,1,smooth(.2,7,-h))*U.uSea.value; };
let ripI = 0; const ripple = (x,z,k=1) => { U.uRip.value[ripI].set(x,z,U.uT.value,k); ripI = (ripI+1)%8; };

/* ---------- Étincelles, gouttes, fumée ---------- */
const NP = 900, pp = new Float32Array(NP*3).fill(-999), pc = new Float32Array(NP*4), ps = new Float32Array(NP), pv = Array.from({length:NP},() => [0,0,0,0,1,6,0,1]), pg = new T.BufferGeometry(); let pi = 0, live = 0; pg.setAttribute('position',new T.BufferAttribute(pp,3)); pg.setAttribute('color',new T.BufferAttribute(pc,4)); pg.setAttribute('sz',new T.BufferAttribute(ps,1));
const pts = new T.Points(pg,new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uH:HP }, vertexShader:`attribute float sz;attribute vec4 color;uniform float uH;varying vec4 c;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(sz*uH/max(-v.z,.4),uH*.4);}`, fragmentShader:`varying vec4 c;void main(){float l=length(gl_PointCoord-.5);float a=smoothstep(.5,.28,l)*c.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` })); pts.frustumCulled = false; pts.renderOrder = 8; scene.add(pts);
/* o : s vitesse, up, g gravité, z taille, l durée, grow, a opacité, k brillance */
function puff(x,y,z,color,n,o={}){ const c = C(color), k = o.k||1; for (let i = 0; i < n; i++) { const a = Math.random()*6.283, u = Math.random()*2-1, r = Math.sqrt(1-u*u)*(o.s ?? 2)*(.4+Math.random()*.6), j = o.r||0; pp.set([x+(Math.random()-.5)*j,y+(Math.random()-.5)*j*.4,z+(Math.random()-.5)*j],pi*3); pc.set([c.r*k,c.g*k,c.b*k,o.a ?? 1],pi*4); ps[pi] = (o.z ?? .12)*(.6+Math.random()*.8); const l = (o.l ?? 1)*(.6+Math.random()*.7); pv[pi] = [Math.cos(a)*r,u*(o.s ?? 2)*.5+(o.up ?? 2)*(.5+Math.random()*.7),Math.sin(a)*r,l,l,o.g ?? 7,o.grow||0,o.a ?? 1,o.bulle||0]; pi = (pi+1)%NP; } live = 1; }
const splash = (x,z,k=1) => { const y = .1; puff(x,y,z,'#eafcff',Math.round(18+34*k),{ s:1.1+1.7*k, up:2.2+3.4*k, z:.09+.07*k, l:.9+.3*k, g:9, a:.85, r:.4 }); ripple(x,z,.5+k); };
function motes(dt){ if (!live) return; live = 0; for (let i = 0; i < NP; i++) { const v = pv[i]; if (v[3] <= 0) continue; live = 1; v[3] -= dt; v[1] -= v[5]*dt; pp[i*3] += v[0]*dt; pp[i*3+1] += v[1]*dt; pp[i*3+2] += v[2]*dt; if (v[8] && pp[i*3+1] > -.06) { v[3] = 0; pp[i*3+1] = -999; continue; } ps[i] += v[6]*dt; pc[i*4+3] = v[7]*Math.min(1,v[3]/v[4]*1.6); if (v[3] <= 0) pp[i*3+1] = -999; } pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.sz.needsUpdate = true; }

/* ---------- Rendu final : occlusion ambiante, halo lumineux, étalonnage ---------- */
let rt = null, aoT, bl1, bl2, bl3, bl4, post = !!R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'));
/* pr : points dessinés par point d'écran, prMax : plafond si l'appareil a de la marge, net : renfort des contours fins */
const QM = { ao:!touch, bloom:true, pr:Math.min(devicePixelRatio||1,touch ? 2 : 1.7), prMax:Math.min(devicePixelRatio||1,touch ? 2.4 : 2), max:touch ? 2.6e6 : 5.2e6, msaa:4, net:.6 };
const fsq = new T.Mesh(new T.BufferGeometry(),null), fcam = new T.OrthographicCamera(-1,1,1,-1,0,1), fsc = new T.Scene(); fsq.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); fsq.frustumCulled = false; fsc.add(fsq);
const FV = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fm = (u,f) => new T.ShaderMaterial({ uniforms:u, vertexShader:FV, fragmentShader:'varying vec2 v;\n'+f, depthTest:false, depthWrite:false });
const aoM = fm({ d:{ value:null }, ip:{ value:new T.Matrix4() }, pj:{ value:new T.Vector4() }, px:{ value:new T.Vector2() } },`uniform sampler2D d;uniform mat4 ip;uniform vec4 pj;uniform vec2 px;
vec3 vp(vec2 u){u=(floor(u/px)+.5)*px;float z=texture2D(d,u).r;vec4 q=ip*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
void main(){float z0=texture2D(d,v).r;if(z0>.99999){gl_FragColor=vec4(1.);return;}vec3 p=vp(v);if(-p.z>170.){gl_FragColor=vec4(1.);return;}vec3 a=vp(v+vec2(px.x,0.))-p,a2=p-vp(v-vec2(px.x,0.));vec3 b=vp(v+vec2(0.,px.y))-p,b2=p-vp(v-vec2(0.,px.y));a=abs(a.z)<abs(a2.z)?a:a2;b=abs(b.z)<abs(b2.z)?b:b2;vec3 n=normalize(cross(a,b));
float R=mix(.55,2.6,clamp(-p.z/60.,0.,1.));float rs=R*pj.x/-p.z;rs=clamp(rs,px.y*3.,.16);vec2 tq=mod(floor(gl_FragCoord.xy),4.);float an=(mod(tq.x*5.+tq.y*4.,16.)+.5)/16.*6.2832,o=0.;for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;float t=an+f*17.6;vec2 u=v+vec2(cos(t)*pj.y,sin(t))*rs*f;vec3 q=vp(u)-p;float l=length(q);o+=max(dot(n,q/max(l,.001))-.15,0.)*smoothstep(R*1.5,R*.2,l);}
if(!(o>=0.))o=0.;gl_FragColor=vec4(vec3(pow(clamp(1.-o*.235,0.,1.),1.45)),1.);}`);
const brM = fm({ t:{ value:null }, px:{ value:new T.Vector2() } },`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*px;vec3 q=texture2D(t,v+o).rgb;q=(q.r>=0.&&q.g>=0.&&q.b>=0.)?min(q,vec3(12.)):vec3(0.);c+=q/(1.+max(q.r,max(q.g,q.b))*.25);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.15,2.2,l),1.);}`);
const blM = fm({ t:{ value:null }, s:{ value:new T.Vector2() } },`uniform sampler2D t;uniform vec2 s;void main(){vec3 c=texture2D(t,v).rgb*.2270;c+=(texture2D(t,v+s*1.385).rgb+texture2D(t,v-s*1.385).rgb)*.3162;c+=(texture2D(t,v+s*3.231).rgb+texture2D(t,v-s*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`);
const GRADE = { exp:{ value:.86 }, tint:{ value:new T.Vector3(1,1,1) }, under:{ value:0 } };
const coM = fm({ t:{ value:null }, ao:{ value:null }, b1:{ value:null }, b2:{ value:null }, d:{ value:null }, px:{ value:new T.Vector2() }, useAo:{ value:1 }, net:{ value:.5 }, uNight:U.uNight, ...GRADE },`uniform sampler2D t,ao,b1,b2,d;uniform vec2 px;uniform float exp,useAo,uNight,under,net;uniform vec3 tint;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sain(vec2 u){vec3 c=texture2D(t,u).rgb;return (c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<9e3&&c.g<9e3&&c.b<9e3)?c:vec3(-1.);}
void main(){vec3 c=sain(v);if(c.r<0.){c=sain(v+vec2(0.,2.)*px);if(c.r<0.)c=sain(v-vec2(0.,2.)*px);if(c.r<0.)c=sain(v+vec2(2.,0.)*px);c=max(c,0.);}
if(net>.01){vec2 e=px*.5;vec3 q0=max(texture2D(t,v+vec2(e.x,0.)).rgb,0.),q1=max(texture2D(t,v-vec2(e.x,0.)).rgb,0.),q2=max(texture2D(t,v+vec2(0.,e.y)).rgb,0.),q3=max(texture2D(t,v-vec2(0.,e.y)).rgb,0.);q0/=1.+max(q0.r,max(q0.g,q0.b));q1/=1.+max(q1.r,max(q1.g,q1.b));q2/=1.+max(q2.r,max(q2.g,q2.b));q3/=1.+max(q3.r,max(q3.g,q3.b));vec3 cc=c/(1.+max(c.r,max(c.g,c.b))),lo=min(cc,min(min(q0,q1),min(q2,q3))),hi=max(cc,max(max(q0,q1),max(q2,q3))),mg=(hi-lo)*.10;cc=clamp(cc+(cc-(q0+q1+q2+q3)*.25)*net,max(lo-mg,0.),min(hi+mg,.985));if(cc.r>=0.&&cc.g>=0.&&cc.b>=0.)c=cc/(1.-min(max(cc.r,max(cc.g,cc.b)),.985));}
if(useAo>.5){float a=0.;vec2 bb=(floor(v/px-.5)-.5)*px;for(int j=0;j<4;j++)for(int i=0;i<4;i++)a+=texture2D(ao,bb+vec2(float(i),float(j))*px).r;a*=.0625;float l=dot(c,vec3(.333));c*=mix(vec3(a),vec3(1.),clamp(l*.35-.3,0.,.8));}
c+=texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75;c*=exp*tint*.74;c=film(c);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,mix(1.05,1.0,uNight));c=mix(c,c*vec3(.35,.8,.85)+vec3(0.,.05,.07),under);
vec2 q=v-.5;c*=1.-dot(q,q)*.34;c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));float dn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))/255.;gl_FragColor=vec4(c+dn-.002,1.);}`);
function size(w,h){ M.vw = w; M.vh = h; const pr = QM.vu = Math.min(QM.pr,Math.max(1,Math.sqrt(QM.max/(w*h)))); R.setPixelRatio(pr); R.setSize(w,h); cam.aspect = w/h; cam.updateProjectionMatrix(); const W = Math.max(2,Math.floor(w*pr)), H = Math.max(2,Math.floor(h*pr)); HP.value = H;
  for (const q of [rt,aoT,bl1,bl2,bl3,bl4]) { q?.depthTexture?.dispose(); q?.dispose(); } rt = null; if (!post) return; rt = new T.WebGLRenderTarget(W,H,{ type:T.HalfFloatType, minFilter:T.LinearFilter, magFilter:T.LinearFilter, samples:QM.msaa }); rt.depthTexture = new T.DepthTexture(W,H,T.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter;
  const q = (k,type=T.HalfFloatType) => new T.WebGLRenderTarget(Math.max(2,W>>k),Math.max(2,H>>k),{ type, depthBuffer:false }); aoT = q(1,T.UnsignedByteType); aoT.texture.minFilter = aoT.texture.magFilter = T.LinearFilter; bl1 = q(2); bl2 = q(2); bl3 = q(4); bl4 = q(4); }
/* prépare la carte graphique : dessine c en quelques points seulement, dans la vraie cible, pour que programmes, sommets et textures soient déjà en place */
function amorce(c){ const z = rt, tm = R.toneMapping; if (z) { z.viewport.set(0,0,4,4); R.setRenderTarget(z); } else { R.toneMapping = T.ACESFilmicToneMapping; R.setRenderTarget(null); } R.render(scene,c); if (z) z.viewport.set(0,0,z.width,z.height); R.toneMapping = tm; R.setRenderTarget(null); }
const pass = (m,to) => { fsq.material = m; R.setRenderTarget(to); R.render(fsc,fcam); };
function render(){ R.info.reset(); M.leger?.place();
  if (!rt) { R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05*GRADE.exp.value; R.setRenderTarget(null); R.clear(); R.render(scene,cam); R.toneMapping = T.NoToneMapping; return; }
  R.setRenderTarget(rt); if (rt.pas !== !QM.ao) { rt.pas = !QM.ao; R.properties.get(rt).__ignoreDepthValues = rt.pas; } R.clear(); R.render(scene,cam); const w = rt.width, h = rt.height, auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
  if (QM.ao) { aoM.uniforms.d.value = rt.depthTexture; aoM.uniforms.ip.value.copy(cam.projectionMatrixInverse); aoM.uniforms.pj.value.set(cam.projectionMatrix.elements[5]*.5,h/w,0,0); aoM.uniforms.px.value.set(1/w,1/h); pass(aoM,aoT); }
  if (QM.bloom) { brM.uniforms.t.value = rt.texture; brM.uniforms.px.value.set(1/w,1/h); pass(brM,bl1); const bl = (s,d,x,y) => { blM.uniforms.t.value = s.texture; blM.uniforms.s.value.set(x/d.width,y/d.height); pass(blM,d); }; bl(bl1,bl2,1,0); bl(bl2,bl1,0,1); bl(bl1,bl3,1,0); bl(bl3,bl4,0,1); bl(bl4,bl3,1.8,0); bl(bl3,bl4,0,1.8); }
  const u = coM.uniforms; u.t.value = rt.texture; u.ao.value = aoT.texture; u.b1.value = bl1.texture; u.b2.value = bl4.texture; u.px.value.set(2/w,2/h); u.useAo.value = QM.ao ? 1 : 0; u.net.value = QM.net; pass(coM,null); R.shadowMap.autoUpdate = auto; }
/* l'ombre suit le regard, calée sur ses propres pixels pour ne pas trembler */
const sx = new T.Vector3(), sy = new T.Vector3(); let shBox = 0;
function shadow(focus,box){ const d = U.uSunD.value, c = sun.shadow.camera; if (Math.abs(box-shBox) > .5) { shBox = box; c.left = c.bottom = -box; c.right = c.top = box; c.near = 1; c.far = 420; c.updateProjectionMatrix(); sun.shadow.normalBias = box/760+.018; } const y = Math.max(d.y,.17); wp.set(d.x,y,d.z).normalize(); sx.set(0,1,0).cross(wp).normalize(); sy.copy(wp).cross(sx); const px = 2*box/sun.shadow.mapSize.x, a = Math.round(focus.dot(sx)/px)*px, b = Math.round(focus.dot(sy)/px)*px, e = focus.dot(wp); sun.target.position.set(0,0,0).addScaledVector(sx,a).addScaledVector(sy,b).addScaledVector(wp,e); sun.position.copy(sun.target.position).addScaledVector(wp,190); }

/* ---------- Collisions : boîtes orientées (murs, planchers, rampes) et cylindres ---------- */
class Space { constructor(ground,cell=6){ this.g = ground; this.cell = cell; this.h = new Map(); this.ladders = []; this.n = 0; }
  key(i,j){ return (i+4096)*8192+j+4096; }
  put(o,r){ const c = this.cell; for (let i = Math.floor((o.x-r)/c); i <= Math.floor((o.x+r)/c); i++) for (let j = Math.floor((o.z-r)/c); j <= Math.floor((o.z+r)/c); j++) { const k = this.key(i,j); let l = this.h.get(k); if (!l) this.h.set(k,l = []); l.push(o); } this.n++; return o; }
  /* centre x z, demi-tailles a (x local) b (z local), de y0 à y1, lacet ; slope : hauteur du dessus à +a moins celle à -a */
  box(x,z,a,b,y0,y1,ry=0,o={}){ return this.put({ x, z, a, b, y0, y1, c:Math.cos(ry), s:Math.sin(ry), slope:0, ...o },Math.hypot(a,b)+.6); }
  cyl(x,z,r,y0,y1,o={}){ return this.put({ x, z, r, y0, y1, slope:0, ...o },r+.6); }
  near(x,z){ return this.h.get(this.key(Math.floor(x/this.cell),Math.floor(z/this.cell))) || none; }
  top(o,x,z,m=0){ const dx = x-o.x, dz = z-o.z; if (o.r) return dx*dx+dz*dz <= (o.r+m)*(o.r+m) ? o.y1 : null; const u = dx*o.c-dz*o.s, v = dx*o.s+dz*o.c; if (Math.abs(u) > o.a+m || Math.abs(v) > o.b+m) return null; return o.slope ? o.y1+o.slope*clamp(u/o.a,-1,1)*.5 : o.y1; }
  /* sol sous un point : le plus haut sommet accessible sans dépasser y+step */
  floor(x,y,z,step=.45,m=.12){ let h = this.g ? this.g(x,z) : -99, w = null; for (const o of this.near(x,z)) { if (o.off || o.y1+Math.abs(o.slope)*.5 <= h) continue; const t = this.top(o,x,z,m); if (t !== null && t > h && t <= y+step) { h = t; w = o; } } this.on = w; return h; }
  ceil(x,y,z){ let h = 99; for (const o of this.near(x,z)) { if (o.off) continue; if (o.ep) { const t = this.top(o,x,z,.1); if (t !== null && t-o.ep > y+.9 && t-o.ep < h) h = t-o.ep; } else if (!o.slope && o.y0 > y+.9 && o.y0 < h && this.top(o,x,z,.1) !== null) h = o.y0; } return h; }
  /* repousse un cylindre (r, hauteur) hors des murs */
  push(p,r,tall,step=.45){ let hit = null; for (let it = 0; it < 2; it++) for (const o of this.near(p.x,p.z)) { if (o.off || !o.ep && o.y0 >= p.y+tall) continue; const dx = p.x-o.x, dz = p.z-o.z;
      if (o.r) { if (o.y1 <= p.y+step) continue; const d = Math.hypot(dx,dz), m = o.r+r; if (d < m) { const k = d > 1e-4 ? m/d : 0; p.x = k ? o.x+dx*k : p.x+m; p.z = k ? o.z+dz*k : p.z; hit = o; } continue; }
      const u = dx*o.c-dz*o.s, v = dx*o.s+dz*o.c; if (Math.abs(u) >= o.a+r || Math.abs(v) >= o.b+r) continue; const t = o.slope ? o.y1+o.slope*clamp(u/o.a,-1,1)*.5 : o.y1; if (t <= p.y+step) continue;
      /* toit : dessous en pente, on glisse vers là où il y a de la hauteur */ if (o.ep) { const m = t-o.ep-p.y-tall; if (m >= 0) continue; const e = Math.min(.25,.02-m*2*o.a/Math.abs(o.slope))*(p.y > t-o.ep ? -1 : 1)*Math.sign(o.slope); p.x += e*o.c; p.z -= e*o.s; hit = o; continue; }
      const cu = clamp(u,-o.a,o.a), cv = clamp(v,-o.b,o.b); let eu = u-cu, ev = v-cv; const d = Math.hypot(eu,ev); let nu = u, nv = v; if (d > 1e-5) { if (d >= r) continue; nu = cu+eu/d*r; nv = cv+ev/d*r; } else { const pu = o.a+r-Math.abs(u), pv = o.b+r-Math.abs(v); if (pu < pv) nu = Math.sign(u||1)*(o.a+r); else nv = Math.sign(v||1)*(o.b+r); }
      p.x = o.x+nu*o.c+nv*o.s; p.z = o.z-nu*o.s+nv*o.c; hit = o; } return hit; }
  /* rayon caméra : distance libre */
  clear(x,y,z,dx,dy,dz,max,r=.18){ const st = .22; for (let d = .5; d < max; d += st) { const X = x+dx*d, Y = y+dy*d, Z = z+dz*d; if (this.g && Y < this.g(X,Z)+r) return Math.max(.45,d-st); for (const o of this.near(X,Z)) { if (o.off || o.thin || Y < o.y0-r || Y > (o.slope ? o.y1+Math.abs(o.slope)*.5 : o.y1)+r) continue; const t = this.top(o,X,Z,r); if (t !== null && Y < t+r) return Math.max(.45,d-st); } } return max; } }
const none = [];

Object.assign(M,{ allege, ok:true, T, R, scene, cam, stage, calm, touch, mix, clamp, smooth, rng, rnd, hash, noise, fbm, C, Build, G, sm, barrel, crate, U, MAT, SOLID, LEAF, CLOTH, FLAME, LAMP, PANE, swayDepth, patch, sun, hemi, POOL, lamps, lamp, lampPos, lights, halos, setHour, get hour(){ return hour; }, sunDir, moonDir, sea, swell, ripple, splash, puff, motes, QM, GRADE, size, render, amorce, shadow, Space, isPost:() => !!rt, setPost(v){ post = v && post; } });
setHour(9);
})();
