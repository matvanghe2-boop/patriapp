import { useEffect, useMemo, useState } from "react";
import { enrichir, parMois } from "./compteCourant";
import { virementsSansPersonne } from "./liensComptes";
import { ordre } from "./ordre";
import { estBacASable } from "./storage";
import { quandLibre } from "./tempsMort";
import { lireHash } from "./useHashRoute";

/**
 * Les opérations du compte, lues et classées — au bon moment.
 *
 * Lire et classer des années de relevés se faisait AVANT le premier écran, à
 * chaque ouverture, alors que l'accueil n'en tire que quatre nombres : solde
 * estimé, budget moyen, mois de référence, réserve. Un RÉSUMÉ de la lecture
 * précédente suffit à les redonner ; la lecture complète part ensuite dans un
 * temps mort, pour les pastilles, les badges et le centre « À faire ».
 *
 * LE RÉSUMÉ N'EST PAS UN AUTRE CALCUL. C'est la même liste, réduite à ce que
 * les calculs en lisent : les virements qui peuvent être rapprochés, et une
 * entrée et une sortie par mois. Il passe par les mêmes fonctions et rend donc
 * les mêmes centimes (`useCompteEnrichi.test.jsx`).
 *
 * Il ne sert que si rien n'a bougé depuis : son empreinte couvre chaque champ
 * lu, les règles de classement, le titulaire et la version du code. Sinon, la
 * lecture se fait tout de suite, comme avant. Il reste sur l'appareil, à côté
 * des opérations dont il vient, et n'est ni synchronisé ni sauvegardé.
 */

const CLE = "patrimoine:__resumeCompte";
/** Le nom du fichier construit change avec son contenu : une règle de lecture modifiée périme le résumé. */
const VERSION = import.meta.url;

/** Empreinte 53 bits d'une suite de textes (cyrb53). */
export function empreinte(textes) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const t of textes) {
    const s = `${t}\u0001`;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

function empreinteCompte(operations, regles, titulaire) {
  const textes = [VERSION, titulaire ?? ""];
  for (const r of regles || []) textes.push(r.cle, r.categorie);
  for (const o of operations) {
    textes.push(o.id, o.date, o.montant, o.libelle, o.categorieManuelle ?? "", o.horsBudget ? 1 : 0);
    if (o.complements?.length) textes.push(o.complements.join("\u0002"));
  }
  return empreinte(textes);
}

/** La liste réduite à ce que lisent `estimerSolde`, `budgetMoyen` et `moisDeReference`. */
export function resumer(enrichies) {
  return {
    virements: virementsSansPersonne(enrichies).map(({ id, date, montant }) => ({ id, date, montant })),
    mois: parMois(enrichies).map(({ mois, entrees, sorties }) => ({ mois, entrees, sorties })),
  };
}

/** Le résumé, remis sous la forme d'opérations lues. */
export function deplier({ virements, mois }) {
  return [
    ...virements.map((v) => ({ ...v, famille: "interne", analyse: { type: "virement", contrepartie: null } })),
    ...mois.flatMap((m) => [
      { date: `${m.mois}-01`, montant: m.entrees, famille: "revenu" },
      { date: `${m.mois}-01`, montant: -m.sorties, famille: "depense" },
    ]),
  ];
}

function lireResume() {
  try {
    const r = JSON.parse(localStorage.getItem(CLE));
    return Array.isArray(r?.virements) && Array.isArray(r?.mois) ? r : null;
  } catch {
    return null;
  }
}

function ecrireResume(resume) {
  try {
    if (resume) localStorage.setItem(CLE, JSON.stringify(resume));
    else localStorage.removeItem(CLE);
  } catch {
    // Stockage plein ou refusé : la prochaine ouverture relira tout.
  }
}

/** Seul l'accueil peut attendre : les autres écrans montrent les opérations elles-mêmes. */
const ouvreSurAccueil = () => ["", "dashboard"].includes(lireHash().onglet);

/**
 * @returns {{ enrichies: object[] | undefined, pourCalculs: object[] }}
 *   `enrichies` est absent tant que la lecture complète attend son tour ;
 *   `pourCalculs` est toujours là.
 */
export function useCompteEnrichi({ operations, regles, releves }) {
  const titulaire = useMemo(
    () => [...releves].sort((a, b) => ordre(String(a.fin), String(b.fin))).pop()?.titulaire || null,
    [releves]
  );
  const cle = useMemo(() => empreinteCompte(operations, regles, titulaire), [operations, regles, titulaire]);
  // Lu une fois, à l'ouverture. Ensuite, la liste complète est là.
  const [resume, setResume] = useState(() => (operations.length > 0 && ouvreSurAccueil() ? lireResume() : null));
  const attend = resume !== null && resume.empreinte === cle;

  useEffect(() => {
    if (!attend) return undefined;
    const lire = () => setResume(null);
    const oublier = quandLibre(lire);
    window.addEventListener("hashchange", lire);
    return () => {
      oublier();
      window.removeEventListener("hashchange", lire);
    };
  }, [attend]);

  const enrichies = useMemo(
    () => (attend ? undefined : enrichir(operations, { regles, titulaire })),
    [attend, operations, regles, titulaire]
  );
  const pourCalculs = useMemo(() => enrichies ?? deplier(resume), [enrichies, resume]);

  useEffect(() => {
    if (!enrichies || estBacASable()) return;
    ecrireResume(enrichies.length > 0 ? { empreinte: cle, ...resumer(enrichies) } : null);
  }, [enrichies, cle]);

  return { enrichies, pourCalculs };
}
