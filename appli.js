/* Version installée : mises à jour toutes seules, jeu sans réseau, aide à l'installation */
(() => {
  const V = document.querySelector('meta[name=version]')?.content, seul = navigator.standalone || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
  const page = () => fetch('./',{ cache:'no-store' }).then(r => r.ok ? r.text() : ''), version = t => t.match(/<meta name="version" content="(\w+)"/)?.[1];
  let neuve = 0, dernier = Date.now();
  const calme = () => window.Decor?.accueil?.();   /* seulement sur l'écran d'accueil du jeu : on ne coupe jamais une partie */
  const essaie = () => { if (neuve && calme()) location.reload(); };
  const regarde = async () => { if (Date.now()-dernier < 20000) return; dernier = Date.now(); try { const v = version(await page()); if (v && v !== V) { neuve = 1; essaie(); } } catch {} };
  document.addEventListener('visibilitychange',() => { if (!document.hidden) regarde(); }); setInterval(() => { essaie(); if (!document.hidden && Date.now()-dernier > 15*60000) regarde(); },3000);
  try { navigator.storage?.persist?.(); } catch {}
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async reg => {
    while (!window.Decor?.ready) await new Promise(r => setTimeout(r,500));
    const t = await page(); if (version(t) === V) reg.active.postMessage({ t:'pret', page:t, f:[...document.querySelectorAll('script[src*="?h="]')].map(s => s.src) });
  }).catch(() => {});
  /* ouvert dans Safari : dire comment l'installer */
  if (!seul && /iPhone|iPad|Android/.test(navigator.userAgent)) { let vu = 0; try { vu = sessionStorage.getItem('aide-appli'); } catch {} if (vu) return;
    const d = document.createElement('div'); d.id = 'installe'; d.innerHTML = '<p><b>Installer le jeu</b><br>'+(/Android/.test(navigator.userAgent) ? 'Menu ⋮ du navigateur, puis « Installer l’application ».' : 'Touche Partager, puis « Sur l’écran d’accueil ».')+'</p><button type="button">OK</button>'; d.querySelector('button').onclick = () => { d.remove(); try { sessionStorage.setItem('aide-appli','1'); } catch {} }; document.body.append(d); }
})();
