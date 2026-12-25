import { ordre } from "./ordre";
import { ENVELOPE_META } from "./finance";
import { auditerContexte, versBase100 } from "../../shared/anonymiser.js";

/**
 * Une image de la répartition, à montrer sans rien révéler.
 *
 * Deux étapes séparées, pour que la première se vérifie : `preparerPartage`
 * réduit le patrimoine à des pourcentages et à un indice base 100 ;
 * `dessinerPartage` ne voit que ce résultat. Aucun montant, aucune quantité,
 * aucun nom de livret ou de titre ne peut donc arriver jusqu'à l'image
 * (`imagePartage.test.js` relit tout ce qu'elle écrit).
 */

/** Les seuls noms permis : ceux des catégories, jamais celui d'un compte. */
const CATEGORIES = { ...ENVELOPE_META, Cash: { ...ENVELOPE_META.Cash, label: "Liquidités" } };
const AUTRE = { label: "Autre", color: "#64748b" };
const POINTS_MAX = 60;
const INDICE_MAX = 100_000;
const MOIS_MS = (365.25 / 12) * 86_400_000;

/** Pourcentages entiers dont la somme fait 100 (plus forts restes). */
function enPourcents(valeurs) {
  const total = valeurs.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return valeurs.map(() => 0);
  const exacts = valeurs.map((v) => (v / total) * 100);
  const entiers = exacts.map(Math.floor);
  const manque = 100 - entiers.reduce((s, v) => s + v, 0);
  exacts
    .map((v, i) => ({ i, reste: v - entiers[i] }))
    .sort((a, b) => b.reste - a.reste)
    .slice(0, manque)
    .forEach(({ i }) => (entiers[i] += 1));
  return entiers;
}

/**
 * @param {object} sources
 * @param {Record<string, number>} sources.parEnveloppe  Euros par enveloppe (`repartitionParEnveloppe`).
 * @param {{date: string, value: number}[]} sources.historique  Relevés du patrimoine net.
 * @param {string} sources.aujourdhui
 * @returns {{parts: {categorie, couleur, pct}[], indice: {t: number, valeur: number}[], mois: number} | null}
 */
export function preparerPartage({ parEnveloppe = {}, historique = [], aujourdhui }) {
  const parCategorie = new Map();
  for (const [cle, euros] of Object.entries(parEnveloppe)) {
    if (!(euros > 0)) continue;
    const { label, color } = Object.hasOwn(CATEGORIES, cle) ? CATEGORIES[cle] : AUTRE;
    const deja = parCategorie.get(label);
    parCategorie.set(label, { couleur: color, euros: (deja?.euros || 0) + euros });
  }
  const rangees = [...parCategorie.entries()].sort((a, b) => b[1].euros - a[1].euros);
  if (rangees.length === 0) return null;
  const pourcents = enPourcents(rangees.map(([, c]) => c.euros));
  const parts = rangees.map(([categorie, c], i) => ({ categorie, couleur: c.couleur, pct: pourcents[i] }));

  // Douze mois au plus, ramenés à 100 au premier relevé. Le temps devient une
  // fraction : aucune date n'est écrite.
  const unAn = `${Number(aujourdhui.slice(0, 4)) - 1}${aujourdhui.slice(4)}`;
  const releves = (historique || [])
    .filter((p) => p?.date >= unAn && p.date <= aujourdhui && p.value > 0)
    .sort((a, b) => ordre(a.date, b.date));
  const pas = Math.max(1, Math.ceil(releves.length / POINTS_MAX));
  const gardes = releves.filter((_, i) => i % pas === 0 || i === releves.length - 1);
  const instants = gardes.map((p) => Date.parse(`${p.date}T00:00:00Z`));
  const duree = instants.at(-1) - instants[0];
  let indice =
    gardes.length >= 3 && duree > 0
      ? gardes.map((p, i) => ({
          t: (instants[i] - instants[0]) / duree,
          valeur: Math.round(versBase100(p.value, gardes[0].value / 100) * 10) / 10,
        }))
      : [];

  // Parti de presque rien, l'indice s'envole et ne dit plus rien : la répartition reste.
  if (indice.some((p) => p.valeur > INDICE_MAX)) indice = [];

  const partage = { parts, indice, mois: indice.length > 0 ? Math.max(1, Math.round(duree / MOIS_MS)) : 0 };
  // Le même filet que pour l'assistant : s'il trouve quoi que ce soit, pas d'image.
  return auditerContexte(partage, { seuilMontant: INDICE_MAX }).sain ? partage : null;
}

export const LARGEUR = 1080;
export const HAUTEUR = 1350;
const POLICE = '"Inter Variable", Inter, system-ui, sans-serif';
const nombre = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Dessine l'image dans un contexte 2D de 1080 × 1350. Ne reçoit que le résultat de `preparerPartage`. */
export function dessinerPartage(ctx, { parts, indice, mois }) {
  const texte = (t, x, y, { taille = 34, couleur = "#e2e8f0", graisse = 400, aligne = "left" } = {}) => {
    ctx.font = `${graisse} ${taille}px ${POLICE}`;
    ctx.fillStyle = couleur;
    ctx.textAlign = aligne;
    ctx.fillText(t, x, y);
  };

  const fond = ctx.createLinearGradient(0, 0, LARGEUR, HAUTEUR);
  fond.addColorStop(0, "#0b2a22");
  fond.addColorStop(0.45, "#0b1220");
  fond.addColorStop(1, "#020617");
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  texte("Mon patrimoine", 80, 140, { taille: 64, graisse: 600, couleur: "#f8fafc" });
  texte("En pourcentages, sans aucun montant", 80, 195, { taille: 32, couleur: "#94a3b8" });

  // ── L'anneau : une part, un arc, avec un filet entre deux.
  const [cx, cy, rayon, epaisseur] = [270, 500, 155, 70];
  let angle = -Math.PI / 2;
  ctx.lineWidth = epaisseur;
  ctx.lineCap = "butt";
  for (const { pct, couleur } of parts) {
    const arc = (pct / 100) * Math.PI * 2;
    const jeu = parts.length > 1 ? Math.min(0.012, arc / 4) : 0;
    ctx.strokeStyle = couleur;
    ctx.beginPath();
    ctx.arc(cx, cy, rayon, angle + jeu, angle + arc - jeu);
    ctx.stroke();
    angle += arc;
  }

  const pasLegende = Math.min(84, 420 / parts.length);
  const haut = cy - ((parts.length - 1) * pasLegende) / 2;
  parts.forEach(({ categorie, couleur, pct }, i) => {
    const y = haut + i * pasLegende;
    ctx.fillStyle = couleur;
    ctx.fillRect(520, y - 14, 28, 28);
    texte(categorie, 566, y + 11, { taille: 32 });
    texte(`${pct} %`, LARGEUR - 80, y + 13, { taille: 38, graisse: 600, aligne: "right", couleur: "#f8fafc" });
  });

  // ── L'indice : 100 au départ, l'arrivée à droite.
  if (indice.length > 0) {
    const [x0, x1, y0, y1] = [80, LARGEUR - 80, 930, 1170];
    const valeurs = indice.map((p) => p.valeur);
    const min = Math.min(100, ...valeurs);
    const max = Math.max(100, ...valeurs);
    const x = (t) => x0 + t * (x1 - x0);
    const y = (v) => y1 - ((v - min) / (max - min || 1)) * (y1 - y0);
    // Blanc, pas vert : versements compris, ce chiffre n'est pas une performance.
    texte(`Évolution sur ${mois} mois`, x0, 836, { taille: 40, graisse: 600, couleur: "#f8fafc" });
    texte("Versements compris, 100 au départ", x0, 884, { taille: 34, couleur: "#cbd5e1" });
    texte(nombre(valeurs.at(-1)), x1, 850, { taille: 60, graisse: 600, aligne: "right", couleur: "#f8fafc" });

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(x0, y(100));
    ctx.lineTo(x1, y(100));
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#34d399";
    ctx.beginPath();
    indice.forEach((p, i) => (i ? ctx.lineTo(x(p.t), y(p.valeur)) : ctx.moveTo(x(p.t), y(p.valeur))));
    ctx.stroke();
  }

  texte("Patrium", 80, HAUTEUR - 60, { taille: 30, graisse: 600, couleur: "#94a3b8" });
}
