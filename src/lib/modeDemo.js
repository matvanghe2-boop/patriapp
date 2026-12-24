/**
 * La démo publique (`/?demo`) : le jeu d'exemple, sans compte.
 *
 * Tout ce que l'application lit ou écrit passe alors par une mémoire jetable,
 * posée à la place du localStorage avant que le reste ne se charge — ce module
 * est donc le PREMIER import de main.jsx. Quelqu'un qui a de vraies données
 * sur cet appareil peut ouvrir la démo, tout y effacer, et les retrouver
 * intactes en la quittant.
 */
export const enDemo = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("demo");

export function stockageJetable() {
  const valeurs = new Map();
  return {
    get length() {
      return valeurs.size;
    },
    key: (i) => [...valeurs.keys()][i] ?? null,
    getItem: (cle) => valeurs.get(String(cle)) ?? null,
    setItem: (cle, valeur) => void valeurs.set(String(cle), String(valeur)),
    removeItem: (cle) => void valeurs.delete(String(cle)),
    clear: () => valeurs.clear(),
  };
}

if (enDemo) Object.defineProperty(window, "localStorage", { value: stockageJetable(), configurable: true });

/** Sans le `?demo` : l'application normale, avec sa connexion. */
export const quitterDemo = () => window.location.assign("/");
