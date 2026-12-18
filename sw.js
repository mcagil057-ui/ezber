// Çevrimdışı çalma: "Telefona indir" ile önbelleğe alınan sayfa ve sesler buradan sunulur.
// Bilgisayar kapalıyken ya da internet yokken de çalar. Sürüm değişince (sayfadaki V) eski önbellek silinir.
const C = 'ezber-3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ezber-') && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(yanit(r));
});

// Sayfa: önce ağ (en güncel hâl), 4 sn içinde gelmezse ya da sunucu kapalıysa kayıtlı kopya.
async function sayfa(r, c) {
  try {
    const n = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error('yavaş')), 4000))]);
    if (n.ok) { c.put('./', n.clone()); return n; }
    throw new Error('kod ' + n.status);
  } catch (x) {
    return (await c.match('./')) || fetch(r);
  }
}

async function yanit(r) {
  const c = await caches.open(C);
  if (r.mode === 'navigate') return sayfa(r, c);
  const m = await c.match(r.url);
  if (!m) return fetch(r);
  const rg = r.headers.get('range');
  if (!rg) return m;
  // iPhone sesi parça parça (Range) ister; kayıtlı dosyadan istenen dilimi 206 olarak ver.
  const b = await m.arrayBuffer(), L = b.byteLength;
  const k = /bytes=(\d*)-(\d*)/.exec(rg) || [];
  let bas, son;
  if (k[1] === '' && k[2]) { bas = Math.max(0, L - +k[2]); son = L - 1; }
  else { bas = +k[1] || 0; son = k[2] ? Math.min(+k[2], L - 1) : L - 1; }
  return new Response(b.slice(bas, son + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${bas}-${son}/${L}`,
    'Content-Length': String(son - bas + 1), 'Accept-Ranges': 'bytes' } });
}
