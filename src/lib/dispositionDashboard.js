/**
 * Disposition du Dashboard : quels blocs s'affichent, et dans quel ordre.
 *
 * Le Dashboard empile une dizaine de blocs. Tout le monde ne regarde pas les
 * mêmes : on doit pouvoir monter ce qu'on consulte chaque jour et masquer ce
 * qui ne sert pas, sans rien perdre — un bloc masqué se réaffiche d'un clic.
 *
 * La préférence enregistrée ne contient que des identifiants. Elle doit
 * survivre aux évolutions de l'application dans les deux sens :
 *  - un bloc AJOUTÉ après coup n'existe pas dans un ordre enregistré : il
 *    apparaît quand même, à sa place par défaut, au lieu de rester invisible
 *    pour qui a un jour personnalisé son écran ;
 *  - un bloc RETIRÉ laisse un identifiant orphelin : il est ignoré.
 */

/**
 * Les trois parties du Dashboard, une question chacune : où j'en suis
 * aujourd'hui, d'où vient ce que j'ai, ce qui arrive. Un bloc vit dans une
 * seule partie ; la disposition choisie range les blocs à l'intérieur.
 */
export const PARTIES_ACCUEIL = [
  { id: "aujourdhui", libelle: "Aujourd'hui" },
  { id: "patrimoine", libelle: "Mon patrimoine" },
  { id: "avenir", libelle: "À venir" },
];

/** Dans l'ordre d'origine : le chiffre pour lequel on ouvre l'application vient en premier. */
export const BLOCS_DASHBOARD = [
  { id: "vedette", partie: "aujourdhui", libelle: "Patrimoine net" },
  { id: "briefing", partie: "aujourdhui", libelle: "Briefing du jour" },
  { id: "actions", partie: "aujourdhui", libelle: "À faire" },
  { id: "echeances", partie: "aujourdhui", libelle: "Prochaines échéances" },
  { id: "kpis", partie: "aujourdhui", libelle: "Indicateurs : brut, bourse, épargne" },
  { id: "compte", partie: "aujourdhui", libelle: "Compte courant" },
  { id: "sante", partie: "aujourdhui", libelle: "Santé financière" },
  { id: "profil", partie: "aujourdhui", libelle: "Profil mensuel" },
  { id: "allocation", partie: "patrimoine", libelle: "Allocation et évolution" },
  { id: "origine", partie: "patrimoine", libelle: "D'où vient ton patrimoine" },
  { id: "cascade", partie: "patrimoine", libelle: "Ce qui a fait bouger le patrimoine" },
  { id: "remonter", partie: "patrimoine", libelle: "Remonter le temps" },
  { id: "revenus", partie: "avenir", libelle: "Revenus des 12 prochains mois" },
  { id: "objectifs", partie: "avenir", libelle: "Objectifs" },
  { id: "passifs", partie: "avenir", libelle: "Passifs" },
  { id: "independance", partie: "avenir", libelle: "Revenus passifs et indépendance" },
  { id: "agenda", partie: "avenir", libelle: "Agenda de l'année" },
];

const IDS = BLOCS_DASHBOARD.map((b) => b.id);
const PARTIE_DE = Object.fromEntries(BLOCS_DASHBOARD.map((b) => [b.id, b.partie]));

/**
 * L'ordre d'origine d'avant les parties. Il a été enregistré tel quel chez qui
 * n'a jamais rien déplacé : le lire comme un choix garderait le briefing et
 * les réglages au-dessus du patrimoine net.
 */
const ANCIEN_ORDRE =
  "briefing actions profil vedette kpis compte sante independance allocation origine cascade remonter revenus objectifs passifs echeances agenda";

export const DISPOSITION_DEFAUT = Object.freeze({ ordre: IDS, masques: [] });

/**
 * Ordre effectif : celui de la préférence pour les blocs qu'elle connaît, et
 * pour les autres, la place qu'ils ont par défaut — juste après le bloc qui
 * les précède dans l'ordre d'origine.
 */
export function ordreEffectif(disposition) {
  const voulu = (Array.isArray(disposition?.ordre) ? disposition.ordre : []).filter(
    (id, i, tous) => IDS.includes(id) && tous.indexOf(id) === i
  );
  const resultat = voulu.join(" ") === ANCIEN_ORDRE ? [...IDS] : voulu;
  for (const id of IDS) {
    if (resultat.includes(id)) continue;
    let position = 0;
    for (let k = IDS.indexOf(id) - 1; k >= 0; k--) {
      const j = resultat.indexOf(IDS[k]);
      if (j >= 0) {
        position = j + 1;
        break;
      }
    }
    resultat.splice(position, 0, id);
  }
  return resultat;
}

/** Les blocs d'une partie, masqués compris, dans l'ordre. */
export function blocsDeLaPartie(disposition, partie) {
  return ordreEffectif(disposition).filter((id) => PARTIE_DE[id] === partie);
}

/** Blocs à afficher, dans l'ordre : ceux d'une partie, ou tous sans partie. */
export function blocsVisibles(disposition, partie) {
  const masques = new Set(Array.isArray(disposition?.masques) ? disposition.masques : []);
  return ordreEffectif(disposition).filter((id) => !masques.has(id) && (!partie || PARTIE_DE[id] === partie));
}

export function estMasque(disposition, id) {
  return Array.isArray(disposition?.masques) && disposition.masques.includes(id);
}

/** Monte (sens = -1) ou descend (sens = +1) un bloc d'un cran dans sa partie. */
export function deplacer(disposition, id, sens) {
  const ordre = ordreEffectif(disposition);
  const i = ordre.indexOf(id);
  if (i < 0) return disposition;
  // Le voisin à l'ÉCRAN : un bloc d'une autre partie, entre les deux dans un
  // ordre enregistré avant elles, aurait fait un clic sans effet visible.
  let j = i + sens;
  while (j >= 0 && j < ordre.length && PARTIE_DE[ordre[j]] !== PARTIE_DE[id]) j += sens;
  if (j < 0 || j >= ordre.length) return disposition;
  [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
  return { ...disposition, ordre, masques: disposition?.masques || [] };
}

export function basculerMasque(disposition, id) {
  const masques = Array.isArray(disposition?.masques) ? disposition.masques : [];
  return {
    ...disposition,
    ordre: ordreEffectif(disposition),
    masques: masques.includes(id) ? masques.filter((m) => m !== id) : [...masques, id],
  };
}

export function estParDefaut(disposition) {
  const ordre = ordreEffectif(disposition);
  return ordre.every((id, i) => id === IDS[i]) && !(disposition?.masques || []).length;
}
