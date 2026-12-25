import { useState, useMemo, useEffect, useRef } from "react";
import { TrendingUp, PiggyBank, Landmark, Wallet, ArrowUpRight, ArrowDownRight, Scale } from "lucide-react";
import { Card, CardLabel, GhostButton, IconTrash, AddPanel, EmptyState, PageGlow, ChampNumerique, SkeletonCard, CARD_THEMES } from "./ui";
import { eur, pct, pctPlain, uid, ENVELOPE_META, computeDiversificationScore, computeInvestedCapital, investedCapitalAsOf, todayIso, netWorthDelta, valeurPosition } from "../lib/finance";
import { usePersistentState } from "../lib/storage";
import { useToast } from "../lib/ToastContext";
import { exportToExcel, exportToPDF } from "../lib/exportReport";
import Objectifs from "./Objectifs";
import CascadeMensuelle from "./CascadeMensuelle";
import RevenusPassifs from "./RevenusPassifs";
import CalendrierRevenus from "./CalendrierRevenus";
import OriginePatrimoine from "./OriginePatrimoine";
import BriefingDuJour from "./BriefingDuJour";
import PointDuDimanche from "./PointDuDimanche";
import ProchainesEcheances from "./ProchainesEcheances";
import { rendezVousDeMarche } from "../lib/echeances";
import Montant from "./Montant";
import { CourbeEvolution } from "./graphiques";
import { serieSparkline } from "../lib/marqueursCourbe";
import { repartitionParEnveloppe } from "../lib/patrimoineParPoche";
import { FileDown, FileSpreadsheet, SlidersHorizontal, Sun, Layers, CalendarClock } from "lucide-react";
import OngletsGlissants from "./OngletsGlissants";
import RepartitionEtCourbe from "./accueil/RepartitionEtCourbe";
import { useSousOnglet } from "../lib/useHashRoute";
import { Disposition, Bloc, PersonnaliserDashboard } from "./DispositionDashboard";
import { ResumeCompteCourant, SanteFinanciere } from "./BlocsCompteDashboard";
import { DISPOSITION_DEFAUT, PARTIES_ACCUEIL } from "../lib/dispositionDashboard";
import { recordAAnnoncer, objectifsAAnnoncer, plusHautHistorique } from "../lib/records";
import { annoncerMoment, palierAtteint } from "../lib/moments";
import CentreAFaire from "./CentreAFaire";
import RemonterLeTemps from "./RemonterLeTemps";
import AgendaFinancier from "./AgendaFinancier";
import { usePatrimoine } from "../lib/PatrimoineContext";
import OnboardingCard from "./CarteBienvenue";
import { ProfilReel, ProfileFreshness, formatDateFr } from "./ProfilMensuelOutils";
import StagnationBadge from "./BadgeFraicheurCours";
import Volume from "./volume/Volume";

const ICONES_PARTIES = { aujourdhui: Sun, patrimoine: Layers, avenir: CalendarClock };
const PARTIES = PARTIES_ACCUEIL.map((p) => ({ ...p, icone: ICONES_PARTIES[p.id] }));
const IDS_PARTIES = PARTIES.map((p) => p.id);

// ─── Main Dashboard ───────────────────────────────────────────────────────────
/**
 * Tableau de bord. Il lit l'état patrimonial dans le contexte
 * (`usePatrimoine`) au lieu de recevoir l'état complet de l'application en
 * props : ce dont il dépend se lit ici, d'un coup d'œil.
 */
/**
 * Le trajet « depuis ta dernière visite » ne se joue qu'à la PREMIÈRE
 * apparition du Dashboard dans la visite : rejoué à chaque retour sur
 * l'onglet, il deviendrait un tic au lieu d'une information.
 */
let trajetVisiteJoue = false;

/**
 * Dernier relevé quotidien antérieur à aujourd'hui : la valeur du patrimoine
 * telle qu'elle était à la dernière visite d'un autre jour. Le relevé se prend
 * à l'ouverture de l'application (useDailySnapshot) ; il date donc bien une
 * visite, à la journée près — et c'est ce que dit le libellé.
 */
function releveDerniereVisite(historique, aujourdhui) {
  let meilleur = null;
  for (const p of historique || []) {
    if (!p?.date || p.date >= aujourdhui || !Number.isFinite(p.value)) continue;
    if (!meilleur || p.date > meilleur.date) meilleur = p;
  }
  return meilleur;
}

function libelleVisite(dateIso, aujourdhui) {
  const jour = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const ecart = Math.round((jour(aujourdhui) - jour(dateIso)) / 86400000);
  if (ecart === 1) return "Depuis hier";
  return `Depuis ta visite du ${new Date(`${dateIso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
}

export default function Dashboard() {
  const {
    profile, setProfile, patrimoineBrut, patrimoineNet, bourseGainAbs, bourseGainPct,
    epargneMensuelle, tauxEpargne, dettes, setDettes, dettesTotal,
    historyPast, livretsTotal, bourseTotal,
    livrets, bourse, matelasMois,
    cash, livretsAvgRate, sim, isEmpty, loadDemoData, profileHistory,
    objectifs, setObjectifs, bourseHistory = [], contracts = [],
    compteSolde = null, matelasCompteCourant = 0, compteEnrichies = [], compteEnLecture = false, compteOperations = [], compteReleves = [],
    budgetReel = null, strategyNotes = [], subs = [], matelasMoisPrudent = null, enveloppes = [],
  } = usePatrimoine();
  const [showAddDette, setShowAddDette] = useState(false);
  const [calendrier] = usePersistentState("calendrierEvenements", []);
  const evenementsMarche = useMemo(() => rendezVousDeMarche(calendrier, bourse?.positions), [calendrier, bourse?.positions]);

  // Figé au montage : le relevé du jour, pris quelques instants après
  // l'ouverture, ne doit pas déplacer le point de départ en plein trajet.
  const [visite] = useState(() => {
    if (trajetVisiteJoue) return null;
    const releve = releveDerniereVisite(historyPast, todayIso());
    return releve ? { date: releve.date, valeur: releve.value } : null;
  });
  useEffect(() => {
    trajetVisiteJoue = true;
  }, []);
  const { showToast } = useToast();

  // Ordre et visibilité des blocs. Persistés comme le reste : la disposition
  // choisie sur l'ordinateur se retrouve sur le téléphone.
  const [disposition, setDisposition] = usePersistentState("dispositionDashboard", DISPOSITION_DEFAUT);
  const [personnalisation, setPersonnalisation] = useState(false);
  // Trois parties, dans l'adresse (« #/dashboard/avenir »). Une seule est
  // montée : la page faisait plus de dix écrans de téléphone.
  const [partie, setPartie] = useSousOnglet(IDS_PARTIES, "aujourdhui");
  const haut = useRef(null);
  const changerPartie = (id) => {
    setPartie(id);
    // Changer de partie en milieu de page montrait le milieu de la suivante.
    if (haut.current?.getBoundingClientRect().top < 0) haut.current.scrollIntoView?.({ block: "start" });
  };

  /*
   * Records et objectifs atteints, annoncés au moment où ils arrivent.
   * Le dernier record annoncé et les objectifs déjà salués sont gardés : un
   * même événement n'est dit qu'une fois, sur tous les appareils.
   *
   * Au tout premier passage, ce qui est DÉJÀ acquis est enregistré sans
   * message : sinon, la mise en ligne de cette fonction aurait salué d'un
   * coup des objectifs atteints depuis des mois.
   */
  const [recordsAnnonces, setRecordsAnnonces] = usePersistentState("recordsAnnonces", null);
  useEffect(() => {
    if (isEmpty || !Number.isFinite(patrimoineNet) || patrimoineNet <= 0) return;
    const aujourdhui = todayIso();
    if (!recordsAnnonces) {
      const haut = plusHautHistorique(historyPast, aujourdhui);
      // Initialise la mémoire des annonces à partir des données déjà chargées ;
      // aucune boucle possible : l'état n'est plus nul ensuite.
      setRecordsAnnonces({
        // `silencieux` : enregistré sans être annoncé, le briefing ne le
        // présente donc pas comme un record du jour.
        record: { valeur: Math.round(Math.max(patrimoineNet, haut?.valeur ?? 0)), date: aujourdhui, silencieux: true },
        objectifs: objectifsAAnnoncer(objectifs, patrimoineNet, []).map((o) => o.id),
        palier: palierAtteint(Math.max(patrimoineNet, haut?.valeur ?? 0)),
      });
      return;
    }
    const record = recordAAnnoncer({
      historique: historyPast,
      patrimoineActuel: patrimoineNet,
      dernierAnnonce: recordsAnnonces.record,
      aujourdhui,
    });
    const atteints = objectifsAAnnoncer(objectifs, patrimoineNet, recordsAnnonces.objectifs);
    // Palier rond : mémorisé sans annonce la première fois (une mémoire
    // d'avant cette fonction n'en porte pas), annoncé ensuite à chaque
    // nouveau seuil franchi.
    const palier = palierAtteint(patrimoineNet);
    const palierConnu = recordsAnnonces.palier;
    const nouveauPalier = palierConnu != null && palier > palierConnu ? palier : null;
    if (!record && atteints.length === 0 && palierConnu != null && !nouveauPalier) return;

    // Un moment a sa propre scène (Moments.jsx) ; sans elle — composant
    // monté seul, effets sobres —, il redevient le toast qu'il était.
    const annoncer = (moment) => {
      if (!annoncerMoment(moment)) showToast({ message: moment.message });
    };
    if (nouveauPalier) {
      annoncer({
        type: "palier",
        titre: `Ton patrimoine net vient de passer ${eur(nouveauPalier)}`,
        valeur: patrimoineNet,
        message: `Palier franchi : ton patrimoine net dépasse ${eur(nouveauPalier)}.`,
      });
    } else if (record) {
      const depuis = new Date(`${record.precedent.date}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      annoncer({
        type: "record",
        titre: "Ton patrimoine n'a jamais été aussi haut",
        valeur: record.valeur,
        depart: record.precedent.valeur,
        detail: `Le précédent sommet, ${eur(record.precedent.valeur)}, datait du ${depuis}.`,
        message: `Nouveau record de patrimoine : ${eur(record.valeur)}. Le précédent, ${eur(record.precedent.valeur)}, datait du ${depuis}.`,
      });
    }
    for (const o of atteints) {
      annoncer({
        type: "objectif",
        titre: `Objectif « ${o.libelle || "sans nom"} » atteint`,
        valeur: o.cible,
        message: `Objectif « ${o.libelle || "sans nom"} » atteint : ${eur(o.cible)}.`,
      });
    }
    setRecordsAnnonces((r) => ({
      record: record ? { valeur: Math.round(record.valeur), date: aujourdhui } : r?.record ?? null,
      objectifs: [...(r?.objectifs || []), ...atteints.map((o) => o.id)],
      palier: Math.max(palier, r?.palier ?? 0),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patrimoineNet, historyPast, objectifs, isEmpty]);

  const addDette = (v) => setDettes((d) => [...d, { id: uid(), name: v.name, amount: v.amount }]);

  // Suppressions annulables. Elles étaient jusqu'ici immédiates et sans filet :
  // un clic sur la corbeille effaçait un passif ou un relevé d'historique sans
  // confirmation ni retour en arrière possible.
  const removeDette = (id) => {
    const previous = dettes;
    const dette = dettes.find((d) => d.id === id);
    setDettes((d) => d.filter((x) => x.id !== id));
    showToast({
      message: `Passif « ${dette?.name || "sans nom"} » supprimé.`,
      onUndo: () => setDettes(previous),
    });
  };

  // Écart sur 30 jours glissants. La référence est le relevé le plus proche de
  // J-30 (voir netWorthDelta) : prendre le point le PLUS RÉCENT, comme avant,
  // revenait à se comparer au relevé automatique du jour même, donc à afficher
  // un écart nul en permanence.
  const delta30j = useMemo(
    () => netWorthDelta(historyPast, patrimoineNet, 30),
    [historyPast, patrimoineNet]
  );

  // Effort d'épargne vs gains de marché. `versementsCumules` se lit désormais
  // sur le journal d'opérations : `bourseInvested` (Σ quantité × PRU) est le
  // prix de revient des titres DÉTENUS, qui chute à chaque vente et ne mesure
  // donc pas ce qui a été versé.
  const versementsCumules = useMemo(
    () => investedCapitalAsOf(computeInvestedCapital(bourse), todayIso()),
    [bourse]
  );
  const gainsMarcheReels = bourseGainAbs || 0;

  // Taux annuel moyen pondéré du patrimoine : taux réels des livrets pour la
  // poche sécurisée, hypothèse de rendement de l'onglet Simulation pour la
  // poche bourse. C'est ce que l'app sait de mieux sur le rendement attendu.
  const blendedRatePct = useMemo(() => {
    const base = livretsTotal + bourseTotal;
    if (base <= 0) return 0;
    const bourseRate = sim?.bourse?.rate ?? 0;
    return (livretsTotal * (livretsAvgRate || 0) + bourseTotal * bourseRate) / base;
  }, [livretsTotal, bourseTotal, livretsAvgRate, sim]);

  // Allocation data — répartition par enveloppe fiscale (PEA/CTO/AV/PER/Livret/Cash)
  const allocationData = useMemo(() => {
    return Object.entries(repartitionParEnveloppe({ livrets, bourse, bourseTotal })).map(([key, value]) => ({
      name: ENVELOPE_META[key]?.label || key,
      value,
      color: ENVELOPE_META[key]?.color || "#94a3b8",
    }));
  }, [livrets, bourseTotal, bourse]);

  // Cases du calendrier annuel. Le seuil de 14 relevés évite d'afficher une
  // grille presque entièrement vide dans les deux premières semaines d'usage,
  // qui donnerait l'impression que la fonctionnalité est cassée.
  /**
   * Série de l'année, pour la courbe de fond du bandeau d'ouverture.
   *
   * Volontairement brute — une valeur par relevé, sans lissage ni comblement
   * des trous. Elle donne la DIRECTION d'un coup d'œil ; la lecture précise
   * revient au graphique complet, plus bas sur la page.
   */
  // C'est la mini-courbe de la carte du patrimoine net : elle y était déjà, en
  // fond. Une seconde sparkline à côté du montant aurait redit la même chose.
  // Elle suit désormais la règle commune des trois points (`serieSparkline`) :
  // à deux relevés, en janvier, elle traçait un segment qui passait pour une
  // tendance. Les relevés sans valeur ne sont plus comptés à zéro.
  const serieAnnee = useMemo(
    () =>
      serieSparkline(
        (historyPast || []).filter((p) => String(p.date || "").startsWith(String(new Date().getFullYear()))),
        "value"
      ),
    [historyPast]
  );

  // Score de diversification globale — concentration par classe d'actif
  // (types de positions bourse + épargne sécurisée regroupée).
  const diversification = useMemo(() => {
    const classes = {};
    (bourse?.positions || []).forEach((p) => {
      const key = p.type || "Autre";
      classes[key] = (classes[key] || 0) + valeurPosition(p);
    });
    if (bourse?.cash_pocket > 0) classes["Cash PEA"] = (classes["Cash PEA"] || 0) + bourse.cash_pocket;
    if (livretsTotal > 0) classes["Épargne sécurisée"] = (classes["Épargne sécurisée"] || 0) + livretsTotal;
    const list = Object.entries(classes).map(([name, value]) => ({ name, value }));
    return computeDiversificationScore(list);
  }, [bourse, livretsTotal]);

  return (
    <div className="relative space-y-4 sm:space-y-6">
      <PageGlow color="emerald" />
      <div className="flex items-start gap-x-2 gap-y-2 flex-wrap sm:flex-nowrap relative">
        <div className="mr-auto">
          <h1 className="font-display text-2xl text-slate-50">
            Dashboard <span className="text-emerald-400">global</span>
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-1">La photographie consolidée de ton patrimoine, à date.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button
            onClick={() => setPersonnalisation(true)}
            aria-haspopup="dialog"
            className="flex items-center gap-1.5 text-micro font-medium text-slate-400 hover:text-emerald-300 border border-slate-800 hover:border-emerald-400/40 rounded-lg px-2.5 py-1.5 transition-colors"
          >
            <SlidersHorizontal size={13} aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Personnaliser</span>
          </button>
          <button
            onClick={() =>
              exportToExcel({
                patrimoineBrut, patrimoineNet, dettesTotal, livretsTotal, bourseTotal, cash,
                livrets, bourse, envelopeBreakdown: allocationData,
              })
            }
            className="flex items-center gap-1.5 text-micro font-medium text-slate-400 hover:text-emerald-300 border border-slate-800 hover:border-emerald-400/40 rounded-lg px-2.5 py-1.5 transition-colors"
          >
            <FileSpreadsheet size={13} aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Excel</span>
          </button>
          <button
            onClick={() =>
              exportToPDF({
                patrimoineBrut, patrimoineNet, dettesTotal, envelopeBreakdown: allocationData,
                livrets, bourse, cash, diversification,
              })
            }
            className="flex items-center gap-1.5 text-micro font-medium text-slate-400 hover:text-emerald-300 border border-slate-800 hover:border-emerald-400/40 rounded-lg px-2.5 py-1.5 transition-colors"
          >
            <FileDown size={13} aria-hidden="true" /> <span className="sr-only sm:not-sr-only">PDF</span>
          </button>
        </div>
        {/* Sous le titre sur téléphone, au bout de la rangée ailleurs. */}
        <div className="flex basis-full sm:basis-auto sm:shrink-0">
          <StagnationBadge
            pricesUpdatedAt={bourse?.pricesUpdatedAt}
            hasPositions={(bourse?.positions || []).length > 0}
          />
        </div>
      </div>

      {isEmpty && <OnboardingCard onLoadDemo={loadDemoData} />}

      <div ref={haut} className="!mb-0 h-0 scroll-mt-[3.8rem]" aria-hidden="true" />
      <OngletsGlissants
        className="teinte-emerald onglets-parties"
        ariaLabel="Parties du Dashboard"
        actif={partie}
        onChange={changerPartie}
        avecPanneaux
        onglets={PARTIES}
      />

      {/* Ordre et visibilité des blocs, choisis dans « Personnaliser ». Le
          message d'accueil reste hors de la disposition : il disparaît de
          lui-même dès la première saisie. */}
      <div role="tabpanel" id={`panneau-${partie}`} aria-labelledby={`onglet-${partie}`} className="space-y-4 sm:space-y-6">
      <Disposition key={partie} disposition={disposition} partie={partie}>
      <Bloc id="briefing">
        <PointDuDimanche
          historyPast={historyPast}
          patrimoineNet={patrimoineNet}
          bourse={bourse}
          livrets={livrets}
          contracts={contracts}
          objectifs={objectifs}
          evenements={evenementsMarche}
        />
        <BriefingDuJour
          bourse={bourse}
          objectifs={objectifs}
          patrimoineNet={patrimoineNet}
          epargneMensuelle={epargneMensuelle}
          tauxAnnuelPct={blendedRatePct}
          recordDuJour={
            recordsAnnonces?.record?.date === todayIso() && !recordsAnnonces.record.silencieux
              ? recordsAnnonces.record.valeur
              : null
          }
        />
      </Bloc>

      {/* Tout ce qui demande une action, tous onglets confondus */}
      <Bloc id="actions">
      <CentreAFaire
        livrets={livrets}
        bourse={bourse}
        matelasMois={matelasMoisPrudent ?? matelasMois}
        tauxReference={bourseGainPct}
        strategyNotes={strategyNotes}
        subs={subs}
        contracts={contracts}
        compteEnrichies={compteEnrichies}
        compteEnLecture={compteEnLecture}
        enveloppes={enveloppes}
        objectifs={objectifs}
        compteReleves={compteReleves}
        patrimoineNet={patrimoineNet}
      />
      </Bloc>

      <Bloc id="profil">
      {/* Profil mensuel */}
      <Card accent={CARD_THEMES.emerald}>
        {profile.source === "releves" ? (
          <ProfilReel profile={profile} />
        ) : (
        <>
        <div className="flex flex-wrap items-center gap-6">
          <CardLabel icon={Wallet}>Profil mensuel</CardLabel>
          <div className="flex items-center gap-2">
            <label htmlFor="profil-revenu" className="text-xs text-slate-500">Revenu net</label>
            {/* Validé à la sortie du champ, pas à chaque caractère : voir
                ChampNumerique. Chaque frappe écrivait sinon une entrée datée
                dans l'historique du profil et re-rendait tout l'onglet. */}
            <ChampNumerique
              id="profil-revenu"
              type="number"
              value={profile.monthly_income}
              onCommit={(v) => setProfile((p) => ({ ...p, monthly_income: v }))}
              className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-sm font-data tabular-nums ghost-blur focus:outline-none focus:border-amber-400/60 focus-visible:ring-2 focus-visible:ring-amber-400/30"
            />
            <span className="text-xs text-slate-500">€/mois</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="profil-depenses" className="text-xs text-slate-500">Dépenses</label>
            <ChampNumerique
              id="profil-depenses"
              type="number"
              value={profile.monthly_expenses}
              onCommit={(v) => setProfile((p) => ({ ...p, monthly_expenses: v }))}
              className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-sm font-data tabular-nums ghost-blur focus:outline-none focus:border-amber-400/60 focus-visible:ring-2 focus-visible:ring-amber-400/30"
            />
            <span className="text-xs text-slate-500">€/mois</span>
          </div>
        </div>

        {/* Ces deux nombres déterminent le taux d'épargne, le matelas de
            sécurité et l'alerte associée. Sans repère d'ancienneté, une saisie
            oubliée les rendait faux tous les trois, en silence. */}
        <ProfileFreshness updatedAt={profile.updatedAt} history={profileHistory} />
        </>
        )}
      </Card>
      </Bloc>

      {/*
        BANDEAU D'OUVERTURE.
        ═══════════════════

        Le Dashboard était une pile verticale de cartes de même poids : on le
        parcourait, on ne le CONSULTAIT pas. Un tableau de bord a besoin d'un
        point d'entrée — le chiffre qui compte, sa trajectoire, et deux ou trois
        repères — avant de dérouler le détail.

        Le contenu ne change pas ; sa hiérarchie, si. La pastille ronde qui
        tenait le patrimoine net était contrainte à 190 px de côté : le montant
        y était plus petit que les titres de section qui l'entouraient, alors
        que c'est le seul chiffre pour lequel on ouvre l'application.

        La courbe passe EN FOND et non à côté : elle est là pour donner la
        direction d'un coup d'œil, pas pour être lue point par point — c'est le
        rôle du graphique complet, plus bas sur la page.
      */}
      <Bloc id="vedette">
      <Card role="vedette" accent="teinte-emerald" className="relative overflow-hidden">
        {serieAnnee.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-3/5 opacity-60 pointer-events-none" aria-hidden="true">
            <CourbeEvolution
              valeurs={serieAnnee}
              largeur={640}
              hauteur={80}
              className="w-full h-full text-emerald-400 ghost-blur"
            />
          </div>
        )}
        <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <CardLabel icon={Landmark}>Patrimoine net</CardLabel>
            <Montant
              valeur={patrimoineNet}
              decimales={2}
              rouleaux
              pulse
              depart={visite?.valeur}
              className="montant-vedette block text-vedette text-slate-50"
            />
            {delta30j.hasReference ? (
              <span
                title={`Référence : relevé du ${formatDateFr(delta30j.refDate)}`}
                className={`text-corps mt-1.5 flex items-center gap-1.5 ghost-blur ${delta30j.abs >= 0 ? "etat-ok" : "etat-critique"}`}
              >
                {delta30j.abs >= 0 ? <ArrowUpRight size={15} aria-hidden="true" /> : <ArrowDownRight size={15} aria-hidden="true" />}
                {eur(Math.abs(delta30j.abs))} sur 30 jours
              </span>
            ) : (
              <span className="text-corps mt-1.5 text-slate-500 block">Pas encore d'historique</span>
            )}
            {visite && Math.round(patrimoineNet - visite.valeur) !== 0 && (
              <span className="depuis-visite text-mini mt-1 block text-slate-400">
                {libelleVisite(visite.date, todayIso())} :{" "}
                <span className={`ghost-blur font-data ${patrimoineNet >= visite.valeur ? "etat-ok" : "etat-critique"}`}>
                  {patrimoineNet >= visite.valeur ? "+" : "−"}
                  {eur(Math.abs(patrimoineNet - visite.valeur))}
                </span>
              </span>
            )}
          </div>

          <dl className="flex gap-6 sm:gap-9">
            <div>
              <dt className="text-micro uppercase tracking-wider text-slate-500">Taux d'épargne</dt>
              <dd className="font-data tabular-nums text-chiffre text-slate-100 ghost-blur">
                {Number.isFinite(tauxEpargne) ? `${pctPlain(tauxEpargne, 0)}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-micro uppercase tracking-wider text-slate-500">Matelas</dt>
              <dd className="font-data tabular-nums text-chiffre text-slate-100 ghost-blur">
                {matelasMois != null
                  ? `${matelasMois.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mois`
                  : "—"}
              </dd>
              {matelasMoisPrudent != null && matelasMois != null && Math.abs(matelasMoisPrudent - matelasMois) >= 0.1 && (
                <dd className="text-micro text-slate-500 mt-0.5 max-w-[11rem]">
                  soit{" "}
                  <span className="ghost-blur">
                    {matelasMoisPrudent.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mois
                  </span>{" "}
                  de tes mois les plus chers
                </dd>
              )}
              {matelasCompteCourant > 0 && (
                <dd className="text-micro text-slate-500 mt-0.5 max-w-[11rem]">
                  dont <span className="ghost-blur">{eur(matelasCompteCourant)}</span> du compte courant, au-delà d'un mois
                  de dépenses
                </dd>
              )}
            </div>
          </dl>
        </div>
      </Card>
      </Bloc>

      <Bloc id="kpis">
      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card accent={CARD_THEMES.emerald}>
            {/* Le montant est gravé dessus ; en mode discret, il porte le nom de l'appli. */}
            {patrimoineBrut > 0 && <Volume scene="lingot" donnees={{ montant: patrimoineBrut }} className="volume-coin" />}
            <CardLabel icon={Landmark}>Patrimoine brut</CardLabel>
            <div className="font-display text-xl text-slate-100 ghost-blur">{eur(patrimoineBrut)}</div>
            {dettesTotal > 0 && <div className="text-xs text-slate-500 mt-1 ghost-blur">dont −{eur(dettesTotal)} de passifs</div>}
            {compteSolde && (
              <div className="text-xs text-slate-500 mt-1">
                dont <span className="ghost-blur">{eur(compteSolde.solde / 100)}</span> sur le compte courant
                {compteSolde.ajustement
                  ? ` (relevé du ${formatDateFr(compteSolde.date)}, corrigé de ${compteSolde.provisoires.length} mouvement${
                      compteSolde.provisoires.length > 1 ? "s" : ""
                    } depuis)`
                  : `, au ${formatDateFr(compteSolde.date)}`}
              </div>
            )}
          </Card>

          {/* Enhanced performance card: effort vs gains */}
          <Card accent={CARD_THEMES.emerald}>
            <CardLabel icon={TrendingUp}>Performance bourse</CardLabel>
            <div className={`font-display text-xl ghost-blur ${bourseGainAbs >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {eur(bourseGainAbs)}
            </div>
            <div className={`text-xs mt-1 ${bourseGainAbs >= 0 ? "text-emerald-400/80" : "text-rose-400/80"}`}>
              {pct(bourseGainPct)}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5">
              <div className="flex justify-between items-center text-micro">
                <span className="text-slate-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 inline-block" />
                  Versements cumulés
                </span>
                <span className="font-data tabular-nums text-slate-300 ghost-blur">{eur(versementsCumules)}</span>
              </div>
              <div className="flex justify-between items-center text-micro">
                <span className={`flex items-center gap-1 ${gainsMarcheReels >= 0 ? "text-emerald-400/80" : "text-rose-400/80"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full inline-block ${gainsMarcheReels >= 0 ? "bg-emerald-400" : "bg-rose-400"}`} />
                  Gains marché réels
                </span>
                <span className={`font-data tabular-nums ghost-blur ${gainsMarcheReels >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {eur(gainsMarcheReels)}
                </span>
              </div>
            </div>
          </Card>

          <Card accent={CARD_THEMES.emerald}>
            <Volume scene="tirelire" donnees={{ epargne: epargneMensuelle }} className="volume-coin" />
            <CardLabel icon={PiggyBank}>Taux d'épargne mensuel</CardLabel>
            <div className="font-display text-xl text-slate-100 ghost-blur">{eur(epargneMensuelle)}</div>
            <div className="text-xs text-emerald-300/80 mt-1">{pct(tauxEpargne)} du revenu</div>
            {epargneMensuelle > 0 && (
              <div className="text-micro text-slate-500 mt-1 ghost-blur">
                Projection +{eur(epargneMensuelle * 6)} / 6 mois
              </div>
            )}
          </Card>
        </div>
      </div>
      </Bloc>

      <Bloc id="compte">
        {compteEnLecture ? (
          <SkeletonCard />
        ) : (
          <ResumeCompteCourant compteSolde={compteSolde} compteEnrichies={compteEnrichies} budgetReel={budgetReel} />
        )}
      </Bloc>

      <Bloc id="sante">
        {/* La note du mois s'enregistre : jamais avant d'avoir lu les charges. */}
        {compteEnLecture ? (
          <SkeletonCard />
        ) : (
          <SanteFinanciere
            matelasMois={matelasMois}
            matelasMoisPrudent={matelasMoisPrudent}
            tauxEpargne={tauxEpargne}
            profile={profile}
            compteEnrichies={compteEnrichies}
            compteOperations={compteOperations}
            compteReleves={compteReleves}
            budgetReel={budgetReel}
          />
        )}
      </Bloc>

      <Bloc id="independance">
        <RevenusPassifs
          bourse={bourse}
          livrets={livrets}
          profile={profile}
          livretsTotal={livretsTotal}
          bourseTotal={bourseTotal}
          epargneMensuelle={epargneMensuelle}
          tauxAnnuelPct={blendedRatePct}
        />
      </Bloc>
      <Bloc id="allocation">
        <RepartitionEtCourbe
          allocationData={allocationData}
          diversification={diversification}
          tauxAnnuelPct={blendedRatePct}
        />
      </Bloc>

      {/* Objectifs datés — la seule chose qui transforme la courbe de
          patrimoine en réponse à « suis-je en avance ou en retard ? ». */}
      {/* Décomposition du mois : versements, marché, dividendes, frais.
          Placée avant les objectifs, parce qu'elle explique la variation que
          les objectifs se contentent de mesurer. */}
      <Bloc id="origine">
        <OriginePatrimoine historique={historyPast} bourseHistory={bourseHistory} bourse={bourse} livrets={livrets} />
      </Bloc>
      <Bloc id="cascade">
      <CascadeMensuelle
        historique={historyPast}
        operations={bourse?.operations || []}
        bourseHistory={bourseHistory}
        aDesPositions={(bourse?.positions || []).length > 0}
      />
      </Bloc>

      {/* Rejouer son patrimoine mois après mois : le montant, la courbe
          jusqu'à ce point et la part de la Bourse à ce moment-là. */}
      <Bloc id="remonter">
        <RemonterLeTemps historyPast={historyPast} bourseHistory={bourseHistory} patrimoineNet={patrimoineNet} />
      </Bloc>

      <Bloc id="revenus">
        <CalendrierRevenus bourse={bourse} livrets={livrets} />
      </Bloc>
      <Bloc id="objectifs">
      <Objectifs
        objectifs={objectifs}
        setObjectifs={setObjectifs}
        patrimoineNet={patrimoineNet}
        epargneMensuelle={epargneMensuelle}
        tauxAnnuelPct={blendedRatePct}
        // L'historique de patrimoine nourrit la courbe réelle de la
        // trajectoire : sans lui, il ne resterait que la ligne cible, et
        // l'écart — la seule chose qui compte — serait invisible.
        historique={historyPast}
        rythmeReel={profile.source === "releves" ? profile.periode : null}
      />
      </Bloc>

      <Bloc id="passifs">
      {/* Passifs */}
      <Card accent={CARD_THEMES.emerald}>
        <div className="flex items-center justify-between">
          <CardLabel>Passifs / Dettes</CardLabel>
          <GhostButton theme="emerald" onClick={() => setShowAddDette((s) => !s)}>Ajouter un passif</GhostButton>
        </div>
        {dettesTotal > 0 && patrimoineBrut > 0 && (
          <div className="flex items-center gap-2 mt-2 text-xs">
            <Scale size={12} className="text-slate-500" />
            <span className="text-slate-500">Ratio d'endettement (dette / patrimoine brut)</span>
            <span className={`font-data tabular-nums font-semibold ${dettesTotal / patrimoineBrut > 0.5 ? "text-rose-400" : dettesTotal / patrimoineBrut > 0.3 ? "text-amber-300" : "text-emerald-400"}`}>
              {pctPlain((dettesTotal / patrimoineBrut) * 100, 1)}
            </span>
          </div>
        )}
        {dettes.length === 0 ? (
          <EmptyState picto="liquidites">Aucun passif déclaré — le patrimoine net est égal au patrimoine brut.</EmptyState>
        ) : (
          <div className="mt-2 divide-y divide-slate-800">
            {dettes.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-300">{d.name}</span>
                <div className="flex items-center gap-3">
                  <span className="font-data tabular-nums text-rose-400 ghost-blur">−{eur(d.amount)}</span>
                  <IconTrash onClick={() => removeDette(d.id)} />
                </div>
              </div>
            ))}
          </div>
        )}
        <AddPanel
          open={showAddDette}
          onClose={() => setShowAddDette(false)}
          onSubmit={addDette}
          fields={[
            { key: "name", label: "Nom du passif", type: "text", placeholder: "Crédit conso, etc.", required: true },
            { key: "amount", label: "Montant restant (€)", type: "number", step: "100", required: true },
          ]}
        />
      </Card>
      </Bloc>

      {/*
        Les échéances ferment la page au lieu de l'ouvrir.
        Le haut du Dashboard répond à « où j'en suis » : patrimoine, répartition,
        actions prioritaires. Une liste de dates à venir n'appartient pas à cette
        question et cassait la progression du regard ; en pied de page, elle
        répond à « et ensuite », qui vient bien après.
      */}
      <Bloc id="agenda">
      <AgendaFinancier livrets={livrets} bourse={bourse} contracts={contracts} objectifs={objectifs} />
      </Bloc>

      <Bloc id="echeances">
      <ProchainesEcheances
        evenements={evenementsMarche}
        contracts={contracts}
        objectifs={objectifs}
        patrimoineNet={patrimoineNet}
      />
      </Bloc>
      </Disposition>
      </div>

      <PersonnaliserDashboard
        open={personnalisation}
        onClose={() => setPersonnalisation(false)}
        disposition={disposition}
        setDisposition={setDisposition}
      />
    </div>
  );
}
