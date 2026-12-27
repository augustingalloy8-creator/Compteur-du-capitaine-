/* L'herbe : des dizaines de milliers de touffes posées par la carte graphique autour du regard, plus les fleurs et les algues. Expose M.herbe */
(() => {
const M = window.M3; if (!M?.ok) return; const { T, R, scene, mix, clamp, smooth, rng, hash, noise, fbm, H, world, U, GR, touch } = M;
const vide = { init(){}, tick(){}, qualite(){}, densite:() => 0 }; if (!R.capabilities.isWebGL2) { M.herbe = vide; return; }
const { N, CELL, HALF, grid, RD, col } = GR, Q = 736, PX = HALF*2/Q, B = 92, g = new T.Group(); g.visible = false; scene.add(g);
const lit = (a,x,z,n=1,o=0) => { const u = clamp((x+HALF)/CELL,0,N-1.001), v = clamp((z+HALF)/CELL,0,N-1.001), i = Math.floor(u), j = Math.floor(v), s = u-i, t = v-j, q = j*N+i; return mix(mix(a[q*n+o],a[(q+1)*n+o],s),mix(a[(q+N)*n+o],a[(q+N+1)*n+o],s),t); };
const bloc = new Uint8Array(B*B), blocA = new Uint8Array(B*B); const uHt = { value:null }, { uGz, uEye } = U, L = [];
/* ce qui empêche l'herbe : chemins, pavés, maisons, planchers, rochers nus, pentes raides */
function densite(x,z){ const h = lit(grid,x,z); if (h < .8 || h > 40) return 0; const n = noise(x*.05,z*.05); let d = smooth(.90,1.45,h+(n-.5)*.9); if (!d) return 0; const rd = lit(RD,x,z); { const v = 1-smooth(44,60,Math.hypot((x-M.TOWN[0])*.85,z-M.TOWN[1])); d *= smooth(mix(1.35,2.7,v),mix(2.5,3.9,v),rd); } if (!d) return 0;
  const s = M.slope(x,z); d *= 1-smooth(.62,.95,s); if (h > 15) d *= 1-smooth(.3,.5,s)*smooth(15,19,h); if (z < -130) d *= 1-smooth(12,22,h)*.8; d *= 1-smooth(30,40,h); d *= Math.max(smooth(38,48,Math.hypot(x-M.FORT[0],z-M.FORT[1])),x-M.FORT[0] > 26 ? 0 : smooth(35.4,37.4,Math.hypot(x-M.FORT[0],z-M.FORT[1]))); d *= smooth(15,20,Math.hypot(x-M.CAVE[0],z-M.CAVE[1]+4)); d *= mix(.4,1,smooth(5,9,Math.hypot(x-M.CAMP[0],z-M.CAMP[1]))); d *= mix(.78,1,smooth(42,58,Math.hypot((x-M.TOWN[0])*.85,z-M.TOWN[1])))*smooth(9,11,Math.hypot(x-128,z+41)); if (d < .03) return 0;
  for (const o of world.near(x,z)) if (!o.tree && !o.off && o.y0 < h+.9 && o.y1 > h+.08 && world.top(o,x,z,.25) !== null) return 0; return d; }
function init(){ const px = new Uint8Array(Q*Q*4), ht = new Float32Array(N*N*2); for (let i = 0; i < N*N; i++) { const x = -HALF+(i%N)*CELL, z = -HALF+Math.floor(i/N)*CELL; ht[i*2] = grid[i]; const a = M.algue(x,z,grid[i]); ht[i*2+1] = a; if (a > .04) { const b = Math.min(B-1,Math.floor((z+HALF)/10))*B+Math.min(B-1,Math.floor((x+HALF)/10)); blocA[b] = 1; } }
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = -HALF+(i+.5)*PX, z = -HALF+(j+.5)*PX, q = (j*Q+i)*4; for (let m = 0; m < 3; m++) px[q+m] = Math.sqrt(clamp(lit(col,x,z,3,m),0,1))*255; const d = densite(x,z); px[q+3] = d*255; if (d > .04) bloc[Math.min(B-1,Math.floor((z+HALF)/10))*B+Math.min(B-1,Math.floor((x+HALF)/10))] = 1; }
  const a = new T.DataTexture(ht,N,N,T.RGFormat,T.FloatType); a.minFilter = a.magFilter = T.NearestFilter; a.needsUpdate = true; uHt.value = a; const b = new T.DataTexture(px,Q,Q,T.RGBAFormat); b.minFilter = b.magFilter = T.LinearFilter; b.needsUpdate = true; uGz.value = b;
  /* couches : au pied, à mi-distance, au loin ; fleurs ; algues */ const k = touch ? .5 : 1, P = touch;
  if (P) { couche({ c:4, r0:0, r1:9, n:250, geo:brins(4,2,.0135,.17), h:.50, ep:.0 }); couche({ c:7, r0:7.5, r1:20, n:760, geo:brins(4,1,.0145,.18), h:.50, ep:.02 }); } else couche({ c:6, r0:0, r1:23, n:1150, geo:brins(4,2,.0135,.17), h:.50, ep:.0 }); couche({ c:P ? 10 : 14, r0:P ? 14 : 17, r1:P ? 50 : 64, n:P ? 430 : 1650, geo:brins(5,1,.026,.34), h:.54, ep:.012 }); couche({ c:P ? 26 : 40, r0:P ? 37 : 48, r1:P ? 135 : 165, n:P ? 400 : 2000, geo:brins(6,1,.075,.85), h:.66, ep:.006 });
  couche({ c:P ? 9 : 12, r0:0, r1:P ? 34 : 42, n:P ? 32 : 105, geo:fleurs(), h:.52, ep:.0, fl:1 }); couche({ c:P ? 8 : 10, r0:0, r1:P ? 30 : 40, n:P ? 230 : 620, geo:brins(5,3,.024,.3,1), h:1.0, ep:.0, al:1 }); }
/* une touffe : nb brins de sg morceaux ; position = (côté, hauteur 0..1, 0) ; aB = pied x z, angle, taille */
function brins(nb,sg,w,ray,al){ const r = rng(nb*7+sg), p = [], a = [], ix = []; for (let i = 0; i < nb; i++) { const q = r()*6.283, d = Math.sqrt(r())*ray, B4 = [Math.cos(q)*d,Math.sin(q)*d,i*2.4+r(),.62+r()*.5], o = p.length/3; for (let j = 0; j < sg; j++) { const t = j/sg, e = w*(al ? 1-t*.5 : 1-t**1.7*.8); p.push(-e,t,0,e,t,0); a.push(...B4,...B4); } p.push(0,1,0); a.push(...B4); for (let j = 0; j < sg-1; j++) { const u = o+j*2; ix.push(u,u+1,u+2,u+1,u+3,u+2); } const u = o+(sg-1)*2; ix.push(u,u+1,u+2); } return [p,a,ix,new Float32Array(p.length)]; }
/* fleurs des champs : tige, corolle ouverte vers le ciel, cœur jaune ; aH = décalage au bout de la tige, position.z = 1 pétale, 2 cœur */
function fleurs(){ const r = rng(31), p = [], a = [], ix = [], f = []; for (let i = 0; i < 3; i++) { const q = r()*6.283, d = .1+r()*.5, B4 = [Math.cos(q)*d,Math.sin(q)*d,i*1.7,.75+r()*.45], o = p.length/3, v = (x,t,k,h) => { p.push(x,t,k); a.push(...B4); f.push(...h); }; v(-.008,0,0,[0,0,0]); v(.008,0,0,[0,0,0]); v(0,1,0,[0,0,0]); ix.push(o,o+1,o+2); const s = .055+r()*.03, n = 5; for (let j = 0; j < n; j++) { const e = j/n*6.283, u = p.length/3, c = (k,l,y) => [Math.cos(e+l)*k*s,y*s,Math.sin(e+l)*k*s]; v(0,1,1,c(.15,0,.05)); v(0,1,1,c(.82,-.42,.34)); v(0,1,1,c(1.12,0,.30)); v(0,1,1,c(.82,.42,.34)); ix.push(u,u+1,u+2,u,u+2,u+3); } const u = p.length/3; for (let j = 0; j < 5; j++) { const e = j/5*6.283; v(0,1,2,[Math.cos(e)*.3*s,.24*s,Math.sin(e)*.3*s]); } ix.push(u,u+1,u+2,u,u+2,u+3,u,u+3,u+4); } return [p,a,ix,new Float32Array(f)]; }
const VDEC = `uniform float uT,uWind;uniform sampler2D uTex,uGz;uniform highp sampler2D uHt;uniform vec3 uHero,uEye;uniform float uCell,uEp,uTaille;uniform vec2 uRay;attribute vec4 aO,aB;attribute vec3 aH;
vec2 sol(vec2 p){vec2 q=(p+${HALF}.)/${CELL};ivec2 i=clamp(ivec2(floor(q)),ivec2(0),ivec2(${N-2}));vec2 f=q-vec2(i);vec2 a=texelFetch(uHt,i,0).rg,b=texelFetch(uHt,i+ivec2(1,0),0).rg,c=texelFetch(uHt,i+ivec2(0,1),0).rg,d=texelFetch(uHt,i+ivec2(1,1),0).rg;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
`;
/* chaque sommet : trouve son sol, sa taille, se penche sous le vent et sous les pas */
const PRE = `{vec2 o=modelMatrix[3].xz+aO.xy*uCell;float q1=fract(sin(dot(floor(o*8.),vec2(12.9898,78.233)))*43758.5453),q2=fract(q1*57.31+aO.z);float ds=distance(o,uEye.xz);vec4 gz=texture2D(uGz,(o+${HALF}.)/${HALF*2}.);float gr=texture2D(uTex,o*.0173).g,g2=texture2D(uTex,o*.061).b;
float pas=smoothstep(uRay.x,uRay.x*1.3+.01,ds+q1*2.)*(1.-smoothstep(uRay.y*.70,uRay.y,ds+q2*uRay.y*.22));vec2 so=sol(o);
#ifdef ALGUE
float dens=so.g;float ht=uTaille*(.42+1.1*smoothstep(.3,.7,gr))*(.7+.6*q2)*step(aO.w+.05,dens)*pas;ht=min(ht,-so.r-.3);
#else
float dens=gz.a;
#ifdef FLEUR
dens*=smoothstep(.48,.62,texture2D(uTex,o*.0098+.37).b)*.95+.07;dens*=smoothstep(.25,.75,gz.a);
#endif
float ht=uTaille*(.60+1.0*smoothstep(.3,.7,gr))*(.74+.52*q2)*mix(.50,1.,gz.a)*step(aO.w+.02,dens)*pas;
#endif
vec3 nW=vec3(0.,1.,0.);if(ht<.02){transformed=vec3(0.,-600.,0.);}else{
float t=position.y,ag=aB.z+q1*6.2832,rt=q1*6.2832;vec2 dir=vec2(cos(ag),sin(ag)),sd=vec2(-dir.y,dir.x);vec2 b=o+vec2(aB.x*cos(rt)-aB.y*sin(rt),aB.x*sin(rt)+aB.y*cos(rt));float gy=sol(b).r,h=ht*aB.w;h*=smoothstep(.55,1.75,distance(vec3(b.x,gy+h*.6,b.y),uEye));
#ifdef ALGUE
vec2 lean=dir*.12+vec2(sin(uT*.85+b.x*.31+b.y*.17),cos(uT*.62+b.x*.13-b.y*.27))*.42+vec2(sin(uT*1.7+aB.z*3.),0.)*.08*t;
#else
float gust=texture2D(uTex,(b-uT*vec2(2.1,1.35))*.0155).g;vec2 lean=dir*(.26+.42*q2)+vec2(.82,.52)*(smoothstep(.36,.74,gust)*.62+.08+.07*sin(uT*3.3+b.x*1.3+b.y+aB.z*3.))*uWind;
#endif
vec2 hd=b-uHero.xz;float hl=length(hd),ps=(1.-smoothstep(.22,1.05,hl))*step(abs(gy-uHero.y),1.4);lean+=hd/max(hl,.05)*ps*1.35;h*=1.-ps*.42;
vec2 xz=b+lean*h*t*t*.92+sd*position.x*(1.+ds*uEp);transformed=vec3(xz.x,gy+h*t*(1.-.30*min(dot(lean,lean),1.6)*t)-.02,xz.y);
#ifdef FLEUR
transformed+=aH*(1.+ds*.035);
#endif
transformed-=modelMatrix[3].xyz;nW=normalize(vec3(dir.x*.34+lean.x*.22,1.,dir.y*.34+lean.y*.22));
#ifdef ALGUE
vColor=mix(vec3(.030,.075,.022),mix(vec3(.10,.30,.055),vec3(.30,.36,.07),q2),t);
#else
vec3 base=gz.rgb*gz.rgb;base=mix(base,mix(vec3(.15,.33,.045),vec3(.27,.42,.07),gr),clamp((base.r-base.g*.82)*7.,0.,.86));vec3 haut=mix(vec3(1.06,1.16,.84),vec3(1.62,1.40,.80),clamp(q2*.62+(g2-.5)*.9,0.,1.));vColor=base*mix(vec3(.40,.47,.36),haut,t*(.5+.5*t));
#ifdef FLEUR
if(position.z>1.5)vColor=vec3(.95,.62,.04);else if(position.z>.5){float c=floor(fract(q1*7.31+floor(gr*9.)*.37)*5.);vColor=c<1.?vec3(.95,.93,.86):c<2.?vec3(.93,.12,.13):c<3.?vec3(.98,.62,.06):c<4.?vec3(.62,.20,.80):vec3(.95,.38,.60);}
#endif
#endif
}vNormal=normalize(normalMatrix*nW);transformedNormal=normalMatrix*nW;}
`;
function couche(o){ const [p,a,ix,f] = o.geo, n = Math.round(o.n), r = rng(o.c*13+n), I = new T.InstancedBufferGeometry(); I.setAttribute('position',new T.Float32BufferAttribute(p,3)); I.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i) => i%3 === 1 ? 1 : 0),3)); I.setAttribute('color',new T.Float32BufferAttribute(p.map(() => 1),3)); I.setAttribute('aB',new T.Float32BufferAttribute(a,4)); I.setAttribute('aH',new T.BufferAttribute(f,3)); I.setIndex(ix);
  const s = Math.ceil(Math.sqrt(n)), l = []; for (let i = 0; i < s*s; i++) l.push([(i%s+r())/s,(Math.floor(i/s)+r())/s,r(),r()]); for (let i = l.length; i-- > 1;) { const j = Math.floor(r()*(i+1)); [l[i],l[j]] = [l[j],l[i]]; } I.setAttribute('aO',new T.InstancedBufferAttribute(new Float32Array(l.slice(0,n).flat()),4)); I.instanceCount = n; I.boundingSphere = new T.Sphere(new T.Vector3(o.c/2,.3,o.c/2),Math.hypot(o.c*.71,o.c*.42)+1.1);
  const un = { uHt, uGz, uEye, uCell:{ value:o.c }, uEp:{ value:o.ep }, uTaille:{ value:o.h }, uRay:{ value:new T.Vector2(o.r0,o.r1) } }, mat = M.patch(new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }),{ key:o.al ? 'algue' : o.fl ? 'fleur' : 'herbe', vdec:(o.al ? '\n#define ALGUE\n' : o.fl ? '\n#define FLEUR\n' : '')+VDEC, pre:PRE, nrm:1, un, out:'float tr=pow(max(dot(normalize(vW-cameraPosition),uSunD),0.),3.);outgoingLight+=diffuseColor.rgb*uSunC*tr*.30*(1.-uIn);' });
  const m = Math.ceil(o.r1/o.c)+1, d = 2*m+1, P = []; for (let i = 0; i < d*d; i++) { const q = new T.Mesh(I,mat); q.receiveShadow = true; q.castShadow = false; q.matrixAutoUpdate = false; q.visible = false; q.userData = { k:'', ok:0 }; g.add(q); P.push(q); } L.push({ ...o, m, d, P, I, n, un, k:1 }); }
const plein = (b,x,z,c) => { const f = v => clamp(Math.floor((v+HALF)/10),0,B-1); for (let j = f(z); j <= f(z+c); j++) for (let i = f(x); i <= f(x+c); i++) if (b[j*B+i]) return 1; return 0; };
function tick(eye,on,sous){ g.visible = on; U.uHb.value = on && uHt.value && !sous ? 1 : 0; if (!on || !uHt.value) return; uEye.value.copy(eye); const mer = sous || eye.y < 9;
  for (const o of L) { if (o.al && touch) o.I.instanceCount = Math.max(1,Math.round(o.n*o.k*(sous ? 1 : .5))); const R1 = o.r1*o.k, ci = Math.floor(eye.x/o.c), cj = Math.floor(eye.z/o.c), cache = o.al ? !mer : sous && o.r0 > 10, R2 = o.al && !sous && touch ? R1*.62 : R1; for (let j = cj-o.m; j <= cj+o.m; j++) for (let i = ci-o.m; i <= ci+o.m; i++) { const q = o.P[((j%o.d+o.d)%o.d)*o.d+((i%o.d+o.d)%o.d)], u = q.userData, x = i*o.c, z = j*o.c; if (u.i !== i || u.j !== j) { u.i = i; u.j = j; u.ok = plein(o.al ? blocA : bloc,x,z,o.c); if (u.ok) { q.position.set(x,H(x+o.c/2,z+o.c/2),z); q.updateMatrix(); q.matrixWorldNeedsUpdate = true; } } if (!u.ok || cache) { q.visible = false; continue; } const dx = Math.max(x-eye.x,0,eye.x-x-o.c), dz = Math.max(z-eye.z,0,eye.z-z-o.c), fx = Math.max(Math.abs(x-eye.x),Math.abs(x+o.c-eye.x)), fz = Math.max(Math.abs(z-eye.z),Math.abs(z+o.c-eye.z)); q.visible = dx*dx+dz*dz < R2*R2 && fx*fx+fz*fz > o.r0*o.r0; } } }
/* appareil lent : moins de touffes et moins loin */
function qualite(k){ for (const o of L) { o.k = o.r0 > 40 ? mix(.55,1,k) : mix(.75,1,k); o.un.uRay.value.y = o.r1*o.k; o.I.instanceCount = Math.max(1,Math.round(o.n*k)); } }
M.herbe = { init, tick, qualite, densite, couches:L, g };
})();
