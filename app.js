/* Compteur de points : règles, sauvegarde et écrans */
{
const $ = i => document.getElementById(i), D = window.Decor || { set(){}, burst(){} }, Hud = window.Hud || { ok:false, set(){} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const copy = o => JSON.parse(JSON.stringify(o)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const icon = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const I = { undo:'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo:'m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', menu:'M4 6h16M4 12h16M4 18h16', x:'M6 6l12 12M18 6 6 18', up:'m6 14 6-6 6 6' };
const COLORS = ['#e8432e','#f6c02d','#3fae49','#8d55c7','#2f8fe6','#f58a2a','#f27fb2','#eef2ee'];
const PLANS = { full:['Partie complète : 10 manches, de 1 à 10 cartes',[1,2,3,4,5,6,7,8,9,10]], even:['Pas d’impair : 2, 2, 4, 4, 6, 6, 8, 8, 10, 10',[2,2,4,4,6,6,8,8,10,10]], fight:['Prêt au combat : 5 manches, de 6 à 10 cartes',[6,7,8,9,10]], flash:['Attaque éclair : 5 manches de 5 cartes',[5,5,5,5,5]], storm:['Tourbillon : 9, 9, 7, 7, 5, 5, 3, 3, 1, 1',[9,9,7,7,5,5,3,3,1,1]] };
/* [clé, libellé, points, maximum à table] */
const BONUS = [['b14','14 vert, jaune ou violet',10,3],['black','14 noir (atout)',20,1],['mer','Sirène capturée par un pirate',20,2],['pir','Pirate capturé par Skull King',30,6],['king','Skull King capturé par une sirène',40,1]];

/* ---------- Règles de score ---------- */
const entry = () => ({ bid:0, won:0, adj:0, b14:0, black:0, mer:0, pir:0, king:0, wager:0, extra:0 });
const mise = e => (e.bid ?? 0) + e.adj;
function score(g, r, i){
  const e = r.e[i], s = g.settings; if (e.bid === null || e.won === null) return { base:0, bonus:0, bet:0, total:e.extra, ok:false };
  const b = mise(e), gap = Math.abs(b-e.won), ok = gap === 0;
  let bonus = BONUS.reduce((t,[k,,p]) => t+e[k]*p, 0), base, bet = ok ? e.wager : -e.wager;
  const hit = j => j !== null && r.e[j] && r.e[j].bid !== null && mise(r.e[j]) === r.e[j].won;
  const ally = r.ally.filter(a => (a.a === i || a.b === i) && hit(a.a) && hit(a.b)).length*20;
  if (s.scoring === 'rascal') { const k = ok ? 1 : gap === 1 ? .5 : 0; base = 10*r.cards*k; bonus *= k; }
  else { base = b === 0 ? (e.won === 0 ? 10 : -10)*r.cards : ok ? 20*b : -10*gap; if (s.exact && !ok) bonus = 0; }
  bonus += ally; return { base, bonus, bet, total:base+bonus+bet+e.extra, ok };
}
const totals = (g, upTo = g.rounds.length-1) => g.players.map((_,i) => g.rounds.reduce((t,r,k) => t+(r.rev && k <= upTo ? score(g,r,i).total : 0), 0));
function ranking(g, upTo){ const t = totals(g,upTo); return t.map((s,i) => ({ i, s, p:1+t.filter(x => x > s).length })).sort((a,b) => b.s-a.s || a.i-b.i); }
const missing = (r,k) => r.e.map((e,i) => e[k] === null ? i : -1).filter(i => i >= 0);
/* Distributeur : tourne d'un joueur par manche ; r.dealer fixe un choix, les manches suivantes repartent de là */
function dealer(g,k){ const n = g.players.length; for (let j = k; j >= 0; j--) if (g.rounds[j].dealer != null) return (g.rounds[j].dealer+k-j)%n; return (n-1+k)%n; }
const starter = (g,k) => (dealer(g,k)+1)%g.players.length;
const seats = (g,k) => g.players.map((_,i) => (starter(g,k)+i)%g.players.length);   /* ordre de jeu */
/* étape atteinte (r.st) ; les anciennes parties avaient des cases vides : elles valent 0 */
function norm(g){ for (const r of g.rounds) { r.st ??= r.rev ? 3 : r.e.every(e => e.won !== null) && r.e.some(e => e.won) ? 2 : r.e.some(e => e.won) ? 1 : 0; for (const e of r.e) { e.bid ??= 0; e.won ??= 0; } } return g; }
const finished = g => g.rounds.every(r => r.rev);

/* ---------- Sauvegarde : dans l'appareil tout de suite, puis dans la page ---------- */
const store = { get(k,d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k,v){ try { localStorage.setItem(k,JSON.stringify(v)); } catch {} } };
let games = store.get('capitaine-parties',{}), dirty = new Set(store.get('capitaine-dirty',[])), gone = new Set(store.get('capitaine-gone',[]));
let db = null, sync = 'local', busy = false, timer = 0;
const persist = () => { store.set('capitaine-parties',games); store.set('capitaine-dirty',[...dirty]); store.set('capitaine-gone',[...gone]); };
function save(g){ g.updatedAt = Date.now(); games[g.id] = g; dirty.add(g.id); persist(); later(); }
const later = (ms = 500) => { clearTimeout(timer); timer = setTimeout(push,ms); };
async function push(){
  if (!db || busy) return; busy = true; let bad = false;
  for (const id of [...gone]) try { await db.doc('games/'+id).delete(); gone.delete(id); } catch { bad = true; }
  for (const id of [...dirty]) { const g = games[id]; if (!g) { dirty.delete(id); continue; } const at = g.updatedAt; try { await db.doc('games/'+id).set(copy(g)); if (games[id]?.updatedAt === at) dirty.delete(id); } catch { bad = true; } }
  busy = false; persist(); status(bad ? 'local' : 'ok'); if (bad) later(15000); else if (dirty.size || gone.size) later();
}
function status(s){ sync = s; const e = $('sync'); if (e) e.textContent = syncText(); }
const codeSauv = () => { let h = null; try { h = JSON.parse(localStorage.getItem('capitaine-histoire')); } catch {} return 'CAPITAINE1:'+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ g:games, h })))); };
function lisSauv(t){ const c = String(t).replace(/\s+/g,'').match(/CAPITAINE1:([A-Za-z0-9+/=]+)/); if (!c) return -1; let o; try { o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c[1]),x => x.charCodeAt(0)))); } catch { return -1; }
  let n = 0; for (const [id,g] of Object.entries(o?.g || {})) { const ok = /^[\w-]{1,60}$/.test(id) && g && g.id === id && typeof g.name === 'string' && Array.isArray(g.players) && g.players.length > 1 && g.players.length < 9 && g.players.every(p => typeof p?.name === 'string' && COLORS_OK.test(p.color)) && Array.isArray(g.rounds) && g.settings; if (!ok || (games[id] && games[id].updatedAt >= g.updatedAt)) continue; games[id] = g; gone.delete(id); dirty.add(id); n++; }
  persist(); later(); if (o?.h?.v === 1) window.HI?.recoit?.(o.h); return n; }
const COLORS_OK = /^#[0-9a-f]{6}$/i;
const syncText = () => sync === 'ok' ? 'Parties sauvegardées sur ton compte, retrouvables sur tes autres appareils.' : 'Parties sauvegardées sur cet appareil.';
(async () => {
  try { db = await window.claude?.use?.('db') ?? null; } catch { db = null; }
  if (!db) return;
  { const H = window.HI, h = db.doc('histoire/etat'); if (H?.recoit) { let der = 0, tm = 0, lu = 0, att = null; h.onSnapshot(q => { const o = q.exists ? q.data() : null; if (!q.metadata?.fromCache) lu = 1; if (o && (o.at||0) > der) H.recoit(copy(o)); if (lu && att) H.enregistre(att); },() => {}); H.enregistre = o => { if (!lu) { att = o; return; } att = null; der = o.at; clearTimeout(tm); tm = setTimeout(() => { try { h.set(copy(o))?.catch?.(() => {}); } catch {} },1500); }; } }
  db.collection('games').onSnapshot(snap => {
    const cache = snap.metadata?.fromCache, seen = new Set(); let changed = false;
    for (const d of snap.docs) { const id = d.id, g = d.data(); seen.add(id); if (gone.has(id) || !g?.players || !g?.rounds) continue; const mine = games[id]; if (!mine || g.updatedAt > mine.updatedAt) { games[id] = copy(g); dirty.delete(id); changed = true; } }
    if (!cache) { for (const id of Object.keys(games)) if (!seen.has(id) && !dirty.has(id)) { delete games[id]; changed = true; } status('ok'); }
    persist(); if (changed) { if (S.gid && !games[S.gid]) { S.gid = null; S.screen = 'home'; } if (S.screen !== 'setup' && !document.activeElement?.matches?.('input')) render(); }
    if (dirty.size || gone.size) later(50);
  }, () => status('local'));
})();

/* ---------- État de l'écran ---------- */
let S = { screen:'home', gid:null, r:0, step:0, sel:-1, back:'home', draft:null }; const hist = {}; let reveal = 0, ask = null;
const G = () => games[S.gid], H = () => hist[S.gid] ??= { past:[], next:[] };
const snapNow = () => JSON.stringify({ g:G(), r:S.r, step:S.step, sel:S.sel });
function change(fn){ const h = H(); h.past.push(snapNow()); if (h.past.length > 80) h.past.shift(); h.next = []; fn(G()); save(G()); }
function travel(from, to){ if (!from.length) return; to.push(snapNow()); const o = JSON.parse(from.pop()); games[S.gid] = o.g; Object.assign(S,{ r:o.r, step:o.step, sel:o.sel, screen:'play', deal:false, ally:false }); reveal++; save(o.g); render(); }

const maxCards = n => n === 8 ? 8 : 10;
function newDraft(from){ const n = from?.players ?? [{ name:'',color:COLORS[0] },{ name:'',color:COLORS[1] },{ name:'',color:COLORS[2] }]; return { name:'', players:copy(n), plan:from?.settings.plan ?? 'full', scoring:from?.settings.scoring ?? 'classic', exact:from?.settings.exact ?? true }; }
function startGame(){
  const d = S.draft, ps = d.players.map((p,i) => ({ name:p.name.trim() || 'Joueur '+(i+1), color:p.color })), cap = maxCards(ps.length), now = Date.now();
  const id = 'p'+now.toString(36)+Math.random().toString(36).slice(2,6), day = new Date().toLocaleDateString('fr-BE',{ weekday:'long', day:'numeric', month:'long' });
  const g = { id, name:d.name.trim() || 'Partie du '+day, createdAt:now, updatedAt:now, players:ps, settings:{ plan:d.plan, scoring:d.scoring, exact:d.exact }, rounds:PLANS[d.plan][1].map(c => ({ cards:Math.min(c,cap), destroyed:0, rev:false, st:0, ally:[], e:ps.map(entry) })) };
  Object.assign(S,{ gid:id, screen:'play', r:0, step:0, sel:-1, deal:false, ally:false, draft:null }); save(g);
}
function openGame(id){ const g = norm(games[id]); let r = g.rounds.findIndex(x => !x.rev); const done = r < 0; if (done) r = g.rounds.length-1; const x = g.rounds[r]; S.gid = id; S.screen = 'play'; S.r = r; S.step = done ? 3 : Math.min(2,x.st); pick(); }

function pick(){ S.deal = S.ally = false; S.sel = -1; }

/* ---------- Écrans ---------- */
const btn = (a,label,cls='',v='',more='') => `<button class="${cls}" data-a="${a}" data-v="${esc(v)}" ${more}>${label}</button>`;
const sq = (a,ic,label,more='') => btn(a,icon(I[ic]),'sq','',`aria-label="${label}" title="${label}" ${more}`);
const pts = n => `<span class="${n < 0 ? 'minus' : 'plus'}">${n > 0 ? '+' : ''}${String(n).replace('-','−')}</span>`, num = n => String(n).replace('-','−');
const plural = (n,w) => `${n} ${w}${n > 1 ? 's' : ''}`, names = (g,a) => a.map(i => esc(g.players[i].name)).join(', ');

const SCREENS = {
  games(){
    const l = Object.values(games).sort((a,b) => b.updatedAt-a.updatedAt);
    return [`<h2>Toutes les parties</h2>${sq('home','x','Fermer')}`, `<div class="list">${l.map(g => `<div class="card row"><div class="grow"><b style="font-size:19px">${esc(g.name)}</b><br><span class="soft small">${resume(g)}<br>${names(g,g.players.map((_,i) => i))}</span></div>${ask === g.id ? btn('del','Supprimer ?','bad',g.id) : btn('askdel',icon(I.x),'sq',g.id,`aria-label="Supprimer ${esc(g.name)}"`)+btn('open','Ouvrir','',g.id)}</div>`).join('') || '<p>Aucune partie dans le carnet.</p>'}</div><p class="soft small" id="sync">${syncText()}</p>${btn('sauv','Copier ou importer mes sauvegardes','','','style="width:100%"')}`, btn('home','Retour à l’île','go')];
  },
  /* passer ses parties et son histoire d'un appareil (ou d'une version) à l'autre */
  sauv(){ return [`<h2>Mes sauvegardes</h2>${sq('games','x','Fermer')}`, `<p>Ce code contient tes parties et ton histoire. Copie-le ici, puis colle-le au même endroit sur l’autre appareil.</p><textarea id="code" rows="5" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Code de sauvegarde">${codeSauv()}</textarea><p class="soft small" id="codeInfo" role="status">Pour importer : vide la case, colle ton code, puis touche Importer.</p><div class="list">${btn('copieS','Copier le code')}${btn('videS','Vider la case')}</div>`, btn('importS','Importer','go')]; },
  setup(){
    const d = S.draft, used = new Set(d.players.map(p => p.name.trim().toLowerCase())), known = [...new Set(Object.values(games).flatMap(g => g.players.map(p => p.name)))].filter(n => !used.has(n.toLowerCase()) && !/^Joueur \d$/.test(n)).slice(0,8);
    return [`<h2>Qui embarque ?</h2>${sq('home','x','Fermer')}`, `<div><p class="soft">Encode les joueurs dans l’ordre de la table, dans le sens du jeu.</p></div><div class="list">${d.players.map((p,i) => `<div class="pc"><input type="color" id="c${i}" value="${esc(p.color)}" aria-label="Couleur du joueur ${i+1}"><input type="text" id="n${i}" maxlength="18" value="${esc(p.name)}" placeholder="Joueur ${i+1}" aria-label="Nom du joueur ${i+1}" autocomplete="off">${btn('upP',icon(I.up),'sq',i,`aria-label="Monter le joueur ${i+1}" ${i ? '' : 'disabled'}`)}${btn('rmP',icon(I.x),'sq',i,`aria-label="Retirer le joueur ${i+1}" ${d.players.length > 2 ? '' : 'disabled'}`)}</div>`).join('')}</div>
    <div class="row wrap">${d.players.length < 8 ? btn('addP','Ajouter un joueur') : '<span class="soft">8 joueurs, l’équipage est complet.</span>'}${known.map(n => btn('known',esc(n),'chip',n)).join('')}</div>
    <label class="f">Nom de la partie<input type="text" id="gn" maxlength="40" value="${esc(d.name)}" placeholder="Facultatif" autocomplete="off"></label>
    <label class="f">Manches<select id="manches">${Object.entries(PLANS).map(([k,p]) => `<option value="${k}" ${k === d.plan ? 'selected' : ''}>${p[0]}</option>`).join('')}</select></label>${d.players.length === 8 ? '<p class="soft small">À 8 joueurs, le paquet permet 8 cartes chacun au maximum : les manches plus grandes sont ramenées à 8.</p>' : ''}
    <label class="f">Comptage<select id="scoring"><option value="classic">Classique (20 points par pli annoncé)</option><option value="rascal" ${d.scoring === 'rascal' ? 'selected' : ''}>Rascal (10 points par carte, moitié si écart de 1)</option></select></label>
    ${d.scoring === 'classic' ? `<label class="ck"><input type="checkbox" id="exact" ${d.exact ? 'checked' : ''}><span>Bonus comptés seulement si la mise est exacte</span></label>` : ''}`, btn('start','Lever l’ancre','go')];
  },
  log(){
    const g = G(); return [`<h2>Journal de bord</h2>${sq('play','x','Revenir à la partie')}`, `<div class="rounds">${g.rounds.map((x,i) => btn('round',i+1,x.rev ? '' : 'no',i,`aria-label="Aller à la manche ${i+1}" ${i === S.r ? 'aria-current="true"' : ''}`)).join('')}</div><div class="row card"><span class="grow">Manche ${S.r+1} : cartes par joueur</span>${btn('cards','−','sq',-1,`aria-label="Une carte de moins" ${g.rounds[S.r].cards > 1 ? '' : 'disabled'}`)}<b>${g.rounds[S.r].cards}</b>${btn('cards','+','sq',1,`aria-label="Une carte de plus" ${g.rounds[S.r].cards < 10 ? '' : 'disabled'}`)}</div><p class="soft">Touche un score pour le corriger. En petit : mise / plis réalisés.</p><div class="scroll"><table><thead><tr><th>N°</th>${g.players.map(p => `<th title="${esc(p.name)}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${g.rounds.map((r,k) => `<tr><td>${k+1}</td>${g.players.map((_,i) => { if (!r.rev) return '<td class="soft">·</td>'; const s = score(g,r,i), e = r.e[i]; return `<td>${btn('fix',`${pts(s.total)}<small>${e.bid === null ? '?' : mise(e)} / ${e.won ?? '?'}</small>`,'',k+','+i)}</td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><td></td>${totals(g).map(t => `<td>${num(t)}</td>`).join('')}</tr></tfoot></table></div>${stats(g)}`, btn('play','Revenir à la partie','go')];
  },
  menu(){
    const g = G(); return [`<h2>${esc(g.name)}</h2>${sq('play','x','Revenir à la partie')}`, `<div class="list">${btn('log','Journal de bord et corrections')}${btn('rules','Règles et qui gagne le pli')}${btn('again','Nouvelle partie avec les mêmes joueurs')}${btn('home','Toutes les parties')}<claude-share style="--claude-color:#fff6df;--claude-background:#6f3e22;--claude-height:44px;--claude-radius:8px"></claude-share></div>
    <h3>Joueurs et réglages</h3><div class="list">${g.players.map((p,i) => `<div class="pc"><input type="color" id="ec${i}" value="${esc(p.color)}" aria-label="Couleur de ${esc(p.name)}"><input type="text" id="en${i}" maxlength="18" value="${esc(p.name)}" aria-label="Nom du joueur ${i+1}" autocomplete="off"></div>`).join('')}</div>
    <label class="f">Nom de la partie<input type="text" id="eg" maxlength="40" value="${esc(g.name)}" autocomplete="off"></label>
    ${g.settings.scoring === 'classic' ? `<label class="ck"><input type="checkbox" id="eexact" ${g.settings.exact ? 'checked' : ''}><span>Bonus comptés seulement si la mise est exacte</span></label>` : ''}`, btn('play','Revenir à la partie','go')];
  },
  rules(){ return [`<h2>Aide-mémoire</h2>${sq('back','x','Fermer')}`, `<h3>Qui gagne le pli ?</h3><ul><li>La plus haute carte de la couleur demandée. Le noir est l’atout et bat les trois autres couleurs.</li><li>Une sirène bat toutes les cartes numérotées.</li><li>Un pirate bat les cartes numérotées et les sirènes.</li><li>Skull King bat les pirates et les cartes numérotées, mais perd contre une sirène.</li><li>Sirène, pirate et Skull King dans le même pli : la sirène gagne.</li><li>Une fuite (drapeau blanc) perd toujours. Si tout le monde en joue une, la première posée gagne.</li><li>Deux pirates, ou deux sirènes : la première posée gagne.</li></ul>
    <h3>Qui distribue, qui commence ?</h3><ul><li>Le joueur placé après le distributeur joue la première carte de la manche.</li><li>Ensuite, le gagnant d’un pli commence le suivant.</li><li>Le rôle de distributeur passe au joueur suivant à chaque manche.</li></ul>
    <h3>Compter les points</h3><ul><li>Mise d’un pli ou plus réussie : 20 points par pli. Ratée : −10 par pli d’écart.</li><li>Mise de zéro réussie : 10 points par carte distribuée. Ratée : −10 par carte distribuée.</li>${BONUS.map(b => `<li>${b[1]} : +${b[2]}</li>`).join('')}<li>Alliance du butin : +20 chacun, si les deux alliés ont misé juste.</li><li>Pari de Rascal : 10 ou 20 points gagnés si la mise est juste, perdus sinon.</li><li>Harry le Géant : mise modifiée de 1 en plus ou en moins.</li><li>Kraken ou Baleine : ces cartes peuvent détruire un pli, que personne ne gagne. Bouton « Kraken joué ? » à l’étape Plis.</li></ul>`, btn('back','Fermer','go')]; }
};
const resume = g => { const n = g.rounds.filter(r => r.rev).length, lead = n ? names(g,ranking(g).filter(x => x.p === 1).map(x => x.i)) : ''; return finished(g) ? 'Terminée, victoire de '+lead : n ? `Manche ${n+1} sur ${g.rounds.length}, ${lead} en tête` : 'Première manche à jouer'; };
const plain = t => t.replace(/&(amp|lt|gt|quot|#39);/g, (_,k) => ({ amp:'&',lt:'<',gt:'>',quot:'"','#39':"'" }[k]));   /* le texte 3D n'est pas du HTML */

/* ---------- Écrans dans la 3D : chaque objet = position en pixels, action et texte ---------- */
const bonusPts = (g,r,i) => { const e = r.e[i]; return BONUS.reduce((t,b) => t+e[b[0]]*b[2],0)+r.ally.filter(a => a.a === i || a.b === i).length*20; };
const bonusText = (g,r,i) => { const e = r.e[i], b = bonusPts(g,r,i)+e.extra, l = []; if (b) l.push((b > 0 ? '+' : '')+num(b)); if (e.wager) l.push('pari '+e.wager); if (e.adj) l.push(e.adj > 0 ? 'mise +1' : 'mise −1'); return l.join(', '); };
function world(){
  const mg = D.marges || { t:0, r:0, b:0, l:0 }, W = (D.W || innerWidth)-2*Math.max(mg.l,mg.r), H0 = (D.H || innerHeight)/2, HH = 2*H0-mg.t-mg.b, P = W < 900, top = H0-mg.t, bot = -H0+Math.max(0,mg.b-10), out = [], side = Math.min(W-24,560);
  const plank = (id,a,v,text,x,y,w,h,o={}) => out.push({ id, kind:'plank', a, v, text, x, y, w:Math.round(w), h:Math.round(h), tone:'wood', ...o });
  /* rangée de boutons en bas, ou sous une colonne donnée */
  let fy = bot+42; const foot = (l,x=0,w=side) => { const sum = l.reduce((t,b) => t+(b.go ? 2 : 1),0), u = (w-(l.length-1)*8)/sum; let at = x-w/2; l.forEach(b => { const q = u*(b.go ? 2 : 1); plank('f'+b.a+(b.v ?? ''),b.a,b.v,b.t,at+q/2,!P && x && x === BX ? fy : bot+42,q,54,{ tone:b.off ? 'dark' : 'wood', off:b.off, size:b.go ? 21 : 18, rows:2 }); at += q+8; }); };
  const grid = (n,cols,w,h,gap,cy) => { const rows = Math.ceil(n/cols); return i => { const r = Math.floor(i/cols), inRow = Math.min(cols,n-r*cols); return [(i%cols-(inRow-1)/2)*(w+gap), cy+((rows-1)/2-r)*(h+gap)]; }; };

  if (S.screen === 'home'){
    const l = Object.values(games).sort((a,b) => b.updatedAt-a.updatedAt), show = l.slice(0,HH < 620 ? 2 : 3), w = Math.min(W-24,440), x = P ? 0 : W/2-w/2-36;
    plank('title',null,null,'Le compteur du Capitaine',x,P ? top-54 : 60+show.length*32+58,w,70,{ head:1, size:40, tone:'paper' });
    const bas = P && HH < 480, y0 = P ? bot+42+(bas ? 118 : 180)+(show.length-1)*64 : 60+(show.length-1)*32; show.forEach((g,i) => plank('g'+g.id,'open',g.id,g.name,x,(P ? y0+8 : y0)-i*64,w,56,{ sub:plain(resume(g)), left:1 }));
    const b = [{ a:'games', t:'Parties' },{ a:'rules', t:'Règles' }], md = [{ a:'histoire', t:'Mode histoire' },{ a:'libre', t:'Jeu libre' }], yb = P ? bot+42 : (show.length ? y0-(show.length-1)*64-64 : 12)-60, rang = (l,y,h,t) => l.forEach((q,i) => { const u = (w-(l.length-1)*8)/l.length; plank('f'+q.a,q.a,'',q.t,x-w/2+u/2+i*(u+8),y,u,h,{ size:t }); });
    plank('fnew','new','','Nouvelle partie',x,yb+(P ? 0 : 60),w,54,{ size:23 }); if (bas) rang([{ a:'histoire', t:'Histoire' },{ a:'libre', t:'Jeu libre' },...b],yb+60,50,17); else { rang(md,yb+(P ? 62 : 0),54,21); rang(b,yb+(P ? 124 : -58),46,18); }
    return { items:out, say:'Le compteur du Capitaine, feuille de score non officielle pour Skull King.', ships:[] };
  }

  if (S.screen === 'walk') return { items:[], say:'Balade en monde ouvert.', ships:[] };
  const g = norm(G()), r = g.rounds[S.r], h = H(), step = S.step, sel = S.sel, me = g.players[sel], e = r.e[sel], ty = top-34; let say = '', warn = false, ships = false; const extra = [];
  /* barre du haut */
  const iw = 44, rw = Math.min(250,W-24-4*(iw+6)); plank('round','log','',P ? `Manche ${S.r+1} / ${g.rounds.length}` : `Manche ${S.r+1} sur ${g.rounds.length} · ${plural(r.cards,'carte')}`,-W/2+12+rw/2,ty,rw,46,{ size:19 });
  [['walk','Jouer : mode histoire ou jeu libre',false],['undo','Annuler',!h.past.length],['redo','Rétablir',!h.next.length],['menu','Menu',false]].forEach(([a,label,no],i) => out.push({ id:a, kind:'icon', icon:a, a, v:'', label, text:'', off:no, tone:no ? 'dark' : 'wood', x:W/2-12-iw/2-(3-i)*(iw+6), y:ty, w:iw, h:46 }));
  const wideBar = W >= 1040, CW = Math.min(450,W*.4), BX = P ? 0 : W/2-CW/2-20, LX = P ? 0 : -(CW+20)/2, LW = P ? W-24 : W-CW-60, sw = wideBar ? 460 : Math.min(W-24,520), sy = wideBar ? ty : ty-50; ['Mises','Plis','Bonus','Scores'].forEach((t,i) => { const u = [.26,.22,.26,.26], q = sw*u[i]-5, x0 = u.slice(0,i).reduce((a,b) => a+b,0); plank('s'+i,'step',i,t,(wideBar ? -10 : 0)-sw/2+sw*x0+q/2+2.5,sy,q,42,{ size:P ? 15 : 17, tone:i === step ? 'dark' : 'wood', label:t, cur:i === step }); });
  const info = (t,o={}) => { say = t; warn = !!o.warn; const w = Math.min(LW,P ? 420 : 560), two = t.length > (P ? 38 : 52); out.push({ id:'info', kind:'plank', text:t, rows:2, x:o.x ?? LX, y:sy-(two ? 58 : 50), w:Math.round(o.w ?? w), h:two ? 60 : 44, tone:warn ? 'warn' : 'paper', size:19 }); };

  const done = g.rounds.some(x => x.rev), tot = totals(g), dl = dealer(g,S.r), st = starter(g,S.r), n8 = g.players.length;
  /* donneur et premier joueur, toujours affichés pendant les mises et les plis ; toucher pour changer */
  const roles = () => { const w = (Math.min(LW,520)-8)/2; [['Donneur',dl,-1],['Joue en premier',st,1]].forEach(([t,i,k]) => out.push({ id:'role'+k, kind:'plank', a:'deal', v:'', text:g.players[i].name, sub:t, dot:g.players[i].color, label:`${t} : ${g.players[i].name}. Changer`, x:LX+k*(w+8)/2, y:sy-52, w:Math.round(w), h:48, tone:'paper' })); say = `${g.players[dl].name} distribue, ${g.players[st].name} commence.`; };
  /* une ligne par joueur : score + commandes de l'étape */
  const T = (() => { const topY = P ? sy-52-24-106 : sy-(wideBar ? 44 : 50), low = bot+80, rh = Math.round(Math.max(33,Math.min(P ? 48 : 58,(topY-low-30)/n8-5))), y0 = P ? low+(n8-1)*(rh+5)+rh/2 : topY-30-rh/2; return { rh, y0 }; })();
  if (!P) fy = Math.max(bot+42,T.y0-(n8-1)*(T.rh+5)-T.rh/2-44);
  D.free = P ? [H0-sy+78,H0-T.y0-T.rh/2-32] : null; D.roomy = P && D.free[1]-D.free[0] > 230; D.hideBoard = P && !D.roomy;
  const table = () => {
    const w = P ? Math.min(W-24,580) : CW, { rh, y0 } = T, x0 = BX-w/2, bw = Math.min(46,(w*.37)/3), vx = x0+w-6-bw*1.5-3, one = step < 2;
    const cN = w*.34, cS = w*.47, cM = w*(one ? .545 : .565), X = v => x0+v;
    out.push({ id:'head', kind:'head', text:'', labels:[['Joueur',20,'left'],['Score',cS-2,'right'],...(step === 1 ? [['Mise',cM,'center'],['Plis',vx-x0,'center']] : step === 0 ? [['Mise',vx-x0,'center']] : [['Fait / misé',w*.578,'center'],['Bonus',w-8-w*.14,'center']])], x:BX, y:y0+rh/2+17, w:Math.round(w), h:26, delay:0 });
    g.players.forEach((p,i) => { const q = r.e[i], y = y0-i*(rh+5), v = one ? q[step ? 'won' : 'bid'] : null, bh = rh-6;
      out.push({ id:'p'+i, kind:'score', a:'ship', v:i, text:p.name, dot:p.color, role:'', val:done ? num(tot[i]) : '0', cols:[cN,cS], tone:i === sel ? 'light' : 'wood', label:`${p.name}, ${num(tot[i])} points`, x:BX, y, w:Math.round(w), h:rh, delay:i*.03 });
      const chip = (id,a,vv,text,x,cw,o={}) => out.push({ id:id+i, kind:'chip', a, v:vv, text, x:Math.round(X(x)), y, z:14, w:Math.round(cw), h:bh, tone:'paper', delay:.1+i*.03, ...o });
      if (one) { const max = r.cards; if (step) chip('m',null,null,String(mise(q)),cM,Math.min(40,w*.1),{ size:22 });
        chip('a','less',i,'−',vx-x0-bw-3,bw,{ tone:'wood', off:v === 0, label:`Moins, ${p.name}` });
        chip('b','ship',i,String(v),vx-x0,bw,{  label:`${step ? 'Plis' : 'Mise'} de ${p.name} : ${v ?? 'à encoder'}. Choisir` });
        chip('c','plus',i,'+',vx-x0+bw+3,bw,{ tone:'wood', off:v === max, label:`Plus, ${p.name}` }); }
      else { const okk = q.bid !== null && q.won !== null, hit = okk && mise(q) === q.won, bt = bonusText(g,r,i); chip('m','ship',i,`${q.won} / ${mise(q)} ${hit ? '✓' : '✗'}`,w*.578,w*.17,{ size:18, label:`${p.name}, ${hit ? 'mise juste' : 'mise ratée'}` }); chip('b','ship',i,bt || 'Ajouter',w-8-w*.14,w*.28,{ tone:bt ? 'paper' : 'wood', size:18, label:`Bonus de ${p.name}` }); } });
  };
  if (step < 2 && me){                                   /* gros plan : tonneaux numérotés */
    const bid = step === 0, k = bid ? 'bid' : 'won', n = r.cards+1, cols = P ? (n <= 4 ? n : n <= 6 ? 3 : 4) : Math.min(n,Math.floor(LW/92)), rows = Math.ceil(n/cols), s = Math.floor(Math.min(84,(LW-(cols-1)*10)/cols,(HH*.42)/rows-8)), at = grid(n,cols,s,s,10,bot+86+(rows*(s+10)-10)/2);
    info(bid ? `${me.name}, combien de plis ?` : `${me.name} a misé ${e.bid === null ? '…' : mise(e)}. Combien de plis réalisés\u00a0?`);
    for (let i = 0; i < n; i++) { const [x,y] = at(i); out.push({ id:'n'+i, kind:'barrel', a:'num', v:i, text:String(i), label:`${i}, ${me.name}`, x:x+LX, y, w:s, h:s, tone:e[k] === i ? 'light' : 'wood', z:e[k] === i ? 26 : 0 }); }
    foot([{ a:'over', t:P ? 'Retour au tableau' : 'Fermer' }],LX,Math.min(LW,420)); if (!P) table();
  } else if (step < 2){                                  /* tableau : on encode dans l'ordre qu'on veut */
    ships = true; const bid = step === 0, k = bid ? 'bid' : 'won', m = missing(r,k), sum = r.e.reduce((t,q) => t+(q[k] ?? 0),0), left = r.cards-r.destroyed, late = missing(r,'bid'), FW = P ? Math.min(W-24,580) : CW;
    if (S.deal) { info('Qui distribue ? Touche son bateau ou son nom.'); foot([{ a:'luck', t:'Tirer au sort' },{ a:'deal', t:'C’est bon', go:1 }],BX,FW); }
    else if (bid) { roles(); foot([{ a:'ok', v:1, t:`Valider les mises (${sum} pour ${r.cards})`, go:1 }],BX,FW); }
    else { const bad = sum > left; if (bad) info(`${plural(sum,'pli')} encodé${sum > 1 ? 's' : ''} alors qu’il y en avait ${left}. Vérifie avant de valider.`,{ warn:1 }); else roles();
      foot([{ a:'kraken', t:r.destroyed ? 'Kraken : '+plural(r.destroyed,'pli') : 'Kraken joué ?' },{ a:'ok', v:2, t:P ? `Valider : ${sum} sur ${left}` : `Valider les plis (${sum} sur ${left})`, go:1 }],BX,FW); }
    table();
  } else if (step === 2 && me){                          /* cartes bonus */
    const ok = e.bid !== null && mise(e) === e.won, dead = g.settings.scoring === 'classic' && g.settings.exact && !ok, used = k => r.e.reduce((t,q) => t+q[k],0), mine = r.ally.filter(a => a.a === sel || a.b === sel), friends = g.players.map((p,i) => i).filter(i => i !== sel);
    if (S.ally) { info(`${me.name} s’est allié avec qui ? (butin)`); const w = Math.min(200,(LW-10)/2), at = grid(friends.length,2,w,50,8,bot+92+(Math.ceil(friends.length/2)*58-8)/2); friends.forEach((i,j) => { const [x,y] = at(j), on = mine.some(a => a.a === i || a.b === i); plank('y'+i,'allyWith',i,g.players[i].name,x+LX,y,w,50,{ dot:g.players[i].color, tone:on ? 'light' : 'wood', cur:on }); }); foot([{ a:'allyEnd', t:'C’est bon', go:1 }],LX,Math.min(LW,420)); }
    else {
      info(e.bid === null || e.won === null ? `${me.name} : mise ou plis à compléter.` : ok ? `${me.name} a réussi sa mise de ${mise(e)} !` : `${me.name} a raté sa mise${dead ? ', ses captures ne compteront pas.' : '.'}`,{ warn:!ok });
      const full = k => used(k)-e[k], C = [
        ['b14','14 couleur','+10'],['black','14 noir','+20'],['mer','Sirène capturée','+20'],['pir','Pirate capturé','+30'],['king','Skull King capturé','+40']].map(([k,t,v]) => { const max = BONUS.find(b => b[0] === k)[3]-full(k); return { a:'cyc', v:k, emb:k, text:t, val:v, count:e[k] || '', off:!e.won || max < 1 }; });
      C.push({ a:'allyStart', v:'', emb:'loot', text:'Alliance du butin', val:'+20', count:mine.length || '', off:!mine.length && r.ally.length >= 2 },{ a:'cycBet', v:'', emb:'bet', text:'Pari de Rascal', val:e.wager ? '± '+e.wager : 'aucun', count:e.wager ? '✓' : '' },{ a:'cycHarry', v:'', emb:'harry', text:'Harry le Géant', val:e.adj ? (e.adj > 0 ? '+1' : '−1') : 'gardée', count:e.adj ? '✓' : '', off:e.bid === null },{ a:'ex', v:10, emb:'more', text:'Règle maison', val:e.extra > 0 ? '+'+e.extra : 'ajouter' },{ a:'ex', v:-10, emb:'less', text:'Règle maison', val:e.extra < 0 ? num(e.extra) : 'retirer' });
      const cols = P && W < 620 ? 4 : 5, rows = Math.ceil(C.length/cols), ch = Math.min(P ? 112 : 136,(HH*.46)/rows-8), cw = Math.min(P ? 96 : 104,(LW-(cols-1)*7)/cols), at = grid(C.length,cols,cw,ch,7,bot+84+(rows*(ch+7)-7)/2); C.forEach((c,i) => { const [x,y] = at(i); out.push({ id:'c'+i, kind:'card', x:x+LX, y, w:Math.round(cw), h:Math.round(ch), label:`${c.text}, ${c.val}${c.count ? ', '+c.count : ''}`, ...c }); });
      foot([{ a:'over', t:P ? 'Retour au tableau' : 'C’est bon', go:1 }],LX,Math.min(LW,420)); }
    if (!P) table();
  } else if (step === 2){
    ships = true; const lack = [...new Set([...missing(r,'bid'),...missing(r,'won')])], FW = P ? Math.min(W-24,580) : CW; info(lack.length ? `Il manque la mise ou les plis de ${lack.map(i => g.players[i].name).join(', ')}.` : 'Ajoutez vos bonus, puis validez la manche.',{ warn:lack.length }); table();
    foot(lack.length ? [{ a:'step', v:missing(r,'bid').length ? 0 : 1, t:'Compléter', go:1 }] : [{ a:'step', v:1, t:'Plis' },{ a:'reveal', t:r.rev ? 'Voir les scores' : 'Ajouter au score', go:1 }],BX,FW);
  } else {                                               /* classement en planches */
    const now = ranking(g,S.r), end = finished(g) && S.r === g.rounds.length-1, win = now.filter(x => x.p === 1).map(x => g.players[x.i].name), next = g.rounds.findIndex(x => !x.rev), C = { x:0, w:Math.min(W-24,560) }, FW = Math.min(W-24,560);
    if (reveal) info('Et le classement est…',C);
    else if (!r.rev) { info(done ? 'Le classement avant cette manche.' : 'Aucune manche comptée pour l’instant.',C); foot([{ a:'step', v:Math.min(2,r.st), t:'Revenir à la manche', go:1 }],0,FW); }
    else { info(end ? `${win.join(', ')} ${win.length > 1 ? 'partagent' : 'emporte'} le trésor !` : next < 0 ? 'Partie terminée. Touche un nom pour corriger.' : `Ensuite, ${g.players[dealer(g,next)].name} distribue et ${g.players[starter(g,next)].name} commence.`,C); foot([{ a:'log', t:'Journal' }, end ? { a:'again', t:'Revanche', go:1 } : next < 0 ? { a:'last', t:'Classement final', go:1 } : { a:'next', v:next, t:`Manche ${next+1}`, go:1 }],0,FW);
      now.forEach(q => extra.push({ a:'fix', v:S.r+','+q.i, label:`${q.p}. ${g.players[q.i].name}, ${num(q.s)} points. Corriger` })); }
  }
  return { items:out, say, ships, extra };
}
function stats(g){
  const done = g.rounds.filter(r => r.rev); if (done.length < 2) return '';
  const l = g.players.map((_,i) => { const s = done.map(r => score(g,r,i)); return { i, ok:s.filter(x => x.ok).length, best:Math.max(...s.map(x => x.total)), worst:Math.min(...s.map(x => x.total)) }; });
  const top = (k,min) => { const v = (min ? Math.min : Math.max)(...l.map(x => x[k])); return [names(g,l.filter(x => x[k] === v).map(x => x.i)),v]; }, a = top('ok'), b = top('best'), c = top('worst',true);
  return `<div class="card"><p><b>Meilleur devin :</b> ${a[0]}, ${a[1]} mise${a[1] > 1 ? 's' : ''} juste${a[1] > 1 ? 's' : ''} sur ${done.length}</p><p><b>Plus gros coup :</b> ${b[0]}, ${pts(b[1])} en une manche</p><p><b>Pire naufrage :</b> ${c[0]}, ${pts(c[1])} en une manche</p></div>`;
}

/* ---------- Affichage ---------- */
let lastKey = '', shown = 0;
const inWorld = () => ['home','play','walk'].includes(S.screen);
function render(){
  if (['play','log','menu'].includes(S.screen) && !G()) S.screen = 'home'; if (S.screen === 'setup' && !S.draft) S.draft = newDraft();
  const a = document.activeElement, id = a?.id, fa = a?.dataset?.a, fv = a?.dataset?.v, key = S.screen+S.r, top = $('body').scrollTop, w = inWorld();
  $('sheet').hidden = w; $('acts').hidden = !w;
  if (w) { const v = world(), g = G(); Hud.set(v.items);
    $('acts').innerHTML = `<p aria-live="polite">${esc(v.say)}</p>`+v.items.filter(o => o.a).map(o => `<button data-a="${o.a}" data-v="${esc(o.v)}" ${o.off ? 'disabled' : ''} ${o.cur ? 'aria-current="true"' : ''}>${esc(o.label || o.text+(o.sub ? ', '+o.sub : ''))}</button>`).join('')+(v.extra || []).map(o => `<button data-a="${o.a}" data-v="${esc(o.v)}">${esc(o.label)}</button>`).join('')+(v.ships === true ? g.players.map((p,i) => `<button data-a="ship" data-v="${i}">Bateau de ${esc(p.name)}</button>`).join('') : ''); }
  else { Hud.set([]); const [h,b,f] = SCREENS[S.screen](); $('top').innerHTML = h; $('body').innerHTML = b; $('foot').innerHTML = f; $('body').scrollTop = key === lastKey ? top : 0; }
  if (key === lastKey) { const t = id ? $(id) : fa ? [...document.querySelectorAll(`[data-a="${fa}"]`)].find(x => x.dataset.v === fv) : null; t?.focus({ preventScroll:true }); }
  lastKey = key; decor(); window.claude?.hot?.snapshot?.(() => ({ S }));
}
const krakenOn = () => S.screen === 'play' && S.step === 1 && S.sel < 0 && G().rounds[S.r].destroyed > 0;
/* le décor suit la partie : ordre des bateaux, panneau des scores, heure du jour */
function decor(){
  const g = S.screen === 'setup' || S.screen === 'home' || S.screen === 'games' ? null : G(), scores = S.screen === 'play' && S.step === 3, walk = S.screen === 'walk';
  if (!g) { const l = S.screen === 'setup' ? S.draft.players.map((p,i) => ({ name:p.name || 'Joueur '+(i+1), color:p.color })) : []; D.boardShow?.(false); D.set({ players:l, view:walk ? 'walk' : S.screen === 'setup' ? 'play' : 'home', t:0 }); return; }
  const upTo = scores ? S.r : g.rounds.length-1, any = g.rounds.some((r,k) => r.rev && k <= upTo), rk = ranking(g,upTo), last = scores && g.rounds[S.r].rev ? S.r : -1, n = g.players.length, pos = [], rank = []; rk.forEach((q,k) => { pos[q.i] = any ? k : q.i; rank[q.i] = any && !reveal ? q.p : 0; });
  Hud.board?.({ n, title:finished(g) && scores ? 'Classement final' : 'Scores', rows:(any ? rk : g.players.map((_,i) => ({ i, s:0, p:0 }))).map((q,k) => { if (reveal && k < n-shown) return null; const v = last >= 0 ? score(g,g.rounds[last],q.i).total : null; return { p:q.p, name:g.players[q.i].name, color:g.players[q.i].color, score:num(q.s), gain:v === null ? '' : (v > 0 ? '+' : '')+num(v) }; }) }); D.boardShow?.(scores || walk || !D.hideBoard);
  D.set({ players:g.players.map((p,i) => ({ ...p, rank:rank[i] })), pos, view:walk ? 'walk' : scores ? 'board' : 'play', t:g.rounds.length > 1 ? S.r/(g.rounds.length-1) : 0, monster:krakenOn() ? 2 : 0, focused:S.screen === 'play' && S.step < 3 ? S.sel : -1 });
}
function show(){  /* révélation du dernier au premier */
  const run = ++reveal, n = G().players.length, wait = calm ? 0 : Math.min(900,3600/n); shown = 0; render();
  for (let k = 1; k <= n; k++) setTimeout(() => { if (run !== reveal) return; shown = k; render(); if (k === n) setTimeout(() => { if (run !== reveal) return; reveal = 0; render(); const g = G(); D.burst(ranking(g,S.r)[0].i,finished(g)); }, calm ? 0 : 700); }, 500+k*wait);
}

/* ---------- Actions ---------- */
const go = (s,o={}) => { Object.assign(S,{ screen:s },o); };
let hold = 0;   /* laisse voir le tonneau choisi avant de revenir au tableau */
const ACT = {
  home(){ ask = null; go('home',{ gid:null, draft:null }); }, games(){ go('games',{ gid:null }); }, new(){ const l = Object.values(games).sort((a,b) => b.updatedAt-a.updatedAt)[0]; go('setup',{ gid:null, draft:newDraft(l) }); }, again(){ go('setup',{ draft:newDraft(G()), gid:null }); },
  open(v){ ask = null; openGame(v); }, askdel(v){ ask = v; }, del(v){ delete games[v]; dirty.delete(v); gone.add(v); ask = null; persist(); later(); },
  addP(){ const p = S.draft.players, c = COLORS.find(x => !p.some(y => y.color === x)) || COLORS[0]; p.push({ name:'', color:c }); setTimeout(() => $('n'+(p.length-1))?.focus(),0); },
  known(v){ const p = S.draft.players, e = p.find(x => !x.name.trim()); if (e) e.name = v; else if (p.length < 8) { ACT.addP(); p[p.length-1].name = v; } },
  rmP(v){ S.draft.players.splice(+v,1); }, upP(v){ const p = S.draft.players; [p[v-1],p[v]] = [p[v],p[v-1]]; }, start:startGame,
  sauv(){ go('sauv'); }, videS(){ const c = $('code'); c.value = ''; c.focus(); return 1; }, copieS(){ const c = $('code'), dit = ok => { $('codeInfo').textContent = ok ? 'Code copié.' : 'Le code est sélectionné : touche Copier.'; }; c.focus(); c.select(); c.setSelectionRange(0,c.value.length); const vieux = () => { try { return document.execCommand('copy'); } catch { return false; } }; navigator.clipboard?.writeText ? navigator.clipboard.writeText(c.value).then(() => dit(1),() => dit(vieux())) : dit(vieux()); return 1; }, importS(){ const n = lisSauv($('code').value); $('codeInfo').textContent = n < 0 ? 'Ce code n’est pas complet. Recopie-le en entier.' : n ? `C’est fait : ${plural(n,'partie')} ${n > 1 ? 'importées' : 'importée'}, histoire comprise.` : 'C’est fait : tout était déjà à jour.'; return 1; },
  menu(){ go('menu'); }, log(){ go('log'); }, play(){ go('play'); }, rules(){ go('rules',{ back:S.screen }); }, back(){ go(S.back || 'home'); },
  undo(){ travel(H().past,H().next); }, redo(){ travel(H().next,H().past); },
  round(v){ S.screen = 'play'; S.r = +v; const r = G().rounds[S.r]; S.step = r.rev ? 3 : Math.min(2,r.st); pick(); }, step(v){ S.step = +v; pick(); }, ok(v){ change(g => { const r = g.rounds[S.r]; r.st = Math.max(r.st,+v); }); S.step = +v; pick(); }, walk(){ ACT.jeu('choix'); }, histoire(){ ACT.jeu('histoire'); }, libre(){ ACT.jeu('libre'); }, jeu(m){ D.jeu = m; go('walk',{ back:S.screen === 'walk' ? S.back : S.screen }); }, board(v){ const i = D.boardRow?.(v) ?? -1; if (S.screen !== 'play') return; if (S.step !== 3) { S.step = 3; pick(); return; } const g = G(), r = g.rounds[S.r], q = i >= 0 && r.rev && ranking(g,S.r)[i]; if (q) ACT.fix(S.r+','+q.i); }, over(){ S.sel = -1; S.ally = false; }, 
  ship(v){ if (S.deal) ACT.setdeal(v); else if (S.step < 3) { S.sel = +v; S.ally = false; } },
  fix(v){ const [k,i] = v.split(',').map(Number); go('play',{ r:k, step:G().rounds[k].e[i].bid === null ? 0 : 1, sel:i, deal:false, ally:false }); },
  cards(v){ change(g => { const r = g.rounds[S.r]; r.cards += +v; r.destroyed = Math.min(r.destroyed,r.cards); for (const e of r.e) { e.bid = Math.min(e.bid,r.cards); e.won = Math.min(e.won,r.cards); if (mise(e) > r.cards) e.adj = 0; } }); },
  num(v){ const k = S.step === 0 ? 'bid' : 'won'; change(g => { const e = g.rounds[S.r].e[S.sel]; e[k] = +v; if (k === 'bid') e.adj = 0; if (k === 'won' && +v === 0) for (const b of BONUS) e[b[0]] = 0; }); if (calm) S.sel = -1; else { const run = ++hold; setTimeout(() => { if (run === hold) { S.sel = -1; render(); } },450); } },
  none(){}, plus(v){ bump(+v,1); }, less(v){ bump(+v,-1); },
  deal(){ S.deal = !S.deal; }, setdeal(v){ change(g => g.rounds[S.r].dealer = +v); S.sel = -1; S.deal = true; }, luck(){ ACT.setdeal(Math.floor(Math.random()*G().players.length)); },
  kraken(){ change(g => { const r = g.rounds[S.r]; r.destroyed = (r.destroyed+1)%(Math.min(2,r.cards)+1); }); },
  cyc(k){ change(g => { const r = g.rounds[S.r], e = r.e[S.sel], max = BONUS.find(b => b[0] === k)[3]-r.e.reduce((t,q) => t+q[k],0)+e[k]; e[k] = e[k] >= max ? 0 : e[k]+1; }); },
  cycBet(){ change(g => { const e = g.rounds[S.r].e[S.sel]; e.wager = (e.wager+10)%30; }); },
  cycHarry(){ change(g => { const r = g.rounds[S.r], e = r.e[S.sel], o = [0,1,-1]; let i = o.indexOf(e.adj); do i = (i+1)%3; while (e.bid+o[i] < 0 || e.bid+o[i] > r.cards); e.adj = o[i]; }); },
  ex(v){ change(g => g.rounds[S.r].e[S.sel].extra += +v); },
  allyStart(){ S.ally = true; }, allyEnd(){ S.ally = false; },
  allyWith(v){ change(g => { const r = g.rounds[S.r], i = S.sel, j = +v, at = r.ally.findIndex(a => (a.a === i && a.b === j) || (a.a === j && a.b === i)); if (at >= 0) r.ally.splice(at,1); else if (r.ally.length < 2) r.ally.push({ a:i, b:j }); }); },
  reveal(){ if (G().rounds[S.r].rev) { S.step = 3; return; } change(g => { g.rounds[S.r].rev = true; g.rounds[S.r].st = 3; }); S.step = 3; S.sel = -1; show(); return true; },
  next(v){ S.r = +v; S.step = 0; pick(); }, last(){ S.r = G().rounds.length-1; S.step = 3; }
};
/* + ou − sur une ligne */
function bump(i,d){ const k = S.step === 0 ? 'bid' : 'won'; change(g => { const r = g.rounds[S.r], e = r.e[i]; e[k] = Math.max(0,Math.min(r.cards,e[k]+d)); if (k === 'bid') e.adj = 0; else if (!e.won) for (const b of BONUS) e[b[0]] = 0; }); }
function act(a,v){ if (a !== 'num') hold++; if (a !== 'reveal') reveal = 0; if (!ACT[a](v)) render(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a,b.dataset.v); });
D.onTap = h => { document.activeElement?.blur?.(); if (h.id) Hud.press?.(h.id); if (['ship','kraken','board'].includes(h.a) && S.screen !== 'play') return; act(h.a,h.v); };
D.quit = () => { ACT.back(); render(); };
Hud.onSize = () => { if (inWorld()) render(); };
if (!Hud.ok) document.body.classList.add('flat');
document.addEventListener('input', e => { const t = e.target, d = S.draft, m = /^([nc])(\d)$/.exec(t.id); if (!d) return; if (m) { d.players[m[2]][m[1] === 'n' ? 'name' : 'color'] = t.value; decor(); } else if (t.id === 'gn') d.name = t.value; });
document.addEventListener('change', e => { const t = e.target, id = t.id, d = S.draft; let m;
  if (d) { if (id === 'manches') d.plan = t.value; if (id === 'scoring') { d.scoring = t.value; render(); } if (id === 'exact') d.exact = t.checked; return; }
  if ((m = /^e([nc])(\d)$/.exec(id))) { const v = m[1] === 'n' ? t.value.trim() : t.value; if (v) change(g => g.players[m[2]][m[1] === 'n' ? 'name' : 'color'] = v); render(); }
  else if (id === 'eg') { if (t.value.trim()) change(g => g.name = t.value.trim()); render(); } else if (id === 'eexact') { change(g => g.settings.exact = t.checked); render(); }
  else if ((m = /^a([ab])(\d)$/.exec(id))) { change(g => { const a = g.rounds[S.r].ally[m[2]]; a[m[1]] = t.value === '' ? null : +t.value; if (a.a !== null && a.a === a.b) a[m[1] === 'a' ? 'b' : 'a'] = null; }); render(); } });
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || S.screen !== 'play' || e.target.matches?.('input')) return; e.preventDefault(); reveal = 0; ACT[e.shiftKey ? 'redo' : 'undo'](); });
const boot = d => { if (d?.S) S = { ...S, ...d.S }; render(); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot();
}
