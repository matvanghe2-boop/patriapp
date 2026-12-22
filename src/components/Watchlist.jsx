import { useState, useEffect, useRef, useMemo, useId } from "react";
import { Star, RefreshCw, Target, ArrowUpDown, ArrowUp, ArrowDown, Bell, BellRing, Check, X} from "lucide-react";
import { CarteRepliable, GhostButton, IconTrash, EmptyState, SkeletonTable } from "./ui";
import AssetLogo from "./AssetLogo";
import { useFlip } from "../lib/useFlip";
import { pct, uid, computeReturnMetrics, lireNombre, pctPlain, prixEnDevise } from "../lib/finance";
import { searchSecurity, fetchHistory, fetchQuotes } from "../lib/api";
import { usePersistentState } from "../lib/storage";
import { creerAlerte, SENS, libelleSens } from "../lib/alertes";
import { useToast } from "../lib/ToastContext";

function fmtPct(v) {
  if (v == null || Number.isNaN(v)) return "—";
  return pct(v);
}
function cellClass(v) {
  if (v == null) return "py-3 pr-3 font-data tabular-nums text-slate-500 text-xs";
  return `py-3 pr-3 font-data tabular-nums text-xs ${v >= 0 ? "text-emerald-400" : "text-rose-400"}`;
}

// ─── Sort config ──────────────────────────────────────────────────────────────
const SORT_OPTIONS = [
  { key: "none", label: "Ordre d'ajout" },
  { key: "name_asc", label: "Nom A→Z" },
  { key: "name_desc", label: "Nom Z→A" },
  { key: "price_desc", label: "Cours ↓" },
  { key: "price_asc", label: "Cours ↑" },
  { key: "gap_desc", label: "Écart ↓" },
  { key: "gap_asc", label: "Écart ↑" },
  { key: "ytd_desc", label: "YTD ↓" },
  { key: "ytd_asc", label: "YTD ↑" },
];

function SortButton({ sort, setSort }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const current = SORT_OPTIONS.find((o) => o.key === sort) || SORT_OPTIONS[0];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((s) => !s)}
        className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 border border-slate-700 hover:border-slate-500 rounded-lg px-3 py-1.5 transition-colors"
      >
        <ArrowUpDown size={13} />
        Trier : {current.label}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-20 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden min-w-[200px]">
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.key}
              onClick={() => { setSort(o.key); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-800 transition-colors ${sort === o.key ? "text-amber-300 bg-slate-800" : "text-slate-300"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Daily variation cell ─────────────────────────────────────────────────────
function DailyVariation({ ticker, dailyData }) {
  const d = dailyData?.[ticker];
  if (!d) {
    return <span className="text-slate-500 text-xs font-data">—</span>;
  }
  const { changeAbs, changePct, currency } = d;
  if (!Number.isFinite(changeAbs)) return <span className="text-slate-500 text-xs font-data">—</span>;
  const pos = changeAbs >= 0;
  return (
    <div className={`flex items-center gap-1 font-data tabular-nums text-xs ${pos ? "text-emerald-400" : "text-rose-400"}`}>
      {pos ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
      <span>
        {pos ? "+" : ""}{prixEnDevise(changeAbs, currency)}
        <span className="opacity-70 ml-1">({pos ? "+" : ""}{pctPlain(changePct, 2)})</span>
      </span>
    </div>
  );
}

/**
 * Watchlist : produits suivis en vue d'un achat (distincts du portefeuille).
 * Les pourcentages YTD / 1 mois / 6 mois / 1 an / 5 ans sont calculés à
 * partir des cours RÉELS et passés du titre lui-même (aucune simulation :
 * c'est l'historique constaté de cet instrument, pas une projection).
 */
/**
 * Création et suppression d'une alerte de seuil pour une ligne de watchlist.
 *
 * Le prix cible existait déjà, mais rien ne prévenait quand il était atteint :
 * il fallait ouvrir l'onglet pour le constater. L'alerte réutilise ce prix
 * cible comme valeur par défaut — c'est presque toujours le seuil voulu.
 */
function BoutonAlerte({ ligne, alerte, setAlertes }) {
  const [edition, setEdition] = useState(false);
  const [seuil, setSeuil] = useState(String(ligne.target_price || ""));
  const [sens, setSens] = useState(SENS.SOUS);

  if (!setAlertes) return null;

  const enregistrer = () => {
    const valeur = lireNombre(seuil);
    if (!Number.isFinite(valeur) || valeur <= 0) return;
    setAlertes((liste) => [
      ...liste.filter((a) => a.ticker !== ligne.ticker),
      creerAlerte({ id: uid(), ticker: ligne.ticker, nom: ligne.name || ligne.ticker, seuil: valeur, sens }),
    ]);
    setEdition(false);
  };

  const supprimer = () => setAlertes((liste) => liste.filter((a) => a.id !== alerte.id));

  if (alerte && !edition) {
    return (
      <span className="flex items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 text-micro rounded-full px-2 py-0.5 border ${
            alerte.acquittee
              ? "text-slate-500 border-slate-700 bg-slate-900/50"
              : "text-amber-300 border-amber-400/30 bg-amber-400/10"
          }`}
          title={alerte.acquittee ? "Acquittée — se réarmera si le cours repasse le seuil" : "Alerte active"}
        >
          <BellRing size={10} aria-hidden="true" />
          {libelleSens(alerte.sens)} {alerte.seuil}
        </span>
        <button
          onClick={supprimer}
          aria-label={`Supprimer l'alerte sur ${ligne.ticker}`}
          className="text-slate-500 hover:text-rose-400"
        >
          <X size={12} aria-hidden="true" />
        </button>
      </span>
    );
  }

  if (!edition) {
    return (
      <button
        onClick={() => { setSeuil(String(ligne.target_price || "")); setEdition(true); }}
        className="flex items-center gap-1 text-micro text-slate-500 hover:text-amber-300"
      >
        <Bell size={11} aria-hidden="true" /> Alerter
      </button>
    );
  }

  return (
    <span className="flex items-center gap-1">
      <select
        value={sens}
        onChange={(e) => setSens(e.target.value)}
        aria-label="Sens de l'alerte"
        className="bg-slate-950 border border-slate-700 rounded-lg px-1 py-1 text-micro focus:outline-none focus:border-amber-400/60"
      >
        <option value={SENS.SOUS}>≤</option>
        <option value={SENS.AU_DESSUS}>≥</option>
      </select>
      <input
        type="number"
        step="0.01"
        value={seuil}
        onChange={(e) => setSeuil(e.target.value)}
        aria-label="Seuil d'alerte"
        onKeyDown={(e) => { if (e.key === "Enter") enregistrer(); if (e.key === "Escape") setEdition(false); }}
        className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-micro font-data tabular-nums focus:outline-none focus:border-amber-400/60"
        autoFocus
      />
      <button onClick={enregistrer} className="text-emerald-400 hover:text-emerald-300" aria-label="Enregistrer l'alerte">
        <Check size={12} aria-hidden="true" />
      </button>
      <button onClick={() => setEdition(false)} className="text-slate-500 hover:text-slate-300" aria-label="Annuler">
        <X size={12} aria-hidden="true" />
      </button>
    </span>
  );
}

export default function Watchlist({ watchlist, setWatchlist, onOpenMarket, alertes = [], setAlertes, replie, onBasculer }) {
  const { showToast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [metricsBySymbol, setMetricsBySymbol] = useState({});
  
  // ─── Persistance du tri et des données de variation ──────────────────────
  const [sort, setSort] = usePersistentState("watchlistSort", "none");
  // Au changement de tri, les lignes glissent jusqu'à leur nouvelle place.
  const corpsListe = useRef(null);
  const capturerOrdre = useFlip(corpsListe, sort);
  const [dailyData, setDailyData] = usePersistentState("watchlistDailyData", {});
  
  const [refreshingQuotes, setRefreshingQuotes] = useState(false);

  const tickers = useMemo(() => [...new Set(watchlist.map((w) => w.ticker))], [watchlist]);

  // Récupère l'historique pour les performances (YTD, 1 mois, etc.)
  const refreshHistory = async () => {
    if (tickers.length === 0) return;
    setLoading(true);
    setError("");
    try {
      const histories = await fetchHistory(tickers, "5y");
      const map = {};
      histories.forEach((h) => {
        if (h.ok) map[h.symbol] = computeReturnMetrics(h.series);
      });
      setMetricsBySymbol(map);
      const failed = histories.filter((h) => !h.ok).length;
      setError(failed > 0 ? `${failed} ligne(s) sur ${histories.length} indisponible(s) pour le moment.` : "");
    } catch {
      setError("Actualisation impossible — vérifie ta connexion internet.");
    } finally {
      setLoading(false);
    }
  };

  // Récupère les cours actuels + variation journalière
  const refreshQuotes = async () => {
    if (tickers.length === 0) return;
    setRefreshingQuotes(true);
    try {
      const quotes = await fetchQuotes(tickers);
      const newDailyData = {};
      quotes.forEach((q) => {
        if (!q.ok || !q.price) return;
        // Le dernier cours connu est persisté (et non seulement la variation) :
        // c'est lui qui permet d'évaluer les alertes de seuil au niveau de
        // l'application, sans avoir à ouvrir l'onglet Watchlist.
        newDailyData[q.symbol] = {
          price: q.price,
          currency: q.currency || "EUR",
          priceAt: new Date().toISOString(),
          ...(q.previousClose
            ? {
                changeAbs: q.price - q.previousClose,
                changePct: ((q.price - q.previousClose) / q.previousClose) * 100,
              }
            : {}),
        };
      });
      setDailyData((prev) => ({ ...prev, ...newDailyData }));
    } catch {
      // Silencieux, on garde les données précédentes
    } finally {
      setRefreshingQuotes(false);
    }
  };

  const refreshAll = async () => {
    await refreshHistory();
    await refreshQuotes();
  };

  useEffect(() => {
    if (tickers.length > 0) {
      // Effet de CHARGEMENT : Rafraîchissement des cours suivis quand la liste
      // change.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      refreshAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.join(",")]);

  const addItem = (v) =>
    setWatchlist((w) => [...w, { id: uid(), ticker: v.ticker, name: v.name, type: v.type, target_price: v.target_price }]);
  // Annulable, comme les autres suppressions de l'app : une ligne de watchlist
  // porte un cours cible et parfois des alertes de seuil qu'il faudrait
  // reparamétrer entièrement.
  const removeItem = (id) => {
    const precedent = watchlist;
    const cible = watchlist.find((w) => w.id === id);
    setWatchlist((w) => w.filter((x) => x.id !== id));
    showToast({
      message: `${cible?.name || cible?.ticker || "Ligne"} retirée de la watchlist.`,
      onUndo: () => setWatchlist(precedent),
    });
  };
  const updateTarget = (id, value) => setWatchlist((w) => w.map((x) => (x.id === id ? { ...x, target_price: value } : x)));

  // ─── Sorted watchlist ──────────────────────────────────────────────────────
  const sortedWatchlist = useMemo(() => {
    const items = [...watchlist];
    const getPrice = (w) => metricsBySymbol[w.ticker]?.latestClose ?? 0;
    const getGap = (w) => {
      const current = metricsBySymbol[w.ticker]?.latestClose;
      if (current == null || !w.target_price || w.target_price <= 0) return null;
      return ((current - w.target_price) / w.target_price) * 100;
    };
    const getYtd = (w) => metricsBySymbol[w.ticker]?.ytd ?? null;

    switch (sort) {
      case "name_asc": return items.sort((a, b) => a.name.localeCompare(b.name));
      case "name_desc": return items.sort((a, b) => b.name.localeCompare(a.name));
      case "price_desc": return items.sort((a, b) => getPrice(b) - getPrice(a));
      case "price_asc": return items.sort((a, b) => getPrice(a) - getPrice(b));
      case "gap_desc": return items.sort((a, b) => (getGap(b) ?? -Infinity) - (getGap(a) ?? -Infinity));
      case "gap_asc": return items.sort((a, b) => (getGap(a) ?? Infinity) - (getGap(b) ?? Infinity));
      case "ytd_desc": return items.sort((a, b) => (getYtd(b) ?? -Infinity) - (getYtd(a) ?? -Infinity));
      case "ytd_asc": return items.sort((a, b) => (getYtd(a) ?? Infinity) - (getYtd(b) ?? Infinity));
      default: return items;
    }
  }, [watchlist, sort, metricsBySymbol]);

  // ─── Variation moyenne du jour ────────────────────────────────────────────
  // En pourcentage : additionner les écarts de cours de titres qu'on ne détient
  // pas donnait plus de poids au titre le plus cher, toutes devises mêlées.
  const variationMoyenne = useMemo(() => {
    const variations = watchlist.map((w) => dailyData[w.ticker]?.changePct).filter(Number.isFinite);
    return variations.length ? variations.reduce((s, v) => s + v, 0) / variations.length : null;
  }, [watchlist, dailyData]);

  const isLoading = loading || refreshingQuotes;
  const isInitialLoad = isLoading && Object.keys(metricsBySymbol).length === 0 && watchlist.length > 0;

  return (
    <CarteRepliable
      titre="Watchlist — produits à suivre"
      icon={Star}
      accent="border-fuchsia-500/40 bg-gradient-to-br from-fuchsia-950/40 via-slate-900 to-slate-900 hover:border-fuchsia-400/60"
      replie={replie}
      onBasculer={onBasculer}
      resume={`${watchlist.length} produit(s)`}
    >
      <div className="flex items-center justify-end mb-1 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <SortButton
            sort={sort}
            setSort={(v) => {
              capturerOrdre();
              setSort(v);
            }}
          />
          <button
            onClick={refreshAll}
            disabled={isLoading || tickers.length === 0}
            className="flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 hover:border-amber-400/50 rounded-lg px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            {isLoading ? "Actualisation..." : "Actualiser"}
          </button>
          <GhostButton theme="violet" onClick={() => setShowAdd((s) => !s)}>Suivre un produit</GhostButton>
        </div>
      </div>
      <p className="text-sm text-slate-500 mb-3">
        Des valeurs que tu envisages d'acheter — distinctes de ton portefeuille réel.
      </p>

      {variationMoyenne !== null && (
        <div className={`flex items-center gap-1 text-xs mb-3 font-data ${variationMoyenne >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
          {variationMoyenne >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
          Variation moyenne : {pct(variationMoyenne, 2)} aujourd'hui
        </div>
      )}

      {error && <p className="text-micro text-amber-300/80 mb-3">{error}</p>}

      {watchlist.length === 0 ? (
        <EmptyState picto="bourse" titre="Watchlist vide">Ajoute une valeur que tu envisages d'acheter pour suivre son cours et ses performances.</EmptyState>
      ) : isInitialLoad ? (
        <SkeletonTable rows={Math.min(watchlist.length, 5)} columns={7} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm table-cards table-donnees">
            <thead>
              <tr className="text-left text-micro uppercase tracking-wider text-slate-500 border-b border-slate-800">
                <th className="py-2 pr-3">Actif</th>
                <th className="py-2 pr-3">Cours actuel</th>
                <th className="py-2 pr-3">
                  <span className="flex items-center gap-1">
                    Var. J
                    <span className="text-[9px] text-slate-500 normal-case tracking-normal">(vs clôt. veille)</span>
                  </span>
                </th>
                <th className="py-2 pr-3">Objectif d'achat</th>
                <th className="py-2 pr-3">Alerte</th>
                <th className="py-2 pr-3">Écart</th>
                <th className="py-2 pr-3">YTD</th>
                <th className="py-2 pr-3">1 mois</th>
                <th className="py-2 pr-3">6 mois</th>
                <th className="py-2 pr-3">1 an</th>
                <th className="py-2 pr-3">5 ans</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody ref={corpsListe} className="divide-y divide-slate-800">
              {sortedWatchlist.map((w) => {
                const m = metricsBySymbol[w.ticker];
                const current = m?.latestClose;
                const hasTarget = w.target_price > 0;
                const gap = current != null && hasTarget ? ((current - w.target_price) / w.target_price) * 100 : null;
                const reached = gap != null && gap <= 0;
                return (
                  // Repli sur le ticker : une sauvegarde importee ou une entree ancienne
                  // peut ne pas porter d identifiant, et React perd alors le suivi des
                  // lignes — ce qui se voit a la saisie, un champ gardant la valeur
                  // d une autre ligne apres un tri.
                  <tr key={w.id || w.ticker} data-flip={w.id || w.ticker} className="group hover:bg-slate-800/30 transition-colors">
                    <td data-label="Actif" className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => onOpenMarket?.(w.ticker)}
                        disabled={!onOpenMarket}
                        data-apercu={w.ticker}
                        title={onOpenMarket ? "Voir la fiche complète dans l'onglet Marché" : undefined}
                        className="flex items-center gap-2 text-left disabled:cursor-default group/ticker"
                      >
                        <AssetLogo ticker={w.ticker} size="xs" />
                        <div>
                          <div className={`text-slate-200 font-medium ${onOpenMarket ? "group-hover/ticker:text-violet-300 transition-colors" : ""}`}>{w.ticker}</div>
                          <div className="text-micro text-slate-500">{w.name}</div>
                        </div>
                      </button>
                    </td>
                    <td data-label="Cours actuel" className="py-3 pr-3 font-data tabular-nums">{current != null ? prixEnDevise(current, dailyData[w.ticker]?.currency) : "—"}</td>
                    <td data-label="Variation du jour" className="py-3 pr-3">
                      <DailyVariation ticker={w.ticker} dailyData={dailyData} />
                    </td>
                    <td data-label="Objectif d'achat" className="py-3 pr-3">
                      <input
                        type="number"
                        step="0.01"
                        value={w.target_price}
                        onChange={(e) => updateTarget(w.id, lireNombre(e.target.value) ?? 0)}
                        placeholder="—"
                        className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-data tabular-nums focus:outline-none focus:border-amber-400/60"
                      />
                    </td>
                    <td data-label="Alerte" className="py-3 pr-3">
                      <BoutonAlerte
                        ligne={w}
                        alerte={alertes.find((a) => a.ticker === w.ticker)}
                        setAlertes={setAlertes}
                      />
                    </td>
                    <td data-label="Écart" className="py-3 pr-3">
                      {!hasTarget || gap == null ? (
                        <span className="text-xs text-slate-500">—</span>
                      ) : reached ? (
                        <span className="flex items-center gap-1 text-emerald-400 text-xs font-medium">
                          <Target size={12} /> Atteint
                        </span>
                      ) : (
                        <span className="font-data tabular-nums text-slate-400 text-xs">+{pctPlain(gap, 1)}</span>
                      )}
                    </td>
                    <td data-label="YTD" className={cellClass(m?.ytd)}>{fmtPct(m?.ytd)}</td>
                    <td data-label="1 mois" className={cellClass(m?.m1)}>{fmtPct(m?.m1)}</td>
                    <td data-label="6 mois" className={cellClass(m?.m6)}>{fmtPct(m?.m6)}</td>
                    <td data-label="1 an" className={cellClass(m?.y1)}>{fmtPct(m?.y1)}</td>
                    <td data-label="5 ans" className={cellClass(m?.y5)}>{fmtPct(m?.y5)}</td>
                    <td className="py-3 text-right">
                      <div className="revele-survol">
                        <IconTrash onClick={() => removeItem(w.id)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddWatchlistPanel open={showAdd} onClose={() => setShowAdd(false)} onSubmit={addItem} />

      <p className="text-micro text-slate-500 mt-4">
        YTD / 1 mois / 6 mois / 1 an / 5 ans sont calculés à partir des cours réels déjà constatés de chaque titre —
        aucune projection, uniquement de l'historique factuel. La variation journalière est calculée par rapport au
        cours de clôture de la veille.
      </p>
    </CarteRepliable>
  );
}

function AddWatchlistPanel({ open, onClose, onSubmit }) {
  // Chaque étiquette est reliée à son champ (voir C-05) : `useId` garantit
  // des identifiants uniques même si ce formulaire est monté deux fois.
  const idsChamps = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [targetPrice, setTargetPrice] = useState("");
  const [manual, setManual] = useState(false);
  const debounceRef = useRef(null);

  // Remise à zéro décidée pendant le rendu, comme dans AddPositionPanel : un
  // effet laissait réapparaître la saisie précédente à la réouverture.
  const [ouvertPrecedent, setOuvertPrecedent] = useState(open);
  if (open !== ouvertPrecedent) {
    setOuvertPrecedent(open);
    if (!open) {
      setQuery("");
      setResults([]);
      setSelected(null);
      setTargetPrice("");
      setManual(false);
      setError("");
    }
  }

  // Même correction que dans Marché et AddPositionPanel : le témoin de
  // chargement accompagne la requête réelle plutôt que chaque frappe.
  useEffect(() => {
    if (manual || selected) return undefined;
    clearTimeout(debounceRef.current);
    if (query.trim().length < 2) return undefined;
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        setResults(await searchSecurity(query.trim()));
      } catch {
        setError("Recherche indisponible pour le moment.");
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [query, manual, selected]);

  if (!open) return null;

  const ready = manual ? query.trim().length > 0 : !!selected;

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    if (manual) {
      onSubmit({ ticker: query.toUpperCase(), name: query, type: "Autre", target_price: lireNombre(targetPrice) ?? 0 });
    } else {
      onSubmit({ ticker: selected.symbol, name: selected.name, type: selected.type || "Autre", target_price: lireNombre(targetPrice) ?? 0 });
    }
    onClose();
  };

  return (
    <form onSubmit={submit} className="mt-3 p-4 rounded-xl border border-amber-400/20 bg-slate-950 space-y-3">
      {!manual ? (
        <>
          <label htmlFor={`${idsChamps}-ticker-isin-ou`} className="text-micro text-slate-500">Ticker, ISIN ou nom du produit</label>
          <input id={`${idsChamps}-ticker-isin-ou`}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
            placeholder="Ex : MC, FR0000121014, LVMH..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400/60 focus-visible:ring-2 focus-visible:ring-amber-400/30"
          />
          {loading && <p className="text-xs text-slate-500">Recherche en cours…</p>}
          {error && <p className="text-xs text-amber-400/90">{error}</p>}

          {/* Visibilité DÉRIVÉE de la requête : la liste n'est plus vidée par
              un effet, donc elle ne peut plus rester affichée alors que la
              saisie ne lui correspond plus. */}
          {!selected && query.trim().length >= 2 && results.length > 0 && (
            <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 max-h-44 overflow-y-auto">
              {results.map((r) => (
                <button
                  type="button"
                  key={r.symbol}
                  onClick={() => setSelected(r)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-sm focus-visible:outline-none focus-visible:bg-slate-800"
                >
                  <span className="text-slate-100 font-medium">{r.symbol}</span>
                  <span className="text-slate-500">
                    {" "}
                    — {r.name} {r.exchange ? `(${r.exchange})` : ""}
                  </span>
                </button>
              ))}
            </div>
          )}

          {selected && (
            <div className="flex items-center justify-between rounded-lg bg-slate-900 border border-slate-800 px-3 py-2">
              <div className="text-sm text-slate-100 font-medium">
                {selected.symbol} — {selected.name}
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-xs text-slate-500 hover:text-rose-400">
                Changer
              </button>
            </div>
          )}

          <button type="button" onClick={() => setManual(true)} className="text-micro text-slate-500 hover:text-slate-300 underline">
            Le produit n'est pas trouvé ? Saisie manuelle
          </button>
        </>
      ) : (
        <>
          <label htmlFor={`${idsChamps}-nom-ticker-saisie`} className="text-micro text-slate-500">Nom / ticker (saisie libre)</label>
          <input id={`${idsChamps}-nom-ticker-saisie`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400/60"
            placeholder="Ex : LVMH"
          />
          <button type="button" onClick={() => setManual(false)} className="text-micro text-slate-500 hover:text-slate-300 underline">
            Revenir à la recherche
          </button>
        </>
      )}

      {ready && (
        <div>
          <label htmlFor={`${idsChamps}-objectif-de-prix`} className="text-micro text-slate-500">Objectif de prix d'achat (€, optionnel)</label>
          <input id={`${idsChamps}-objectif-de-prix`}
            type="number"
            step="0.01"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="Laisse vide si tu n'as pas encore d'objectif précis"
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-sm font-data focus:outline-none focus:border-amber-400/60 mt-1"
          />
        </div>
      )}

      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onClose} className="text-xs text-slate-500 hover:text-slate-300 px-3 py-1.5">
          Annuler
        </button>
        <button
          type="submit"
          disabled={!ready}
          className="text-xs font-semibold bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 rounded-lg px-4 py-1.5"
        >
          Ajouter à la watchlist
        </button>
      </div>
    </form>
  );
}
