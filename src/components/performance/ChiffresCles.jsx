import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";

export const tonSigne = (n) => (n == null ? "text-slate-500" : n >= 0 ? "text-emerald-400" : "text-rose-400");

/**
 * Deux ou trois chiffres, chacun expliqué au clic : en lignes sur téléphone, où
 * les libellés étaient coupés, en tuiles à partir de 640 px.
 *
 * Ils portaient chacun leur phrase d'explication sous le nombre : huit tuiles
 * de trois lignes, où l'on cherchait le chiffre. L'explication d'un seul à la
 * fois s'ouvre dessous.
 *
 * @param {{id: string, libelle: string, valeur: import("react").ReactNode, ton?: string, detail: import("react").ReactNode}[]} chiffres
 */
export default function ChiffresCles({ chiffres }) {
  const [ouvert, setOuvert] = useState(null);
  return (
    <div className={`grid gap-1.5 sm:gap-2 ${chiffres.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {chiffres.map((c) => (
        <Fragment key={c.id}>
          <button
            type="button"
            aria-expanded={ouvert === c.id}
            onClick={() => setOuvert((o) => (o === c.id ? null : c.id))}
            className={`btn-flash flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left sm:block ${
              ouvert === c.id ? "border-violet-500/50 bg-violet-500/10" : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
            }`}
          >
            <span className="flex items-center gap-1 text-xs text-slate-400 sm:justify-between">
              {c.libelle}
              <ChevronDown size={11} aria-hidden="true" className={`shrink-0 transition-transform ${ouvert === c.id ? "rotate-180" : ""}`} />
            </span>
            <span className={`block font-display text-lg leading-tight ${c.ton || "text-slate-100"}`}>{c.valeur}</span>
          </button>
          {/* Sous sa ligne sur téléphone, sous les trois tuiles sur ordinateur. */}
          {ouvert === c.id && <div className="px-1 pb-1 text-xs text-slate-400 sm:order-last sm:col-span-full">{c.detail}</div>}
        </Fragment>
      ))}
    </div>
  );
}
