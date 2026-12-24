import { enDemo } from "./modeDemo";

/**
 * Alertes de cours quand l'appli est fermée.
 *
 * Il n'y a pas de serveur d'envoi : c'est le navigateur qui réveille le service
 * worker (`public/sw.js`), quand il le veut bien, une à deux fois par jour.
 * Seuls Chrome et Edge le font, et seulement pour une appli installée.
 *
 * Le worker ne lit pas le localStorage : l'appli lui dépose ici une copie des
 * alertes, symbole et seuil, rien d'autre.
 *
 * La démo ne touche à rien de tout cela : ce cache et cette inscription sont
 * ceux de la vraie appli, sur le même appareil.
 */
const CACHE = "patrium-alertes";
const ADRESSE = "/alertes-actives";
const ETIQUETTE = "alertes-cours";
const INTERVALLE_MS = 12 * 3600_000;

/**
 * Dépose les alertes actives. Une alerte déjà signalée le reste tant que son
 * seuil n'a pas changé, sauf si l'appli vient de la réarmer (acquittée au
 * dépôt précédent, plus maintenant) : elle a vu le cours repasser.
 */
export async function deposerAlertes(alertes = []) {
  if (enDemo || typeof caches === "undefined") return;
  const cache = await caches.open(CACHE);
  const depot = await cache.match(ADRESSE);
  const avant = new Map((depot ? await depot.json() : []).map((a) => [`${a.id}|${a.seuil}|${a.sens}`, a.notifiee && !a.acquittee]));
  const actives = alertes
    .filter((a) => a.active !== false && a.ticker && Number.isFinite(a.seuil))
    .map(({ id, ticker, nom, seuil, sens, acquittee }) => ({
      id, ticker, nom, seuil, sens, acquittee: Boolean(acquittee), notifiee: Boolean(acquittee || avant.get(`${id}|${seuil}|${sens}`)),
    }));
  await cache.put(ADRESSE, new Response(JSON.stringify(actives)));
}

/**
 * Demande (ou retire) la vérification en arrière-plan.
 * @returns {Promise<"actif"|"installer"|"indisponible">}
 */
export async function programmerVerification(voulue) {
  if (enDemo) return "indisponible";
  const inscription = await globalThis.navigator?.serviceWorker?.getRegistration?.();
  if (!inscription?.periodicSync) return "indisponible";
  if (!voulue) {
    await inscription.periodicSync.unregister(ETIQUETTE);
    return "actif";
  }
  const { state } = await navigator.permissions.query({ name: "periodic-background-sync" });
  if (state !== "granted") return "installer";
  await inscription.periodicSync.register(ETIQUETTE, { minInterval: INTERVALLE_MS });
  return "actif";
}
