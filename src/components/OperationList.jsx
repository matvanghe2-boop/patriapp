import { Trash2, Pencil } from "lucide-react";
import { eur } from "../lib/finance";
import { EmptyState } from "./ui";
import AssetLogo from "./AssetLogo";
import { useAuDefilement, LaSuite } from "./AuDefilement";
import { dateFr } from "../lib/formats";

function formatDateShortFr(iso) {
  if (!iso) return "";
  return dateFr(new Date(`${iso}T00:00:00`), { day: "2-digit", month: "2-digit", year: "numeric" });
}

/**
 * Tableau complet des opérations, trié par ordre chronologique inversé.
 * Un clic sur une ligne remonte l'opération au parent — utilisé pour la
 * passerelle Ordre ➔ Thèse (relire la note d'investissement initiale).
 */
export default function OperationList({ operations = [], onRowClick, onDelete, onEdit }) {
  const sorted = [...operations].sort((a, b) => (a.date < b.date ? 1 : -1));
  const [montres, suite] = useAuDefilement(sorted.length, 30);

  if (sorted.length === 0) {
    return (
      <EmptyState picto="operations" titre="Aucune opération enregistrée">
        Importe un avis d'opéré PDF ou déclare une opération manuellement pour démarrer l'historique.
      </EmptyState>
    );
  }

  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm min-w-[760px] table-cards table-donnees">
        <thead>
          <tr className="text-left text-micro uppercase tracking-wider text-slate-500 border-b border-slate-800">
            <th className="py-2 px-1">Date</th>
            <th className="py-2 px-1">Actif</th>
            <th className="py-2 px-1">Type</th>
            <th className="py-2 px-1">Quantité</th>
            <th className="py-2 px-1">Cours</th>
            <th className="py-2 px-1">Frais</th>
            <th className="py-2 px-1">Montant net</th>
            <th className="py-2 px-1">Plus-value réalisée</th>
            <th className="py-2 px-1"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {sorted.slice(0, montres).map((op) => (
            <tr
              key={op.id}
              onClick={() => onRowClick?.(op)}
              className="cursor-pointer hover:bg-slate-800/40 transition-colors"
              title="Voir la thèse liée à cet actif"
            >
              <td data-label="Date" className="py-2.5 px-1 font-data tabular-nums text-slate-400">{formatDateShortFr(op.date)}</td>
              <td data-label="Actif" className="py-2.5 px-1 font-data font-semibold text-slate-100">
                {op.asset ? (
                  <div className="flex items-center gap-2 w-fit" data-apercu={op.asset}>
                    <AssetLogo ticker={op.asset} size="xs" />
                    {op.asset}
                  </div>
                ) : (
                  // Versements et retraits ne portent sur aucun titre.
                  <span className="text-slate-500">—</span>
                )}
              </td>
              <td data-label="Type" className="py-2.5 px-1">
                <span
                  className={`text-micro font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${
                    op.type === "ACHAT"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : op.type === "DIVIDENDE"
                      ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                      : op.type === "VERSEMENT"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      : op.type === "RETRAIT"
                      ? "bg-slate-500/10 border-slate-500/30 text-slate-300"
                      : op.type === "AJUSTEMENT"
                      ? "bg-slate-600/10 border-slate-600/40 text-slate-400"
                      : op.type === "SPLIT"
                      ? "bg-violet-500/10 border-violet-500/30 text-violet-300"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  }`}
                >
                  {/* « AJUSTEMENT » tient mal dans la colonne et se lit comme
                      un mouvement d'argent : on l'abrège en « solde ». */}
                  {op.type === "AJUSTEMENT" ? "SOLDE" : op.type}
                </span>
              </td>
              {/* Un split n'a pas de quantité propre : il en a un RATIO, qu'on
                  affiche à sa place pour que la ligne reste lisible. */}
              <td data-label="Quantité" className="py-2.5 px-1 font-data tabular-nums text-slate-300">
                {op.type === "SPLIT" ? (
                  <span className="text-violet-300">×{op.ratio}</span>
                ) : (
                  op.quantity ?? <span className="text-slate-500">—</span>
                )}
              </td>
              <td data-label="Cours" className="py-2.5 px-1 font-data tabular-nums text-slate-300 ghost-blur">{op.price != null ? eur(op.price, 2) : <span className="text-slate-500">—</span>}</td>
              <td data-label="Frais" className="py-2.5 px-1 font-data tabular-nums text-slate-500 ghost-blur">{eur(op.fees, 2)}</td>
              <td data-label="Montant net" className="py-2.5 px-1 font-data tabular-nums text-slate-100 ghost-blur">{eur(op.montantNet, 2)}</td>
              <td data-label="Plus-value réalisée" className="py-2.5 px-1 font-data tabular-nums ghost-blur">
                {op.plusValueRealisee != null ? (
                  <span className={op.plusValueRealisee >= 0 ? "text-emerald-400" : "text-rose-400"}>
                    {eur(op.plusValueRealisee, 2)}
                  </span>
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </td>
              <td className="py-2.5 px-1">
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); onEdit?.(op); }}
                    className="text-slate-500 hover:text-cyan-300 transition-colors p-1"
                    title="Modifier cette opération"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete?.(op.id); }}
                    className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                    title="Supprimer cette opération"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <LaSuite suite={suite} libelle={(n) => `Voir les ${n} opérations plus anciennes`} className="mt-3 px-1" />
    </div>
  );
}
