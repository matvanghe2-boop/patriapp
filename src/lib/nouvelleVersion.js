/**
 * Une version plus récente que celle qui s'affiche est-elle déjà sur l'appareil ?
 *
 * Le service worker ouvre la page gardée sans attendre le réseau, et range la
 * nouvelle en arrière-plan (voir public/sw.js). Il ne sait pas quelle page est
 * à l'écran : on lui donne sa version, le nom de la liste de son code, qui
 * change à chaque mise en ligne (vite.config.js).
 *
 * @param {{ relire?: boolean }} [options]  `relire` : redemande la page au serveur, pour une
 *   mise en ligne faite depuis que l'appli est ouverte.
 * @returns {Promise<boolean>} Attend que la nouvelle page et tout son code soient gardés.
 */
export function chercherNouvelleVersion({ relire = false } = {}) {
  const worker = navigator.serviceWorker?.controller;
  const version = document.querySelector('meta[name="code"]')?.content;
  if (!worker || !version) return Promise.resolve(false);
  return new Promise((repondre) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => {
      port1.close();
      repondre(e.data === true);
    };
    worker.postMessage({ type: "PAGE_PLUS_RECENTE", version, relire }, [port2]);
  });
}
