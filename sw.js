/* Le compteur du Capitaine : garde le jeu dans le téléphone (jouable sans réseau) et prend toujours la dernière version quand il y a du réseau */
const BASE = self.registration.scope, JEU = 'jeu', PAGE = 'page', POLICES = 'polices';
self.addEventListener('install',() => self.skipWaiting());
self.addEventListener('activate',e => e.waitUntil(self.clients.claim()));
const range = async (nom,cle,rep) => { try { const c = await caches.open(nom); await c.put(cle,rep); } catch {} };
self.addEventListener('fetch',e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  /* la page : le réseau d'abord ; sans réponse en 4 s, la dernière page qui a bien démarré */
  if (r.mode === 'navigate' && u.origin === location.origin) { e.respondWith((async () => {
    const vieux = await caches.match(BASE,{ cacheName:PAGE }), net = fetch(r,{ cache:'no-store' }).then(q => q.ok ? q : Promise.reject(q));
    if (!vieux) return net.catch(q => q instanceof Response ? q : Response.error());
    let t; const fin = new Promise((_,non) => t = setTimeout(non,4000)); net.catch(() => {});
    try { return await Promise.race([net,fin]); } catch { return vieux; } finally { clearTimeout(t); }
  })()); return; }
  /* les fichiers du jeu portent l'empreinte de leur contenu : une fois gardés, ils ne changent plus */
  if (u.origin === location.origin && u.searchParams.has('h')) { e.respondWith((async () => { const c = await caches.match(r,{ cacheName:JEU }); if (c) return c; const q = await fetch(r); if (q.ok) e.waitUntil(range(JEU,r,q.clone())); return q; })()); return; }
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith((async () => { const c = await caches.match(r,{ cacheName:POLICES }), n = fetch(r).then(q => { if (q.ok || q.type === 'opaque') e.waitUntil(range(POLICES,r,q.clone())); return q; }); if (c) { e.waitUntil(n.catch(() => {})); return c; } return n; })());
});
/* le jeu a démarré : cette version devient celle gardée pour jouer sans réseau, les anciens fichiers partent */
self.addEventListener('message',e => { const m = e.data || {}; if (m.t !== 'pret') return; e.waitUntil((async () => {
  const bon = new Set(m.f.map(x => new URL(x,BASE).href)), c = await caches.open(JEU);
  for (const x of bon) if (!await c.match(x)) { const q = await fetch(x); if (!q.ok) return; await c.put(x,q); }
  await range(PAGE,BASE,new Response(m.page,{ headers:{ 'Content-Type':'text/html; charset=utf-8' } }));
  for (const k of await c.keys()) if (!bon.has(k.url)) await c.delete(k);
})()); });
