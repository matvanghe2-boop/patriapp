import { HardDrive, Download } from "lucide-react";
import { useEcrituresRefusees } from "../lib/storage";

/**
 * Le navigateur refuse d'enregistrer (mémoire pleine, navigation privée,
 * stockage bloqué) : ce qui est à l'écran n'existe plus qu'en mémoire et se
 * perdra au rechargement. À dire tout de suite, avec de quoi le sauver.
 */
export default function BandeauStockage({ onExporter }) {
  const refusees = useEcrituresRefusees();
  if (refusees === 0) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
    >
      <p className="flex items-start gap-2 flex-1 min-w-[14rem]">
        <HardDrive size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        Tes dernières modifications ne sont pas enregistrées sur cet appareil : la mémoire du navigateur est pleine ou
        bloquée. Exporte une sauvegarde avant de fermer ou de recharger la page.
      </p>
      <button
        type="button"
        onClick={onExporter}
        className="flex items-center gap-1.5 rounded-lg bg-rose-300 hover:bg-rose-200 text-slate-950 text-xs font-semibold px-3 py-1.5"
      >
        <Download size={13} aria-hidden="true" /> Exporter une sauvegarde
      </button>
    </div>
  );
}
