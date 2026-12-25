import { pctPlain } from "../lib/finance";

/** « Prudent · Moyen · Le tien » : le taux est écrit sur chaque bouton. `choix` vaut null quand un autre taux est saisi. */
export default function ChoixTaux({ taux, choix, onChoisir, libelle }) {
  return (
    <div role="group" aria-label={libelle} className="flex flex-wrap gap-1.5 mt-2 text-xs">
      {taux.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={choix === t.id}
          onClick={() => onChoisir(t.id)}
          className={`btn-flash rounded-lg border px-2.5 py-1.5 ${
            choix === t.id ? "text-emerald-300 border-emerald-500/50 bg-emerald-500/10" : "text-slate-400 border-slate-700 hover:text-slate-200"
          }`}
        >
          {t.libelle} <span className="font-data tabular-nums">{pctPlain(t.taux, Number.isInteger(t.taux) ? 0 : 1)}</span>
        </button>
      ))}
    </div>
  );
}
