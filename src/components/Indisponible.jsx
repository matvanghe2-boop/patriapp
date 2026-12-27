import { RotateCcw } from "lucide-react";
import Modal from "./Modal";

/**
 * Ce qui s'affiche quand un code téléchargé à part n'arrive pas (réseau coupé).
 *
 * Seule la partie manquante le dit, avec de quoi réessayer : le reste de
 * l'écran, et ce qui y est saisi, ne bougent pas. Voir `differe`.
 */
function Reessayer({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-slate-100 border border-slate-700 rounded-lg px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40"
    >
      <RotateCcw size={14} aria-hidden="true" /> Réessayer
    </button>
  );
}

export function FenetreIndisponible({ ouvert, onFermer, reessayer }) {
  return (
    <Modal open={ouvert} onClose={onFermer} label="Fenêtre indisponible" showClose>
      <div className="p-6 flex flex-col items-center gap-3 text-center">
        <h2 className="font-display text-lg text-slate-50">Cette fenêtre n'a pas pu se charger</h2>
        <p className="text-sm text-slate-400">Vérifie ta connexion, puis réessaie. Si cela continue, recharge la page.</p>
        <Reessayer onClick={reessayer} />
      </div>
    </Modal>
  );
}

export function OngletIndisponible({ reessayer }) {
  return (
    <div role="alert" className="py-16 flex flex-col items-center gap-3 text-center">
      <h2 className="font-display text-lg text-slate-50">Cet onglet n'a pas pu se charger</h2>
      <p className="text-sm text-slate-400">Vérifie ta connexion, puis réessaie. Les autres onglets restent utilisables.</p>
      <Reessayer onClick={reessayer} />
    </div>
  );
}

export function GrapheIndisponible({ reessayer }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-2 text-center">
      <p className="text-sm text-slate-400">Le graphique n'a pas pu se charger.</p>
      <Reessayer onClick={reessayer} />
    </div>
  );
}
