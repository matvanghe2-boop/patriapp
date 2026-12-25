import { useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { allerVers } from "../lib/useHashRoute";

/** Où regarder d'abord. L'adresse ouvre l'écran, la phrase dit quoi y faire. */
export const ETAPES_VISITE = [
  { onglet: "dashboard", sous: "", titre: "L'accueil", texte: "Le patrimoine net d'abord, puis ce qui demande ton attention. «\u00a0Mon patrimoine\u00a0» et «\u00a0À venir\u00a0» sont juste au-dessus." },
  { onglet: "bourse", sous: "portefeuille", titre: "La bourse", texte: "Chaque ligne avec son gain après impôt. Touche une ligne pour ouvrir sa fiche." },
  { onglet: "simulation", sous: "projection", titre: "La projection", texte: "Change l'épargne par mois ou le rendement : la courbe suit." },
  { onglet: "simulation", sous: "projet", titre: "Horizon, dans « Projet »", texte: "Décris un achat ou un projet : Horizon en mesure l'effet sur tes prochaines années." },
];

/**
 * La visite de la démo : quatre étapes, dans une carte posée en bas de
 * l'écran. Elle ne bloque rien, on peut toucher à tout pendant la visite.
 * N'existe que dans la démo : voir `enDemo`, App.jsx.
 */
export default function VisiteDemo({ onFermer }) {
  const [etape, setEtape] = useState(0);
  const { titre, texte } = ETAPES_VISITE[etape];
  const derniere = etape === ETAPES_VISITE.length - 1;
  const aller = (n) => {
    setEtape(n);
    allerVers(ETAPES_VISITE[n].onglet, ETAPES_VISITE[n].sous);
  };

  return (
    <section
      aria-label="Visite guidée"
      className="fixed left-3 right-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 z-40 rounded-2xl border border-sky-400/40 bg-slate-900 p-4 shadow-2xl md:left-auto md:right-6 md:w-96"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-micro text-sky-300">Visite, étape {etape + 1} sur {ETAPES_VISITE.length}</p>
          <h2 className="font-display text-base text-slate-50 mt-0.5">{titre}</h2>
          <p className="text-sm text-slate-300 mt-1">{texte}</p>
        </div>
        <button type="button" onClick={onFermer} aria-label="Fermer la visite" className="btn-flash -m-1 shrink-0 rounded-lg p-2 text-slate-400 hover:text-slate-100">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => aller(etape - 1)}
          disabled={etape === 0}
          className="btn-flash flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-slate-300 hover:text-slate-100 disabled:invisible"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Précédent
        </button>
        <button
          type="button"
          onClick={() => (derniere ? onFermer() : aller(etape + 1))}
          className="btn-flash flex items-center gap-1.5 rounded-lg bg-sky-300 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-200"
        >
          {derniere ? "Terminer" : <>Suivant <ArrowRight size={14} aria-hidden="true" /></>}
        </button>
      </div>
    </section>
  );
}
