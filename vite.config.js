import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

/** L'écran d'ouverture de l'application installée. */
const ACCUEIL = "/src/components/Dashboard.jsx";
/** Au-delà, un regroupement ci-dessous s'est défait. */
const FRAGMENTS_MAX = 12;

/**
 * Annonce dans index.html le code et le style du premier écran, et les polices.
 *
 * Le navigateur ne les découvrait qu'après avoir téléchargé ET exécuté le
 * paquet de démarrage. Annoncés dès la première ligne, ils arrivent en même
 * temps que lui. Le Dashboard est l'écran d'ouverture de l'application
 * installée ; ouvert sur un autre onglet, il sera de toute façon préchargé.
 */
function annoncerPremierEcran() {
  const POLICES = /(?:inter-latin-wght|fraunces-latin-standard|ibm-plex-mono-latin-[45]00)[^/]*\.woff2$/;
  return {
    name: "annoncer-premier-ecran",
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle }) {
        if (!bundle) return [];
        const ecran = Object.values(bundle).find((f) => f.facadeModuleId?.endsWith(ACCUEIL));
        if (!ecran) throw new Error("Premier écran introuvable dans le build (Dashboard.jsx).");
        const fragments = new Set();
        const suivre = (nom) => {
          if (fragments.has(nom) || !bundle[nom]) return;
          fragments.add(nom);
          bundle[nom].imports.forEach(suivre);
        };
        suivre(ecran.fileName);
        // 44 fichiers partaient à chaque ouverture ; six suffisent (2026-12-25).
        if (fragments.size > FRAGMENTS_MAX || [...fragments].some((f) => /charts|formes/.test(f))) {
          throw new Error(`Le premier écran attend ${fragments.size} fichiers : ${[...fragments].join(", ")}`);
        }
        const styles = new Set([...fragments].flatMap((f) => [...(bundle[f].viteMetadata?.importedCss ?? [])]));
        const balise = (attrs) => ({ tag: "link", attrs: { ...attrs, crossorigin: "" }, injectTo: "head" });
        return [
          ...[...fragments].filter((f) => !html.includes(f)).map((f) => balise({ rel: "modulepreload", href: `/${f}` })),
          ...[...styles].filter((f) => !html.includes(f)).map((f) => balise({ rel: "preload", as: "style", href: `/${f}` })),
          ...Object.keys(bundle)
            .filter((f) => POLICES.test(f))
            .map((f) => balise({ rel: "preload", as: "font", type: "font/woff2", href: `/${f}` })),
        ];
      },
    },
  };
}

/**
 * Publie la liste de tout le code de cette version, et la désigne dans la page.
 *
 * Le service worker ne garde une nouvelle page qu'une fois son code gardé,
 * onglets compris (public/sw.js) : la page ne cite que celui de l'ouverture.
 * Le nom de la liste sert aussi de numéro de version : il change dès qu'un
 * fichier de code, un style ou la page elle-même change.
 */
function listerLeCode() {
  return {
    name: "lister-le-code",
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const page = bundle["index.html"];
        if (!page) throw new Error("index.html absent du build : la liste du code ne peut pas y être désignée.");
        const code = Object.keys(bundle).filter((f) => /^assets\/.+\.(js|css)$/.test(f)).sort().map((f) => `/${f}`);
        const empreinte = createHash("sha256").update(JSON.stringify(code) + page.source).digest("hex").slice(0, 8);
        const fileName = `assets/code-${empreinte}.json`;
        this.emitFile({ type: "asset", fileName, source: JSON.stringify(code) });
        page.source = String(page.source).replace("</head>", `  <meta name="code" content="/${fileName}">\n  </head>`);
      },
    },
  };
}

/**
 * Range dans `accueil` ce que l'Accueil importe sans attendre.
 *
 * Laissé à lui-même, le découpage fait un fichier par combinaison d'écrans : une
 * icône partagée par trois onglets voyageait seule, et l'ouverture demandait 44
 * fichiers. L'Accueil est annoncé dans index.html, donc toujours téléchargé :
 * les autres onglets trouvent ce paquet déjà là.
 */
function codeDeLAccueil() {
  let fichiers = null;
  return (id, ctx) => {
    if (!fichiers) {
      fichiers = new Set();
      const suivre = (f) => {
        if (fichiers.has(f)) return;
        fichiers.add(f);
        ctx.getModuleInfo(f)?.importedIds.forEach(suivre);
      };
      suivre([...ctx.getModuleIds?.() ?? []].find((f) => f.endsWith(ACCUEIL)) ?? fileURLToPath(new URL(`.${ACCUEIL}`, import.meta.url)).replaceAll("\\", "/"));
    }
    return fichiers.has(id) && !id.endsWith(ACCUEIL) ? "accueil" : null;
  };
}

export default defineConfig({
  plugins: [react(), annoncerPremierEcran(), listerLeCode()],
  build: {
    // Les gros onglets sont chargés à la demande (React.lazy dans App.jsx) ;
    // on isole en plus les dépendances lourdes pour que le bundle initial
    // reste petit — recharts pèse à lui seul plusieurs centaines de Ko.
    rollupOptions: {
      output: {
        // `codeSplitting`, et non `manualChunks` : ce dernier range avec chaque
        // paquet tout ce dont il dépend, sans priorité. React lui-même partait
        // ainsi dans le fragment de recharts, et le paquet de démarrage devait
        // télécharger 456 Ko de graphiques pour l'y chercher. La priorité
        // garde React chez lui (`src/decoupage.test.js` vérifie que rien n'y ramène recharts).
        codeSplitting: {
          groups: [
            { name: "react", priority: 5, test: /node_modules[\\/](?:react|react-dom|scheduler|use-sync-external-store)[\\/]/ },
            { name: "supabase", priority: 4, test: /node_modules[\\/]@supabase[\\/]/ },
            { name: "charts", priority: 3, test: /node_modules[\\/]recharts[\\/]/ },
            // Le démarrage puis l'Accueil, chacun d'un seul tenant (voir `codeDeLAccueil`).
            { name: "socle", priority: 2, tags: ["$initial"], test: /^(?!.*\/src\/main\.jsx$)/ },
            { name: codeDeLAccueil(), debugName: "accueil", priority: 1 },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: [
      "src/**/*.test.{js,jsx}",
      "api/**/*.test.js",
      "shared/**/*.test.js",
      // La conversion des tickers iShares vit dans `scripts/` et n'est pas
      // moins critique pour autant : une correspondance de place fausse fait
      // disparaître des titres de l'univers sans lever la moindre erreur.
      "scripts/**/*.test.js",
    ],
    setupFiles: ["./src/test/setup.js"],
    // Deux fichiers montent l'application ENTIÈRE et l'exercent écran par
    // écran ; ils sont lents par nature. Sur une machine chargée — un runner
    // CI partagé, ou simplement deux suites lancées en parallèle — ils
    // dépassaient le délai par défaut et échouaient de façon intermittente,
    // ce qui est la pire forme d'échec : on finit par relancer sans lire.
    //
    // Le délai est donc relevé globalement plutôt que fichier par fichier.
    // Il ne masque rien : un test réellement bloqué échoue toujours, juste
    // plus tard.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
