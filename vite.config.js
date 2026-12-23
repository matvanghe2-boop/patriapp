import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Annonce dans index.html le code du premier écran et les polices.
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
        const ecran = Object.values(bundle).find((f) => f.facadeModuleId?.endsWith("/src/components/Dashboard.jsx"));
        if (!ecran) throw new Error("Premier écran introuvable dans le build (src/components/Dashboard.jsx).");
        const fragments = new Set();
        const suivre = (nom) => {
          if (fragments.has(nom) || !bundle[nom]) return;
          fragments.add(nom);
          bundle[nom].imports.forEach(suivre);
        };
        suivre(ecran.fileName);
        const balise = (attrs) => ({ tag: "link", attrs: { ...attrs, crossorigin: "" }, injectTo: "head" });
        return [
          ...[...fragments].filter((f) => !html.includes(f)).map((f) => balise({ rel: "modulepreload", href: `/${f}` })),
          ...Object.keys(bundle)
            .filter((f) => POLICES.test(f))
            .map((f) => balise({ rel: "preload", as: "font", type: "font/woff2", href: `/${f}` })),
        ];
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), annoncerPremierEcran()],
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
            { name: "react", priority: 3, test: /node_modules[\\/](?:react|react-dom|scheduler|use-sync-external-store)[\\/]/ },
            { name: "supabase", priority: 2, test: /node_modules[\\/]@supabase[\\/]/ },
            { name: "charts", priority: 1, test: /node_modules[\\/]recharts[\\/]/ },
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
