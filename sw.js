// Guarda as telas do app no celular para abrir rápido e mesmo com internet fraca.
// Os dados vêm sempre do Supabase; este arquivo só cuida dos arquivos do próprio app.
const VERSION = "castelo-v66";
const SHELL = ["./", "index.html", "style.css", "manifest.webmanifest", "js/config.js", "js/backend.js", "js/app.js", "js/vendor/supabase.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/logo.svg"];

SHELL.push("js/lideranca.js", "js/meta.js", "js/visitas.js"); // Minha liderança, Lançar meta e Visitas
SHELL.push("js/metas.js"); // Metas, o plano do mês
SHELL.push("js/aprendizado.js"); // DISC, Roda da vida e V20
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Primeiro tenta a internet (para pegar a versão nova); sem internet, usa a cópia guardada.
  e.respondWith(
    // "no-cache" pergunta ao servidor se há versão nova, em vez de usar a cópia de 10 minutos do navegador.
    fetch(e.request, { cache: "no-cache" }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
