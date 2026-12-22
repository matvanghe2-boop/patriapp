import { useState } from "react";
import { FileCheck2 } from "lucide-react";
import { eur, formatDateShort } from "../lib/finance";

const LIBELLES = { ACHAT: "Achat", VENTE: "Vente", DIVIDENDE: "Dividende", VERSEMENT: "Versement", RETRAIT: "Retrait", SPLIT: "Split" };

/** Ce que l'ordre pèse : « 10 × 100,00 € », ou le montant seul d'un dividende. */
function Montant({ order }) {
  const parTitres = Number(order.quantity) > 0 && Number(order.price) > 0;
  return (
    <span className="ghost-blur font-data tabular-nums text-slate-200">
      {parTitres ? `${order.quantity} × ${eur(order.price, 2)}` : eur(order.amount ?? 0, 2)}
      {Number(order.fees) > 0 && <span className="text-slate-500"> + {eur(order.fees, 2)} de frais</span>}
    </span>
  );
}

/**
 * Ce qu'un relevé PDF contient, AVANT de l'enregistrer.
 *
 * La lecture d'un PDF n'est pas sûre : une colonne mal lue écrivait un ordre
 * faux directement dans le journal, donc dans le PRU et la performance. Un
 * ordre déjà enregistré est décoché d'avance.
 *
 * @param {{cle: number, order: object, fichier: string, connu: boolean}[]} lignes  Du plus ancien au plus récent.
 */
export default function ApercuImport({ lignes, incomplets = 0, onValider, onAnnuler }) {
  const [choix, setChoix] = useState(() => new Set(lignes.filter((l) => !l.connu).map((l) => l.cle)));
  const basculer = (cle) =>
    setChoix((prev) => {
      const suivant = new Set(prev);
      if (!suivant.delete(cle)) suivant.add(cle);
      return suivant;
    });
  const n = choix.size;

  return (
    <section aria-label="Aperçu de l'import" className="mt-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
      <h3 className="flex items-center gap-2 text-sm font-medium text-slate-100">
        <FileCheck2 size={15} className="text-cyan-300" aria-hidden="true" /> Vérifie avant d&apos;enregistrer
      </h3>
      <p className="text-micro text-slate-400 mt-1">
        Rien n&apos;est encore enregistré. Décoche ce qui est faux ou en trop.
        {incomplets > 0 && ` ${incomplets} ligne(s) incomplète(s) te seront proposées ensuite, à compléter à la main.`}
      </p>
      <ul className="mt-2 max-h-72 overflow-y-auto flex flex-col">
        {lignes.map(({ cle, order, connu, fichier }) => (
          <li key={cle} className="border-b border-slate-800/60 last:border-0">
            <label className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5 text-xs text-slate-300 cursor-pointer" title={fichier}>
              <input type="checkbox" checked={choix.has(cle)} onChange={() => basculer(cle)} className="accent-cyan-400" />
              <span className="font-data tabular-nums text-slate-400">{formatDateShort(order.date)}</span>
              <span className="min-w-0 flex-1 truncate">
                {LIBELLES[order.type] ?? order.type} <span className="font-medium text-slate-100">{order.asset}</span>
                {connu && <span className="ml-2 text-amber-300">déjà enregistré</span>}
              </span>
              <Montant order={order} />
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 mt-3">
        <button
          type="button"
          disabled={n === 0}
          onClick={() => onValider(lignes.filter((l) => choix.has(l.cle)).map((l) => l.order))}
          className="btn-flash rounded-lg bg-cyan-300 hover:bg-cyan-200 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-40"
        >
          Enregistrer {n} ordre{n > 1 ? "s" : ""}
        </button>
        <button type="button" onClick={onAnnuler} className="btn-flash rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200">
          Annuler l&apos;import
        </button>
      </div>
    </section>
  );
}
