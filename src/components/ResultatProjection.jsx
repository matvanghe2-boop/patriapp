import { useId, useState } from "react";
import { Card, CARD_THEMES } from "./ui";
import Volume from "./volume/Volume";
import Chiffre from "./volume/Chiffre";
import { eur, pct, pctPlain } from "../lib/finance";

const ans = (n) => `${n} an${n > 1 ? "s" : ""}`;

/**
 * Résultat de la projection, en sablier : le sable bleu est ce que tu verses,
 * le sable doré ce que les intérêts ajoutent.
 *
 * Il réunit les trois cartes « Valeur finale », « Total versé » et « Intérêts
 * générés ». Le curseur remonte les années ; il revient au bout dès que la
 * durée de la projection change, pour que « valeur finale » le reste.
 *
 * `serie` : [{ total, versed }] par année, l'année 0 étant aujourd'hui.
 * `inflation` : taux en %, ou null quand la correction est désactivée.
 */
export default function ResultatProjection({ serie, inflation = null }) {
  const id = useId();
  const fin = serie.length - 1;
  const [choix, setChoix] = useState(null);
  const annee = choix?.fin === fin ? choix.annee : fin;
  const { total, versed } = serie[annee];
  const interets = total - versed;
  const gain = interets >= 0;

  return (
    <section aria-label="Résultat de la projection">
      <Card accent={CARD_THEMES.amber}>
        <div className="volume-duo volume-duo-sablier">
          <Volume
            scene="sablier"
            donnees={{ serie, annee }}
            libelle={`Sablier : le sable bleu est l'argent versé, le sable doré les intérêts, après ${ans(annee)}`}
          />
          <div className="volume-chiffres">
            <Chiffre couleur="rgb(var(--c-slate-200))">
              <div className="text-xs text-slate-400">
                {annee === fin ? "Valeur finale (patrimoine)" : `Valeur dans ${ans(annee)}`}
              </div>
              <div data-testid="valeur-finale" className="font-display text-2xl text-slate-100 ghost-blur">
                {eur(total)}
              </div>
              {inflation != null && (
                <div className="text-xs text-slate-400 mt-1">
                  Pouvoir d'achat réel :{" "}
                  <span className="ghost-blur">
                    {eur(Math.round(total / Math.pow(1 + inflation / 100, annee)))}
                  </span>
                  <span className="text-micro text-slate-500 ml-1">(inflation {pctPlain(inflation, 1)})</span>
                </div>
              )}
            </Chiffre>
            <Chiffre couleur="#6d8cff">
              <div className="text-xs text-slate-400">Total versé</div>
              <div data-testid="total-verse" className="font-display text-xl text-slate-100 ghost-blur">
                {eur(versed)}
              </div>
            </Chiffre>
            <Chiffre couleur="#ffb52e">
              <div className="text-xs text-slate-400">Intérêts générés</div>
              <div
                data-testid="interets"
                className={`font-display text-xl ghost-blur ${gain ? "text-emerald-400" : "text-rose-400"}`}
              >
                {eur(interets)}
              </div>
              <div className={`text-xs mt-0.5 ${gain ? "text-emerald-400/80" : "text-rose-400/80"}`}>
                {pct(versed > 0 ? (interets / versed) * 100 : 0)} du capital versé
              </div>
            </Chiffre>
            <div className="volume-curseur">
              <label htmlFor={id} className="flex justify-between text-xs text-slate-400 mb-1.5">
                Remonter les années{" "}
                <span className="font-data tabular-nums text-sm text-amber-300">{ans(annee)}</span>
              </label>
              <input
                id={id}
                type="range"
                min={Math.min(1, fin)}
                max={fin}
                step={1}
                value={annee}
                onChange={(e) => setChoix({ fin, annee: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}
