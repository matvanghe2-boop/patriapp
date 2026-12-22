import { pct } from "../../lib/finance";
import { tonSigne } from "./ChiffresCles";

const PERIODES = ["1M", "3M", "6M", "YTD", "1A", "MAX"];
/** Champ de `computeRollingPerformance` qui correspond à chaque période. */
export const CHAMP_PERIODE = { "1M": "m1", "3M": "m3", "6M": "m6", YTD: "ytd", "1A": "y1", MAX: "sinceOrigin" };

const libelle = (p, annee) => ({ "1M": "1 mois", "3M": "3 mois", "6M": "6 mois", YTD: annee, "1A": "1 an", MAX: "Tout" })[p];

/** « sur 1 mois », « en 2026 », « depuis le début » : la même période, dans une phrase. */
export const phrasePeriode = (p, annee) =>
  p === "MAX" ? "depuis le début" : p === "YTD" ? `en ${annee}` : `sur ${libelle(p)}`;

/**
 * Choix de la période, chacune avec sa performance.
 *
 * Remplace la carte « Performance glissante » : les six mêmes chiffres, sur les
 * boutons qui changent la courbe au lieu d'une carte à part.
 */
export default function ChoixPeriode({ periode, setPeriode, annee, performances }) {
  return (
    <div role="group" aria-label="Période du suivi" className="grid grid-cols-6 gap-0.5 rounded-xl border border-slate-800 bg-slate-950/60 p-0.5">
      {PERIODES.map((p) => {
        const v = performances?.[CHAMP_PERIODE[p]];
        return (
          <button
            key={p}
            type="button"
            onClick={() => setPeriode(p)}
            aria-pressed={periode === p}
            className={`btn-flash min-w-0 rounded-[0.6rem] border px-1 py-1.5 text-center text-micro font-medium ${
              periode === p ? "border-violet-500/40 bg-violet-500/20 text-violet-200" : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            {libelle(p, annee)}
            {performances && (
              <span className={`block font-data tabular-nums ${tonSigne(v)}`}>
                {v == null ? "—" : pct(v, Math.abs(v) < 10 ? 1 : 0)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
