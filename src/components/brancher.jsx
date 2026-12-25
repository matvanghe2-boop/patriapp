import { memo } from "react";

const rien = () => undefined;

/**
 * Un onglet et la part du patrimoine qu'il lit.
 *
 * App suit tout le patrimoine et versait ce tout dans la page ouverte : un
 * cours reçu redessinait l'écran des livrets. L'onglet branché ne reçoit rien
 * d'App (d'où `memo`) et lit lui-même sa part ; il ne se redessine que
 * lorsqu'elle change.
 *
 * @param {React.ComponentType} Page  L'écran, qui reçoit sa part en props.
 * @param {() => object} [useLecture] Le hook qui la lit ; absent, l'écran lit lui-même le Contexte.
 */
export function brancher(Page, useLecture = rien) {
  return memo(function OngletBranche() {
    return <Page {...useLecture()} />;
  });
}
