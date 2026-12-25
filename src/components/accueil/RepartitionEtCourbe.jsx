import { Suspense, useMemo, useState } from "react";
import { Coins, PieChart as PieIcon, Share2 } from "lucide-react";
import { Card, CardLabel, GhostButton, AddPanel, CARD_THEMES } from "../ui";
import EtatVide from "../EtatVide";
import Montant from "../Montant";
import AllocationTarget from "../AllocationCible";
import PilesAllocation from "../PilesAllocation";
import { AnneauRepartition, CalendrierAnnuel } from "../graphiques";
import { GraphePatrimoine } from "../graphes";
import { TIME_FILTERS, getMonthsAgo, TimeFilterBar } from "../CourbePatrimoineOutils";
import Explication, { Depliant } from "../performance/Explication";
import { eur, pctPlain, compact, uid, ENVELOPE_META, todayIso, projectMonthly, lireNombre } from "../../lib/finance";
import { ordre } from "../../lib/ordre";
import { usePersistentState } from "../../lib/storage";
import { usePatrimoine } from "../../lib/PatrimoineContext";
import { useApparence } from "../../lib/ApparenceContext";
import { joursDeLAnnee, semainesAgitees } from "../../lib/retrospective";
import { marqueursOperations, NATURES_MARQUEUR } from "../../lib/marqueursCourbe";
import { decouperParPoche, repartitionParEnveloppe, COULEURS_POCHES } from "../../lib/patrimoineParPoche";
import { preparerPartage } from "../../lib/imagePartage";
import { CHARGEURS_FENETRES } from "../../lib/onglets";
import { differe } from "../differe";
import { FenetreIndisponible } from "../Indisponible";
import { enEurosConstants, inflationOfficielle } from "../../lib/inflation";
import { creerAnnotation, placerAnnotations, LONGUEUR_MAX } from "../../lib/annotations";

const PartageImage = differe(CHARGEURS_FENETRES.partage, FenetreIndisponible);

/**
 * Comment ton patrimoine est réparti, et comment il a évolué.
 *
 * À part du Dashboard : la courbe, ses repères et sa projection ne se
 * calculent que lorsque la partie « Mon patrimoine » est ouverte.
 */
export default function RepartitionEtCourbe({ allocationData, diversification, tauxAnnuelPct }) {
  const {
    patrimoineNet, epargneMensuelle, historyPast, setHistoryPast, setLastSnapshotDate,
    livrets, livretsTotal, bourse, bourseTotal, bourseHistory = [], cash, objectifs,
  } = usePatrimoine();
  const [showAddHistory, setShowAddHistory] = useState(false);
  // L'image à partager, préparée au clic : null tant que la fenêtre n'a pas servi.
  const [partage, setPartage] = useState(null);
  const ouvrirPartage = () =>
    setPartage({
      ouvert: true,
      image: preparerPartage({
        parEnveloppe: repartitionParEnveloppe({ livrets, bourse, bourseTotal, cash }),
        historique: historyPast,
        aujourdhui: todayIso(),
      }),
    });
  const [timeFilter, setTimeFilter] = useState("ALL");
  // « total » : la courbe du patrimoine net ; « poches » : la même, découpée
  // en bourse, livrets suivis et reste.
  const [vueCourbe, setVueCourbe] = useState("total");
  // Courbe en euros d'aujourd'hui (corrigée de l'inflation officielle).
  const [eurosConstants, setEurosConstants] = useState(false);

  // Allocation cible — passe par l'état persistant, et donc par la
  // synchronisation cloud. Elle était écrite en direct dans le localStorage :
  // c'était la seule donnée de l'app à ne jamais suivre d'un appareil à
  // l'autre, sans que rien ne le signale.
  const [allocationTarget, saveAllocationTarget] = usePersistentState("allocationTarget", { bourse: 60 });

  // Allocation en piles de pièces ou en anneau. Les piles sont un effet
  // « vivant » : effets sobres ou animations coupées, l'anneau revient
  // d'office et le sélecteur disparaît.
  const [vueAllocation, setVueAllocation] = usePersistentState("dashboardVueAllocation", "piles");
  const { effets, mouvementReduit } = useApparence();
  const pilesPermises = effets === "vivant" && !mouvementReduit;
  const enPiles = pilesPermises && vueAllocation !== "anneau";

  const addHistoryPoint = (v) => {
    const today = todayIso();
    // Tri chronologique à l'insertion : un point saisi avec une date passée
    // atterrissait en fin de tableau, ce qui faisait faire des allers-retours
    // dans le temps à la courbe et désignait le dernier point SAISI (et non le
    // plus récent) comme référence du delta mensuel.
    // `manual: true` protège ce point du compactage automatique de
    // l'historique : c'est un jalon voulu, pas un relevé quotidien.
    setHistoryPast((h) =>
      [...h, { id: uid(), label: v.label, value: lireNombre(v.value), date: v.date || today, manual: true }].sort(
        (a, b) => ((a.date || "") < (b.date || "") ? -1 : 1)
      )
    );
    // Un point saisi à la main pour aujourd'hui tient lieu de relevé du jour :
    // sans ça, le relevé automatique en ajouterait un second en doublon.
    setLastSnapshotDate(v.date || today);
  };

  // Build chart data with time filter + projection
  const chartData = useMemo(() => {
    // Le relevé quotidien crée déjà un point daté d'aujourd'hui (libellé
    // « 3 août »). Ajouter systématiquement un point « Aujourd'hui » par-dessus
    // donnait deux points pour la même journée, et donc deux graduations
    // côte à côte sur l'axe des abscisses. On relabellise le point existant
    // plutôt que d'en créer un second.
    const today = todayIso();
    const allPoints = historyPast.some((h) => h.date === today)
      ? historyPast.map((h) =>
          h.date === today
            ? { label: "Aujourd'hui", value: Math.round(patrimoineNet), date: h.date }
            : { label: h.label, value: h.value, date: h.date }
        )
      : [
          ...historyPast.map((h) => ({ label: h.label, value: h.value, date: h.date })),
          { label: "Aujourd'hui", value: Math.round(patrimoineNet), date: today },
        ];

    // Apply time filter
    let filtered = allPoints;
    const filterConfig = TIME_FILTERS.find((f) => f.key === timeFilter);
    if (filterConfig?.months) {
      const cutoff = getMonthsAgo(filterConfig.months);
      filtered = allPoints.filter((p) => {
        if (!p.date) return true;
        return new Date(p.date) >= cutoff;
      });
      if (filtered.length === 0) filtered = allPoints.slice(-2);
    }

    // Projection à 6 mois. Elle était strictement linéaire
    // (patrimoineNet + épargne × mois), donc à rendement nul : elle ignorait à
    // la fois le taux des livrets et celui de la poche bourse, alors que
    // l'application connaît les deux. On capitalise désormais au taux moyen
    // pondéré du patrimoine réel.
    const projectionMonths = 6;
    const projectionPoints = [];
    const now = new Date();
    for (let i = 1; i <= projectionMonths; i++) {
      const futureDate = new Date(now);
      futureDate.setMonth(futureDate.getMonth() + i);
      const label = futureDate.toLocaleDateString("fr-FR", { month: "short" });
      projectionPoints.push({
        label,
        projection: Math.round(projectMonthly(patrimoineNet, tauxAnnuelPct, epargneMensuelle, i)),
        date: futureDate.toISOString().slice(0, 10),
      });
    }

    // En euros d'aujourd'hui : chaque point est ramené au pouvoir d'achat du
    // jour au taux d'inflation officiel — une hypothèse simple, annoncée
    // dans la légende. Les projections futures sont ramenées dans l'autre sens.
    if (eurosConstants) {
      filtered = filtered.map((p) => ({ ...p, value: Math.round(enEurosConstants(p.value, p.date)) }));
      projectionPoints.forEach((p) => {
        p.projection = Math.round(enEurosConstants(p.projection, p.date));
      });
    }

    // Merge: last real point ties into first projection
    const histData = filtered.map((p) => ({ ...p, projection: undefined }));
    // Connect real line to first projection point
    if (histData.length > 0) {
      histData[histData.length - 1].projection = Math.round(patrimoineNet);
    }

    // Clé d'abscisse UNIQUE par point. Les libellés du relevé quotidien
    // (« 5 mars ») n'ont pas d'année : sur la vue ALL, deux points finissent
    // par porter le même, et recharts ne sait alors plus sur lequel poser un
    // repère — une pastille d'achat de cette année atterrissait sur le
    // relevé de l'an dernier. L'axe affiche toujours le libellé.
    return [...histData, ...projectionPoints].map((p, i) => ({ ...p, cle: `p${i}` }));
  }, [historyPast, patrimoineNet, epargneMensuelle, timeFilter, tauxAnnuelPct, eurosConstants]);

  const libelleParCle = useMemo(
    () => Object.fromEntries(chartData.map((p) => [p.cle, p.label])),
    [chartData]
  );
  const cleAujourdhui = chartData.find((p) => p.label === "Aujourd'hui")?.cle;

  /**
   * Achats, ventes, dividendes, versements et retraits posés sur la courbe.
   *
   * Ils viennent du journal de la poche bourse, mais se lisent ici sur le
   * patrimoine NET : c'est là qu'un versement se voit le mieux — la courbe
   * monte sans que le marché y soit pour rien. Le rattachement au dernier
   * relevé connu et l'exclusion des ajustements de solde sont dans
   * `marqueursOperations`.
   */
  const marqueurs = useMemo(
    () => marqueursOperations(bourse?.operations || [], chartData, "value"),
    [bourse?.operations, chartData]
  );
  const marqueursParCle = useMemo(
    () => Object.fromEntries(marqueurs.map((m) => [m.point.cle, m])),
    [marqueurs]
  );

  // Événements de vie posés sur la courbe — ce que les chiffres ne disent pas.
  const [annotations, setAnnotations] = usePersistentState("annotationsPatrimoine", []);
  const [annotationOuverte, setAnnotationOuverte] = useState(false);
  const [brouillonAnnotation, setBrouillonAnnotation] = useState({ date: todayIso(), texte: "" });
  const groupesAnnotations = useMemo(
    () => (eurosConstants ? [] : placerAnnotations(annotations, chartData, "value")),
    [annotations, chartData, eurosConstants]
  );
  const annotationsParCle = useMemo(
    () => Object.fromEntries(groupesAnnotations.map((g) => [g.point.cle, g])),
    [groupesAnnotations]
  );
  const ajouterAnnotation = (e) => {
    e.preventDefault();
    const a = creerAnnotation({ id: uid(), ...brouillonAnnotation });
    if (!a) return;
    setAnnotations((l) => [...(Array.isArray(l) ? l : []), a]);
    setBrouillonAnnotation({ date: todayIso(), texte: "" });
    setAnnotationOuverte(false);
  };

  const decoupage = useMemo(
    () =>
      vueCourbe === "poches"
        ? decouperParPoche(chartData, {
            bourseHistory,
            livrets,
            aDesPositions: (bourse?.positions || []).length > 0,
          })
        : null,
    [vueCourbe, chartData, bourseHistory, livrets, bourse?.positions]
  );
  const enPoches = vueCourbe === "poches" && decoupage != null;
  const pointRecord = useMemo(() => {
    const reels = chartData.filter((p) => Number.isFinite(p.value));
    if (reels.length < 7) return null;
    return reels.reduce((m, p) => (p.value > m.value ? p : m), reels[0]);
  }, [chartData]);
  const donneesCourbe = enPoches ? decoupage.points : chartData;

  // Les piles montrent chaque POCHE, compte courant compris : c'est l'argent
  // tel qu'il est rangé. L'anneau garde sa répartition par enveloppe fiscale.
  const pochesPiles = useMemo(() => {
    const dejaLa = allocationData.some((d) => d.name === ENVELOPE_META.Cash.label);
    return cash > 0 && !dejaLa
      ? [{ name: ENVELOPE_META.Cash.label, value: cash, color: ENVELOPE_META.Cash.color }, ...allocationData]
      : allocationData;
  }, [allocationData, cash]);
  const totalPiles = pochesPiles.reduce((s, d) => s + d.value, 0);

  /**
   * Objectifs à porter en jalons sur la courbe.
   *
   * Limités à trois, et aux plus proches de la situation actuelle : au-delà,
   * les traits se chevauchent et la courbe devient illisible — ce qui est
   * l'inverse du but.
   */
  const jalonsObjectifs = useMemo(
    () =>
      (objectifs || [])
        .filter((o) => Number.isFinite(o?.cible) && o.cible > 0)
        .map((o) => ({ id: o.id, libelle: o.libelle || "Objectif", cible: o.cible, atteint: patrimoineNet >= o.cible }))
        .sort((a, b) => Math.abs(a.cible - patrimoineNet) - Math.abs(b.cible - patrimoineNet))
        .slice(0, 3),
    [objectifs, patrimoineNet]
  );

  const joursAnnee = useMemo(() => {
    const jours = joursDeLAnnee(historyPast, new Date().getFullYear());
    return {
      jours,
      releves: jours.filter((j) => j.variation != null).length,
      // Repère de contexte : une semaine où le marché entier s'est agité
      // n'appelle pas la même conclusion qu'une baisse propre au portefeuille.
      agitees: semainesAgitees(bourseHistory),
    };
  }, [historyPast, bourseHistory]);

  const totalAlloc = allocationData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Répartition à gauche, cible à droite sur grand écran : côte à côte avec
          la courbe, cette carte deux fois plus haute l'étirait sur du vide. */}
      <Card accent={CARD_THEMES.emerald} className="lg:grid lg:grid-cols-2 lg:gap-x-10">
        <div>
        <div className="flex items-center justify-between gap-2">
          <CardLabel>Allocation d'actifs globale</CardLabel>
          {pilesPermises && allocationData.length > 0 && (
            <div role="group" aria-label="Affichage de l'allocation" className="flex rounded-lg border border-slate-800 overflow-hidden shrink-0 mb-2">
              {[
                { id: "piles", libelle: "Piles", icone: Coins },
                { id: "anneau", libelle: "Anneau", icone: PieIcon },
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={(enPiles ? "piles" : "anneau") === v.id}
                  onClick={() => setVueAllocation(v.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-micro transition-colors ${
                    (enPiles ? "piles" : "anneau") === v.id ? "bg-emerald-500/15 text-emerald-200" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <v.icone size={12} aria-hidden="true" />
                  {v.libelle}
                </button>
              ))}
            </div>
          )}
        </div>
        {allocationData.length === 0 ? (
          <EtatVide picto="liquidites" titre="Rien à répartir pour l'instant">
            Ajoute un livret ou une position : la répartition se dessine dès la première ligne.
          </EtatVide>
        ) : enPiles ? (
          <PilesAllocation poches={pochesPiles} total={totalPiles} />
        ) : (
          <>
            {/*
              Anneau plutôt que camembert, et total au centre.

              Le camembert obligeait à aller chercher le total ailleurs sur
              l'écran, alors que le creux de l'anneau est exactement la place
              où ce chiffre est attendu. Écrit à la main plutôt que tiré de
              recharts : c'est un arc de cercle, et cette carte est dans le
              bundle initial.
            */}
            <div className="flex justify-center py-2">
              <AnneauRepartition
                parts={allocationData.map((d) => ({ id: d.name, libelle: d.name, valeur: d.value, couleur: d.color }))}
                taille={168}
                epaisseur={20}
                libelle="Répartition du patrimoine par enveloppe"
                centre={
                  <>
                    <text
                      x="50%" y="46%" textAnchor="middle" dominantBaseline="central"
                      className="font-data ghost-blur"
                      style={{ fill: "rgb(var(--c-slate-50))", fontSize: 21 }}
                    >
                      {compact(totalAlloc)}
                    </text>
                    <text
                      x="50%" y="60%" textAnchor="middle" dominantBaseline="central"
                      style={{ fill: "rgb(var(--c-slate-500))", fontSize: 9.5 }}
                    >
                      {allocationData.length} enveloppes
                    </text>
                  </>
                }
              />
            </div>
            <div className="flex flex-col gap-1.5 mt-1">
              {allocationData.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-400">
                    <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                    {d.name}
                  </span>
                  {/* Le pourcentage était lisible alors que le montant était
                      flouté : combiné à l'échelle du graphique, il suffisait
                      à reconstituer les valeurs masquées. */}
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Montant valeur={d.value} decimales={0} />
                    <span className="text-slate-500 font-data ghost-blur">
                      · {pctPlain(totalAlloc > 0 ? (d.value / totalAlloc) * 100 : 0, 0)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
        {allocationData.length > 0 && (
          <button type="button" onClick={ouvrirPartage} className="btn-flash mt-3 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
            <Share2 size={13} aria-hidden="true" /> Partager sans montant
          </button>
        )}
        {partage && (
          <Suspense fallback={null}>
            <PartageImage ouvert={partage.ouvert} onFermer={() => setPartage((p) => ({ ...p, ouvert: false }))} partage={partage.image} />
          </Suspense>
        )}
        {/*
          L'année jour par jour.

          `useDailySnapshot` pose un point de patrimoine net par jour, et
          personne ne les regardait autrement qu'en courbe. Cette grille
          répond à une question que la courbe ne sait pas poser — à quoi
          ressemble une année ? — et surtout elle rend visibles les JOURS
          SANS RELEVÉ, ceux où l'application n'a pas été ouverte. Une courbe
          les relie en silence et laisse croire à une continuité qui n'existe
          pas.
        */}
        {joursAnnee.releves >= 14 && (
          <div className="mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-slate-800">
            <Depliant className="!mt-0" titre={`${new Date().getFullYear()} jour par jour · ${joursAnnee.releves} relevés`}>
              <CalendrierAnnuel
                jours={joursAnnee.jours}
                semainesAgitees={joursAnnee.agitees}
                formatVariation={(n) => `${n > 0 ? "+" : ""}${eur(n, 0)}`}
              />
            </Depliant>
          </div>
        )}

        {/* Score de diversification globale */}
        {diversification.n > 1 && (
          <div className="mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs text-slate-500 uppercase tracking-wider">
                <PieIcon size={11} />
                Score de diversification
              </div>
              <span
                className={`font-data text-sm font-semibold ${
                  diversification.score >= 66 ? "text-emerald-400" : diversification.score >= 33 ? "text-amber-300" : "text-rose-400"
                }`}
              >
                {Math.round(diversification.score)} / 100
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  diversification.score >= 66 ? "bg-emerald-400" : diversification.score >= 33 ? "bg-amber-400" : "bg-rose-400"
                }`}
                style={{ width: `${diversification.score}%` }}
              />
            </div>
            <p className="text-micro text-slate-500 mt-1.5">
              {diversification.score >= 66
                ? "Bonne répartition entre tes classes d'actifs."
                : diversification.score >= 33
                ? "Concentration modérée — surveille le poids de ta plus grosse classe d'actifs."
                : "Patrimoine fortement concentré sur une seule classe d'actifs."}
            </p>
          </div>
        )}
        </div>
        <div className="lg:[&>:first-child]:mt-0 lg:[&>:first-child]:border-t-0 lg:[&>:first-child]:pt-0">
        <AllocationTarget
          target={allocationTarget}
          setTarget={saveAllocationTarget}
          livretsTotal={livretsTotal}
          bourseTotal={bourseTotal}
        />
        <Explication titre="Et un futur achat immobilier ?">
          <p>
            Le sous-onglet « Immobilier &amp; Crédit » de Simulation te permet de planifier un futur
            achat sans modifier cette répartition.
          </p>
        </Explication>
        </div>
      </Card>

      {/* History chart card */}
      <Card accent={CARD_THEMES.emerald}>
        <div className="mb-1 sm:flex sm:items-center sm:justify-between">
          <CardLabel>Évolution du patrimoine net</CardLabel>
          <div className="flex items-center gap-2 flex-wrap sm:justify-end">
            <div className="flex rounded-lg border border-slate-800 overflow-hidden" role="group" aria-label="Affichage de la courbe">
              {[
                ["total", "Total"],
                ["poches", "Par poche"],
              ].map(([cle, libelle]) => (
                <button
                  key={cle}
                  onClick={() => setVueCourbe(cle)}
                  aria-pressed={vueCourbe === cle}
                  className={`text-micro px-2 py-1 transition-colors ${
                    vueCourbe === cle ? "bg-emerald-500/15 text-emerald-300" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {libelle}
                </button>
              ))}
            </div>
            {vueCourbe === "total" && (
              <button
                type="button"
                onClick={() => setEurosConstants((v) => !v)}
                aria-pressed={eurosConstants}
                title="Corriger la courbe de l'inflation : chaque point en euros d'aujourd'hui"
                className={`text-micro px-2 py-1 rounded-lg border transition-colors ${
                  eurosConstants ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-slate-800 text-slate-500 hover:text-slate-300"
                }`}
              >
                € constants
              </button>
            )}
            <TimeFilterBar active={timeFilter} onChange={setTimeFilter} />
            <button
              type="button"
              onClick={() => setAnnotationOuverte((o) => !o)}
              aria-expanded={annotationOuverte}
              className="text-micro px-2 py-1 rounded-lg border border-slate-800 text-sky-300/90 hover:border-sky-400/40"
            >
              ◆ Annoter
            </button>
            <GhostButton theme="emerald" onClick={() => setShowAddHistory((s) => !s)}>Ajouter</GhostButton>
          </div>
        </div>

        {/* Legend for projection */}
        <div className="flex items-center gap-x-4 gap-y-1 mb-2 flex-wrap">
          {enPoches ? (
            [
              ["Bourse", COULEURS_POCHES.bourse],
              ...decoupage.poches.map((p) => [p.libelle, p.couleur]),
              ["Autres", COULEURS_POCHES.autres],
            ].map(([libelle, couleur]) => (
              <div key={libelle} className="flex items-center gap-1.5 text-micro text-slate-500">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: couleur }} />
                {libelle}
              </div>
            ))
          ) : (
            <div className="flex items-center gap-1.5 text-micro text-slate-500">
              <div className="w-6 h-0.5 bg-emerald-400 rounded" />
              Historique
            </div>
          )}
          {eurosConstants && vueCourbe === "total" && (
            <span className="text-micro text-emerald-300/80">
              En euros d'aujourd'hui · inflation {pctPlain(inflationOfficielle().tauxPct, 1)}/an ({inflationOfficielle().source})
            </span>
          )}
          <div className="flex items-center gap-1.5 text-micro text-slate-500">
            <div className="w-6 h-0.5 border-t-2 border-dashed border-emerald-400/50" />
            <span>
              Projection (<span className="ghost-blur">{eur(epargneMensuelle)}</span>/mois à{" "}
              {pctPlain(tauxAnnuelPct, 1)})
            </span>
          </div>
        </div>

        <div className="h-48 lg:h-64 mt-1">
          <Suspense fallback={null}>
            <GraphePatrimoine
              donneesCourbe={donneesCourbe}
              chartData={chartData}
              libelleParCle={libelleParCle}
              cleAujourdhui={cleAujourdhui}
              jalonsObjectifs={jalonsObjectifs}
              enPoches={enPoches}
              decoupage={decoupage}
              pointRecord={pointRecord}
              marqueurs={marqueurs}
              marqueursParCle={marqueursParCle}
              groupesAnnotations={groupesAnnotations}
              annotationsParCle={annotationsParCle}
            />
          </Suspense>
        </div>
        {vueCourbe === "poches" && !decoupage && (
          <p className="text-micro text-amber-300/90 mt-2">
            La bourse ne peut pas être isolée : il manque l&apos;historique du portefeuille. Actualise les cours de
            temps en temps pour qu&apos;il se construise.
          </p>
        )}
        {enPoches && (
          <p className="text-micro text-slate-500 mt-2">
            Bourse mesurée par l&apos;historique du portefeuille ; livrets tracés à partir de leur premier mouvement
            enregistré ; « Autres » regroupe le reste (livrets non suivis, compte courant, moins les dettes).
            {decoupage.residuNegatif && " Sur quelques relevés anciens, les poches mesurées dépassent le total : « Autres » y est ramené à zéro."}
          </p>
        )}
        {/* Légende limitée aux natures présentes sur la période : cinq
            pastilles dont trois sans objet encombreraient la carte. */}
        {marqueurs.length > 0 && (
          <div className="flex items-center gap-3 mt-2 flex-wrap text-micro text-slate-500">
            {Object.entries(NATURES_MARQUEUR)
              .filter(([nature]) => marqueurs.some((m) => m.natures.some((n) => n.nature === nature)))
              .map(([nature, { couleur, libelle }]) => (
                <span key={nature} className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: couleur }} />
                  {libelle}
                </span>
              ))}
          </div>
        )}

        {annotationOuverte && (
          <form onSubmit={ajouterAnnotation} className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-sky-400/20 bg-slate-950 p-3">
            <div>
              <label htmlFor="annotation-date" className="text-micro text-slate-500 block">Date</label>
              <input
                id="annotation-date"
                type="date"
                required
                value={brouillonAnnotation.date}
                onChange={(e) => setBrouillonAnnotation((b) => ({ ...b, date: e.target.value }))}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-sm font-data focus:outline-none focus:border-sky-400/60"
              />
            </div>
            <div className="flex-1 min-w-[12rem]">
              <label htmlFor="annotation-texte" className="text-micro text-slate-500 block">Ce qui s'est passé</label>
              <input
                id="annotation-texte"
                type="text"
                required
                maxLength={LONGUEUR_MAX}
                placeholder="Premier salaire, déménagement, aide des parents…"
                value={brouillonAnnotation.texte}
                onChange={(e) => setBrouillonAnnotation((b) => ({ ...b, texte: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-sky-400/60"
              />
            </div>
            <button type="submit" className="text-xs font-semibold bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-lg px-3 py-1.5">Annoter</button>
          </form>
        )}
        {Array.isArray(annotations) && annotations.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Annotations de la courbe">
            {[...annotations].sort((a, b) => ordre(a.date, b.date)).map((a) => (
              <li key={a.id} className="flex items-center gap-1 rounded-full border border-sky-400/25 bg-sky-500/5 pl-2.5 pr-1 py-0.5 text-micro text-sky-200">
                <span aria-hidden="true">◆</span>
                <span>{new Date(`${a.date}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })} — {a.texte}</span>
                <button
                  type="button"
                  onClick={() => setAnnotations((l) => l.filter((x) => x.id !== a.id))}
                  aria-label={`Retirer l'annotation « ${a.texte} »`}
                  className="ml-0.5 rounded-full px-1 text-sky-300/70 hover:text-sky-100"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <AddPanel
          open={showAddHistory}
          onClose={() => setShowAddHistory(false)}
          onSubmit={addHistoryPoint}
          fields={[
            { key: "label", label: "Libellé (ex: Juin)", type: "text", required: true },
            { key: "date", label: "Date (AAAA-MM-JJ)", type: "date", required: false },
            { key: "value", label: "Patrimoine net (€)", type: "number", step: "100", required: true },
          ]}
        />

        {/* Les valeurs détaillées de l'historique jour par jour ne sont plus
            affichées ici (données conservées en mémoire / stockage local,
            utilisées par le graphique et les calculs, simplement non listées). */}
      </Card>
    </div>
  );
}
