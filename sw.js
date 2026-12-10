// Service worker: deixa o app abrir mesmo sem internet.
// Os dados das vendas ficam no cache do Firestore (enablePersistence).
// Arquivos estáticos (app, ícones, Tailwind, Font Awesome e Firebase via CDN)
// usam cache primeiro: o app abre na hora, mesmo com internet fraca, e a
// cópia é atualizada em segundo plano. Chamadas ao Firebase nunca passam
// pelo cache do service worker.
const VERSAO = 'grafica-v51';
const ARQUIVOS = ['./', './index.html', './base.js?v=55', './dados.js?v=55', './operacao.js?v=55', './vendas-catalogo.js?v=55', './recibos-saidas.js?v=55', './render-backup.js?v=55', './caixa-balcao.js?v=55', './app.js?v=55', './manifest.json', './manifest-branco.json', './manifest-preto.json', './manifest-marinho.json', './manifest-preto-puro.json', './icon-192.png?v=13', './icon-512.png?v=13'];
const CACHE_TEMA_BARRAS = 'grafica-tema-barras';
const CORES_TEMA_BARRAS = { branco: '#DCEAF7', preto: '#130F40', marinho: '#081426', 'preto-puro': '#000000' };

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }));
    self.skipWaiting();
});

self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (nomes) {
            return Promise.all(nomes.filter(function (n) { return n !== VERSAO && n !== CACHE_TEMA_BARRAS; }).map(function (n) { return caches.delete(n); }));
        })
    );
    self.clients.claim();
});

function ehEstatico(url) {
    return url.origin === self.location.origin ||
        /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname);
}

self.addEventListener('message', function (e) {
    const dados = e.data || {};
    if (dados.type !== 'grafica-tema-barras' || !CORES_TEMA_BARRAS[dados.tema]) return;
    e.waitUntil(
        caches.open(CACHE_TEMA_BARRAS).then(function (c) {
            return c.put('./tema-barras.txt', new Response(dados.tema, { headers: { 'Content-Type': 'text/plain' } }));
        })
    );
});

function aplicarTemaManifest(manifest, tema) {
    const cor = CORES_TEMA_BARRAS[tema] || CORES_TEMA_BARRAS.marinho;
    manifest.background_color = cor;
    manifest.theme_color = cor;
    return manifest;
}

async function responderManifestTema(req) {
    let resp;
    try {
        resp = await fetch(req);
    } catch (e) {
        resp = await caches.match(req);
    }
    if (!resp) return resp;
    const manifest = await resp.clone().json();
    let tema = 'marinho';
    try {
        const cacheTema = await caches.open(CACHE_TEMA_BARRAS);
        const registro = await cacheTema.match('./tema-barras.txt');
        if (registro) tema = (await registro.text()).trim();
    } catch (e) {}
    return new Response(JSON.stringify(aplicarTemaManifest(manifest, tema)), {
        headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' }
    });
}

self.addEventListener('fetch', function (e) {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    if (url.origin === self.location.origin && /\/manifest(?:-[a-z-]+)?\.json$/.test(url.pathname)) {
        e.respondWith(responderManifestTema(req));
        return;
    }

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
