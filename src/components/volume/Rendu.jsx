import { useEffect, useRef, useState } from "react";
import { texteGrave, inclinaisonBalance } from "../../lib/volume";
import {
  ecart,
  etapeMaison,
  lingotsDuCoffre,
  niveauxSablier,
  posesBalance,
  rayonSablier,
} from "../../lib/rendus";
import { Calque, TextePose, pour100 } from "./Calque";
import { PLACES, adresse } from "./images";
import { useReglages } from "./reglages";
import { useAvance, useRessort } from "./ressort";

/**
 * Un objet rendu une fois pour toutes dans Blender, posé en calques.
 *
 * Le téléphone n'a plus rien à calculer : ni moteur 3D, ni matières, ni ombres.
 * Seuls bougent les calques qui dépendent des chiffres, déplacés par la carte
 * graphique, et toute animation finit par s'arrêter.
 *
 * Mêmes règles que les objets en 3D directe : aucun chiffre ne vit seulement
 * ici, image fixe quand les animations sont coupées, montants cachés en mode
 * discret.
 */

// ─── Les objets ──────────────────────────────────────────────────────────────

function Lingot({ donnees, discret }) {
  const texte = texteGrave(donnees.montant, discret);
  const taille = Math.min(38, 206 / texte.length);
  const place = { x: 60, y: 24, fontSize: taille, textAnchor: "middle", dominantBaseline: "central" };
  return (
    <>
      <Calque objet="lingot" nom="corps" />
      <TextePose objet="lingot" face="texte" h={48}>
        <g className={`rendu-gravure ${discret ? "" : "rendu-montant"}`}>
          <text {...place} y={24.8} className="rendu-gravure-bord">
            {texte}
          </text>
          <text {...place}>{texte}</text>
        </g>
      </TextePose>
    </>
  );
}

function Tirelire({ donnees, actif, calme, essai }) {
  const { fente, piece } = PLACES.tirelire;
  const epargne = donnees.epargne > 0;
  const tombe = epargne && !calme && actif;
  return (
    <>
      <div key={`corps${essai}`} className={`rendu-calque ${tombe ? "rendu-gonfle" : ""}`}>
        <Calque objet="tirelire" nom="corps" />
      </div>
      {epargne && (calme || actif) && (
        <div
          className="rendu-calque"
          style={{ clipPath: `inset(-60% 0 ${pour100(1 - fente[1])} 0)` }}
        >
          <div
            key={`${donnees.epargne} ${essai}`}
            className={`rendu-calque ${tombe ? "rendu-tombe" : ""}`}
            style={calme ? { transform: `translateY(${pour100(fente[1] - piece[1])})` } : undefined}
          >
            <Calque objet="tirelire" nom="piece" annexe />
          </div>
        </div>
      )}
    </>
  );
}

const UNITE_BALANCE = (([x, y, z]) => [x, 0, 0, y, -z])(PLACES.balance.unite);

function Balance({ donnees, actif, calme, essai }) {
  const { axe, bras } = PLACES.balance;
  const { partBourse, cible } = donnees;
  const fleau = useRef(null);
  const plateaux = [useRef(null), useRef(null)];
  const elan = useRessort(
    inclinaisonBalance({ partBourse, cible }),
    (angle) => {
      if (!fleau.current) return;
      fleau.current.style.transform = `rotate(${-angle}rad)`;
      [-1, 1].forEach((cote, i) => {
        const [x, y] = ecart([cote * bras * Math.cos(angle), cote * bras * Math.sin(angle), 0], UNITE_BALANCE);
        plateaux[i].current.style.transform = `translate(${pour100(x)}, ${pour100(y)})`;
      });
    },
    { actif, calme, depart: 0, raideur: 22, amorti: 1.9 }
  );
  useEffect(() => {
    if (essai) elan(essai % 2 ? 0.5 : -0.5);
    // Seul un nouveau geste donne de l'élan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essai]);
  const { lingots, pieces } = posesBalance(partBourse);
  const poids = [
    lingots.map((p) => ({ ...p, nom: p.travers ? "lingot-travers" : "lingot" })),
    pieces.map((p) => ({ ...p, nom: "piece" })),
  ];
  return (
    <>
      <Calque objet="balance" nom="pied" />
      <div ref={fleau} className="rendu-calque" style={{ transformOrigin: axe.map(pour100).join(" ") }}>
        <Calque objet="balance" nom="fleau" />
      </div>
      {poids.map((poses, i) => (
        <div key={i} ref={plateaux[i]} className="rendu-calque" data-plateau={i ? "bourse" : "epargne"}>
          <Calque objet="balance" nom="plateau" />
          {poses.map((p, k) => (
            <Calque key={k} objet="balance" nom={p.nom} decale={ecart([p.x, p.y, p.z], UNITE_BALANCE)} />
          ))}
        </div>
      ))}
    </>
  );
}

/** Le bord intérieur de l'anneau d'acier : ce qui dépasse derrière lui ne se voit pas. */
const OUVERTURE = (({ centre, unite }, rayon) =>
  `ellipse(${pour100(rayon * unite[0])} ${pour100(rayon * unite[3])} at ${centre.map(pour100).join(" ")})`)(PLACES.coffre, 2.02);
const PORTE = Object.keys(PLACES.coffre.calques).filter((c) => /^porte\d/.test(c));

function Coffre({ donnees, discret, calme, actif }) {
  const porte = useRef(null);
  const ouvert = donnees.total > 0 && !discret;
  const [lues, setLues] = useState(0);
  const [incomplete, setIncomplete] = useState(false);
  useAvance(
    ouvert,
    1.7,
    (u) => {
      const vue = u <= 0 ? 0 : u >= 1 ? PORTE.length + 1 : 1 + Math.min(PORTE.length - 1, Math.floor(u * PORTE.length));
      [...(porte.current?.children || [])].forEach((img, i) => {
        img.style.visibility = i === vue ? "visible" : "hidden";
      });
    },
    { actif: actif && lues >= PORTE.length, calme: calme || incomplete }
  );
  return (
    <>
      <Calque objet="coffre" nom="mur" />
      <div className="rendu-calque" style={{ clipPath: OUVERTURE }}>
        {lingotsDuCoffre(donnees.total).map((p, i) => (
          <Calque key={i} objet="coffre" nom="lingot" decale={ecart(p, PLACES.coffre.unite)} />
        ))}
      </div>
      <div ref={porte} className="rendu-calque" data-porte={ouvert ? "ouverte" : "fermee"}>
        <Calque objet="coffre" nom="fermee" />
        {/* L'ouverture n'est téléchargée qu'une fois le coffre à l'écran, et reste cachée jusqu'à être jouée. */}
        {PORTE.map((nom) =>
          actif && !calme ? (
            <Calque
              key={nom}
              objet="coffre"
              nom={nom}
              annexe
              className="rendu-attend"
              onLoad={() => setLues((n) => n + 1)}
              onError={() => setIncomplete(true)}
            />
          ) : (
            <i key={nom} />
          )
        )}
        <Calque objet="coffre" nom="ouverte" />
      </div>
    </>
  );
}

/** Contour d'une couche de sable, de `bas` à `haut`, bombée de `dome` au milieu. */
function decoupe(bas, haut, dome) {
  const { milieu, unite } = PLACES.sablier;
  const point = (x, y) => `${pour100(milieu[0] + x * unite[0])} ${pour100(milieu[1] - y * unite[1])}`;
  const r = rayonSablier(haut);
  const crete = Array.from({ length: 13 }, (_, i) => {
    const k = i / 6 - 1;
    return point(k * r, haut + dome * (1 - k * k));
  });
  return `polygon(${[point(-1.2, bas), point(-1.2, haut), ...crete, point(1.2, haut), point(1.2, bas)].join(", ")})`;
}

function Sablier({ donnees, actif, calme }) {
  const { serie } = donnees;
  const annee = Math.min(serie.length - 1, Math.max(0, donnees.annee));
  const { milieu, unite } = PLACES.sablier;
  const verse = useRef(null);
  const gagne = useRef(null);
  const reserve = useRef(null);
  const filet = useRef(null);
  const dessiner = (a) => {
    if (!verse.current) return;
    const n = niveauxSablier(serie, a);
    const dome = rayonSablier(n.gagne) * 0.13;
    const enGain = n.gagne > n.verse;
    verse.current.style.clipPath = decoupe(-1.6, n.verse, enGain ? 0 : dome);
    gagne.current.style.clipPath = enGain ? decoupe(n.verse, n.gagne, dome) : "inset(100%)";
    reserve.current.style.clipPath = n.reserve > 0.12 ? decoupe(-0.1, n.reserve, -0.16 * rayonSablier(n.reserve)) : "inset(100%)";
    Object.assign(filet.current.style, {
      left: pour100(milieu[0]),
      top: pour100(milieu[1]),
      height: pour100(Math.max(0, -Math.max(n.gagne, n.verse) - dome) * unite[1]),
      opacity: n.reserve > 0.12 ? 1 : 0,
    });
  };
  useRessort(annee, dessiner, { actif, calme, depart: 0, raideur: 14, amorti: 7.5 });
  // Une nouvelle projection change les hauteurs sans changer l'année.
  useEffect(() => dessiner(actif || calme ? annee : 0), [serie]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Calque objet="sablier" nom="fond" />
      {[
        ["verse", verse],
        ["gagne", gagne],
        ["reserve", reserve],
      ].map(([nom, ref]) => (
        <div key={nom} ref={ref} className="rendu-calque" data-sable={nom}>
          {/* Découpé à rien au départ : en différé, le navigateur ne le chargerait jamais. */}
          <Calque objet="sablier" nom={nom} loading="eager" />
        </div>
      ))}
      <i ref={filet} key={annee} className={`rendu-filet ${calme ? "" : "rendu-coule"}`} />
      <Calque objet="sablier" nom="verre" />
    </>
  );
}

const nomEtape = (i) => `etape${String(i).padStart(2, "0")}`;

function Maison({ donnees }) {
  const { etapes } = PLACES.maison;
  const vise = etapeMaison(donnees.part, etapes);
  const [montree, setMontree] = useState(vise);
  const [approche, setApproche] = useState(false);
  // L'étape visée, celle qu'on voit en l'attendant, et les deux voisines dès qu'on
  // commence à remonter les années : jamais les treize d'un coup.
  const gardees = [...new Set([montree, vise, ...(approche ? [vise - 1, vise + 1] : [])])]
    .filter((i) => i >= 0 && i <= etapes)
    .sort((a, b) => a - b);
  return (
    <div className="rendu-calque" data-etape={vise}>
      {gardees.map((i) => (
        <Calque
          key={i}
          objet="maison"
          nom={nomEtape(i)}
          annexe={i !== montree && i !== vise}
          className={i === montree ? "" : "rendu-attend"}
          ref={(img) => {
            if (i === vise && i !== montree && img?.complete && img.naturalWidth) setMontree(i);
          }}
          onLoad={() => {
            if (i === vise) setMontree(i);
            setApproche(true);
          }}
        />
      ))}
    </div>
  );
}

function Boussole({ actif, calme, essai }) {
  const { axe, aplati, cadre } = PLACES.boussole;
  const [x, y, w, h] = PLACES.boussole.calques.aiguille;
  const aiguille = useRef(null);
  const elan = useRessort(
    0,
    (angle) => {
      if (aiguille.current) aiguille.current.style.transform = `scaleY(${aplati}) rotate(${angle}rad)`;
    },
    { actif, calme, depart: -2.4, raideur: 26, amorti: 1.7 }
  );
  useEffect(() => {
    if (essai) elan(essai % 2 ? 6 : -6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essai]);
  // L'aiguille est rendue vue de dessus, dans un carré large comme l'image.
  const carre = cadre[0] / cadre[1];
  return (
    <>
      <Calque objet="boussole" nom="boitier" />
      <div
        ref={aiguille}
        className="rendu-aiguille"
        style={{ left: pour100(axe[0] - 0.5), top: pour100(axe[1] - carre / 2), height: pour100(carre) }}
      >
        <img
          src={adresse("boussole-aiguille")}
          alt=""
          draggable={false}
          data-essentiel=""
          style={{ left: pour100(x), top: pour100(y), width: pour100(w), height: pour100(h) }}
        />
      </div>
    </>
  );
}

const OBJETS = {
  lingot: Lingot,
  tirelire: Tirelire,
  balance: Balance,
  coffre: Coffre,
  sablier: Sablier,
  maison: Maison,
  boussole: Boussole,
};
export const estRendu = (scene) => scene in OBJETS;

/** `surPanne` : une image n'a pas pu être chargée (hors ligne), le secours prend la place. */
export default function Rendu({ scene, donnees, libelle, className = "", surPret, surPanne }) {
  const Objet = OBJETS[scene];
  const { cadre } = PLACES[scene];
  const reglages = useReglages();
  const boite = useRef(null);
  const [pret, setPret] = useState(false);
  const [vu, setVu] = useState(() => typeof IntersectionObserver === "undefined");
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (vu || !boite.current) return undefined;
    const guet = new IntersectionObserver(([e]) => e.isIntersecting && setVu(true), { threshold: 0.35 });
    guet.observe(boite.current);
    return () => guet.disconnect();
  }, [vu]);
  useEffect(() => {
    if (pret) surPret?.(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret]);

  const verifier = () => {
    if (!pret && [...boite.current.querySelectorAll("img[data-essentiel]")].every((i) => i.complete)) setPret(true);
  };
  const pencher = (e) => {
    if (reglages.calme) return;
    const r = boite.current.getBoundingClientRect();
    boite.current.style.setProperty("--penche", ((e.clientX - r.left) / r.width - 0.5) * 2);
  };
  const redresser = () => boite.current.style.setProperty("--penche", 0);

  return (
    <div
      ref={boite}
      className={`volume volume-${scene} rendu ${className}`}
      onLoadCapture={verifier}
      onErrorCapture={(e) => e.target.hasAttribute?.("data-essentiel") && surPanne?.()}
      onPointerEnter={() => setEssai((n) => n + 1)}
      onPointerMove={pencher}
      onPointerLeave={redresser}
      {...(libelle ? { role: "img", "aria-label": libelle } : { "aria-hidden": "true" })}
    >
      <div className={`rendu-scene ${pret ? "rendu-pret" : ""}`} style={{ "--ratio": cadre[0] / cadre[1] }}>
        <Objet donnees={donnees || {}} actif={pret && vu} essai={essai} {...reglages} />
      </div>
    </div>
  );
}
