import { useMemo, useState } from "react";
import { ChevronDown, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer, ReferenceLine } from "recharts";
import { eur, pctPlain, prixEnDevise } from "../lib/finance";
import { resultatsParLigne, totalResultats } from "../lib/resultatLignes";
import { Card, CardLabel, EmptyState, PastilleEtat } from "./ui";
import AssetLogo from "./AssetLogo";

function formatDateShortFr(iso) {
  if (!iso) return "—";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const STATUT_BADGE = {
  en_position: { label: "En position", etat: "ok" },
  cloturee: { label: "Clôturée", etat: "neutre" },
  inconnu: { label: "Historique", etat: "attention" },
};

function PerformanceTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-data font-semibold text-slate-100 mb-1">{d.label}</p>
      <p className={`font-data font-bold ${d.rendementPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
        {pctPlain(d.rendementPct, 1)}
      </p>
      <p className="text-slate-500 mt-1 ghost-blur">Résultat net : {eur(d.netResult, 2)}</p>
    </div>
  );
}

export default function AssetStats({ bourse }) {
  // Mémoïsés : `x || []` crée un tableau neuf à chaque rendu, ce qui
  // invalidait les useMemo qui en dépendent — la mémoïsation ne servait à rien.
  const operations = useMemo(() => bourse?.operations || [], [bourse]);
  const positions = useMemo(() => bourse?.positions || [], [bourse]);

  const rows = useMemo(() => resultatsParLigne(operations, positions, bourse?.noms), [operations, positions, bourse?.noms]);

  const totals = useMemo(() => totalResultats(rows), [rows]);

  const [openKeys, setOpenKeys] = useState(() => new Set());
  const toggle = (key) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  if (rows.length === 0) {
    return (
      <EmptyState picto="operations" titre="Aucune opération">
        Les statistiques par actif apparaîtront ici dès qu'un ordre sera importé ou saisi manuellement.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Bandeau de synthèse globale */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-center">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="text-micro text-slate-500">Capital investi</p>
          <p className="font-data font-bold text-slate-100 ghost-blur">{eur(totals.investi, 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="text-micro text-slate-500">Frais cumulés</p>
          <p className="font-data font-bold text-slate-300 ghost-blur">{eur(totals.frais, 2)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="text-micro text-slate-500">PV réalisées</p>
          <p className={`font-data font-bold ghost-blur ${totals.realise >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{eur(totals.realise, 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="text-micro text-slate-500">PV latentes</p>
          <p className={`font-data font-bold ghost-blur ${totals.latent >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{eur(totals.latent, 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="text-micro text-slate-500">Dividendes</p>
          <p className="font-data font-bold text-cyan-300 ghost-blur">{eur(totals.dividendes, 0)}</p>
        </div>
      </div>

      {/* Diagramme de performance comparée */}
      {(() => {
        const chartData = rows.filter((r) => r.rendementPct != null).sort((a, b) => b.rendementPct - a.rendementPct);
        if (chartData.length === 0) return null;
        return (
          <Card>
            <CardLabel icon={BarChart3}>Performance comparée (rendement net)</CardLabel>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }} axisLine={{ stroke: "#334155" }} tickLine={false} />
                  <YAxis
                    tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => pctPlain(v, Number.isInteger(v) ? 0 : 1)}
                  />
                  <ReferenceLine y={0} stroke="rgb(var(--c-slate-700))" />
                  <Tooltip content={<PerformanceTooltip />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
                  <Bar dataKey="rendementPct" radius={[4, 4, 4, 4]} maxBarSize={38}>
                    {chartData.map((r) => (
                      <Cell key={r.key} fill={r.rendementPct >= 0 ? "#34d399" : "#f87171"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        );
      })()}

      {/* Fiches de vie par actif, dépliables */}
      <div className="flex flex-col gap-2">
        {rows.map((r) => {
          const badge = STATUT_BADGE[r.statut];
          const open = openKeys.has(r.key);
          const perfColor = r.rendementPct == null ? "text-slate-500" : r.rendementPct >= 0 ? "text-emerald-400" : "text-rose-400";

          return (
            <div key={r.key} className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
              <button
                onClick={() => toggle(r.key)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ChevronDown size={15} className={`shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
                  <AssetLogo ticker={r.label} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-data font-semibold text-slate-100 truncate">{r.label}</span>
                      <PastilleEtat etat={badge.etat} className="shrink-0">{badge.label}</PastilleEtat>
                    </div>
                    <p className="text-micro text-slate-500 mt-0.5">
                      {r.currentQty > 0 ? `${r.currentQty} titres en portefeuille` : `${r.nbOperations} ordre(s) historisé(s)`}
                    </p>
                  </div>
                </div>
                <div className={`font-data text-lg font-bold shrink-0 ${perfColor}`}>
                  {r.rendementPct != null ? pctPlain(r.rendementPct, 1) : "—"}
                </div>
              </button>

              {open && (
                <div className="border-t border-slate-800 px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <StatBlock label="Qté actuelle" value={r.currentQty || "—"} />
                  <StatBlock label="PRU" value={prixEnDevise(r.pru, r.devise)} sensitive />
                  <StatBlock label="Investi" value={eur(r.totalInvested, 0)} sensitive />
                  <StatBlock label="Frais cumulés" value={eur(r.feesTotal, 2)} muted sensitive />
                  <StatBlock
                    label="PV réalisée"
                    value={eur(r.realizedPV, 2)}
                    tone={r.realizedPV === 0 ? "neutral" : r.realizedPV > 0 ? "pos" : "neg"}
                    sensitive
                  />
                  <StatBlock
                    label="PV latente"
                    value={r.currentQty > 0 ? eur(r.latentPV, 2) : "—"}
                    tone={r.currentQty > 0 ? (r.latentPV >= 0 ? "pos" : "neg") : "neutral"}
                    sensitive
                  />
                  <StatBlock label="Dividendes" value={r.dividendsTotal > 0 ? eur(r.dividendsTotal, 2) : "—"} cyan sensitive />
                  <StatBlock label="Résultat net" value={eur(r.netResult, 2)} tone={r.netResult >= 0 ? "pos" : "neg"} bold sensitive />
                  <StatBlock label="Ordres" value={r.nbOperations} muted />
                  <StatBlock label="Période" value={r.firstDate ? `${formatDateShortFr(r.firstDate)} → ${formatDateShortFr(r.lastDate)}` : "—"} small />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatBlock({ label, value, tone = "default", muted, cyan, bold, small, sensitive }) {
  const toneCls =
    tone === "pos" ? "text-emerald-400" : tone === "neg" ? "text-rose-400" : tone === "neutral" ? "text-slate-500" : "text-slate-100";
  const colorCls = cyan ? "text-cyan-300" : muted ? "text-slate-400" : toneCls;
  return (
    <div>
      <p className="text-micro uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`font-data ${small ? "text-micro" : "text-sm"} ${bold ? "font-semibold" : ""} ${colorCls} ${sensitive ? "ghost-blur" : ""}`}>{value}</p>
    </div>
  );
}
