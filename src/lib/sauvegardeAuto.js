import { todayIso } from "./finance";
import { enDemo } from "./modeDemo";

/**
 * Sauvegarde automatique dans un dossier choisi par l'utilisateur.
 *
 * L'export JSON manuel suppose qu'on pense à le faire. Sur Chrome et Edge
 * (ordinateur), l'API File System Access permet de choisir UNE fois un
 * dossier — idéalement synchronisé avec un cloud personnel — puis d'y écrire
 * une sauvegarde chaque semaine sans rien demander.
 *
 * Le « droit d'écrire » dans le dossier est mémorisé par le navigateur
 * (IndexedDB pour la poignée, permission accordée au site). Quand le
 * navigateur la redemande, il faut un clic : l'application affiche alors un
 * bouton « Reprendre » plutôt que d'échouer en silence.
 *
 * Sans dossier choisi, le fichier part chaque semaine dans les téléchargements,
 * sur ordinateur seulement : un téléphone ouvrirait une fenêtre de partage.
 *
 * Partout, l'appli garde aussi des COPIES internes (IndexedDB) : une par
 * semaine, et une avant chaque geste qui réécrit des données en masse. Elles
 * servent à revenir en arrière, pas à survivre à la perte de l'appareil.
 */

const BASE = "patrium";
const MAGASIN = "reglages";
const CLE_DOSSIER = "dossierSauvegarde";
const CLE_COPIES = "copies";
const CLE_DERNIERE = "patrium:derniereSauvegardeAuto";
const CLE_SANS_TELECHARGEMENT = "patrium:sansExportHebdo";
/** Copies gardées : assez pour deux mois de semaines et quelques gestes. */
export const COPIES_MAX = 10;
const HEBDO = "copie de la semaine";
export const INTERVALLE_JOURS = 7;

export const sauvegardeAutoDisponible = () =>
  typeof window !== "undefined" && typeof window.showDirectoryPicker === "function" && typeof indexedDB !== "undefined";

// ─── IndexedDB minimal : une poignée de dossier ne tient pas dans le localStorage ─
function ouvrirBase() {
  // La démo n'ouvre pas les copies de l'appareil : tous les appels d'ici traitent un refus comme « pas de base ».
  if (enDemo) return Promise.reject(new Error("Pas de copie en démo"));
  return new Promise((resoudre, rejeter) => {
    const requete = indexedDB.open(BASE, 1);
    requete.onupgradeneeded = () => requete.result.createObjectStore(MAGASIN);
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error);
  });
}
async function transaction(mode, action) {
  const base = await ouvrirBase();
  return new Promise((resoudre, rejeter) => {
    const t = base.transaction(MAGASIN, mode);
    const requete = action(t.objectStore(MAGASIN));
    t.oncomplete = () => resoudre(requete?.result);
    t.onerror = () => rejeter(t.error);
  });
}
const lireDossier = () => transaction("readonly", (m) => m.get(CLE_DOSSIER));
const ecrireDossier = (poignee) => transaction("readwrite", (m) => m.put(poignee, CLE_DOSSIER));
const effacerDossier = () => transaction("readwrite", (m) => m.delete(CLE_DOSSIER));

// ─── Copies internes ─────────────────────────────────────────────────────────
/** Une sauvegarde vide ne protège rien : première ouverture, données effacées. */
export const aDesDonnees = (donnees) =>
  Boolean(donnees?.bourse?.operations?.length || donnees?.bourse?.positions?.length || donnees?.livrets?.length);

/** Copies gardées sur cet appareil, la plus récente d'abord : { id, date, raison, donnees }. */
export async function listerCopies() {
  try {
    return (await transaction("readonly", (m) => m.get(CLE_COPIES))) || [];
  } catch {
    return [];
  }
}

/** Garde une copie des données. Ne lève jamais : une copie manquée ne bloque pas le geste. */
export async function garderCopie(raison, donnees, maintenant = new Date()) {
  if (!aDesDonnees(donnees)) return false;
  try {
    const date = maintenant.toISOString();
    const copies = [{ id: `${date}-${Math.random().toString(36).slice(2, 7)}`, date, raison, donnees }, ...(await listerCopies())];
    await transaction("readwrite", (m) => m.put(copies.slice(0, COPIES_MAX), CLE_COPIES));
    return true;
  } catch {
    return false;
  }
}

export async function effacerCopies() {
  try {
    await transaction("readwrite", (m) => m.delete(CLE_COPIES));
  } catch {
    /* pas d'IndexedDB : rien à effacer */
  }
}

// ─── Export hebdomadaire ─────────────────────────────────────────────────────
/** Sur ordinateur, sauf si l'utilisateur l'a arrêté. */
export function telechargementHebdoActif() {
  try {
    return Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches) && !localStorage.getItem(CLE_SANS_TELECHARGEMENT);
  } catch {
    return false;
  }
}
export function reglerTelechargementHebdo(actif) {
  try {
    if (actif) localStorage.removeItem(CLE_SANS_TELECHARGEMENT);
    else localStorage.setItem(CLE_SANS_TELECHARGEMENT, "1");
  } catch {
    /* stockage indisponible */
  }
}

/** Télécharge un export au format JSON. */
export function telechargerSauvegarde(donnees, nom = nomFichier()) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * La sauvegarde de la semaine, à l'ouverture de l'appli.
 *
 * @returns {Promise<{issue: "rien"|"dossier"|"telechargement"|"attente", nom?: string}>}
 *   « attente » : le navigateur redemande l'accès au dossier, il faut un clic.
 */
export async function sauvegardeDeLaSemaine(exporter, maintenant = new Date()) {
  if (enDemo) return { issue: "rien" };
  const jour = todayIso(maintenant);
  const donnees = exporter();
  if (!aDesDonnees(donnees)) return { issue: "rien" };

  const derniereCopie = (await listerCopies()).find((c) => c.raison === HEBDO);
  if (sauvegardeDue(derniereCopie?.date, jour)) await garderCopie(HEBDO, donnees, maintenant);

  const etat = await etatSauvegardeAuto();
  if (!sauvegardeDue(etat.derniere, jour)) return { issue: "rien" };
  if (etat.active) {
    if (etat.permission !== "granted") return { issue: "attente" };
    try {
      await ecrireSauvegarde(etat.poignee, donnees, { date: jour });
      return { issue: "dossier", nom: etat.nom };
    } catch {
      return { issue: "attente" };
    }
  }
  if (!telechargementHebdoActif()) return { issue: "rien" };
  telechargerSauvegarde(donnees, nomFichier(jour));
  noterSauvegarde();
  return { issue: "telechargement", nom: nomFichier(jour) };
}

function noterSauvegarde() {
  try {
    localStorage.setItem(CLE_DERNIERE, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

/** Nom du fichier d'une sauvegarde : un par jour, le plus récent remplace celui du jour. */
export const nomFichier = (date = todayIso()) => `patrium-sauvegarde-${date}.json`;

export function derniereSauvegardeAuto() {
  try {
    return localStorage.getItem(CLE_DERNIERE);
  } catch {
    return null;
  }
}

/** Une sauvegarde est-elle due ? Jamais faite, ou faite il y a `jours` jours ou plus. */
export function sauvegardeDue(derniere, aujourdhui = todayIso(), jours = INTERVALLE_JOURS) {
  if (!derniere) return true;
  const ecart = (new Date(`${aujourdhui}T00:00:00`) - new Date(`${String(derniere).slice(0, 10)}T00:00:00`)) / 86400000;
  return ecart >= jours;
}

/**
 * État de la sauvegarde automatique.
 * @returns {Promise<{active: boolean, nom?: string, permission?: "granted"|"prompt"|"denied", derniere: string|null}>}
 */
export async function etatSauvegardeAuto() {
  const derniere = derniereSauvegardeAuto();
  if (!sauvegardeAutoDisponible()) return { active: false, derniere };
  try {
    const poignee = await lireDossier();
    if (!poignee) return { active: false, derniere };
    const permission = await poignee.queryPermission({ mode: "readwrite" });
    return { active: true, nom: poignee.name, permission, derniere, poignee };
  } catch {
    return { active: false, derniere };
  }
}

/** Fait choisir le dossier (geste de l'utilisateur requis) et le mémorise. */
export async function choisirDossier() {
  const poignee = await window.showDirectoryPicker({ id: "patrium-sauvegardes", mode: "readwrite" });
  await ecrireDossier(poignee);
  return poignee;
}

/** Redemande le droit d'écrire (geste de l'utilisateur requis). */
export async function reprendrePermission(poignee) {
  return (await poignee.requestPermission({ mode: "readwrite" })) === "granted";
}

export async function arreterSauvegardeAuto() {
  await effacerDossier();
}

/**
 * Écrit la sauvegarde du jour dans le dossier.
 * @param {object} donnees  L'export complet (`exportAllData`).
 */
export async function ecrireSauvegarde(poignee, donnees, { date = todayIso() } = {}) {
  const fichier = await poignee.getFileHandle(nomFichier(date), { create: true });
  const flux = await fichier.createWritable();
  await flux.write(JSON.stringify(donnees, null, 2));
  await flux.close();
  noterSauvegarde();
  return nomFichier(date);
}
