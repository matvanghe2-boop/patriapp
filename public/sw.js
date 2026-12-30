// Service worker de Patrium.
//
// L'application est installable mais restait inutilisable hors ligne : ce
// fichier laissait toutes les requêtes passer sans rien mettre en cache. C'est
// d'autant plus dommage que TOUTES les données patrimoniales vivent déjà dans
// le localStorage : seule la coquille (HTML, JS, CSS) manquait pour que l'app
// fonctionne sans réseau.
//
// Trois stratégies, et une abstention volontaire :
//
//  - **Fragments de Vite** (`/assets/`) : cache seul dès qu'ils y sont. Leur nom
//    porte l'empreinte de leur contenu, ils ne changent jamais : les redemander
//    un par un à chaque ouverture occupait le réseau pendant le démarrage.
//  - **Reste de la coquille** (icônes, en-tête Orbit…) : « stale-while-revalidate ».
//    On sert le cache immédiatement et on rafraîchit en arrière-plan. Le
//    démarrage est instantané, et une nouvelle version est prise au chargement
//    suivant.
//  - **Navigation** : la page gardée s'ouvre tout de suite, sans attendre le
//    réseau, et la dernière version la remplace en arrière-plan. Après une mise
//    en ligne, l'ancienne s'ouvre donc une fois : l'application demande si une
//    plus récente est arrivée (`PAGE_PLUS_RECENTE`) et propose de recharger.
//  - **`/api/*` : jamais de cache.** Un cours de bourse ou un taux périmé
//    servi silencieusement serait pire qu'une erreur réseau visible. Les
//    endpoints portent déjà leur propre cache HTTP côté serveur.

// À INCRÉMENTER dès que la coquille change de façon non hachée : les fichiers
// de `public/` (orbit-header.js, icônes) et ce fichier lui-même gardent une URL
// stable, donc la stratégie « cache d'abord » continue de servir l'ancienne
// version tant que ce nom ne bouge pas. Les fragments produits par Vite, eux,
// portent un hachage dans leur nom et se renouvellent d'eux-mêmes.
//
// v2 : polices auto-hébergées, orbit-header.js rapatrié, refonte des styles.
// v3 : orbit-splash.js rapatrié à son tour (écran de chargement du réseau).
// v4 : polices réduites au latin, et surtout FIN DU skipWaiting automatique
//      (voir plus bas) — la mise à jour est désormais proposée, pas imposée.
// v5 : réception du partage Android vers le coffre à papiers (retirée en v7).
// v6 : orbit-header.js reçoit l'humeur de la mascotte (attribut `mood`), et
//      les emojis 3D des catégories arrivent dans `public/emoji/`.
// v7 : fin du coffre à papiers, donc du partage Android ; l'activation purge
//      l'ancien cache « patrium-partage » avec les autres.
// v8 : alertes de cours vérifiées quand l'appli est fermée (« periodicsync »).
// v9 : fragments servis par le cache sans être redemandés, ouverture qui
//      n'attend plus un réseau trop lent, en-tête et écran de démarrage allégés.
// v11 : modules du réseau Orbit 2.1.0.
// v12 : la page gardée s'ouvre sans attendre le réseau.
// v13 : le pingouin d'Orbit ne s'anime plus quand il est éveillé.
// v14 : nouveau logo, et les images des objets (webp) gardées comme les fragments.
const VERSION = "patrium-v14";
const CACHE_COQUILLE = `${VERSION}-coquille`;

// Copie des alertes de cours, déposée par l'appli (src/lib/alertesFermees.js) :
// ce worker n'a pas accès au localStorage. Elle survit aux changements de version.
const CACHE_ALERTES = "patrium-alertes";
const ADRESSE_ALERTES = "/alertes-actives";

// Le strict minimum pour afficher quelque chose hors ligne. Les fragments
// (chunks) générés par Vite portent un nom haché à chaque build : les lister
// ici serait vain, ils sont mis en cache au fil de l'eau par le `fetch`.
const RESSOURCES_INITIALES = ["/", "/index.html", "/manifest.json", "/icon-192.png", "/logo.svg"];

/**
 * Les fragments que la page réclame à l'ouverture, lus dans la page elle-même.
 *
 * Gardés PENDANT l'installation, et non au fil de l'eau : le navigateur
 * prépare alors leur code tout de suite, et la deuxième ouverture n'a plus à
 * le compiler. Ils viennent d'être téléchargés : rien ne repart sur le réseau.
 */
async function garderLeDemarrage(cache) {
  const page = await cache.match("/index.html");
  if (page) await Promise.allSettled((await fragments(page)).map((url) => cache.add(url)));
}

/** Les `/assets/` que cite une page. */
async function fragments(page) {
  return [...new Set((await page.text()).match(/\/assets\/[^"']+/g) || [])];
}

/** Garde ces adresses, quelques-unes à la fois : l'appli s'ouvre en même temps. Une absente fait tout échouer. */
async function garderTout(cache, adresses) {
  for (let i = 0; i < adresses.length; i += 4) {
    await Promise.all(adresses.slice(i, i + 4).map(async (url) => (await cache.match(url)) || cache.add(url)));
  }
}

/** « /assets/Bourse-x1y2z3w4.js » → « /assets/Bourse.js » : le même écran, d'une version à l'autre. */
const sansEmpreinte = (adresse) => adresse.replace(/-[\w-]{8}(?=\.\w+$)/, "");

/**
 * Le code des onglets et des fenêtres, que la page ne cite pas : elle désigne
 * sa liste (`/assets/code-….json`, voir vite.config.js).
 *
 * Tout, sauf si l'appareil économise ses données : alors seulement ce qu'il
 * avait déjà dans la version d'avant.
 */
async function codeDesEcrans(cache, adresses) {
  const liste = adresses.find((url) => /\/code-[^/]+\.json$/.test(url));
  if (!liste) return [];
  const tout = await (await cache.match(liste)).json();
  if (!self.navigator?.connection?.saveData) return tout;
  const connus = new Set((await cache.keys()).map((r) => sansEmpreinte(new URL(r.url).pathname)));
  return tout.filter((url) => connus.has(sansEmpreinte(url)));
}

/**
 * Remplace la page gardée, une fois TOUT son code gardé, onglets compris.
 *
 * L'ancienne page est celle qui s'affiche : personne ne demande le code de la
 * nouvelle. Rangée seule, elle s'ouvrirait vide à la prochaine coupure, ou
 * perdrait ses onglets. S'il en manque un, l'ancienne reste. Une page qui ne
 * cite aucun fragment n'est pas l'application (maintenance, portail de wifi) :
 * elle n'est pas gardée.
 */
async function garderLaPage(page) {
  if (page.status !== 200) return;
  const cache = await caches.open(CACHE_COQUILLE);
  const gardee = await cache.match("/index.html");
  if (gardee && (await gardee.text()) === (await page.clone().text())) return;
  const adresses = await fragments(page.clone());
  if (adresses.length === 0) return;
  await garderTout(cache, adresses);
  await garderTout(cache, await codeDesEcrans(cache, adresses));
  await cache.put("/index.html", page);
}

/** Relecture de la page en cours : la réponse à `PAGE_PLUS_RECENTE` l'attend. */
let relecture = Promise.resolve();

/** La page gardée est-elle plus récente que `version`, celle qui s'affiche ? `relire` : redemande d'abord la page. */
async function pagePlusRecente(version, relire) {
  if (relire) relecture = relecture.then(() => fetch("/", { cache: "no-cache" })).then(garderLaPage).catch(() => {});
  await relecture;
  const page = await (await caches.open(CACHE_COQUILLE)).match("/index.html");
  const adresses = page ? await fragments(page) : [];
  return adresses.length > 0 && !adresses.includes(version);
}

/**
 * PAS DE `skipWaiting()` AUTOMATIQUE.
 *
 * L'ancienne version prenait la main dès son installation et purgeait les
 * caches de la précédente — dans un onglet DÉJÀ OUVERT. Or les onglets de
 * l'application sont chargés à la demande (`React.lazy`) et leurs fragments
 * portent un nom haché qui change à chaque build. Ouvrir « PEA & Bourse »
 * après un déploiement pouvait donc échouer sur un
 * `Failed to fetch dynamically imported module` : l'écran restait vide, sans
 * la moindre explication, et seul un rechargement manuel réparait.
 *
 * Le nouveau worker attend désormais. L'application détecte son arrivée
 * (voir `main.jsx`) et propose un rechargement ; c'est ce clic qui envoie le
 * message `SKIP_WAITING` ci-dessous. La mise à jour reste immédiate quand
 * l'utilisateur la veut, et ne casse plus une session en cours.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_COQUILLE)
      // `addAll` échoue en bloc si une seule ressource manque : on tolère les
      // absences pour ne pas empêcher l'installation du service worker.
      .then((cache) =>
        Promise.allSettled(RESSOURCES_INITIALES.map((url) => cache.add(url))).then(() => garderLeDemarrage(cache))
      )
  );
});

// Déclenché par l'application quand l'utilisateur accepte le rechargement.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  // Ce fichier change rarement : une mise en ligne ordinaire n'installe aucun
  // nouveau worker, et rien d'autre ne l'annoncerait.
  if (event.data?.type === "PAGE_PLUS_RECENTE") {
    event.waitUntil(pagePlusRecente(event.data.version, event.data.relire).then((oui) => event.ports[0].postMessage(oui)));
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((noms) =>
        Promise.all(noms.filter((n) => !n.startsWith(VERSION) && n !== CACHE_ALERTES).map((n) => caches.delete(n)))
      )
      // Le navigateur demande la page pendant que ce worker démarre, au lieu
      // d'attendre qu'il soit prêt.
      .then(() => self.registration.navigationPreload?.enable())
      .then(() => self.clients.claim())
  );
});

/**
 * Ressource de coquille : même origine, et pas un appel d'API.
 *
 * `/_vercel/` est exclu : le script de mesure d'audience y est servi sans
 * empreinte dans son nom. Mis en cache « cache d'abord », il resterait figé
 * à sa première version, quoi que Vercel publie ensuite.
 */
function estCoquille(url) {
  return (
    url.origin === self.location.origin &&
    !url.pathname.startsWith("/api/") &&
    !url.pathname.startsWith("/_vercel/") &&
    // `.mjs` : le worker de pdf.js (import des relevés du compte courant).
    // Sans lui en cache, l'import échouait hors ligne alors que tout le
    // reste de la lecture se fait dans le navigateur.
    /\.(?:m?js|css|woff2?|png|webp|svg|ico|webmanifest|json)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // Les données de marché ne doivent jamais être servies depuis un cache local.
  if (url.pathname.startsWith("/api/")) return;

  // Navigation : la page gardée tout de suite, le réseau seulement s'il n'y en a pas.
  if (request.mode === "navigate") {
    const reseau = Promise.resolve(event.preloadResponse).then((prechargee) => prechargee || fetch(request));
    const enCache = () => caches.open(CACHE_COQUILLE).then((cache) => cache.match("/index.html"));
    // Une image ou un fichier ouvert seul n'est pas l'application.
    if (url.pathname !== "/" && url.pathname !== "/index.html") {
      event.respondWith(reseau.catch(() => enCache().then((r) => r || Response.error())));
      return;
    }
    relecture = reseau.then((reponse) => garderLaPage(reponse.clone())).catch(() => {});
    event.waitUntil(relecture);
    event.respondWith(enCache().then((r) => r || reseau).catch(() => Response.error()));
    return;
  }

  if (!estCoquille(url)) return;

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.open(CACHE_COQUILLE).then(async (cache) => {
        const enCache = await cache.match(request);
        if (enCache) return enCache;
        const reponse = await fetch(request);
        if (reponse.status === 200) event.waitUntil(cache.put(request, reponse.clone()));
        return reponse;
      })
    );
    return;
  }

  // Relevé d'analyse, refait chaque semaine : le réseau d'abord. Servi depuis le
  // cache, il gardait toute la session un relevé vieux de plusieurs semaines.
  if (url.pathname.startsWith("/analyse/")) {
    event.respondWith(
      caches.open(CACHE_COQUILLE).then(async (cache) => {
        const reponse = await fetch(request).catch(() => null);
        if (reponse?.status === 200) {
          event.waitUntil(cache.put(request, reponse.clone()));
          return reponse;
        }
        return (await cache.match(request)) || reponse || Response.error();
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_COQUILLE).then(async (cache) => {
      const enCache = await cache.match(request);
      const reseau = fetch(request)
        .then((reponse) => {
          if (reponse && reponse.status === 200) cache.put(request, reponse.clone());
          return reponse;
        })
        .catch(() => null);
      // Cache d'abord quand il existe ; le rafraîchissement se poursuit en
      // arrière-plan et servira au chargement suivant.
      return enCache || (await reseau) || Response.error();
    })
  );
});

/**
 * Alertes de cours, appli fermée.
 *
 * Le navigateur réveille ce worker de lui-même, une à deux fois par jour, et
 * seulement si l'appli est installée (Chrome, Edge). Seuls les symboles
 * partent : ni seuil, ni quantité, ni montant.
 *
 * `notifiee` évite de répéter la même alerte à chaque réveil ; elle se réarme
 * quand le cours repasse de l'autre côté du seuil, comme dans l'appli.
 */
async function verifierAlertes() {
  const cache = await caches.open(CACHE_ALERTES);
  const depot = await cache.match(ADRESSE_ALERTES);
  const alertes = depot ? await depot.json() : [];
  if (alertes.length === 0) return;

  const symboles = [...new Set(alertes.map((a) => a.ticker))];
  const reponse = await fetch(`/api/market?action=quote&symbols=${encodeURIComponent(symboles.join(","))}`);
  if (!reponse.ok) return;
  const cours = new Map((await reponse.json()).filter((q) => q.ok && Number.isFinite(q.price)).map((q) => [q.symbol.toUpperCase(), q.price]));

  for (const alerte of alertes) {
    const prix = cours.get(alerte.ticker.toUpperCase());
    if (prix === undefined) continue;
    const monte = alerte.sens === "au_dessus";
    const franchi = monte ? prix >= alerte.seuil : prix <= alerte.seuil;
    if (franchi && !alerte.notifiee) {
      const enClair = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
      await self.registration.showNotification("Patrium — rappel", {
        body: `${alerte.nom} ${monte ? "monte au-dessus de" : "descend sous"} ${enClair(alerte.seuil)} (cours : ${enClair(prix)})`,
        // La même étiquette que l'appli ouverte : l'une remplace l'autre.
        tag: `alerte-${alerte.id}-once`,
        icon: "/icon-192.png",
      });
    }
    alerte.notifiee = franchi;
  }
  await cache.put(ADRESSE_ALERTES, new Response(JSON.stringify(alertes)));
}

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "alertes-cours") event.waitUntil(verifierAlertes());
});

// Prêt à recevoir de vraies notifications push si un backend les envoie un
// jour (voir README pour la marche à suivre). Sans backend, cet écouteur ne
// sera jamais déclenché — les rappels affichés aujourd'hui viennent du code
// de l'application elle-même (voir Notifications.jsx), pas de ce fichier.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = {};
  try { payload = event.data.json(); } catch { payload = { title: "Patrium", body: event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(payload.title || "Patrium", {
      body: payload.body || "",
      icon: payload.icon,
      badge: payload.badge,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clientsArr) => {
      if (clientsArr.length > 0) return clientsArr[0].focus();
      return self.clients.openWindow("/");
    })
  );
});
