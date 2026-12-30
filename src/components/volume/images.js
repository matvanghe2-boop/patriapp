import places from "./rendus/places.json";

/**
 * Les images rendues dans Blender (scripts/blender/), par nom « objet-calque ».
 * Seules les adresses sont ici : chaque image n'est téléchargée qu'à l'affichage.
 * `no-inline` : une petite image reste un fichier, au lieu de gonfler le code.
 */
const ADRESSES = import.meta.glob("./rendus/*.webp", { query: "?url&no-inline", import: "default", eager: true });

export const adresse = (nom) => ADRESSES[`./rendus/${nom}.webp`];
export const PLACES = places;
