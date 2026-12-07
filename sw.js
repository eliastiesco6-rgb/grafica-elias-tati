// Service worker: deixa o app abrir mesmo sem internet.
// Os dados das vendas ficam no cache do Firestore (enablePersistence).
// Arquivos estáticos (app, ícones, Tailwind, Font Awesome e Firebase via CDN)
// usam cache primeiro: o app abre na hora, mesmo com internet fraca, e a
// cópia é atualizada em segundo plano. Chamadas ao Firebase nunca passam
// pelo cache do service worker.
const VERSAO = 'grafica-v19';
const ARQUIVOS = ['./', './index.html', './app.js?v=23', './manifest.json?v=13', './icon-192.png?v=13', './icon-512.png?v=13'];

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }));
    self.skipWaiting();
});

self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (nomes) {
            return Promise.all(nomes.filter(function (n) { return n !== VERSAO; }).map(function (n) { return caches.delete(n); }));
        })
    );
    self.clients.claim();
});

function ehEstatico(url) {
    return url.origin === self.location.origin ||
        /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname);
}

self.addEventListener('fetch', function (e) {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    // Chamadas ao Firebase (dados e login) nunca passam pelo cache do service worker
    if (/firestore\.googleapis\.com|identitytoolkit|securetoken|firebaseinstallations/.test(url.hostname)) return;

    if (ehEstatico(url)) {
        // Cache primeiro, atualiza em segundo plano
        e.respondWith(
            caches.match(req).then(function (hit) {
                const busca = fetch(req).then(function (resp) {
                    if (resp && (resp.status === 200 || resp.type === 'opaque')) {
                        const copia = resp.clone();
                        caches.open(VERSAO).then(function (c) { c.put(req, copia); });
                    }
                    return resp;
                }).catch(function () { return undefined; });
                return hit || busca.then(function (resp) {
                    return resp || (req.mode === 'navigate' ? caches.match('./index.html') : undefined);
                });
            })
        );
        return;
    }

    // Demais arquivos: tenta a rede e guarda cópia; se falhar (offline), usa o cache
    e.respondWith(
        fetch(req).then(function (resp) {
            if (resp && (resp.status === 200 || resp.type === 'opaque')) {
                const copia = resp.clone();
                caches.open(VERSAO).then(function (c) { c.put(req, copia); });
            }
            return resp;
        }).catch(function () {
            return caches.match(req).then(function (hit) {
                return hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined);
            });
        })
    );
});
