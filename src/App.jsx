import React, { useEffect, useMemo, Suspense, lazy } from "react";
import { flushSync } from "react-dom";
import {
  LayoutDashboard, PiggyBank, TrendingUp, Calculator, NotebookPen,
  Repeat, CreditCard, Download, Upload, RotateCcw, Eye, EyeOff, LogOut, Palette, Sparkles, Presentation, LockKeyhole,
  MessageCircleQuestion, Search, Bug, Stethoscope, FlaskConical, FolderSync, Smartphone, Medal, GraduationCap,
} from "lucide-react";
import {
  exportAllData, importAllData, clearAllData, clearCloudData, markBackupDone,
  entrerBacASable, estBacASable, abonnerBacASable, usePersistentState,
} from "./lib/storage";
import { usePatrimoine, useComptes, useReglages, STORAGE_KEYS } from "./lib/PatrimoineContext";
import { enDemo, quitterDemo } from "./lib/modeDemo";
import { todayIso, netWorthDelta, variationDuJour } from "./lib/finance";
import { useDailySnapshot } from "./lib/useDailySnapshot";
import { useAlertesWatchlist } from "./lib/useAlertesWatchlist";
import { useRappelsCalendrier } from "./lib/useRappelsCalendrier";
import { useBilanRappel } from "./lib/useBilanRappel";
import { useRappelAnalyse } from "./lib/useRappelAnalyse";
import { rappelsEssais } from "./lib/abonnements";
import { evenementsAgenda, rappelsAgenda } from "./lib/agendaFinancier";
import { sauvegardeTropRecente } from "./lib/migrations";
import { useHashRoute, useSousOngletActuel, allerVersMaintenant } from "./lib/useHashRoute";
import { useToast } from "./lib/ToastContext";
import { useConfirm } from "./lib/ConfirmContext";
import { NavButton, SkeletonCard, useValeurDevancee } from "./components/ui";
import { theme } from "./lib/themes";
import GlobalSearch from "./components/GlobalSearch";
import Notifications from "./components/Notifications";
import NotionDuJour from "./components/NotionDuJour";
import SyncIndicator from "./components/SyncIndicator";
import BandeauStockage from "./components/BandeauStockage";
import BackupReminder from "./components/BackupReminder";
import EtatSourceMarche from "./components/EtatSourceMarche";
import BottomNav from "./components/BottomNav";
import StickySummaryHeader from "./components/StickySummaryHeader";
import { useAuth } from "./lib/AuthContext";
import { ouvrirPanneau } from "./lib/panneaux";
import { useApparence } from "./lib/ApparenceContext";
import { vibrer } from "./lib/haptique";
import PaletteCommandes, { construireIndex, useRaccourciPalette } from "./components/PaletteCommandes";
import BandeauChiffrement from "./components/BandeauChiffrement";
import { CHARGEURS, CHARGEURS_FENETRES, prechargerObjets3D } from "./lib/onglets";
import { differe } from "./components/differe";
import { brancher } from "./components/brancher";
import { FenetreIndisponible, OngletIndisponible } from "./components/Indisponible";
import { fermerEcranDemarrage } from "./lib/ecranDemarrage";
import { effacerCopies, garderCopie, sauvegardeDeLaSemaine } from "./lib/sauvegardeAuto";
import FeuillePlus from "./components/FeuillePlus";
import AideRaccourcis from "./components/AideRaccourcis";
import { surveillerRevelations } from "./lib/revelation";
import { surveillerReflets } from "./lib/reflet";
import { surveillerGlisse } from "./lib/glisse";
import { surveillerDecor } from "./lib/decorCalme";
import { useMontantsMasques } from "./lib/montantsMasques";
import FondVivant from "./components/FondVivant";
import IndicateurGlissant from "./components/IndicateurGlissant";
import ApercuTicker from "./components/ApercuTicker";
import Moments from "./components/Moments";
import SignalMarche, { useSeance } from "./components/SignalMarche";
import { annoncerMoment } from "./lib/moments";
import { reparationsAFaire, appliquerReparations } from "./lib/reparations";
import { estAuPlusHaut, humeurPingouin } from "./lib/humeur";
import { ecouterVoyages } from "./lib/voyage";
import { effetsVivants } from "./lib/mouvement";
import { jouerSon } from "./lib/sons";
import { chargerCube, tournerEnCube } from "./lib/cube";
import { quandLibre } from "./lib/tempsMort";
import { useSuiviBadges } from "./lib/useBadges";
import { usePastilles } from "./lib/usePastilles";
import CelebrationBadges from "./components/badges/CelebrationBadges";

// Chaque onglet est chargé à la demande, et PRÉCHARGÉ quand l'application n'a
// rien d'autre à faire (voir prechargerOnglets) : sans cela, chaque premier
// passage sur un onglet affichait son squelette le temps du téléchargement.
// La table des onglets et des fenêtres est dans lib/onglets.js.
const Dashboard = differe(CHARGEURS.dashboard, OngletIndisponible);
const CompteCourant = differe(CHARGEURS.compte, OngletIndisponible);
const Livrets = differe(CHARGEURS.livrets, OngletIndisponible);
const Bourse = differe(CHARGEURS.bourse, OngletIndisponible);
const Simulation = differe(CHARGEURS.simulation, OngletIndisponible);
const StrategieLogs = differe(CHARGEURS.strategie, OngletIndisponible);
const Abonnements = differe(CHARGEURS.abonnements, OngletIndisponible);
const Badges = differe(CHARGEURS.badges, OngletIndisponible);
// Les fenêtres du menu ne servent pas à l'ouverture : leur code pesait près du
// quart du paquet de démarrage, et chacune se calculait fermée.
const ReglagesApparence = differe(CHARGEURS_FENETRES.apparence, FenetreIndisponible);
const ReglagesChiffrement = differe(CHARGEURS_FENETRES.chiffrement, FenetreIndisponible);
const QuestionDonnees = differe(CHARGEURS_FENETRES.question, FenetreIndisponible);
const JournalErreurs = differe(CHARGEURS_FENETRES.journal, FenetreIndisponible);
const SanteDonnees = differe(CHARGEURS_FENETRES.sante, FenetreIndisponible);
const SauvegardeAuto = differe(CHARGEURS_FENETRES.sauvegarde, FenetreIndisponible);
const Retrospective = differe(CHARGEURS_FENETRES.retrospective, FenetreIndisponible);
const ModePresentation = differe(CHARGEURS_FENETRES.presentation, FenetreIndisponible);
// Seulement dans la démo : jamais téléchargée ailleurs.
const VisiteDemo = differe(() => import("./components/VisiteDemo"), () => null);
const TransfertAppareil = lazy(() => import("./components/TransfertAppareil"));
// La scène d'un versement n'est téléchargée qu'au premier versement.
const ArgentQuiVoyage = differe(() => import("./components/ArgentQuiVoyage"), () => null);

/**
 * Précharge les autres onglets un par un, puis les fenêtres du menu et les
 * objets 3D, pendant les temps morts du navigateur. Rien ne part si l'utilisateur a demandé à économiser ses
 * données mobiles : un onglet jamais ouvert ne vaut pas ce forfait.
 */
function prechargerOnglets(ongletCourant) {
  if (typeof window === "undefined") return () => {};
  if (navigator.connection?.saveData) return () => {};
  const file = [
    ...Object.keys(CHARGEURS).filter((id) => id !== ongletCourant).map((id) => CHARGEURS[id]),
    ...Object.values(CHARGEURS_FENETRES),
    prechargerObjets3D,
  ];
  let annule = false;
  let minuterie = null;
  const attendre = (f) =>
    window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 4000 }) : (minuterie = setTimeout(f, 1500));
  const suivant = () => {
    if (annule || file.length === 0) return;
    file.shift()()
      .catch(() => {})
      .finally(() => attendre(suivant));
  };
  // Laisse d'abord l'onglet affiché finir de se charger : le compte part de son
  // apparition (`quandLibre` attend le départ de l'écran de chargement). Sur un
  // téléphone lent, les graphiques des autres onglets passaient avant lui.
  const oublier = quandLibre(() => (minuterie = setTimeout(() => attendre(suivant), 2500)));
  return () => {
    annule = true;
    oublier();
    clearTimeout(minuterie);
  };
}

// « Immobilier & Crédit » n'est plus une entrée de menu : c'est un sous-onglet
// de Simulation (voir Simulation.jsx). Les deux modules répondent à la même
// question — projeter une décision financière dans le temps — et le
// simulateur de crédit se consultait presque toujours dans la foulée d'une
// projection d'épargne.
// `shortLabel` sert à la barre de navigation basse du mobile, où « Livrets &
// Épargne » ne tient pas sous une icône de 22 px.
// Stratégie passe du cyan au rose : les deux derniers onglets partageaient
// exactement la même teinte, ce qui rendait la navigation et les fonds de page
// indistinguables entre eux. Le rose n'était plus utilisé par aucun onglet
// depuis la fusion d'Immobilier dans Simulation.
// Compte courant vient juste après le Dashboard : c'est l'écran qu'on ouvre le
// plus souvent, et il garde ainsi sa place dans la barre basse du mobile.
//
// Chaque onglet dit ce qu'il lit du patrimoine (voir brancher.jsx) : Livrets et
// Abonnements ne se redessinent plus quand un cours arrive.
const useAbonnements = () => {
  const comptes = useComptes();
  const { sim } = useReglages();
  return { ...comptes, sim };
};
const TABS = [
  { id: "dashboard", label: "Dashboard", shortLabel: "Accueil", icon: LayoutDashboard, theme: "emerald", Page: brancher(Dashboard) },
  { id: "compte", label: "Compte courant", shortLabel: "Compte", icon: CreditCard, theme: "lime", Page: brancher(CompteCourant, usePatrimoine) },
  { id: "livrets", label: "Livrets & Épargne", shortLabel: "Épargne", icon: PiggyBank, theme: "indigo", Page: brancher(Livrets, useComptes) },
  { id: "bourse", label: "PEA & Bourse", shortLabel: "Bourse", icon: TrendingUp, theme: "violet", Page: brancher(Bourse) },
  { id: "simulation", label: "Simulation", shortLabel: "Simuler", icon: Calculator, theme: "amber", Page: brancher(Simulation, usePatrimoine) },
  { id: "strategie", label: "Stratégie & Logs", shortLabel: "Stratégie", icon: NotebookPen, theme: "rose", Page: brancher(StrategieLogs, usePatrimoine) },
  { id: "abonnements", label: "Abonnements", shortLabel: "Abos", icon: Repeat, theme: "cyan", Page: brancher(Abonnements, useAbonnements) },
  // Badges ferme la marche : une vitrine qu'on visite de temps en temps, qui
  // vit donc dans la feuille « Plus » du mobile. Une pastille y signale un
  // nouveau badge (voir usePastilles).
  { id: "badges", label: "Badges", shortLabel: "Badges", icon: Medal, theme: "fuchsia", Page: brancher(Badges) },
];

const TAB_IDS = TABS.map((t) => t.id);

// BottomNav raisonne en `key` là où le routage raisonne en `id`.
const BOTTOM_NAV_TABS = TABS.map((t) => ({
  key: t.id,
  label: t.label,
  shortLabel: t.shortLabel,
  icon: t.icon,
  theme: t.theme,
}));

// Un lien ou un favori vers #/immobilier doit continuer à mener quelque part
// de sensé plutôt que de retomber silencieusement sur le Dashboard.
const TAB_ALIASES = { immobilier: "simulation" };

// Fond de page teinté par domaine — même esprit que le bouton de nav actif :
// un fond dégradé bien visible derrière les cartes, pas juste un glow discret.
// La teinte se déduit du thème déclaré dans TABS : une septième table à tenir
// synchrone à la main était exactement ce qui avait laissé Stratégie et
// Abonnements partager la même couleur.
const TAB_BG = Object.fromEntries(TABS.map((t) => [t.id, theme(t.theme).pageBg]));
/** La teinte de l'onglet, héritée par tout le contenu (fond vivant, bulles…). */
const TAB_TEINTE = Object.fromEntries(TABS.map((t) => [t.id, `teinte-${t.theme}`]));

export default function App() {
  const [tab, setTab] = useHashRoute(TAB_IDS, "dashboard", TAB_ALIASES);
  // Préchargement des autres onglets, une fois, à partir de celui d'arrivée.
  const ongletInitial = React.useRef(tab);
  useEffect(() => prechargerOnglets(ongletInitial.current), []);
  useEffect(() => quandLibre(chargerCube, { dAbord: true }), []);
  const [ghostMode, basculerMontants] = useMontantsMasques();
  const [paletteOuverte, setPaletteOuverte] = React.useState(false);
  const [reglagesOuverts, setReglagesOuverts] = React.useState(false);
  const [chiffrementOuvert, setChiffrementOuvert] = React.useState(false);
  const [retroOuverte, setRetroOuverte] = React.useState(false);
  const [questionOuverte, setQuestionOuverte] = React.useState(false);
  const [journalOuvert, setJournalOuvert] = React.useState(false);
  const [santeOuverte, setSanteOuverte] = React.useState(false);
  const [sauvegardeAutoOuverte, setSauvegardeAutoOuverte] = React.useState(false);
  // false, ou le mode d'ouverture du transfert : « envoyer » ou « recevoir ».
  const [transfertOuvert, setTransfertOuvert] = React.useState(false);
  // La sauvegarde automatique attend un clic pour que le navigateur rende
  // l'accès au dossier : un bandeau le propose plutôt que d'échouer en silence.
  const [sauvegardeEnAttente, setSauvegardeEnAttente] = React.useState(false);
  const bacASable = React.useSyncExternalStore(abonnerBacASable, estBacASable, estBacASable);
  // Un composant peut demander l'ouverture d'un panneau sans en connaître
  // l'état : le centre « À faire » ouvre ainsi la santé des données.
  useEffect(() => {
    const ouvrir = (e) => {
      if (e.detail === "donnees") setSanteOuverte(true);
      if (e.detail === "journal") setJournalOuvert(true);
      if (e.detail === "transfert") setTransfertOuvert("envoyer");
      if (e.detail === "transfert-recevoir") setTransfertOuvert("recevoir");
    };
    window.addEventListener("patrium:ouvrir", ouvrir);
    return () => window.removeEventListener("patrium:ouvrir", ouvrir);
  }, []);
  const [presentation, setPresentation] = React.useState(false);
  const [visite, setVisite] = React.useState(enDemo);
  const [plusOuvert, setPlusOuvert] = React.useState(false);
  // Un seul champ de fichier, dans la barre latérale : « Plus » l'actionne.
  const fichierImport = React.useRef(null);
  const { haptique, effets, mouvementReduit } = useApparence();
  // Les effets d'ambiance sont-ils permis ? (réglage « Vivants », mouvement non réduit)
  const effetsVivantsActifs = effets === "vivant" && !mouvementReduit;
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const patrimoine = usePatrimoine();
  // Badges : évalués quel que soit l'onglet ouvert, célébrés dès qu'ils tombent.
  const etatBadges = useSuiviBadges({ ghostMode });
  // Un point sur les onglets où une nouveauté attend (voir lib/pastilles.js).
  const pastilles = usePastilles({ onglet: tab, badges: etatBadges });

  const activeTab = TABS.find((t) => t.id === tab) || TABS[0];

  // Variation sur 30 jours glissants, partagée par l'en-tête collant et le
  // Dashboard pour qu'ils ne puissent pas diverger.
  // Alertes de seuil de la watchlist : évaluées quel que soit l'onglet ouvert,
  // comme le relevé quotidien — une alerte visible seulement depuis l'onglet
  // Watchlist n'aurait aucun intérêt.
  const { rappels: alertesDues, acquitterAlerte, appliFermee } = useAlertesWatchlist({
    alertesWatchlist: patrimoine.alertesWatchlist,
    setAlertesWatchlist: patrimoine.setAlertesWatchlist,
  });

  // Le bilan mensuel ne s'affichait que dans Simulation → Projet, trois
  // niveaux sous l'accueil : un bilan proactif qu'il faut aller chercher n'en
  // est plus un.
  const { rappels: bilanDu, acquitterBilan } = useBilanRappel({
    patrimoineNet: patrimoine.patrimoineNet,
    historyPast: patrimoine.historyPast,
    tauxEpargne: patrimoine.tauxEpargne,
    matelasMois: patrimoine.matelasMois,
    dernierBilan: patrimoine.horizonDernierBilan,
    setDernierBilan: patrimoine.setHorizonDernierBilan,
  });

  /**
   * Rappels « c'est demain » du calendrier financier. Montés ici pour la même
   * raison que les alertes de watchlist : une échéance ne doit pas dépendre de
   * l'onglet ouvert pour se signaler.
   */
  const rappelsCalendrier = useRappelsCalendrier();

  // Fins d'essai gratuit : le rappel doit arriver AVANT le premier
  // prélèvement, donc quel que soit l'onglet ouvert.
  const { subs, setSubs } = patrimoine;
  const rappelsEssaisDus = useMemo(() => rappelsEssais(subs), [subs]);

  // La veille d'une date de l'agenda financier (impôts, taux, contrats…).
  const [agendaReglages] = usePersistentState("agendaReglages", { departement: "" });
  const [agendaVus, setAgendaVus] = usePersistentState("agendaVus", []);
  const rappelsAgendaDus = useMemo(
    () =>
      rappelsAgenda(
        evenementsAgenda({
          departement: agendaReglages?.departement,
          livrets: patrimoine.livrets,
          bourse: patrimoine.bourse,
          contracts: patrimoine.contracts,
          objectifs: patrimoine.objectifs,
        }),
        { vus: agendaVus }
      ),
    [agendaReglages, agendaVus, patrimoine.livrets, patrimoine.bourse, patrimoine.contracts, patrimoine.objectifs]
  );
  // Le diagnostic d'une ligne a changé depuis le dernier relevé hebdomadaire.
  const rappelsAnalyse = useRappelAnalyse(patrimoine.bourse?.positions, agendaVus);
  const acquitterAgenda = React.useCallback(
    (id) => setAgendaVus((l) => [...new Set([...(Array.isArray(l) ? l : []), id])].slice(-200)),
    [setAgendaVus]
  );

  const acquitterEssai = React.useCallback(
    (id) => setSubs((l) => (l || []).map((s) => (s.id === id ? { ...s, rappelEssaiVu: s.fin_essai } : s))),
    [setSubs]
  );

  /**
   * Variation du jour, calculée ici parce que l'en-tête collant est monté au
   * niveau de l'application : sur un téléphone, c'est souvent la seule chose
   * qui reste à l'écran une fois la page défilée.
   */
  const variationJour = useMemo(
    () => variationDuJour(patrimoine.bourse?.positions || [], patrimoine.bourse?.cash_pocket || 0),
    [patrimoine.bourse]
  );

  const delta30j = useMemo(
    () => netWorthDelta(patrimoine.historyPast, patrimoine.patrimoineNet, 30),
    [patrimoine.historyPast, patrimoine.patrimoineNet]
  );

  /**
   * Changement d'onglet : mémorise le SENS du déplacement.
   *
   * Les onglets sont ordonnés ; faire entrer la page par le côté d'où elle
   * vient transforme une apparition en déplacement, et donne une carte mentale
   * de l'application au lieu d'une succession d'écrans sans rapport.
   */
  const [direction, setDirection] = React.useState("droite");
  /*
   * En effets vivants, le changement d'onglet est un CUBE qui tourne (voir
   * lib/cube.js) : l'écran quitté et l'écran d'arrivée en sont deux faces
   * voisines. `parCube` retire alors le glissement d'origine, qui se jouerait
   * sinon À L'INTÉRIEUR de la face qui arrive. Sans cube possible — effets
   * sobres, animations coupées, navigateur qui ne sait pas — rien ne change.
   */
  const [parCube, setParCube] = React.useState(false);
  const allerA = React.useCallback(
    (cible, sous = "") => {
      const sens = TAB_IDS.indexOf(cible) >= TAB_IDS.indexOf(tab) ? "droite" : "gauche";
      vibrer("navigation", haptique);
      const enCube =
        cible !== tab &&
        TAB_IDS.includes(cible) &&
        tournerEnCube({
          sens,
          changer: () =>
            flushSync(() => {
              setDirection(sens);
              setParCube(true);
              allerVersMaintenant(cible, sous);
            }),
        });
      if (enCube) return;
      setDirection(sens);
      // Seulement quand l'onglet change : la classe d'entrée ne doit pas
      // revenir sur un écran déjà affiché, elle le rejouerait.
      if (cible !== tab) setParCube(false);
      setTab(cible, sous);
    },
    [tab, setTab, haptique]
  );

  // Décor propre à l'écran, derrière le contenu (voir FondVivant). Immobilier
  // est un sous-onglet de Simulation : il se lit dans l'URL.
  const sousOnglet = useSousOngletActuel();
  const sceneFond =
    tab === "bourse" || tab === "livrets"
      ? tab
      : tab === "simulation" && sousOnglet === "immobilier"
        ? "immobilier"
        : null;

  /**
   * Index et actions de la palette de commandes.
   *
   * Les actions viennent EN PREMIER dans les résultats : taper « export » doit
   * proposer la sauvegarde avant de proposer une ligne dont le nom contient
   * ces lettres.
   *
   * L'index n'est construit qu'à la première recherche : il porte toutes les
   * opérations du relevé.
   */
  const indexPalette = useMemo(
    () =>
      auPremierAppel(() =>
        construireIndex({
          livrets: patrimoine.livrets,
          bourse: patrimoine.bourse,
          dettes: patrimoine.dettes,
          watchlist: patrimoine.watchlist,
          strategyNotes: patrimoine.strategyNotes,
          enveloppes: patrimoine.enveloppes,
          objectifs: patrimoine.objectifs,
          subs: patrimoine.subs,
          contracts: patrimoine.contracts,
          compteEnrichies: patrimoine.compteEnrichies,
        })
      ),
    [
      patrimoine.livrets, patrimoine.bourse, patrimoine.dettes, patrimoine.watchlist,
      patrimoine.strategyNotes, patrimoine.enveloppes, patrimoine.objectifs,
      patrimoine.subs, patrimoine.contracts, patrimoine.compteEnrichies,
    ]
  );

  useRaccourciPalette(React.useCallback(() => setPaletteOuverte(true), []));

  // Révélation des cartes et tracé des graphiques : une seule installation
  // pour toute la visite, qui voit arriver d'elle-même chaque nouvel écran.
  useEffect(() => {
    const arrets = [surveillerRevelations(), surveillerReflets(), surveillerGlisse(), surveillerDecor()];
    return () => arrets.forEach((arreter) => arreter());
  }, []);

  /*
   * Séance de Paris : la pastille de l'en-tête, la variation du jour dans le
   * titre de l'onglet et la pastille sur l'icône de l'application installée.
   *
   * Le titre ne porte la variation que pendant la séance — hors séance, un
   * chiffre figé depuis la veille au soir ferait croire à un mouvement — et
   * jamais en mode Ghost : le titre s'affiche dans la barre des tâches, la
   * liste des onglets et le partage d'écran.
   */
  const seance = useSeance();
  const variationTitre =
    seance.ouvert && !ghostMode && variationJour?.exploitable
      ? `${variationJour.montant >= 0 ? "▲ +" : "▼ −"}${Math.abs(variationJour.pourcentage).toLocaleString("fr-FR", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} % · `
      : "";
  useEffect(() => {
    document.title = `${variationTitre}${activeTab.label} · Patrium`;
  }, [activeTab.label, variationTitre]);

  // Point sur l'icône de l'appli installée pendant la séance, s'il y a des
  // lignes à suivre. Une pastille sans nombre : elle ne dit rien des montants.
  const aDesLignes = (patrimoine.bourse?.positions || []).length > 0;
  useEffect(() => {
    if (typeof navigator === "undefined" || typeof navigator.setAppBadge !== "function") return;
    if (seance.ouvert && aDesLignes) navigator.setAppBadge().catch(() => {});
    else navigator.clearAppBadge?.().catch(() => {});
  }, [seance.ouvert, aDesLignes]);

  /*
   * Le pingouin de l'en-tête réagit : lunettes de soleil sur un record,
   * sourire en hausse, sueur en baisse (voir lib/humeur.js). L'en-tête est un
   * composant web posé hors de React (index.html) : on lui parle par attribut.
   */
  const auPlusHaut = useMemo(
    () => estAuPlusHaut({ historique: patrimoine.historyPast, patrimoineActuel: patrimoine.patrimoineNet, aujourdhui: todayIso() }),
    [patrimoine.historyPast, patrimoine.patrimoineNet]
  );
  const humeur = humeurPingouin({ ghost: ghostMode, vivant: effetsVivantsActifs, auPlusHaut, variationJour });
  useEffect(() => {
    const entete = document.querySelector("orbit-header");
    if (!entete) return undefined;
    if (humeur) entete.setAttribute("mood", humeur);
    else entete.removeAttribute("mood");
    return () => entete.removeAttribute("mood");
  }, [humeur]);

  /*
   * Argent qui voyage : un versement vers le PEA ou un livret, annoncé par
   * l'écran qui l'enregistre (lib/voyage.js). Ambiance pure — effets sobres ou
   * animations coupées, il ne se passe rien de plus que le message habituel.
   */
  const [voyages, setVoyages] = React.useState([]);
  useEffect(
    () =>
      ecouterVoyages((v) => {
        if (!effetsVivants()) return;
        setVoyages((file) => [...file, { ...v, cle: `${Date.now()}-${Math.random()}` }].slice(-3));
      }),
    []
  );
  const voyageSuivant = React.useCallback(() => setVoyages((file) => file.slice(1)), []);

  /*
   * Dividende encaissé : un moment, pour chaque dividende ajouté au journal
   * PENDANT la visite (saisi, importé d'un relevé, détecté). Ceux qui étaient
   * déjà là à l'ouverture ne sont pas rejoués.
   */
  /*
   * Réparations ponctuelles de données (lib/reparations.js) : appliquées une
   * fois, dès que les données concernées sont là, puis notées comme faites —
   * la liste est synchronisée, un autre appareil ne la rejoue donc pas. La
   * notification permet d'annuler ; l'annulation ne la relance pas.
   */
  const [reparationsFaites, setReparationsFaites] = usePersistentState("reparationsFaites", []);
  // Garde-fou contre un second passage avant que la liste persistée ne soit
  // à jour (double montage du mode strict, rendu intermédiaire).
  const reparationsLancees = React.useRef(new Set());
  useEffect(() => {
    if (bacASable) return;
    const aFaire = reparationsAFaire(patrimoine.livrets, reparationsFaites).filter((r) => !reparationsLancees.current.has(r.id));
    aFaire.forEach((r) => reparationsLancees.current.add(r.id));
    if (aFaire.length === 0) return;
    const avant = { livrets: patrimoine.livrets, historique: patrimoine.historyPast };
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    const resultat = appliquerReparations({
      reparations: aFaire,
      livrets: patrimoine.livrets,
      historique: patrimoine.historyPast,
      compteOperations: patrimoine.compteOperations,
      compteReleves: patrimoine.compteReleves,
      bourse: patrimoine.bourse,
      bourseHistory: patrimoine.bourseHistory,
      dettesTotal: patrimoine.dettesTotal,
      jusquA: todayIso(hier),
    });
    setReparationsFaites((f) => [...new Set([...(f || []), ...aFaire.map((r) => r.id)])]);
    patrimoine.setLivrets(resultat.livrets);
    if (resultat.historique !== avant.historique) patrimoine.setHistoryPast(resultat.historique);
    const d = resultat.details[0];
    const quand = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const recalcul = resultat.joursCorriges > 0 ? `, courbe du patrimoine recalculée sur ${resultat.joursCorriges} jours` : "";
    showToast({
      message: !d
        ? "Données réparées."
        : d.type === "dater-ouverture"
          ? `${d.nom} daté de son ouverture, le ${quand(d.date)} : il n'est plus compté avant. Solde inchangé${recalcul}.`
          : `Historique du ${d.nom} réparé : l'ajustement du ${quand(d.date)} faisait compter le livret avant ses versements. Solde inchangé${recalcul}.`,
      onUndo: () => {
        patrimoine.setLivrets(avant.livrets);
        patrimoine.setHistoryPast(avant.historique);
      },
    });
    // Ne dépend que des données qu'elle répare : les autres sont lues au
    // moment où elle s'applique, une seule fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patrimoine.livrets, reparationsFaites, bacASable]);

  const dividendesVus = React.useRef(null);
  useEffect(() => {
    const dividendes = (patrimoine.bourse?.operations || []).filter((op) => op.type === "DIVIDENDE");
    if (dividendesVus.current === null) {
      dividendesVus.current = new Set(dividendes.map((op) => op.id));
      return;
    }
    const nouveaux = dividendes.filter((op) => !dividendesVus.current.has(op.id));
    nouveaux.forEach((op) => dividendesVus.current.add(op.id));
    if (nouveaux.length === 0) return;
    const total = nouveaux.reduce((s, op) => s + (Number(op.montantNet ?? op.amount) || 0), 0);
    const titres = [...new Set(nouveaux.map((op) => op.asset).filter(Boolean))].join(", ");
    if (total <= 0) return;
    // La pièce qui tinte — si les sons sont activés (coupés par défaut).
    jouerSon("piece");
    annoncerMoment({
      type: "dividende",
      titre: titres ? `Versé par ${titres}` : "Versé dans ta poche cash",
      valeur: total,
      message: `Dividende encaissé${titres ? ` (${titres})` : ""} : ${total.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}.`,
    });
  }, [patrimoine.bourse?.operations]);

  /*
   * Teinte de la barre de défilement, accordée à l'onglet courant.
   *
   * Sur les écrans longs — Bourse en empile huit blocs — c'est un repère de
   * plus sur l'endroit où l'on se trouve, gratuit et périphérique.
   *
   * La variable est posée sur `<html>` parce qu'une barre de défilement de
   * document ne peut pas être stylée depuis un élément de la page : elle
   * appartient à la racine, quel que soit le conteneur qui déborde.
   *
   * `useInsertionEffect` : posée après l'affichage, elle faisait recalculer
   * le style de toute la page une fois de plus à chaque changement d'onglet.
   */
  React.useInsertionEffect(() => {
    const teintes = {
      dashboard: "156 72%", compte: "84 81%", livrets: "230 94%", bourse: "252 95%",
      simulation: "46 97%", strategie: "353 96%", abonnements: "187 92%", badges: "300 80%",
    };
    const [h, s] = (teintes[tab] || teintes.simulation).split(" ");
    document.documentElement.style.setProperty("--teinte-page", `${h} ${s} 60%`);
  }, [tab]);

  // Relevé quotidien du patrimoine net, quel que soit l'onglet ouvert.
  useDailySnapshot({
    patrimoineNet: patrimoine.patrimoineNet,
    setHistoryPast: patrimoine.setHistoryPast,
    lastSnapshotDate: patrimoine.lastSnapshotDate,
    setLastSnapshotDate: patrimoine.setLastSnapshotDate,
  });

  // `useCallback` : `handleExport` alimente la liste d'actions de la palette,
  // qui est mémoïsée. Recréé à chaque rendu, il invalidait cette mémoïsation
  // en permanence — c'est-à-dire qu'il la supprimait.
  // Sauvegarde automatique hebdomadaire, à l'ouverture : dossier choisi, sinon
  // téléchargement (voir sauvegardeAuto.js). Quelques secondes d'attente : les
  // données du compte doivent être arrivées, sinon on exporterait la version
  // périmée de cet appareil.
  useEffect(() => {
    let annule = false;
    const minuteur = setTimeout(async () => {
      // En développement, le fichier porterait des données d'essai sous le nom
      // d'une vraie sauvegarde : l'une d'elles a déjà été restaurée par erreur.
      if (estBacASable() || import.meta.env.DEV) return;
      const { issue, nom } = await sauvegardeDeLaSemaine(() => exportAllData(STORAGE_KEYS));
      if (issue === "dossier" || issue === "telechargement") markBackupDone();
      if (annule) return;
      if (issue === "attente") setSauvegardeEnAttente(true);
      if (issue === "dossier") showToast({ message: `Sauvegarde automatique écrite dans « ${nom} ».` });
      if (issue === "telechargement") showToast({ message: `Sauvegarde de la semaine téléchargée : ${nom}.` });
    }, 8000);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
    // Une fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entrerEnBacASable = React.useCallback(async () => {
    const ok = await confirm({
      title: "Passer en bac à sable ?",
      message:
        "Tu peux tout modifier pour voir l'effet sur tes chiffres : rien ne sera enregistré, ni sur cet appareil ni sur ton compte. En sortant, l'application revient exactement à tes vraies données.",
      confirmLabel: "Entrer dans le bac à sable",
    });
    if (ok) entrerBacASable();
  }, [confirm]);

  const handleExport = React.useCallback(() => {
    const dump = exportAllData(STORAGE_KEYS);
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patrimoine-sauvegarde-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupDone();
    showToast({ message: "Sauvegarde exportée." });
  }, [showToast]);

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    let dump;
    try {
      dump = JSON.parse(await file.text());
    } catch {
      showToast({ type: "error", message: "Fichier de sauvegarde illisible (JSON invalide)." });
      return;
    }
    await restaurerSauvegarde(dump, "le contenu du fichier");
  };

  // Commun à l'import d'un fichier et au transfert depuis un autre appareil.
  const restaurerSauvegarde = async (dump, origine) => {
    // Un JSON valide n'est pas forcément une sauvegarde Patrium : sans ce
    // contrôle, importer n'importe quel fichier .json écrasait les données
    // avec des clés qui n'ont aucun sens pour l'app.
    const keys = Object.keys(dump || {});
    const known = keys.filter((k) => STORAGE_KEYS.includes(k));
    if (!dump || typeof dump !== "object" || Array.isArray(dump) || known.length === 0) {
      showToast({ type: "error", message: "Ce fichier ne ressemble pas à une sauvegarde Patrium." });
      return;
    }
    if (sauvegardeTropRecente(dump)) {
      showToast({
        type: "error",
        message: "Cette sauvegarde vient d'une version plus récente de Patrium : recharge l'application pour la mettre à jour, puis réessaie.",
      });
      return;
    }

    const ok = await confirm({
      title: "Restaurer cette sauvegarde ?",
      message: `${known.length} section(s) seront remplacées par ${origine}. Les données actuelles de cet appareil seront écrasées.`,
      confirmLabel: "Restaurer",
      danger: true,
    });
    if (!ok) return;

    await garderCopie("avant une restauration", exportAllData(STORAGE_KEYS));
    importAllData(Object.fromEntries(known.map((k) => [k, dump[k]])));
    window.location.reload();
  };

  const handleReset = async () => {
    const ok = await confirm({
      title: "Tout réinitialiser ?",
      message: user
        ? "Toutes tes données seront effacées : livrets, portefeuille, historique, abonnements — sur cet appareil ET sur ton compte, donc sur tous tes appareils. Cette action est irréversible : pense à exporter une sauvegarde avant."
        : "Toutes les données de cet appareil seront effacées : livrets, portefeuille, historique, abonnements. Cette action est irréversible — pense à exporter une sauvegarde avant.",
      confirmLabel: "Effacer définitivement",
      danger: true,
    });
    if (!ok) return;
    // L'effacement cloud doit précéder l'effacement local : sans lui, le
    // rechargement qui suit reprenait les données depuis Supabase (le local
    // n'ayant plus d'horodatage, la version cloud gagnait l'arbitrage) et la
    // réinitialisation n'avait aucun effet visible pour un compte connecté.
    try {
      await clearCloudData(STORAGE_KEYS);
    } catch {
      showToast({ type: "error", message: "Effacement cloud impossible — données locales conservées." });
      return;
    }
    clearAllData(STORAGE_KEYS);
    // « Effacer définitivement » vaut aussi pour les copies de secours.
    await effacerCopies();
    window.location.reload();
  };

  const actionsPalette = useMemo(
    () => [
      { id: "act-reglages", libelle: "Apparence : thème, accent, densité", motsCles: "theme clair sombre couleur densite reglages", icone: Palette, executer: () => setReglagesOuverts(true) },
      { id: "act-chiffrement", libelle: "Chiffrement de bout en bout", motsCles: "chiffrement securite phrase secrete confidentialite cloud", icone: LockKeyhole, executer: () => setChiffrementOuvert(true) },
      { id: "act-presentation", libelle: "Mode présentation", motsCles: "presentation plein ecran grand montrer", icone: Presentation, executer: () => setPresentation(true) },
      { id: "act-retro", libelle: "Rétrospective annuelle", motsCles: "bilan annee resume retrospective", icone: Sparkles, executer: () => setRetroOuverte(true) },
      { id: "act-bac", libelle: "Bac à sable « et si » : tester sans rien enregistrer", motsCles: "essai simulation tester et si sandbox brouillon", icone: FlaskConical, executer: () => entrerEnBacASable() },
      { id: "act-transfert", libelle: "Transférer vers un autre appareil (QR codes)", motsCles: "transfert telephone nouvel appareil qr code camera migrer", icone: Smartphone, executer: () => setTransfertOuvert("envoyer") },
      { id: "act-sauvegarde-auto", libelle: "Sauvegarde automatique dans un dossier", motsCles: "sauvegarde backup dossier automatique export", icone: FolderSync, executer: () => setSauvegardeAutoOuverte(true) },
      { id: "act-sante", libelle: "Santé des données : incohérences à corriger", motsCles: "verifier coherence erreur donnees controle", icone: Stethoscope, executer: () => setSanteOuverte(true) },
      { id: "act-journal", libelle: "Journal d'erreurs de l'appareil", motsCles: "erreur bug plantage rapport journal", icone: Bug, executer: () => setJournalOuvert(true) },
      { id: "act-question", libelle: "Poser une question à mes données", motsCles: "question demander assistant ia combien depense", icone: MessageCircleQuestion, executer: () => setQuestionOuverte(true) },
      { id: "act-ghost", libelle: ghostMode ? "Afficher les montants" : "Masquer les montants (mode Ghost)", motsCles: "ghost masquer flouter confidentialite", icone: ghostMode ? Eye : EyeOff, executer: basculerMontants },
      { id: "act-export", libelle: "Exporter une sauvegarde", motsCles: "export sauvegarde json backup", icone: Download, executer: handleExport },
      ...TABS.map((t) => ({
        id: `act-onglet-${t.id}`,
        libelle: `Aller à « ${t.label} »`,
        motsCles: `${t.label} ${t.shortLabel}`,
        icone: t.icon,
        executer: () => allerA(t.id),
      })),
    ],
    [ghostMode, basculerMontants, handleExport, allerA, entrerEnBacASable]
  );

  return (
    <div className="coquille-fond texture-grain flex flex-col md:flex-row min-h-screen bg-slate-950 text-slate-100">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:bg-amber-400 focus:text-slate-950 focus:px-3 focus:py-2 focus:rounded-lg focus:text-sm focus:font-semibold"
      >
        Aller au contenu principal
      </a>

      {/* Absente du téléphone : elle y faisait une première rangée de huit
          icônes, au-dessus d'une seconde de cinq. Ses commandes sont dans la
          feuille « Plus » (voir enTete.test.jsx). */}
      <aside className="rail-teinte hidden md:flex md:w-60 md:h-screen md:sticky md:top-0 md:border-r border-slate-800 bg-slate-950 md:flex-col md:items-stretch">
        <div className="md:px-5 md:pt-6 md:pb-4 md:flex-none">
          <div className="flex items-center justify-between">
            <div className="font-display text-lg text-slate-50">Patrium</div>
            <GhostToggle ghostMode={ghostMode} onBasculer={basculerMontants} />
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Vision consolidée &amp; simulation</div>
        </div>

        {/* Sur mobile, la navigation passe par la barre basse (BottomNav) :
            atteignable au pouce, elle remplace cette liste qui obligeait à
            faire défiler une rangée d'onglets horizontalement. */}
        <nav
          aria-label="Navigation principale"
          className="nav-glissante relative hidden md:flex md:flex-col gap-1 p-3 flex-1"
        >
          <IndicateurGlissant cle={tab} axe="vertical" className={`teinte-${activeTab.theme}`} />
          {TABS.map((t) => (
            <NavButton
              key={t.id}
              active={tab === t.id}
              onClick={() => allerA(t.id)}
              icon={t.icon}
              label={t.label}
              theme={t.theme}
              current={tab === t.id}
              glissant
              pastille={pastilles.has(t.id)}
            />
          ))}
        </nav>

        <div className="flex md:flex-col items-center md:items-stretch gap-3 md:gap-2 md:px-4 md:py-4 md:border-t border-slate-800">
          <button
            onClick={handleExport}
            aria-label="Exporter mes données"
            title="Exporter mes données"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <Download size={15} aria-hidden="true" />
            <span className="hidden md:inline">Exporter mes données</span>
          </button>
          <label
            title="Importer une sauvegarde"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-100 cursor-pointer focus-within:ring-2 focus-within:ring-amber-400/40 rounded"
          >
            <Upload size={15} aria-hidden="true" />
            <span className="hidden md:inline">Importer une sauvegarde</span>
            <span className="sr-only md:hidden">Importer une sauvegarde</span>
            <input ref={fichierImport} type="file" accept="application/json" onChange={handleImport} className="sr-only" />
          </label>
          <button
            onClick={() => setReglagesOuverts(true)}
            aria-label="Apparence"
            title="Apparence : thème, accent, densité"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <Palette size={15} aria-hidden="true" />
            <span className="hidden md:inline">Apparence</span>
          </button>
          <button
            onClick={() => setChiffrementOuvert(true)}
            aria-label="Chiffrement de bout en bout"
            title="Chiffrement de bout en bout des données synchronisées"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <LockKeyhole size={15} aria-hidden="true" />
            <span className="hidden md:inline">Chiffrement</span>
          </button>
          <button
            onClick={() => setPresentation(true)}
            aria-label="Mode présentation"
            title="Mode présentation — plein écran, gros chiffres"
            className="flex items-center gap-2 text-mini text-slate-400 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <Presentation size={15} aria-hidden="true" />
            <span className="hidden md:inline">Présentation</span>
          </button>
          <button
            onClick={() => setRetroOuverte(true)}
            aria-label="Rétrospective annuelle"
            title="Rétrospective annuelle"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <Sparkles size={15} aria-hidden="true" />
            <span className="hidden md:inline">Rétrospective</span>
          </button>
          <button
            onClick={handleReset}
            aria-label="Réinitialiser toutes les données"
            title="Réinitialiser"
            className="flex items-center gap-2 text-xs text-slate-500 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 rounded"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span className="hidden md:inline">Réinitialiser</span>
          </button>
          {/* Ne promettre la synchronisation que si elle a lieu : en mode
              local (Supabase absent, ou « Continuer sans compte »), rien ne
              quitte ce navigateur, et le dire autrement laisserait croire à
              une copie qui n'existe pas. */}
          <p className="hidden md:block text-micro text-slate-500 leading-relaxed mt-1">
            {user
              ? "Données stockées sur cet appareil et synchronisées sur ton compte."
              : "Données stockées uniquement dans ce navigateur : exporte une sauvegarde pour en garder une copie."}{" "}
            Les cours de bourse sont récupérés via un service externe.
          </p>
        </div>
      </aside>

      {/* Pas de clé d'onglet ici : elle détruisait et refaisait l'en-tête, la
          recherche, les notifications et le fond à chaque clic. Seule la page
          change (voir plus bas). */}
      <main
        id="contenu-principal"
        className={`coquille-zone zone-vivante entree-onglet flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 ${TAB_TEINTE[tab] || ""}`}
      >
        <div className={TAB_BG[tab]} aria-hidden="true" />
        {/* La teinte de l'onglet dérive derrière le contenu, et prend
            l'humeur de la séance (voir FondVivant). */}
        <FondVivant
          scene={sceneFond}
          humeur={
            variationJour?.exploitable && variationJour.montant
              ? variationJour.montant > 0
                ? "hausse"
                : "baisse"
              : "neutre"
          }
        />
        {/* L'en-tête se condense au défilement pour garder le patrimoine net et
            sa variation visibles en permanence, sans immobiliser de la hauteur
            d'écran au repos. */}
        {/* Fil de progression : neutralisé d'office là où
            `animation-timeline` n'existe pas (voir index.css). */}
        <span className="fil-progression teinte-accent" aria-hidden="true" />

        <StickySummaryHeader
          patrimoineNet={patrimoine.patrimoineNet}
          deltaPct={delta30j.hasReference ? delta30j.pct : null}
          variationJour={variationJour}
          ghostMode={ghostMode}
          onToggleGhost={basculerMontants}
          repos={<SignalMarche etat={seance} detaille />}
        >
          <span className="hidden md:block"><SignalMarche etat={seance} /></span>
          {/* En dessous de 1280 px, le champ de recherche (253 px qui ne
              rétrécissent pas) sortait la cloche de l'écran ou cachait le total.
              Une loupe y ouvre la palette, qui cherche dans le même index. */}
          <div className="hidden xl:block">
            <GlobalSearch index={indexPalette} onNavigate={allerA} />
          </div>
          <button
            type="button"
            onClick={() => setPaletteOuverte(true)}
            aria-label="Rechercher dans tout Patrium"
            className="xl:hidden btn-flash shrink-0 flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
          >
            <Search size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setQuestionOuverte(true)}
            aria-label="Poser une question à mes données"
            title="Poser une question à mes données"
            className="btn-flash shrink-0 hidden md:flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/40"
          >
            <MessageCircleQuestion size={16} aria-hidden="true" />
          </button>
          <NotionDuJour />
          <SyncIndicator />
          <Notifications
            reminders={patrimoine.reminders}
            setReminders={patrimoine.setReminders}
            alertes={[...bilanDu, ...alertesDues, ...rappelsCalendrier, ...rappelsEssaisDus, ...rappelsAgendaDus, ...rappelsAnalyse]}
            onAcquitterAlerte={acquitterAlerte}
            appliFermee={appliFermee}
            onAcquitterEssai={acquitterEssai}
            onAcquitterAgenda={acquitterAgenda}
            onAcquitterBilan={acquitterBilan}
          />
          <span className="md:hidden">
            <GhostToggle ghostMode={ghostMode} onBasculer={basculerMontants} className="w-8 h-8 flex items-center justify-center" />
          </span>
          {/* En mode local (sans compte), il n'y a rien à déconnecter. */}
          {user && (
            <button
              onClick={() => signOut()}
              aria-label={`Se déconnecter (${user.email})`}
              title={`Déconnecter ${user.email}`}
              className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-300 border border-transparent hover:border-rose-500/30 rounded-lg px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
            >
              <LogOut size={14} aria-hidden="true" />
            </button>
          )}
        </StickySummaryHeader>

        {/* Une panne de la source de marché se manifestait par une série
            d'échecs isolés dont rien ne donnait la cause commune. */}
        <EtatSourceMarche />

        <BandeauStockage onExporter={handleExport} />

        <BandeauChiffrement onOuvrir={() => setChiffrementOuvert(true)} />

        {enDemo && (
          <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-sm text-sky-100">
            <FlaskConical size={16} className="shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[14rem]">
              Démo : des chiffres inventés, à manipuler librement. Rien n'est enregistré, recharger remet tout en place.
            </span>
            {!visite && (
              <button type="button" onClick={() => setVisite(true)} className="rounded-lg border border-sky-300/50 px-3 py-1 text-xs font-semibold hover:bg-sky-400/15">
                Visite guidée
              </button>
            )}
            <button
              type="button"
              onClick={quitterDemo}
              className="rounded-lg bg-sky-300 hover:bg-sky-200 px-3 py-1 text-xs font-semibold text-slate-950"
            >
              Quitter la démo
            </button>
          </div>
        )}

        {/* Bac à sable : rien n'est enregistré tant que ce bandeau est là. */}
        {bacASable && (
          <div role="status" className="sticky top-0 z-40 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-sm text-sky-100 backdrop-blur">
            <FlaskConical size={16} className="shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[14rem]">
              Bac à sable : modifie tout ce que tu veux, rien n'est enregistré ni synchronisé.
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-sky-300 hover:bg-sky-200 px-3 py-1 text-xs font-semibold text-slate-950"
            >
              Quitter et tout annuler
            </button>
          </div>
        )}

        {sauvegardeEnAttente && !bacASable && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-100">
            <FolderSync size={16} className="shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[14rem]">La sauvegarde automatique attend ton feu vert pour accéder au dossier.</span>
            <button
              type="button"
              onClick={() => setSauvegardeAutoOuverte(true)}
              className="rounded-lg bg-emerald-300 hover:bg-emerald-200 px-3 py-1 text-xs font-semibold text-slate-950"
            >
              Reprendre
            </button>
          </div>
        )}

        {!enDemo && <BackupReminder onExport={handleExport} />}

        {/* La clé force le remontage — et donc l'animation d'entrée — à chaque
            changement d'onglet. aria-live annonce le changement de section aux
            lecteurs d'écran, qui n'ont sinon aucun repère de navigation. */}
        <div key={tab} className={parCube ? undefined : direction === "droite" ? "page-entre-droite" : "page-entre-gauche"}>
          {/* Pas de bandeau de titre ici : chaque page porte son propre <h1>,
              visible, avec ses actions. Les deux s'empilaient et répétaient le
              même nom en haut de l'écran, là où la place compte le plus sur
              un téléphone. */}
          <Suspense fallback={<TabSkeleton />}>
            <activeTab.Page />
            <PremierEcran />
          </Suspense>
        </div>
      </main>

      <BottomNav tabs={BOTTOM_NAV_TABS} active={tab} onChange={allerA} onPlus={() => setPlusOuvert(true)} pastilles={pastilles} />

      {/* Aperçu d'une valeur au survol de son ticker, partout (data-apercu). */}
      <ApercuTicker />

      {/* Record, palier, objectif atteint, dividende : leur propre scène. */}
      <Moments />

      {/* Badges débloqués : une médaille qui tourne, ou toute la vitrine d'un coup. */}
      <CelebrationBadges onVoir={() => allerA("badges")} />

      {/* Versement vers le PEA ou un livret : les pièces volent. */}
      {voyages[0] && (
        <Suspense fallback={null}>
          <ArgentQuiVoyage key={voyages[0].cle} voyage={voyages[0]} onFin={voyageSuivant} />
        </Suspense>
      )}

      {/* Les sections au-delà de la quatrième, plus les actions qui vivaient
          uniquement dans la barre latérale — donc invisibles sous 768 px. */}
      <FeuillePlus
        ouvert={plusOuvert}
        onFermer={() => setPlusOuvert(false)}
        sections={BOTTOM_NAV_TABS.slice(4)}
        pastilles={pastilles}
        actif={tab}
        onNaviguer={allerA}
        actions={[
          { id: "f-question", groupe: "Explorer", libelle: "Poser une question à mes données", icone: MessageCircleQuestion, executer: () => setQuestionOuverte(true) },
          { id: "f-notion", groupe: "Explorer", libelle: "Notion du jour", icone: GraduationCap, executer: () => ouvrirPanneau("notion") },
          { id: "f-retro", groupe: "Explorer", libelle: "Rétrospective annuelle", icone: Sparkles, executer: () => setRetroOuverte(true) },
          { id: "f-presentation", groupe: "Explorer", libelle: "Mode présentation", icone: Presentation, executer: () => setPresentation(true) },
          { id: "f-bac", groupe: "Explorer", libelle: "Bac à sable « et si »", icone: FlaskConical, executer: () => entrerEnBacASable() },
          { id: "f-export", groupe: "Mes données", libelle: "Exporter une sauvegarde", icone: Download, executer: handleExport },
          { id: "f-import", groupe: "Mes données", libelle: "Importer une sauvegarde", icone: Upload, executer: () => fichierImport.current?.click() },
          { id: "f-sauvegarde-auto", groupe: "Mes données", libelle: "Sauvegarde automatique", icone: FolderSync, executer: () => setSauvegardeAutoOuverte(true) },
          { id: "f-transfert", groupe: "Mes données", libelle: "Transférer vers un autre appareil", icone: Smartphone, executer: () => setTransfertOuvert("envoyer") },
          { id: "f-sante", groupe: "Mes données", libelle: "Santé des données", icone: Stethoscope, executer: () => setSanteOuverte(true) },
          { id: "f-apparence", groupe: "Réglages", libelle: "Apparence", icone: Palette, executer: () => setReglagesOuverts(true) },
          { id: "f-chiffrement", groupe: "Réglages", libelle: "Chiffrement", icone: LockKeyhole, executer: () => setChiffrementOuvert(true) },
          { id: "f-journal", groupe: "Réglages", libelle: "Journal d'erreurs", icone: Bug, executer: () => setJournalOuvert(true) },
          ...(user ? [{ id: "f-deconnexion", groupe: "Réglages", libelle: `Se déconnecter (${user.email})`, icone: LogOut, executer: () => signOut() }] : []),
          { id: "f-reset", groupe: "Réglages", libelle: "Réinitialiser toutes les données", icone: RotateCcw, danger: true, executer: handleReset },
        ]}
      >
        <SyncIndicator ligne />
      </FeuillePlus>

      <AideRaccourcis />

      {enDemo && visite && (
        <Suspense fallback={null}>
          <VisiteDemo onFermer={() => setVisite(false)} />
        </Suspense>
      )}

      <ALaDemande
        fenetre={ModePresentation}
        ouvert={presentation}
        onFermer={() => setPresentation(false)}
        patrimoineNet={patrimoine.patrimoineNet}
        deltaPct={delta30j.hasReference ? delta30j.pct : null}
        tauxEpargne={patrimoine.tauxEpargne}
        matelasMois={patrimoine.matelasMois}
      />

      <PaletteCommandes
        ouvert={paletteOuverte}
        onFermer={() => setPaletteOuverte(false)}
        index={indexPalette}
        actions={actionsPalette}
        onNaviguer={allerA}
      />
      <ALaDemande fenetre={ReglagesApparence} ouvert={reglagesOuverts} onFermer={() => setReglagesOuverts(false)} />
      <ALaDemande fenetre={QuestionDonnees} ouvert={questionOuverte} onFermer={() => setQuestionOuverte(false)} />
      <ALaDemande fenetre={JournalErreurs} ouvert={journalOuvert} onFermer={() => setJournalOuvert(false)} />
      <ALaDemande fenetre={SanteDonnees} ouvert={santeOuverte} onFermer={() => setSanteOuverte(false)} />
      <ALaDemande
        fenetre={SauvegardeAuto}
        ouvert={sauvegardeAutoOuverte}
        onFermer={() => setSauvegardeAutoOuverte(false)}
        exporter={() => exportAllData(STORAGE_KEYS)}
        onRestaurer={(copie) => restaurerSauvegarde(copie.donnees, `la copie du ${new Date(copie.date).toLocaleDateString("fr-FR")}`)}
        onSauvegarde={() => {
          markBackupDone();
          setSauvegardeEnAttente(false);
        }}
      />
      {/* Chargé à l'ouverture : le générateur de QR codes n'a rien à faire
          dans le paquet de démarrage. */}
      {transfertOuvert && (
        <Suspense fallback={null}>
          <TransfertAppareil
            ouvert
            modeInitial={transfertOuvert}
            onFermer={() => setTransfertOuvert(false)}
            exporter={() => exportAllData(STORAGE_KEYS)}
            onRecu={(dump) => restaurerSauvegarde(dump, "les données reçues")}
          />
        </Suspense>
      )}
      <ALaDemande fenetre={ReglagesChiffrement} ouvert={chiffrementOuvert} onFermer={() => setChiffrementOuvert(false)} />
      <ALaDemande
        fenetre={Retrospective}
        ouvert={retroOuverte}
        onFermer={() => setRetroOuverte(false)}
        historyPast={patrimoine.historyPast}
        operations={patrimoine.bourse?.operations}
        positions={patrimoine.bourse?.positions}
        profileHistory={patrimoine.profileHistory}
        bourseHistory={patrimoine.bourseHistory}
      />
    </div>
  );
}

/** Une valeur calculée au premier appel, puis gardée. */
function auPremierAppel(calculer) {
  let resultat;
  let fait = false;
  return () => {
    if (!fait) {
      resultat = calculer();
      fait = true;
    }
    return resultat;
  };
}

/**
 * Une fenêtre du menu : téléchargée et montée à sa première ouverture, puis
 * gardée en place pour que sa fermeture et sa réouverture restent immédiates.
 */
function ALaDemande({ fenetre: Fenetre, ouvert, ...reste }) {
  const [montee, setMontee] = React.useState(ouvert);
  if (ouvert && !montee) setMontee(true);
  if (!montee) return null;
  return (
    <Suspense fallback={null}>
      <Fenetre ouvert={ouvert} {...reste} />
    </Suspense>
  );
}

/** Rendu avec la première page, donc jamais avant elle : l'écran de démarrage peut s'effacer. */
function PremierEcran() {
  useEffect(fermerEcranDemarrage, []);
  return null;
}

function GhostToggle({ ghostMode: masques, onBasculer, className = "p-1" }) {
  const [ghostMode, basculer] = useValeurDevancee(masques, onBasculer);
  return (
    <button
      onClick={() => basculer(!ghostMode)}
      aria-pressed={ghostMode}
      aria-label={ghostMode ? "Afficher les montants" : "Masquer les montants (mode ghost)"}
      title="Mode Ghost (flouter les montants)"
      className={`text-slate-500 hover:text-slate-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 ${className}`}
    >
      {ghostMode ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
    </button>
  );
}

function TabSkeleton() {
  return (
    <div role="status" aria-label="Chargement de la section" className="grid gap-4 sm:grid-cols-2">
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard lines={5} className="sm:col-span-2" />
    </div>
  );
}
