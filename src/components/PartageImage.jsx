import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import Modal from "./Modal";
import { dessinerPartage, HAUTEUR, LARGEUR } from "../lib/imagePartage";
import { todayIso } from "../lib/finance";

const NOM = () => `patrium-repartition-${todayIso()}.png`;

function enregistrer(fichier) {
  const url = URL.createObjectURL(fichier);
  const a = document.createElement("a");
  a.href = url;
  a.download = fichier.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * L'image de la répartition, dessinée ici même, et de quoi l'envoyer.
 * Elle ne quitte l'appareil que par le geste de l'utilisateur : le menu de
 * partage du téléphone, ou un fichier enregistré.
 *
 * @param {object} props
 * @param {object|null} props.partage  Résultat de `preparerPartage` : déjà sans montant.
 */
export default function PartageImage({ ouvert, onFermer, partage }) {
  const toile = useRef(null);
  const [fichier, setFichier] = useState(null);

  useEffect(() => {
    const canvas = toile.current;
    if (!ouvert || !partage || !canvas) return undefined;
    let annule = false;
    const dessiner = () => {
      const ctx = canvas.getContext("2d");
      if (annule || !ctx) return;
      dessinerPartage(ctx, partage);
      canvas.toBlob((blob) => !annule && blob && setFichier(new File([blob], NOM(), { type: "image/png" })), "image/png");
    };
    // Une police pas encore reçue laisserait l'image dans celle du système.
    (document.fonts?.ready ?? Promise.resolve()).then(dessiner);
    return () => {
      annule = true;
    };
  }, [ouvert, partage]);

  const partageable = fichier != null && !!navigator.canShare?.({ files: [fichier] });
  const envoyer = () => navigator.share({ files: [fichier] }).catch(() => {}); // refermer le menu de partage n'est pas une erreur

  return (
    <Modal open={ouvert} onClose={onFermer} label="Partager sans montant" showClose>
      <div className="p-5 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        <div className="pr-8">
          <h2 className="font-display text-lg text-slate-50">Partager sans montant</h2>
          <p className="text-sm text-slate-400 mt-1">
            Des pourcentages et un indice qui part de 100. Aucun montant ni nom de compte, et rien n&apos;est envoyé : l&apos;image est faite sur ton appareil.
          </p>
        </div>
        {partage ? (
          <canvas
            ref={toile}
            width={LARGEUR}
            height={HAUTEUR}
            role="img"
            aria-label={`Répartition : ${partage.parts.map((p) => `${p.categorie} ${p.pct} %`).join(", ")}`}
            className="mx-auto h-auto max-h-[56vh] w-auto max-w-full rounded-xl border border-slate-800"
          />
        ) : (
          <p className="text-sm text-slate-300">Rien à partager pour l&apos;instant.</p>
        )}
        {partage && (
          <div className="grid gap-2 sm:flex">
            {partageable && (
              <button type="button" onClick={envoyer} className="btn-flash flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
                <Share2 size={15} aria-hidden="true" /> Partager
              </button>
            )}
            <button
              type="button"
              disabled={!fichier}
              onClick={() => enregistrer(fichier)}
              className="btn-flash flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-slate-500 disabled:opacity-50"
            >
              <Download size={15} aria-hidden="true" /> Enregistrer l&apos;image
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
