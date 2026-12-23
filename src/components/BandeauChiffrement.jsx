import { LockKeyhole } from "lucide-react";
import { useEtatChiffrement } from "../lib/storage";

/** Bandeau affiché tant que cet appareil n'a pas la phrase secrète. */
export default function BandeauChiffrement({ onOuvrir }) {
  const etat = useEtatChiffrement();
  if (!etat.verrouille) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-100">
      <p className="flex items-start gap-2">
        <LockKeyhole size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        Tes données synchronisées sont chiffrées. Saisis ta phrase secrète pour les retrouver sur cet appareil — rien n'est
        synchronisé d'ici là.
      </p>
      <button
        type="button"
        onClick={onOuvrir}
        className="rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold px-3 py-1.5"
      >
        Déverrouiller
      </button>
    </div>
  );
}
