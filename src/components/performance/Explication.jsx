import { ChevronDown } from "lucide-react";

/** Contenu replié sous une ligne cliquable, avec la même flèche partout. */
export function Depliant({ titre, children, className = "" }) {
  return (
    <details className={`group mt-3 text-xs text-slate-400 ${className}`}>
      <summary className="btn-flash inline-flex cursor-pointer select-none list-none items-center gap-1 rounded hover:text-slate-200 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={12} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
        {titre}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/** Bouton « voir la suite » d'une liste, avec la même flèche. */
export function VoirPlus({ ouvert, onClick, children }) {
  return (
    <button type="button" aria-expanded={ouvert} onClick={onClick} className="btn-flash mt-2 flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200">
      <ChevronDown size={12} aria-hidden="true" className={`shrink-0 transition-transform ${ouvert ? "rotate-180" : ""}`} />
      {children}
    </button>
  );
}

/**
 * La méthode derrière un chiffre, repliée.
 *
 * Chaque carte finissait par trois ou quatre lignes de texte, lues une fois et
 * qui restaient ensuite entre deux graphiques à chaque visite.
 */
export default function Explication({ titre = "Comment c'est calculé", children }) {
  return (
    <Depliant titre={titre}>
      <div className="flex max-w-prose flex-col gap-1.5 text-micro">{children}</div>
    </Depliant>
  );
}
