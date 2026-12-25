// Offline copy. VERSION is stamped when the site code changes.
const VERSION='e275cf959b',C='homelib-'+VERSION,R='homelib-files';
const CORE=['./','css/themes.css','css/base.css','css/fonts.css','js/boot.js','js/core.js','js/look.js','js/themes.js','js/app.js','icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('homelib-')&&x!==C&&x!==R).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const fresh=async(q,name)=>{const c=await caches.open(name);try{const r=await fetch(q);if(r.ok)c.put(q,r.clone());return r}catch(e){const m=await c.match(q,{ignoreSearch:true});if(m)return m;throw e}};
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url),base=new URL('./',self.location).pathname;
  if(q.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(base))return;
  const p=u.pathname.slice(base.length);
  if(/^(admin|js\/(admin|gh|store|config|lookup|scan|photo)|css\/admin|vendor|helper)/.test(p))return; // the admin panel is always live
  const plain=async()=>{const c=e.clientId&&await self.clients.get(e.clientId);return c&&/admin\.html/.test(c.url)};
  if(p===''||p==='index.html'||p.startsWith('data/'))return e.respondWith(plain().then(a=>a?fetch(q):fresh(q,R)));
  if(/^(fonts|textures|covers)\//.test(p))return e.respondWith(caches.open(R).then(async c=>{const m=await c.match(q);if(m)return m;const r=await fetch(q);if(r.ok)c.put(q,r.clone());return r}));
  e.respondWith(plain().then(a=>a?fetch(q):caches.open(C).then(async c=>(await c.match(q))||fetch(q))));
});
