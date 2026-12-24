/*!
 * Orbit — Écran de chargement (<orbit-splash>)
 * Version 2.0.0 — fichier fabriqué par `npm run modules` dans le dépôt Orbit :
 * ne pas le modifier ici, la prochaine synchronisation l'écraserait.
 *
 * Web Component autonome, sans dépendance, sans asset externe, sans appel réseau.
 * Compagnon de <orbit-header> : même mascotte, même échantillonnage de couleurs.
 *
 *   <script src="https://orbit-umber-sigma.vercel.app/orbit-splash.js"></script>
 *   <orbit-splash app-name="Atlas" theme="travel"></orbit-splash>
 *
 * À placer en PREMIER enfant de <body>, et le script SANS defer dans <head> :
 * le splash doit couvrir la page avant qu'elle ne peigne quoi que ce soit.
 *
 * Deux durées :
 *   complet — première visite du jour : mise en scène du thème, 3 s au moins ;
 *   court   — les visites suivantes du même jour : 0,8 s au moins.
 * Dans les deux cas l'écran attend que la page soit prête, et part aussitôt.
 * L'anneau suit ce chargement : il ne se referme qu'au moment de partir.
 * Un clic ou une touche ferme l'écran tout de suite.
 *
 * Attributs (tous optionnels) :
 *   app-name   — nom qui se révèle sous la mascotte        (défaut: "Orbit")
 *   theme      — space | music | finance | media | travel | video | study | gaming | esport |
 *                gift | shopping | force | coeur | agenda | default
 *   accent     — couleur d'accent CSS, écrase le thème ET la détection
 *   accent-var — variable CSS du site à utiliser comme accent, ex. "--gold"
 *   tagline    — texte sous le nom ; "" ou "none" pour le retirer (défaut: "Réseau Orbit")
 *   duration   — durée minimale de la version complète, en ms (défaut: 3000, min 3000)
 *   once       — session | always                          (défaut: "session")
 *                "session" = une fois par onglet : un rechargement ou un retour
 *                sur l'onglet ne rejoue rien.
 *   mode       — complet | court : impose la version au lieu de la déduire du jour
 *   season     — auto | noel | none : bonnet en décembre   (défaut: auto)
 *   appearance — auto | light | dark                       (défaut: auto)
 *   attend     — présent = la page n'est prête que quand le site appelle .ready()
 *   manual     — présent = ne part que quand le site appelle .finish()
 *                (dans les deux cas, un filet de sécurité ferme à 8 s)
 *
 * API, sur document.querySelector('orbit-splash') :
 *   .progress(0…1) — avancement réel des données, suivi par l'anneau
 *   .ready()       — les données sont là : part dès la durée minimale atteinte
 *   .finish()      — part tout de suite
 * Événement : 'orbit-splash-done' émis sur window à la fin de la sortie.
 */
(function () {
  'use strict';
  var VERSION = '2.0.0';
  function arrivee() {
    if (typeof window === 'undefined') return null; // lu hors d'un navigateur (tests)
    if (window.__orbitArrivee !== undefined) return window.__orbitArrivee;
    var m = /^#orbit=([0-9a-f]{6})(?:-([0-9a-f]{6}))?$/i.exec(location.hash);
    window.__orbitArrivee = m ? { de: '#' + m[1], a: '#' + (m[2] || m[1]) } : null;
    if (m) {
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { /* page locale */ }
    }
    return window.__orbitArrivee;
  }
  function penguinBody() {
    return [
      '<ellipse cx="32" cy="37" rx="20" ry="23" fill="var(--p-dark)"/>',
      '<ellipse cx="20" cy="40" rx="6"  ry="13" fill="var(--p-dark)" transform="rotate(12 20 40)"/>',
      '<ellipse cx="44" cy="40" rx="6"  ry="13" fill="var(--p-dark)" transform="rotate(-12 44 40)"/>',
      '<ellipse cx="32" cy="41" rx="13" ry="18" fill="var(--p-light)"/>',
      '<ellipse cx="25" cy="59" rx="6"  ry="3"  fill="var(--p-beak)"/>',
      '<ellipse cx="39" cy="59" rx="6"  ry="3"  fill="var(--p-beak)"/>',
      '<g class="yeux">',
      '<circle cx="26" cy="29" r="3.4" fill="#fff"/><circle cx="38" cy="29" r="3.4" fill="#fff"/>',
      '<circle cx="26.7" cy="29.5" r="1.7" fill="#111"/><circle cx="38.7" cy="29.5" r="1.7" fill="#111"/>',
      '</g>',
      '<path d="M32 33 L26.5 37.5 L37.5 37.5 Z" fill="var(--p-beak)"/>'
    ].join('');
  }
  var ESPORT =
      '<path d="M14.5 30 A17.5 17.5 0 0 1 49.5 30" fill="none" stroke="var(--p-accent)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<rect x="9.5" y="25.5" width="8" height="12" rx="3.5" fill="var(--p-accent)"/>' +
      '<rect x="46.5" y="25.5" width="8" height="12" rx="3.5" fill="var(--p-accent)"/>' +
      '<rect x="11.6" y="28" width="1.8" height="7" rx=".9" fill="#fff" opacity=".55"/>' +
      '<rect x="50.6" y="28" width="1.8" height="7" rx=".9" fill="#fff" opacity=".55"/>' +
      '<path d="M13.5 37 q.5 6 8.5 6.5" fill="none" stroke="var(--p-accent)" stroke-width="1.8" stroke-linecap="round"/>' +
      '<rect x="21.5" y="41.6" width="5" height="3.6" rx="1.8" fill="#111" opacity=".85"/>' +
      '<circle cx="25.6" cy="43.4" r=".9" fill="#4ADE80"/>' +
      '<path d="M47 39 q-4 4 0 9" stroke="var(--p-dark)" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M58 42.5 q3 0 2.6 3 q-.4 2.6 -3.4 2.6" fill="none" stroke="#F4A62A" stroke-width="1.5"/>' +
      '<path d="M47 41 h11 v2.5 q0 6.5 -5.5 7.5 q-5.5 -1 -5.5 -7.5 z" fill="#F4A62A"/>' +
      '<path d="M49 42.5 q0 4.5 2.2 6.2" stroke="#fff" stroke-width="1.2" fill="none" opacity=".55" stroke-linecap="round"/>' +
      '<rect x="51.6" y="50.5" width="1.8" height="3" fill="#F4A62A"/>' +
      '<rect x="48.5" y="53.3" width="8" height="2.6" rx="1" fill="#F4A62A"/>' +
      '<path d="M59 32.5 l.8 1.9 1.9 .8 -1.9 .8 -.8 1.9 -.8 -1.9 -1.9 -.8 1.9 -.8 z" fill="#FDE68A"/>';
  var GIFT =
      '<g class="tete">' +
      '<path d="M23.5 17.5 L35 3.4 L41 16 Q32 19.6 23.5 17.5 Z" fill="var(--p-accent)"/>' +
      '<path d="M35 3.4 L41 16 Q37.5 17.4 34 17.8 Z" fill="#000" opacity=".12"/>' +
      '<path d="M23.5 17.5 Q32 19.6 41 16 L41.6 17.6 Q32 21.4 23 19.2 Z" fill="#fff" opacity=".85"/>' +
      '<circle cx="30" cy="12.6" r="1.2" fill="#fff" opacity=".9"/>' +
      '<circle cx="36.2" cy="10.2" r="1.1" fill="#fff" opacity=".9"/>' +
      '<circle cx="34.2" cy="6.6" r=".9" fill="#fff" opacity=".9"/>' +
      '<circle cx="35" cy="3" r="2.4" fill="#FDE68A"/>' +
      '</g>' +
      '<rect x="46.5" y="44" width="12" height="10" rx="1.2" fill="var(--p-accent)"/>' +
      '<rect x="45.8" y="41.6" width="13.4" height="3.2" rx=".9" fill="var(--p-accent)"/>' +
      '<rect x="45.8" y="41.6" width="13.4" height="1.2" rx=".6" fill="#fff" opacity=".25"/>' +
      '<rect x="51.6" y="41.6" width="1.8" height="12.4" fill="#fff" opacity=".92"/>' +
      '<rect x="46.5" y="48" width="12" height="1.6" fill="#fff" opacity=".92"/>' +
      '<path d="M52.5 41.6 q-4.6 -4.4 -5 -1.2 q.4 2 5 1.2 z" fill="#fff"/>' +
      '<path d="M52.5 41.6 q4.6 -4.4 5 -1.2 q-.4 2 -5 1.2 z" fill="#fff"/>' +
      '<path d="M47 39 q-4 4 0 9" stroke="var(--p-dark)" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>' +
      '<rect x="9" y="19" width="3.4" height="1.6" rx=".6" fill="#F472B6" transform="rotate(-28 10.7 19.8)"/>' +
      '<circle cx="14.5" cy="11" r="1.4" fill="#34D399"/>' +
      '<rect x="51" y="9" width="3" height="1.5" rx=".6" fill="#60A5FA" transform="rotate(32 52.5 9.75)"/>' +
      '<circle cx="57" cy="24" r="1.2" fill="#FBBF24"/>';
  var SHOPPING =
      '<path d="M7.6 44 v-2.6 a3.6 3.6 0 0 1 7.2 0 V44" fill="none" stroke="var(--p-accent)" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path d="M4.2 43.6 h14 l1.3 12.2 q.1 1.4 -1.3 1.4 h-14 q-1.4 0 -1.3 -1.4 z" fill="#F8FAFC" stroke="var(--p-accent)" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M3.7 48.4 h15 l.4 4 h-15.8 z" fill="var(--p-accent)"/>' +
      '<path d="M17.5 38.5 q3.6 4 .4 8.4" stroke="var(--p-dark)" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M44.5 36.5 q4.5 -5.5 8.4 1.2" fill="none" stroke="var(--p-accent)" stroke-width="1.4" stroke-linecap="round"/>' +
      '<g transform="rotate(9 53 46)">' +
      '<path d="M50.2 34.6 q2.8 -2 5.6 0 l4 3.2 q1.2 1 1.2 2.4 v14.6 q0 2 -2 2 h-12 q-2 0 -2 -2 v-14.6 q0 -1.4 1.2 -2.4 z" fill="#FFD60A"/>' +
      '<circle cx="53" cy="38.2" r="1.6" fill="#111"/>' +
      '<path d="M57.3 45 a3.7 3.7 0 1 0 0 6.2 M49 47.1 h5.4 M49 49.2 h5.4" fill="none" stroke="#111" stroke-width="1.5" stroke-linecap="round"/>' +
      '</g>';
  var ACCESSORIES = {
    space:
      '<ellipse cx="32" cy="32" rx="22" ry="21" fill="var(--p-accent)" opacity=".16"/>' +
      '<ellipse cx="32" cy="32" rx="22" ry="21" fill="none" stroke="var(--p-accent)" stroke-width="2"/>' +
      '<path d="M14 22 A22 21 0 0 1 30 12" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7" stroke-linecap="round"/>' +
      '<ellipse cx="32" cy="34" rx="30" ry="9" fill="none" stroke="var(--p-accent)" stroke-width="1.6" opacity=".75" transform="rotate(-22 32 34)"/>' +
      '<circle cx="57" cy="24" r="2.4" fill="var(--p-accent)"/>',
    music:
      '<path d="M16 28 A16 16 0 0 1 48 28" fill="none" stroke="var(--p-accent)" stroke-width="3.4" stroke-linecap="round"/>' +
      '<rect x="10" y="26" width="8" height="13" rx="4" fill="var(--p-accent)"/>' +
      '<rect x="46" y="26" width="8" height="13" rx="4" fill="var(--p-accent)"/>' +
      '<path d="M52 10 L52 19" stroke="var(--p-accent)" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="50" cy="20" r="2.6" fill="var(--p-accent)"/>' +
      '<path d="M52 10 L58 8" stroke="var(--p-accent)" stroke-width="2" stroke-linecap="round"/>',
    finance:
      '<path d="M25 44 L32 38 L39 44 L36 58 L28 58 Z" fill="var(--p-accent)"/>' +
      '<path d="M32 36 L28 40 L32 43 L36 40 Z" fill="var(--p-accent)"/>' +
      '<rect x="20" y="25.5" width="10" height="7.5" rx="2" fill="none" stroke="#111" stroke-width="1.6" opacity=".85"/>' +
      '<rect x="34" y="25.5" width="10" height="7.5" rx="2" fill="none" stroke="#111" stroke-width="1.6" opacity=".85"/>' +
      '<path d="M30 29 h4" stroke="#111" stroke-width="1.6" opacity=".85"/>',
    media:
      '<path d="M14 24 h9 v7 h-9 z" fill="none"/>' +
      '<rect x="19.5" y="25" width="11" height="7.5" rx="1.5" fill="#EF4444" opacity=".85"/>' +
      '<rect x="33.5" y="25" width="11" height="7.5" rx="1.5" fill="#3B82F6" opacity=".85"/>' +
      '<path d="M30.5 28.5 h3" stroke="#111" stroke-width="1.6"/>' +
      '<path d="M44 44 L52 44 L50 60 L46 60 Z" fill="#fff"/>' +
      '<path d="M44 44 L52 44 L51 50 L45 50 Z" fill="var(--p-accent)"/>' +
      '<circle cx="45.5" cy="42" r="2.6" fill="#FDE68A"/><circle cx="50" cy="41" r="2.2" fill="#FEF3C7"/>' +
      '<circle cx="48" cy="44" r="2.4" fill="#FDE68A"/>',
    travel:
      '<g class="tete">' +
      '<path d="M12 22 q20 6 40 0 q-6 5 -20 5 q-14 0 -20 -5 z" fill="var(--p-accent)"/>' +
      '<path d="M21 22 q11 -14 22 0 z" fill="var(--p-accent)"/>' +
      '<path d="M20.5 21 q11.5 3 23 0" stroke="#7C2D12" stroke-width="2.2" fill="none" opacity=".65"/>' +
      '</g>' +
      '<path d="M24 40 L40 52" stroke="var(--p-accent)" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>' +
      '<circle cx="33" cy="46.5" r="2.6" fill="#7C2D12"/>',
    video:
      '<rect x="39" y="38" width="19" height="14" rx="4.5" fill="var(--p-accent)"/>' +
      '<path d="M45.5 41.8 L52.5 45 L45.5 48.2 Z" fill="#fff"/>' +
      '<path d="M44 40 q-4 4 0 9" stroke="var(--p-dark)" stroke-width="2.4" fill="none" ' +
        'stroke-linecap="round" opacity=".55"/>' +
      '<circle cx="11" cy="17" r="1.9" fill="var(--p-accent)"/>' +
      '<circle cx="18" cy="10" r="1.4" fill="var(--p-accent)" opacity=".75"/>' +
      '<circle cx="52" cy="13" r="1.6" fill="var(--p-accent)" opacity=".85"/>' +
      '<path d="M8 27 l3 -2" stroke="var(--p-accent)" stroke-width="1.8" ' +
        'stroke-linecap="round" opacity=".6"/>' +
      '<path d="M57 22 l-3 -2" stroke="var(--p-accent)" stroke-width="1.8" ' +
        'stroke-linecap="round" opacity=".6"/>',
    study:
      '<rect x="51" y="35.5" width="4" height="5.5" rx="1" fill="var(--p-accent)" opacity=".85"/>' +
      '<path d="M51 41 L47.5 53 q-1 2.6 1.7 2.6 h10.6 q2.7 0 1.7 -2.6 L55 41 Z" ' +
        'fill="#fff" opacity=".92" stroke="var(--p-accent)" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M48.6 49.5 h9.8 l1 3.5 q1 2.6 -1.7 2.6 h-10.6 q-2.7 0 -1.7 -2.6 Z" fill="var(--p-accent)"/>' +
      '<circle cx="51.5" cy="46.5" r="1.3" fill="var(--p-accent)" opacity=".7"/>' +
      '<circle cx="54.5" cy="43.5" r="1" fill="var(--p-accent)" opacity=".55"/>' +
      '<path d="M47 39 q-4 4 0 9" stroke="var(--p-dark)" stroke-width="2.4" fill="none" ' +
        'stroke-linecap="round" opacity=".55"/>' +
      '<g class="tete">' +
      '<path d="M23.5 17.5 q8.5 5.5 17 0 l0 4 q-8.5 5.5 -17 0 z" fill="var(--p-accent)" opacity=".75"/>' +
      '<path d="M32 9 L52 16.5 L32 24 L12 16.5 Z" fill="var(--p-accent)"/>' +
      '<path d="M32 9 L52 16.5 L32 16.5 Z" fill="#fff" opacity=".18"/>' +
      '<circle cx="32" cy="16.5" r="1.9" fill="#fff" opacity=".9"/>' +
      '<path d="M32 16.5 L49.5 18.2 L49.5 26" fill="none" stroke="#fff" stroke-width="1.5" ' +
        'opacity=".85" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M49.5 25.5 L49.5 30.5" stroke="var(--p-accent)" stroke-width="3.4" stroke-linecap="round"/>' +
      '</g>',
    gaming:
      '<path d="M19 42.5 q13 -3 26 0 q3.5 1 3.5 5.5 q0 7.5 -5.5 7.5 q-4 0 -6 -3.5 h-10 ' +
        'q-2 3.5 -6 3.5 q-5.5 0 -5.5 -7.5 q0 -4.5 3.5 -5.5 z" fill="var(--p-accent)"/>' +
      '<path d="M19 42.5 q13 -3 26 0 q2 .6 2.9 2.4 q-14 -2.6 -31.8 0 q.9 -1.8 2.9 -2.4 z" ' +
        'fill="#fff" opacity=".22"/>' +
      '<path d="M25 46.6 h2.4 v-2.4 h2.4 v2.4 h2.4 v2.4 h-2.4 v2.4 h-2.4 v-2.4 h-2.4 z" ' +
        'fill="#fff" opacity=".92"/>' +
      '<circle cx="38.6" cy="46.4" r="1.9" fill="#fff" opacity=".92"/>' +
      '<circle cx="42.2" cy="49.2" r="1.9" fill="#fff" opacity=".92"/>' +
      '<path d="M19.5 38 q-3 5 1.5 8" stroke="var(--p-dark)" stroke-width="2.4" fill="none" ' +
        'stroke-linecap="round" opacity=".55"/>' +
      '<path d="M44.5 38 q3 5 -1.5 8" stroke="var(--p-dark)" stroke-width="2.4" fill="none" ' +
        'stroke-linecap="round" opacity=".55"/>' +
      '<rect x="9" y="18" width="3.4" height="3.4" rx=".7" fill="var(--p-accent)"/>' +
      '<rect x="15" y="11" width="2.6" height="2.6" rx=".6" fill="var(--p-accent)" opacity=".7"/>' +
      '<rect x="50" y="14" width="3" height="3" rx=".7" fill="var(--p-accent)" opacity=".85"/>' +
      '<rect x="56" y="22" width="2.4" height="2.4" rx=".6" fill="var(--p-accent)" opacity=".6"/>',
    esport: ESPORT,
    gift: GIFT,
    shopping: SHOPPING,
    force:
      '<g class="tete">' +
      '<path d="M19.8 24.6 q12.2 -5.6 24.4 0 l0 -3.4 q-12.2 -5.6 -24.4 0 z" fill="var(--p-accent)"/>' +
      '</g>' +
      '<g class="tenu">' +
      '<rect x="5" y="43.4" width="54" height="3.6" rx="1.8" fill="var(--p-dark)"/>' +
      '<rect x="6.5" y="35" width="6" height="20.5" rx="2.4" fill="var(--p-accent)"/>' +
      '<rect x="13.5" y="38.5" width="4.2" height="13.5" rx="1.8" fill="var(--p-accent)" opacity=".72"/>' +
      '<rect x="51.5" y="35" width="6" height="20.5" rx="2.4" fill="var(--p-accent)"/>' +
      '<rect x="46.3" y="38.5" width="4.2" height="13.5" rx="1.8" fill="var(--p-accent)" opacity=".72"/>' +
      '</g>' +
      '<ellipse cx="19" cy="45.2" rx="3.4" ry="4.2" fill="var(--p-dark)"/>' +
      '<ellipse cx="45" cy="45.2" rx="3.4" ry="4.2" fill="var(--p-dark)"/>' +
      '<circle cx="49.5" cy="25.5" r="1.5" fill="var(--p-accent)" opacity=".55"/>',
    coeur:
      '<g transform="translate(0 2)"><path d="M32 53 C21.5 46 20.5 37.6 26.3 36.2 C29.3 35.5 31.2 37.4 32 39.2 ' +
        'C32.8 37.4 34.7 35.5 37.7 36.2 C43.5 37.6 42.5 46 32 53 Z" fill="var(--p-accent)"/>' +
      '<ellipse cx="27.6" cy="40" rx="2.6" ry="1.6" fill="#fff" opacity=".45" transform="rotate(-30 27.6 40)"/></g>' +
      '<ellipse cx="23.6" cy="44.5" rx="3.6" ry="6" fill="var(--p-dark)" transform="rotate(32 23.6 44.5)"/>' +
      '<ellipse cx="40.4" cy="44.5" rx="3.6" ry="6" fill="var(--p-dark)" transform="rotate(-32 40.4 44.5)"/>' +
      '<path d="M52 21.5 c-3.2 -2.3 -4.6 -4.4 -3.3 -5.8 c.9 -1 2.4 -.6 3.3 .6 ' +
        'c.9 -1.2 2.4 -1.6 3.3 -.6 c1.3 1.4 -.1 3.5 -3.3 5.8 z" fill="var(--p-accent)" opacity=".8"/>',
    agenda:
      '<g class="tete"><path d="M13.6 27.4 L20.4 13.2" stroke="#FBBF24" stroke-width="3.2"/>' +
        '<path d="M20.4 13.2 L21.5 10.9" stroke="#1F2937" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M13.6 27.4 L13 28.7" stroke="#FB7185" stroke-width="3.2"/></g>' +
      '<rect x="43" y="39.4" width="18" height="17.6" rx="2.4" fill="#fff" stroke="var(--p-accent)" stroke-width="1.4"/>' +
      '<path d="M43 45.4 v-3.6 q0 -2.4 2.4 -2.4 h13.2 q2.4 0 2.4 2.4 v3.6 z" fill="var(--p-accent)"/>' +
      '<path d="M47.8 37.6 v3.6 M56.2 37.6 v3.6" stroke="var(--p-dark)" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g fill="var(--p-accent)" opacity=".5"><circle cx="47.4" cy="49" r="1.1"/><circle cx="52" cy="49" r="1.1"/>' +
        '<circle cx="56.6" cy="49" r="1.1"/><circle cx="47.4" cy="53.4" r="1.1"/></g>' +
      '<path d="M50.2 53.2 l1.9 1.9 l4.4 -4.2" fill="none" stroke="#16A34A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M46 38.4 q-4 4.4 -.6 9.4" stroke="var(--p-dark)" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"/>',
    default:
      '<path d="M21 40 q11 6 22 0 l0 5 q-11 6 -22 0 z" fill="var(--p-accent)"/>' +
      '<path d="M41 44 l4 10 l-5 1.5 l-2.5 -9 z" fill="var(--p-accent)"/>'
  };
  var SMILE = '<path d="M28 37.5 L36 37.5 L32 41.4 Z" fill="#C2410C"/>';
  var RIEURS =
    '<circle cx="26" cy="29" r="3.6" fill="#fff"/><circle cx="38" cy="29" r="3.6" fill="#fff"/>' +
    '<path d="M23.4 30.4 q2.6 -3.6 5.2 0 M35.4 30.4 q2.6 -3.6 5.2 0" fill="none" stroke="#111" stroke-width="1.7" stroke-linecap="round"/>' +
    '<ellipse cx="20.6" cy="35" rx="2.7" ry="1.7" fill="#FB7185" opacity=".6"/>' +
    '<ellipse cx="43.4" cy="35" rx="2.7" ry="1.7" fill="#FB7185" opacity=".6"/>';
  var CONFETTIS =
    '<g class="cotillon"><rect x="6" y="9" width="3.4" height="1.8" rx=".6" fill="#F472B6" transform="rotate(-24 7.7 9.9)"/>' +
      '<circle cx="17" cy="5" r="1.5" fill="#34D399"/><rect x="54" y="7" width="3.2" height="1.8" rx=".6" fill="#60A5FA" transform="rotate(30 55.6 7.9)"/></g>' +
    '<g class="cotillon cotillon-2"><circle cx="48" cy="4.5" r="1.4" fill="#FBBF24"/>' +
      '<rect x="59" y="15" width="3" height="1.7" rx=".6" fill="#F472B6" transform="rotate(-18 60.5 15.8)"/><circle cx="4.6" cy="18" r="1.3" fill="#A78BFA"/></g>';
  var MOODS = {
    record:
      SMILE +
      '<path d="M18.6 27.4 L13.2 25.8 M45.4 27.4 L50.8 25.8" stroke="#0B1220" stroke-width="1.8" stroke-linecap="round"/>' +
      '<rect x="18.4" y="24.8" width="12.6" height="9.2" rx="3.4" fill="#0B1220"/>' +
      '<rect x="33" y="24.8" width="12.6" height="9.2" rx="3.4" fill="#0B1220"/>' +
      '<path d="M30.6 27.6 h2.8" stroke="#0B1220" stroke-width="2.2"/>' +
      '<path d="M21.4 27 l3.2 4.6 M36 27 l3.2 4.6" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".42"/>' +
      '<path class="glint" d="M44.5 21 l1.1 2.9 l2.9 1.1 l-2.9 1.1 l-1.1 2.9 l-1.1 -2.9 l-2.9 -1.1 l2.9 -1.1 z" fill="#fff"/>',
    hausse:
      SMILE +
      '<circle cx="26" cy="29" r="3.5" fill="#fff"/><circle cx="38" cy="29" r="3.5" fill="#fff"/>' +
      '<path d="M23.5 30.2 q2.5 -3.4 5 0 M35.5 30.2 q2.5 -3.4 5 0" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>' +
      '<ellipse cx="20.6" cy="35" rx="2.7" ry="1.7" fill="#FB7185" opacity=".6"/>' +
      '<ellipse cx="43.4" cy="35" rx="2.7" ry="1.7" fill="#FB7185" opacity=".6"/>',
    baisse:
      '<path d="M22.2 24.6 L27.6 22.6 M41.8 24.6 L36.4 22.6" stroke="#111" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g class="sweat">' +
        '<path d="M47 13.5 q3.4 4.9 0 7.8 q-3.4 -2.9 0 -7.8 z" fill="#38BDF8"/>' +
        '<path d="M46 17.6 q-.7 1.5 .2 2.5" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '</g>' +
      '<path class="sweat sweat-2" d="M15.5 19 q2.3 3.3 0 5.3 q-2.3 -2 0 -5.3 z" fill="#38BDF8" opacity=".85"/>',
    victoire:
      '<ellipse cx="11.5" cy="26" rx="5" ry="11.5" fill="var(--p-dark)" transform="rotate(-38 11.5 26)"/>' +
      '<ellipse cx="52.5" cy="26" rx="5" ry="11.5" fill="var(--p-dark)" transform="rotate(38 52.5 26)"/>' +
      SMILE + RIEURS + CONFETTIS,
    promo:
      SMILE +
      '<circle cx="26" cy="29" r="4" fill="#fff"/><circle cx="38" cy="29" r="4" fill="#fff"/>' +
      '<g class="glint-doux" fill="#F59E0B">' +
        '<path d="M26 25.2 l1.15 2.45 2.7 .35 -2 1.85 .5 2.65 -2.35 -1.3 -2.35 1.3 .5 -2.65 -2 -1.85 2.7 -.35 z"/>' +
        '<path d="M38 25.2 l1.15 2.45 2.7 .35 -2 1.85 .5 2.65 -2.35 -1.3 -2.35 1.3 .5 -2.65 -2 -1.85 2.7 -.35 z"/>' +
      '</g>',
    fete:
      '<path d="M23 17.6 L33.5 2.6 L41 16.6 Q32 20.4 23 17.6 Z" fill="var(--p-accent)"/>' +
      '<path d="M26.6 12.6 Q32 14.6 38.4 11.8 M30 7.6 Q33 8.8 36 7.4" stroke="#fff" stroke-width="1.6" fill="none" opacity=".85"/>' +
      '<circle cx="33.5" cy="2.8" r="2.5" fill="#FDE68A"/>' +
      SMILE + RIEURS + CONFETTIS
  };
  var BONNET =
    '<g class="bonnet">' +
      '<path d="M19 20 Q21.5 7 33 4.6 Q45 3 52 12.6 Q46.4 10.8 43 12.8 Q45.2 16 45 20 Q32 12.6 19 20 Z" fill="#DC2626"/>' +
      '<path d="M33 4.6 Q45 3 52 12.6 Q46.4 10.8 43 12.8 Q39 7.6 33 4.6 Z" fill="#7F1D1D" opacity=".35"/>' +
      '<path d="M18.6 21.4 Q32 13.4 45.4 21.4" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="52.4" cy="14" r="3.3" fill="#fff"/>' +
    '</g>';
  function saisonDu(date) { return date.getMonth() === 11 ? 'noel' : ''; }
  var SOMMEIL =
    '<g class="sommeil">' +
      '<path d="M22.8 29.4 q3.2 2.6 6.4 0 M34.8 29.4 q3.2 2.6 6.4 0" fill="none" stroke="#1F2937" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path class="zz" d="M47 14 h5 l-5 5.6 h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path class="zz zz-2" d="M55 5 h4 l-4 4.4 h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>';
  function mascotte(theme, options) {
    var o = options || {};
    var noel = o.saison === 'noel' && o.mood !== 'fete';
    var classes = 'mascot' + (noel ? ' noel' : '') + (o.mood === 'fete' ? ' coiffe' : '');
    return (
      '<svg class="' + classes + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
        penguinBody() +
        (ACCESSORIES[theme] || ACCESSORIES.default) +
        (noel ? (theme === 'space' ? '<g transform="translate(0 -7)">' + BONNET + '</g>' : BONNET) : '') +
        (MOODS[o.mood] ? '<g class="mood">' + MOODS[o.mood] + '</g>' : '') +
        SOMMEIL +
      '</svg>'
    );
  }
  var CSS_MASCOTTE = [
    '.noel .tete,.coiffe .tete{display:none}',
    '.sommeil{display:none}',
    '.dort .sommeil{display:inline}.dort .yeux,.dort .mood{display:none}',
    '.yeux{transform-box:fill-box;transform-origin:center;transition:transform .09s ease-in-out}',
    '.cligne .yeux{transform:scaleY(.08)}',
    '.zz{animation:zz 3.2s ease-in-out infinite}.zz-2{animation-delay:1.1s}',
    '@keyframes zz{0%{opacity:0;transform:translate(-2px,3px)}35%,70%{opacity:.85}100%{opacity:0;transform:translate(3px,-3px)}}',
    '.mood{transform-box:fill-box;transform-origin:center;',
      'animation:mood-pop .5s cubic-bezier(.34,1.56,.64,1)}',
    '@keyframes mood-pop{from{opacity:0;transform:scale(.55)}to{opacity:1;transform:none}}',
    '.sweat{animation:sweat 2.4s ease-in infinite}',
    '.sweat-2{animation-delay:1.1s}',
    '@keyframes sweat{0%{opacity:0;transform:translateY(-2.5px)}16%{opacity:1}',
      '68%{opacity:1;transform:translateY(3.5px)}100%{opacity:0;transform:translateY(6.5px)}}',
    '.glint{transform-box:fill-box;transform-origin:center;animation:glint 3s ease-in-out infinite}',
    '@keyframes glint{0%,62%,100%{opacity:0;transform:scale(.3) rotate(0)}',
      '78%{opacity:1;transform:scale(1) rotate(45deg)}}',
    '.glint-doux{animation:glint-doux 1.8s ease-in-out infinite}',
    '@keyframes glint-doux{0%,100%{opacity:1}50%{opacity:.55}}',
    '.cotillon{animation:cotillon 2.6s ease-in 3}.cotillon-2{animation-delay:.7s}',
    '@keyframes cotillon{0%{opacity:0;transform:translateY(-7px)}20%,70%{opacity:1}100%{opacity:0;transform:translateY(12px)}}'
  ].join('');
  function bloc(x, y, angle, classe, contenu) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + angle + ')"><g class="s ' + classe + '">' +
      contenu + '</g></g>';
  }
  function texte(contenu, taille, y, couleur) {
    return '<text text-anchor="middle" y="' + y + '" font-size="' + taille + '" font-weight="800" fill="' + couleur + '">' +
      contenu + '</text>';
  }
  function serie(n, faire) {
    var s = '';
    for (var i = 0; i < n; i++) s += faire(i);
    return s;
  }
  function deuxChiffres(n) { return (n < 10 ? '0' : '') + n; }
  var AVION = '<path d="M9 0 L-7 -6.5 L-4 0 L-7 6.5 Z" fill="var(--_accent)"/>';
  function planete(classe) {
    return '<g transform="rotate(-14)"><g class="planete ' + classe + '"><circle r="10" fill="var(--_accent)"/>' +
      '<ellipse rx="17" ry="4.6" fill="none" stroke="var(--_text)" stroke-width="2" opacity=".7" transform="rotate(18)"/></g></g>';
  }
  var SCENES = {
    'travel': {
      fond: '<path class="trait" pathLength="1" d="M-146 44 Q-70 -84 60 -52" stroke-width="1.6" opacity=".45"/>' +
        '<g class="avion">' + AVION + '</g>',
      devant: bloc(72, -44, -14, 'tampon',
        '<circle r="29" fill="none" stroke="var(--_accent)" stroke-width="3"/>' +
        '<circle r="23.5" fill="none" stroke="var(--_accent)" stroke-width="1.2" stroke-dasharray="3 2.4"/>' +
        '<g transform="translate(0 -11) rotate(-90) scale(.72)">' + AVION + '</g>' +
        '<g letter-spacing="1.2">' + texte('ORBIT', 9.5, 5, 'var(--_accent)') + '</g>' +
        texte('{DATE}', 7, 14.5, 'var(--_accent)')),
      css: '.avion{offset-path:path("M-146 44 Q-70 -84 60 -52");opacity:0;' +
          'animation:voler 1s .3s cubic-bezier(.45,.05,.55,.95) forwards}' +
        '@keyframes voler{0%{offset-distance:0%;opacity:0}15%,80%{opacity:1}100%{offset-distance:100%;opacity:0}}' +
        '.trait{animation-duration:1s}' +
        '.tampon{opacity:0;animation:tamponner .3s 1.35s cubic-bezier(.6,0,.9,.4) forwards}' +
        '@keyframes tamponner{from{opacity:0;transform:scale(2.6)}to{opacity:.92;transform:scale(1)}}' +
        '.orb{animation:choc .28s 1.64s linear}'
    },
    'force': {
      devant: '<g class="s barre">' +
        '<rect x="-96" y="-2" width="192" height="4" rx="2" fill="var(--_text)" opacity=".75"/>' +
        serie(2, function (i) {
          var c = i ? 1 : -1;
          var disque = function (x, l, h, o) {
            return '<rect x="' + (c * x - l / 2) + '" y="' + (-h / 2) + '" width="' + l + '" height="' + h +
              '" rx="3.4" fill="var(--_accent)" opacity="' + o + '"/>';
          };
          return '<g class="disques ' + (i ? 'droite' : 'gauche') + '">' + disque(66, 11, 58, 1) +
            disque(77, 9, 44, 0.78) + disque(86, 6, 28, 0.6) + '</g>';
        }) + '</g>',
      css: '.tenu{display:none}.barre{animation:epaule 1.5s .95s cubic-bezier(.3,0,.2,1) both}' +
        '@keyframes epaule{0%,12%{transform:translateY(46px)}38%,52%{transform:translateY(8px)}' +
          '78%{transform:translateY(-62px)}86%{transform:translateY(-57px)}100%{transform:translateY(-59px)}}' +
        '.disques{opacity:0;animation:enfiler .38s .5s cubic-bezier(.22,1,.36,1) forwards}' +
        '.gauche{--d:-70px}.droite{--d:70px;animation-delay:.66s}' +
        '@keyframes enfiler{from{opacity:0;transform:translateX(var(--d))}to{opacity:1;transform:none}}'
    },
    'shopping': {
      devant: '<g transform="translate(84 -46)"><g class="pendule">' +
        '<path d="M0 -26 V-6" stroke="var(--_text)" stroke-width="1.4" opacity=".5"/>' +
        serie(2, function (i) {
          return '<g class="face ' + (i ? 'verso' : 'recto') + '">' +
            '<path d="M-10 -8 Q0 -15 10 -8 L23 3 Q26 6 26 10 V44 Q26 50 20 50 H-20 Q-26 50 -26 44 V10 Q-26 6 -23 3 Z" fill="' +
              (i ? '#E11D48' : '#FFD60A') + '"/>' +
            '<circle cy="-1" r="3.4" fill="var(--_bg)"/>' +
            (i ? texte('−40 %', 15, 32, '#fff')
               : texte('99 €', 15.5, 32, '#14181b') + '<path class="barrer" pathLength="1" d="M-19 30 L19 22" stroke="#E11D48" stroke-width="2.6"/>') +
            '</g>';
        }) + '</g></g>',
      css: '.pendule{transform-origin:0 -26px;animation:pendre 2.4s .5s ease-in-out both}' +
        '@keyframes pendre{0%{opacity:0;transform:rotate(-26deg)}18%{opacity:1;transform:rotate(13deg)}' +
          '36%{transform:rotate(-7deg)}56%{transform:rotate(4deg)}100%{opacity:1;transform:rotate(0)}}' +
        '.barrer{fill:none;stroke-dasharray:1;stroke-dashoffset:1;animation:tracer .22s 1.05s linear forwards}' +
        '.recto{animation:tourner .2s 1.42s ease-in forwards}' +
        '.verso{transform:scaleX(0);animation:retourner .26s 1.62s cubic-bezier(.34,1.56,.64,1) forwards}' +
        '@keyframes tourner{to{transform:scaleX(0)}}@keyframes retourner{to{transform:scaleX(1)}}'
    },
    'finance': {
      fond: serie(8, function (i) {
        var h = [22, 34, 28, 46, 42, 60, 72, 92][i];
        return '<rect class="s pousse" x="' + (-140 + i * 36) + '" y="' + (64 - h) + '" width="22" height="' + h +
          '" rx="4" fill="var(--_accent)" opacity=".2" style="animation-delay:' + (0.35 + i * 0.09).toFixed(2) + 's"/>';
      }) +
        '<path class="trait" pathLength="1" d="M-138 44 L-104 26 L-72 34 L-34 4 L4 14 L44 -26 L78 -18 L128 -66" stroke-width="3"/>',
      devant: bloc(128, -66, 0, 'point', '<circle r="6" fill="var(--_accent)"/><circle class="onde" r="6" fill="none" stroke="var(--_accent)" stroke-width="2"/>'),
      css: '.pousse{transform-origin:50% 100%;transform:scaleY(0);animation:pousser .55s cubic-bezier(.22,1,.36,1) forwards}' +
        '@keyframes pousser{to{transform:scaleY(1)}}' +
        '.trait{animation-duration:1.35s;animation-delay:.6s}' +
        '.point{opacity:0;animation:apparaitre .3s 1.85s cubic-bezier(.34,1.56,.64,1) forwards}'
    },
    'music': {
      fond: serie(10, function (i) {
        var c = i < 5 ? -1 : 1, k = i % 5;
        var h = [44, 70, 34, 56, 26][k];
        return '<rect class="s egal" x="' + (c * (72 + k * 15) - 4) + '" y="' + (-h / 2) + '" width="8" height="' + h +
          '" rx="4" fill="var(--_accent)" style="animation-delay:-' + (k * 0.23 + (i < 5 ? 0 : 0.4)).toFixed(2) + 's;opacity:' +
          (0.75 - k * 0.12).toFixed(2) + '"/>';
      }),
      devant: serie(2, function (i) {
        return '<g transform="translate(' + (i ? 44 : -50) + ' -40)"><g class="note" style="animation-delay:' + (i ? 1.5 : 0.8) + 's">' +
          '<ellipse cx="-3" cy="8" rx="5" ry="3.8" fill="var(--_accent)" transform="rotate(-18 -3 8)"/>' +
          '<path d="M1.4 7 V-10 q7 1 7 7" fill="none" stroke="var(--_accent)" stroke-width="2.4" stroke-linecap="round"/></g></g>';
      }),
      css: '.egal{animation:battre .62s ease-in-out infinite alternate}' +
        '@keyframes battre{from{transform:scaleY(.28)}to{transform:scaleY(1)}}' +
        '.note{opacity:0;animation:envoler 1.5s ease-out infinite}' +
        '@keyframes envoler{0%{opacity:0;transform:translateY(8px) rotate(-10deg)}25%{opacity:1}100%{opacity:0;transform:translateY(-34px) rotate(14deg)}}'
    },
    'media': {
      fond: '<g class="fondu"><g class="bobine">' + serie(9, function (i) {
        var x = -230 + i * 56;
        return '<g><rect x="' + x + '" y="-34" width="56" height="68" fill="var(--_text)" opacity=".1"/>' +
          '<rect x="' + (x + 5) + '" y="-20" width="46" height="40" rx="4" fill="var(--_accent)" opacity="' + (i % 2 ? 0.34 : 0.18) + '"/>' +
          serie(4, function (k) {
            return '<rect x="' + (x + 5 + k * 13) + '" y="-30.5" width="7" height="6" rx="1.6" fill="var(--_bg)"/>' +
              '<rect x="' + (x + 5 + k * 13) + '" y="24.5" width="7" height="6" rx="1.6" fill="var(--_bg)"/>';
          }) + '</g>';
      }) + '</g></g>',
      css: '.fondu{opacity:0;animation:fadein .5s .2s ease forwards}' +
        '.bobine{animation:derouler 1.5s linear infinite}@keyframes derouler{to{transform:translateX(-112px)}}'
    },
    'video': {
      fond: '<rect class="cadre" pathLength="1" x="-118" y="-66" width="236" height="134" rx="14" fill="none" stroke="var(--_accent)" stroke-width="2.4"/>' +
        '<g class="fondu"><path d="M-104 50 H104" stroke="var(--_text)" stroke-width="4" stroke-linecap="round" opacity=".16"/>' +
        '<path class="lecture" pathLength="1" d="M-104 50 H104" stroke="var(--_accent)" stroke-width="4" stroke-linecap="round"/>' +
        '<circle class="curseur" cx="-104" cy="50" r="6.5" fill="var(--_accent)"/></g>',
      devant: bloc(-92, -44, 0, 'pop1', '<circle r="13" fill="var(--_accent)"/><path d="M-4 -6.4 L7 0 L-4 6.4 Z" fill="#fff"/>'),
      css: '.cadre{stroke-dasharray:1;stroke-dashoffset:1;animation:tracer .9s .25s ease-in-out forwards}' +
        '.fondu{opacity:0;animation:fadein .3s .9s ease forwards}' +
        '.lecture{stroke-dasharray:1;stroke-dashoffset:1;animation:tracer 1.7s 1.05s cubic-bezier(.3,0,.5,1) forwards}' +
        '.curseur{animation:glisser 1.7s 1.05s cubic-bezier(.3,0,.5,1) forwards}@keyframes glisser{to{transform:translateX(208px)}}' +
        '.pop1{opacity:0;animation:apparaitre .4s .95s cubic-bezier(.34,1.56,.64,1) forwards}'
    },
    'study': {
      devant: '<g transform="translate(88 -30) rotate(8)">' +
        '<rect x="-27" y="-34" width="54" height="68" rx="7" fill="var(--_accent)" opacity=".22" transform="rotate(9)"/>' +
        serie(2, function (i) {
          return '<g class="fiche ' + (i ? 'verso' : 'recto') + '"><rect x="-27" y="-34" width="54" height="68" rx="7" fill="' +
            (i ? 'var(--_accent)' : '#fff') + '" stroke="var(--_accent)" stroke-width="2"/>' +
            (i ? '<path d="M-11 1 L-3 9 L12 -9" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>'
               : texte('?', 32, 11, 'var(--_accent)')) + '</g>';
        }) + '</g>' +
        serie(3, function (i) {
          return '<path class="trait ligne" pathLength="1" d="M-140 ' + (-26 + i * 16) + ' h' + (54 - i * 12) + '" stroke-width="5" opacity=".34" style="animation-delay:' +
            (0.5 + i * 0.2).toFixed(1) + 's"/>';
        }),
      css: '.fiche{animation-fill-mode:forwards}.recto{opacity:0;animation:apparaitre .4s .5s cubic-bezier(.34,1.56,.64,1) forwards,tourner .2s 1.45s ease-in forwards}' +
        '.verso{transform:scaleX(0);animation:retourner .28s 1.65s cubic-bezier(.34,1.56,.64,1) forwards}' +
        '@keyframes tourner{from{transform:scaleX(1)}to{transform:scaleX(0)}}@keyframes retourner{to{transform:scaleX(1)}}' +
        '.ligne{stroke-linecap:round;animation-duration:.45s}'
    },
    'gaming': {
      devant: '<g transform="translate(0 -72)">' + serie(3, function (i) {
        var l = i === 2 ? 60 : 44;
        return '<g class="s tuile ' + ['ga', 'dr', 'fusion'][i] + '"><rect x="' + (-l / 2) + '" y="' + (-l / 2.75) + '" width="' + l +
          '" height="' + (l / 1.375) + '" rx="7" fill="var(--_accent)" opacity="' + (i === 2 ? 1 : 0.82) + '"/>' +
          texte(i === 2 ? '2048' : '1024', i === 2 ? 20 : 14, i === 2 ? 7 : 5, '#fff') + '</g>';
      }) + '</g>' +
        serie(8, function (i) {
          return '<rect class="pixel" x="-3" y="-75" width="6" height="6" rx="1.4" fill="var(--_accent)" style="--a:' + (i * 45) + 'deg"/>';
        }),
      css: '.tuile{opacity:0}.ga{--d:-120px;animation:rejoindre .5s .75s cubic-bezier(.5,0,.8,.5) forwards}' +
        '.dr{--d:120px;animation:rejoindre .5s .75s cubic-bezier(.5,0,.8,.5) forwards}' +
        '@keyframes rejoindre{0%{opacity:0;transform:translateX(var(--d))}30%{opacity:1}99%{opacity:1;transform:none}100%{opacity:0;transform:none}}' +
        '.fusion{animation:apparaitre .45s 1.24s cubic-bezier(.34,1.8,.64,1) forwards}' +
        '.pixel{opacity:0;transform-origin:0 -72px;animation:eclater .6s 1.26s ease-out forwards}' +
        '@keyframes eclater{0%{opacity:1;transform:rotate(var(--a)) translateY(-10px)}100%{opacity:0;transform:rotate(var(--a)) translateY(-52px)}}'
    },
    'esport': {
      fond: serie(2, function (i) {
        var c = i ? 1 : -1;
        return serie(2, function (k) {
          var y = k ? 42 : -42;
          return '<path class="trait" pathLength="1" d="M' + (c * 146) + ' ' + y + ' H' + (c * 104) + ' V0 H' + (c * 58) + '" stroke-width="2.6" stroke-linejoin="round" opacity=".6"/>' +
            '<rect class="s pop1" x="' + (i ? 128 : -148) + '" y="' + (y - 7) + '" width="20" height="14" rx="4" fill="var(--_accent)" opacity=".5"/>';
        });
      }),
      devant: '<g transform="translate(0 -72)"><g class="s pop2"><rect x="-44" y="-17" width="88" height="34" rx="9" fill="var(--_accent)"/>' +
        '<g transform="translate(-22 0)"><g class="chiffre avant">' + texte('1', 21, 7.4, '#fff') + '</g>' +
          '<g class="chiffre apres">' + texte('2', 21, 7.4, '#fff') + '</g></g>' +
        '<g transform="translate(22 0)">' + texte('1', 21, 7.4, 'rgba(255,255,255,.7)') + '</g>' +
        '<path d="M-5 0 h10" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g></g>',
      css: '.trait{animation-duration:.8s;animation-delay:.35s}.pop1{animation:fadein .3s .2s both}' +
        '.pop2{opacity:0;animation:apparaitre .4s .95s cubic-bezier(.34,1.56,.64,1) forwards}' +
        '.avant{animation:basculer .22s 1.6s ease-in forwards}@keyframes basculer{to{opacity:0;transform:translateY(-12px)}}' +
        '.apres{opacity:0;transform:translateY(12px);animation:rise .3s 1.8s cubic-bezier(.34,1.8,.64,1) forwards}'
    },
    'gift': {
      fond: serie(18, function (i) {
        var a = i * 20 + (i % 3) * 7;
        return '<g class="confetti" style="--a:' + a + 'deg;--l:' + (84 + (i * 37) % 52) + 'px;animation-delay:' + (1 + (i % 4) * 0.05).toFixed(2) + 's">' +
          '<rect x="-3" y="-1.6" width="6" height="3.4" rx="1" fill="' + ['var(--_accent)', '#F472B6', '#60A5FA', '#34D399', '#FBBF24'][i % 5] + '"/></g>';
      }),
      devant: serie(2, function (i) {
        return '<g transform="translate(' + (i ? 92 : -92) + ' 40)"><g class="s paquet" style="animation-delay:' + (i ? 0.62 : 0.45) + 's">' +
          '<rect x="-19" y="-10" width="38" height="30" rx="3.5" fill="var(--_accent)" opacity="' + (i ? 0.8 : 1) + '"/>' +
          '<rect x="-3.2" y="-10" width="6.4" height="30" fill="#fff" opacity=".85"/>' +
          '<g class="couvercle"><rect x="-22" y="-18" width="44" height="9.5" rx="3" fill="var(--_accent)"/><rect x="-3.2" y="-18" width="6.4" height="9.5" fill="#fff"/>' +
          '<path d="M0 -18 q-13 -13 -14 -3.6 q1.4 5 14 3.6 q12.6 1.4 14 -3.6 q-1 -9.4 -14 3.6" fill="#fff" opacity=".95"/></g></g></g>';
      }),
      css: '.paquet{opacity:0;animation:sauter .7s cubic-bezier(.34,1.56,.64,1) forwards}' +
        '@keyframes sauter{0%{opacity:0;transform:translateY(26px) scale(.6)}60%{opacity:1;transform:translateY(-8px) scale(1.04)}100%{opacity:1;transform:none}}' +
        '.couvercle{animation:ouvrir .7s 1s cubic-bezier(.3,1.4,.6,1) forwards}@keyframes ouvrir{50%{transform:translateY(-22px) rotate(-9deg)}100%{transform:translateY(-9px) rotate(-6deg)}}' +
        '.confetti{opacity:0;animation:jaillir 1.5s cubic-bezier(.15,.7,.3,1) forwards}' +
        '@keyframes jaillir{0%{opacity:0;transform:rotate(var(--a)) translateX(20px)}18%{opacity:1}70%{opacity:1}' +
          '100%{opacity:0;transform:rotate(var(--a)) translateX(var(--l)) rotate(240deg)}}'
    },
    'coeur': {
      fond: '<path class="trait" pathLength="1" d="M0 70 C-124 4 -112 -74 -50 -74 C-20 -74 0 -54 0 -40 C0 -54 20 -74 50 -74 C112 -74 124 4 0 70 Z" stroke-width="2.2" opacity=".5"/>' +
        [[0, 68], [-54, 33], [-88, -8], [-86, -50], [-50, -74], [0, -42], [50, -74], [86, -50], [88, -8], [54, 33]].map(function (p, i) {
          return bloc(p[0], p[1], 0, 'proche', '<circle r="10" fill="var(--_accent)" opacity=".2"/><circle r="5.4" fill="var(--_accent)"/>')
            .replace('class="s proche"', 'class="s proche" style="animation-delay:' + (0.45 + i * 0.13).toFixed(2) + 's"');
        }).join(''),
      css: '.trait{animation-duration:1.5s;animation-delay:.45s}' +
        '.proche{opacity:0;animation:apparaitre .4s cubic-bezier(.34,1.8,.64,1) forwards}'
    },
    'agenda': {
      devant: '<g transform="translate(90 -34) rotate(5)"><g class="s pop1">' +
        '<rect x="-29" y="-32" width="58" height="66" rx="8" fill="#fff" stroke="var(--_accent)" stroke-width="2.2"/>' +
        texte('{JOUR}', 28, 21, '#0f172a') +
        serie(3, function (i) {
          return '<g class="feuille" style="animation-delay:' + (1.62 - i * 0.26).toFixed(2) + 's"><rect x="-27.5" y="-17" width="55" height="49.5" rx="6" fill="#fff" stroke="var(--_accent)" stroke-width="1"/>' +
            texte('{JOUR-' + (3 - (2 - i)) + '}', 28, 21, '#94a3b8') + '</g>';
        }) +
        '<path d="M-29 -16 v-8 q0 -8 8 -8 h42 q8 0 8 8 v8 z" fill="var(--_accent)"/>' +
        '<path d="M-13 -37 v10 M13 -37 v10" stroke="var(--_text)" stroke-width="3" stroke-linecap="round"/></g></g>' +
        serie(3, function (i) {
          return '<g transform="translate(-134 ' + (-34 + i * 22) + ')"><g class="tache" style="animation-delay:' + (0.6 + i * 0.32).toFixed(2) + 's">' +
            '<circle cx="6" r="7" fill="var(--_accent)"/><path d="M3 0 l2.3 2.3 l4 -4.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M20 0 h' + (36 - i * 8) + '" stroke="var(--_accent)" stroke-width="5" stroke-linecap="round" opacity=".34"/></g></g>';
        }),
      css: '.pop1{opacity:0;animation:apparaitre .4s .45s cubic-bezier(.34,1.56,.64,1) forwards}' +
        '.feuille{transform-origin:0 -17px;animation:effeuiller .34s ease-in forwards}' +
        '@keyframes effeuiller{0%{opacity:1;transform:none}100%{opacity:0;transform:translate(16px,-34px) rotate(24deg)}}' +
        '.tache{opacity:0;animation:tacher .4s cubic-bezier(.22,1,.36,1) forwards}@keyframes tacher{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}'
    },
    'space': {
      fond: serie(14, function (i) {
        var x = ((i * 73) % 290) - 145, y = ((i * 47) % 140) - 72;
        return '<circle class="etoile" cx="' + x + '" cy="' + y + '" r="' + (1 + (i % 3) * 0.6) + '" fill="var(--_text)" style="animation-delay:-' + (i * 0.31).toFixed(2) + 's"/>';
      }) + '<ellipse cx="0" cy="0" rx="118" ry="34" fill="none" stroke="var(--_accent)" stroke-width="1.2" opacity=".35" transform="rotate(-14)"/>' + planete('loin'),
      devant: planete('pres') +
        '<path class="filante" pathLength="1" d="M136 -78 L58 -44" stroke="var(--_text)" stroke-width="2.2" stroke-linecap="round"/>',
      css: '.etoile{animation:scintiller 2s ease-in-out infinite}@keyframes scintiller{0%,100%{opacity:.12}50%{opacity:.7}}' +
        '.planete{offset-path:path("M118 0 A118 34 0 1 1 -118 0 A118 34 0 1 1 118 0");offset-rotate:0deg}' +
        '@keyframes graviter{to{offset-distance:100%}}' +
        '.pres{animation:graviter 3.4s linear infinite,devant 3.4s steps(1) infinite}@keyframes devant{0%{opacity:1}50%{opacity:0}}' +
        '.loin{animation:graviter 3.4s linear infinite,derriere 3.4s steps(1) infinite}@keyframes derriere{0%{opacity:0}50%{opacity:.75}}' +
        '.filante{fill:none;stroke-dasharray:.4 1.4;stroke-dashoffset:.4;opacity:0;animation:filer .6s 1.3s ease-out forwards}' +
        '@keyframes filer{0%{opacity:0;stroke-dashoffset:.4}20%{opacity:.9}100%{opacity:0;stroke-dashoffset:-1}}'
    },
    'default': {
      fond: serie(2, function (i) {
        return '<circle class="s onde2" r="54" fill="none" stroke="var(--_accent)" stroke-width="2" style="animation-delay:' + (0.5 + i * 0.8) + 's"/>';
      }),
      css: '.onde2{opacity:0;animation:onde2 1.7s ease-out infinite}@keyframes onde2{0%{opacity:.5;transform:scale(1)}100%{opacity:0;transform:scale(1.75)}}'
    }
  };
  var CSS_SCENES =
    '.scene{position:absolute;left:50%;top:50%;width:300px;height:190px;margin:-95px 0 0 -150px;overflow:visible;' +
      'font-family:inherit;pointer-events:none}' +
    '.s{transform-box:fill-box;transform-origin:center}' +
    '.trait{fill:none;stroke:var(--_accent);stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:tracer .9s .3s ease-in-out forwards}' +
    '.onde{transform-box:fill-box;transform-origin:center;animation:onde 1.2s 1.9s ease-out infinite}' +
    '@keyframes onde{to{opacity:0;transform:scale(3)}}' +
    '@keyframes tracer{to{stroke-dashoffset:0}}' +
    '@keyframes apparaitre{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:scale(1)}}' +
    '@keyframes choc{0%{transform:none}30%{transform:translate(-3px,2px) rotate(-1.4deg)}65%{transform:translate(2px,-1px) rotate(.8deg)}100%{transform:none}}';
  function dater(svg, date) {
    return svg
      .replace('{DATE}', deuxChiffres(date.getDate()) + '.' + deuxChiffres(date.getMonth() + 1) + '.' + (date.getFullYear() % 100))
      .replace(/\{JOUR(?:-(\d))?\}/g, function (_, recul) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() - (recul ? +recul : 0)).getDate();
      });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var THEMES = {
    default: '#6366F1', space: '#22D3EE', music: '#34D399', finance: '#F59E0B',
    media: '#A78BFA', travel: '#FB923C', video: '#FF0033', study: '#6366F1',
    gaming: '#F43F5E', esport: '#4C8DFF', gift: '#F472B6', shopping: '#FFD60A',
    force: '#D4A05A', coeur: '#C2603A', agenda: '#2DD4BF'
  };
  var TOILE = null;
  function parPixel(couleur) {
    try {
      if (!TOILE) {
        var c = document.createElement('canvas');
        c.width = c.height = 1;
        TOILE = c.getContext('2d', { willReadFrequently: true });
      }
      TOILE.clearRect(0, 0, 1, 1);
      TOILE.fillStyle = couleur;
      TOILE.fillRect(0, 0, 1, 1);
      var d = TOILE.getImageData(0, 0, 1, 1).data;
      return d[3] ? [d[0], d[1], d[2], d[3] / 255] : null;
    } catch (e) { return null; }
  }
  var PROBE = null;
  function toRGB(value) {
    if (!value) return null;
    var v = String(value).trim();
    if (!v || v === 'none' || v === 'transparent') return null;
    if (!PROBE) {
      PROBE = document.createElement('span');
      PROBE.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
    }
    PROBE.style.color = '';
    PROBE.style.color = v;
    if (!PROBE.style.color) return null; // valeur refusée = pas une couleur
    (document.body || document.documentElement).appendChild(PROBE);
    var computed = getComputedStyle(PROBE).color;
    PROBE.remove();
    var m = /^rgba?\(([^)]+)\)/.exec(computed);
    if (!m) return parPixel(computed);
    var p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  function luminance(rgb) {
    return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  }
  function rgba(c, a) {
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';
  }
  var ACCENT_VARS = [
    '--orbit-header-accent', '--accent', '--accent-color', '--color-accent',
    '--primary', '--primary-color', '--color-primary', '--brand', '--brand-color',
    '--theme-color', '--ring', '--highlight'
  ];
  function sniffPalette(el, accentVarAttr) {
    var out = {};
    var bg = null;
    var roots = [document.body, document.documentElement];
    for (var i = 0; i < roots.length && !bg; i++) {
      if (!roots[i]) continue;
      var c = toRGB(getComputedStyle(roots[i]).backgroundColor);
      if (c && c[3] >= 0.1) bg = c;
    }
    if (!bg) {
      bg = matchMedia('(prefers-color-scheme:dark)').matches ? [15, 23, 42, 1] : [255, 255, 255, 1];
    }
    out.scheme = luminance(bg) < 0.5 ? 'dark' : 'light';
    out.bg = rgba(bg, 1);
    var fg = toRGB(getComputedStyle(document.body || document.documentElement).color);
    if (!fg || Math.abs(luminance(fg) - luminance(bg)) < 0.25) {
      fg = out.scheme === 'dark' ? [226, 232, 240, 1] : [15, 23, 42, 1];
    }
    out.text = rgba(fg, 1);
    var style = getComputedStyle(el);
    var names = accentVarAttr ? [accentVarAttr].concat(ACCENT_VARS) : ACCENT_VARS;
    for (var j = 0; j < names.length; j++) {
      var a = toRGB(style.getPropertyValue(names[j]));
      if (a && a[3] > 0.5 && Math.abs(luminance(a) - luminance(bg)) > 0.15) {
        out.accent = rgba(a, 1);
        break;
      }
    }
    return out;
  }
  var R = 54;                       // rayon de l'anneau, dans le viewBox 140×140
  var C = 2 * Math.PI * R;          // circonférence, pour le tracé progressif
  var CSS = [
    ':host{position:fixed;inset:0;z-index:2147483000;display:block;cursor:pointer;',
      '--_bg:#fff;--_text:#0f172a;--_accent:#6366F1;',
      '--p-dark:#1e293b;--p-light:#f8fafc;--p-beak:#FB923C;--p-accent:var(--_accent);}',
    ':host([hidden]){display:none}',
    '.panel{position:absolute;left:0;right:0;height:50.2%;background:var(--_bg);',
      'transition:transform .72s cubic-bezier(.76,0,.24,1)}',
    '.panel.top{top:0}.panel.bottom{bottom:0}',
    '.stage.out .panel.top{transform:translateY(-100%)}',
    '.stage.out .panel.bottom{transform:translateY(100%)}',
    '.stage{position:absolute;inset:0;overflow:hidden;color:var(--_text);',
      'font:400 1rem/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.content{position:absolute;inset:0;display:flex;flex-direction:column;',
      'align-items:center;justify-content:center;gap:1.35rem;',
      'transition:opacity .3s ease,transform .3s ease}',
    '.stage.out .content{opacity:0;transform:scale(.94)}',
    '.vague{position:absolute;inset:0;background:linear-gradient(120deg,var(--_de),var(--_a));',
      'clip-path:circle(150% at 50% 45%);animation:resserrer .8s .1s cubic-bezier(.65,0,.35,1) forwards}',
    '@keyframes resserrer{to{clip-path:circle(0% at 50% 45%)}}',
    '.stage.out .vague{display:none}',
    '.orb{position:relative;width:140px;height:140px;display:grid;place-items:center}',
    '.halo{position:absolute;inset:6px;border-radius:50%;background:var(--_accent);',
      'opacity:0;filter:blur(22px);animation:halo 1.9s .2s ease-out forwards}',
    '.ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}',
    '.ring circle{fill:none;stroke:var(--_accent);stroke-width:2.5}',
    '.ring .piste{opacity:.16}',
    '.ring .trace{stroke-linecap:round;stroke-dasharray:' + C.toFixed(1) + ';stroke-dashoffset:' + C.toFixed(1) + '}',
    '.sat{position:absolute;inset:0;opacity:0;animation:fadein .4s .3s ease forwards}',
    '.sat i{position:absolute;top:calc(50% - ' + R + 'px - 4px);left:calc(50% - 4px);',
      'width:8px;height:8px;border-radius:50%;background:var(--_accent);',
      'box-shadow:0 0 0 4px color-mix(in srgb,var(--_accent) 25%,transparent)}',
    '.mascot{position:relative;width:78px;height:78px;overflow:visible;transform-origin:50% 70%;',
      'animation:pop .75s cubic-bezier(.34,1.56,.64,1) forwards,',
      'bob 2.6s .75s ease-in-out infinite}',
    '.name{display:flex;gap:.02em;font-weight:680;letter-spacing:-.015em;',
      'font-size:clamp(1.5rem,5.5vw,2.1rem);white-space:pre}',
    '.name span{display:inline-block;opacity:0;transform:translateY(14px);',
      'animation:rise .62s cubic-bezier(.22,1,.36,1) forwards}',
    '.tag{display:inline-flex;align-items:center;gap:.5rem;font-size:.76rem;',
      'letter-spacing:.05em;text-transform:uppercase;opacity:0;',
      'animation:fadeup .5s ease forwards}',
    '.tag b{width:6px;height:6px;border-radius:50%;background:var(--_accent);',
      'box-shadow:0 0 0 3px color-mix(in srgb,var(--_accent) 22%,transparent)}',
    '.passer{position:absolute;left:50%;bottom:max(1.6rem,env(safe-area-inset-bottom));transform:translateX(-50%);',
      'font:inherit;font-size:.78rem;color:var(--_text);background:none;border:0;padding:.6rem 1rem;cursor:pointer;',
      'opacity:0;animation:passer .5s 1.2s ease forwards}',
    '@keyframes fadein{to{opacity:1}}',
    '@keyframes passer{to{opacity:.6}}',
    '@keyframes halo{0%{opacity:0;transform:scale(.7)}55%{opacity:.22}100%{opacity:.13;transform:scale(1)}}',
    '@keyframes pop{0%{opacity:0;transform:scale(.35) translateY(18px)}',
      '62%{opacity:1;transform:scale(1.1) translateY(-5px)}',
      '100%{opacity:1;transform:scale(1) translateY(0)}}',
    '@keyframes bob{0%,100%{transform:translateY(0) rotate(0)}',
      '35%{transform:translateY(-5px) rotate(-4deg)}70%{transform:translateY(-2px) rotate(3deg)}}',
    '@keyframes rise{to{opacity:1;transform:none}}',
    '@keyframes fadeup{from{opacity:0;transform:translateY(8px)}to{opacity:.62;transform:none}}',
    '.court .mascot{animation:pop .4s cubic-bezier(.34,1.56,.64,1) forwards}',
    '.court .halo{animation-duration:.6s;animation-delay:0s}',
    '.court .sat{animation-delay:.05s}',
    '.court .name{opacity:0;animation:fadein .3s .08s ease forwards}',
    '.court .name span{opacity:1;transform:none;animation:none}',
    '.court .vague{animation-duration:.5s;animation-delay:.04s}',
    '.court .panel{transition-duration:.5s}',
    CSS_MASCOTTE,
    '@media (prefers-reduced-motion:reduce){',
      '.mascot,.sat,.halo,.name,.name span,.tag,.vague{animation:none!important}',
      '.scene,.vague{display:none}',
      '.mascot,.name,.name span{opacity:1;transform:none}.tag{opacity:.62}',
      '.halo{opacity:.13}.sat{opacity:1}',
      '.panel{transition:opacity .3s linear}',
      '.stage.out .panel{opacity:0;transform:none}}'
  ].join('');
  var venu = arrivee();
  function coverEarly() {
    if (document.getElementById('orbit-splash-cover')) return;
    var st = document.createElement('style');
    st.id = 'orbit-splash-cover';
    st.textContent =
      'orbit-splash:not(:defined){position:fixed;inset:0;display:block;' +
      'z-index:2147483000;background:' +
        (venu ? 'linear-gradient(120deg,' + venu.de + ',' + venu.a + ')' : 'Canvas') + ';' +
      'animation:orbit-splash-giveup 1ms linear 8s forwards}' +
      '@keyframes orbit-splash-giveup{to{opacity:0;visibility:hidden}}';
    (document.head || document.documentElement).appendChild(st);
  }
  coverEarly();
  var SAFETY_MS = 8000;  // le splash ne doit JAMAIS rester coincé sur la page
  var COMPLET_MS = 3000; // le temps de dérouler une scène en entier
  var COURT_MS = 800;    // le temps que la mascotte arrive : moins ferait un clignotement
  var PATIENCE_MS = 1500;
  function lire(magasin, cle) { try { return window[magasin].getItem(cle); } catch (e) { return null; } }
  function noter(magasin, cle, v) { try { window[magasin].setItem(cle, v); } catch (e) { /* mode privé */ } }
  function jour(d) { return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate()); }
  class OrbitSplash extends HTMLElement {
    static get version() { return VERSION; }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._done = false;
      this._p = 0;
    }
    connectedCallback() {
      this.mode = this._choisir();
      if (!this.mode) { this.remove(); return; }
      this._debut = performance.now();
      this.render();
      this._prevOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      var reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
      this._min = this.mode === 'complet'
        ? (reduced ? 700 : Math.max(COMPLET_MS, parseInt(this.attr('duration', '0'), 10) || 0))
        : (reduced ? 500 : COURT_MS);
      this._surPret = this._pageChargee.bind(this);
      this._surDom = function () { this._patience = setTimeout(this._surPret, PATIENCE_MS); }.bind(this);
      if (!this.hasAttribute('manual') && !this.hasAttribute('attend')) {
        if (document.readyState === 'complete') this._pageChargee();
        else {
          addEventListener('load', this._surPret);
          if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', this._surDom);
          else this._surDom();
        }
      }
      this._timer = setTimeout(this._tenter.bind(this), this._min);
      this._safety = setTimeout(this.finish.bind(this), Math.max(SAFETY_MS, this._min));
      this._surClic = this.finish.bind(this);
      this._surTouche = function (e) {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^(F\d+|Shift|Control|Alt|AltGraph|Meta|CapsLock|Dead)$/.test(e.key)) return;
        if (e.key !== 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); }
        this.finish();
      }.bind(this);
      this.addEventListener('click', this._surClic);
      addEventListener('keydown', this._surTouche, true);
      this._anneau = 0;
      this._boucle = this._suivre.bind(this);
      this._raf = requestAnimationFrame(this._boucle);
    }
    disconnectedCallback() { this._ranger(); this._restore(); }
    _choisir() {
      var app = this.attr('app-name', 'Orbit');
      var impose = this.attr('mode', '');
      var toujours = this.attr('once', 'session') === 'always';
      var cle = 'orbit-splash:' + app;
      var cleJour = 'orbit-splash-jour:' + app;
      var aujourdhui = jour(new Date());
      if (!toujours && !venu && lire('sessionStorage', cle)) return '';
      noter('sessionStorage', cle, '1');
      var premiere = lire('localStorage', cleJour) !== aujourdhui;
      noter('localStorage', cleJour, aujourdhui);
      if (impose === 'complet' || impose === 'court') return impose;
      return toujours || premiere ? 'complet' : 'court';
    }
    attr(name, fallback) {
      var v = this.getAttribute(name);
      return v === null || v === '' ? fallback : v;
    }
    progress(v) { this._p = Math.max(this._p, Math.min(1, Number(v) || 0)); }
    ready() { this._pageChargee(); }
    _pageChargee() {
      this._pret = true;
      this._p = 1;
      this._tenter();
    }
    _tenter() {
      if (this._pret && performance.now() - this._debut >= this._min - 4) this.finish();
    }
    _reel(ecoule) {
      if (this._pret) return 1;
      var etat = { loading: 0.25, interactive: 0.6, complete: 0.8 }[document.readyState] || 0.25;
      return Math.max(this._p, etat + (0.92 - etat) * (1 - Math.exp(-ecoule / 3500)));
    }
    _suivre() {
      var ecoule = performance.now() - this._debut;
      var temps = this.hasAttribute('manual') ? 1 : ecoule / this._min;
      var cible = this._done ? 1 : Math.min(this._reel(ecoule), temps, 1);
      this._anneau += (cible - this._anneau) * (this._done ? 0.3 : 0.16);
      if (cible > 0.995 && this._anneau > 0.98) this._anneau = 1;
      if (this._trace) {
        this._trace.style.strokeDashoffset = (C * (1 - this._anneau)).toFixed(1);
        this._sat.style.transform = 'rotate(' + (this._anneau * 360).toFixed(1) + 'deg)';
      }
      this._raf = requestAnimationFrame(this._boucle);
    }
    _ranger() {
      clearTimeout(this._timer);
      clearTimeout(this._safety);
      clearTimeout(this._patience);
      cancelAnimationFrame(this._raf);
      removeEventListener('load', this._surPret);
      document.removeEventListener('DOMContentLoaded', this._surDom);
      removeEventListener('keydown', this._surTouche, true);
    }
    _restore() {
      if (this._prevOverflow !== undefined) {
        document.documentElement.style.overflow = this._prevOverflow;
        this._prevOverflow = undefined;
      }
    }
    finish() {
      if (this._done) return;
      this._done = true;
      clearTimeout(this._timer);
      clearTimeout(this._safety);
      clearTimeout(this._patience);
      removeEventListener('keydown', this._surTouche, true);
      var stage = this.shadowRoot.querySelector('.stage');
      if (!stage) { this._end(); return; }
      stage.classList.add('out');
      setTimeout(function () { this.style.pointerEvents = 'none'; }.bind(this), 250);
      var panel = stage.querySelector('.panel');
      var ended = false;
      var end = function () { if (!ended) { ended = true; this._end(); } }.bind(this);
      panel.addEventListener('transitionend', end, { once: true });
      setTimeout(end, 1200);
    }
    _end() {
      this._restore();
      window.dispatchEvent(new CustomEvent('orbit-splash-done'));
      this.remove();
    }
    render() {
      var themeName = THEMES[this.attr('theme', 'default')] ? this.attr('theme', 'default') : 'default';
      var p = sniffPalette(this, this.getAttribute('accent-var'));
      var appearance = this.attr('appearance', 'auto');
      if (appearance === 'dark') { p.bg = '#0b1120'; p.text = '#e2e8f0'; p.scheme = 'dark'; }
      if (appearance === 'light') { p.bg = '#ffffff'; p.text = '#0f172a'; p.scheme = 'light'; }
      var accent = this.getAttribute('accent') || p.accent || THEMES[themeName];
      this.style.setProperty('--_bg', p.bg);
      this.style.setProperty('--_text', p.text);
      this.style.setProperty('--_accent', accent);
      if (p.scheme === 'dark') this.style.setProperty('--p-dark', '#475569');
      if (venu) {
        this.style.setProperty('--_de', venu.de);
        this.style.setProperty('--_a', venu.a);
      }
      var complet = this.mode === 'complet';
      var appName = this.attr('app-name', 'Orbit');
      var step = Math.min(0.06, 1.1 / Math.max(1, appName.length));
      var letters = appName.split('').map(function (ch, i) {
        return '<span style="animation-delay:' + (0.65 + i * step).toFixed(2) + 's">' +
          (ch === ' ' ? '&nbsp;' : esc(ch)) + '</span>';
      }).join('');
      var tagline = this.attr('tagline', 'Réseau Orbit');
      var tagDelay = (0.65 + appName.length * step + 0.2).toFixed(2);
      var tagHtml = (complet && tagline && tagline !== 'none')
        ? '<div class="tag" style="animation-delay:' + tagDelay + 's"><b></b>' + esc(tagline) + '</div>'
        : '';
      var scene = complet ? SCENES[themeName] : null;
      var plan = function (contenu) {
        return contenu
          ? '<svg class="scene" viewBox="-150 -95 300 190" aria-hidden="true">' + dater(contenu, new Date()) + '</svg>'
          : '';
      };
      var saison = this.attr('season', 'auto');
      this.shadowRoot.innerHTML =
        '<style>' + CSS + (scene ? CSS_SCENES + scene.css : '') + '</style>' +
        '<div class="stage ' + this.mode + '" role="status" aria-live="polite" aria-label="Chargement de ' +
          esc(appName) + '">' +
          '<div class="panel top"></div><div class="panel bottom"></div>' +
          (venu ? '<div class="vague"></div>' : '') +
          '<div class="content">' +
            '<div class="orb">' +
              '<div class="halo"></div>' +
              plan(scene && scene.fond) +
              '<svg class="ring" viewBox="0 0 140 140" aria-hidden="true">' +
                '<circle class="piste" cx="70" cy="70" r="' + R + '"/>' +
                '<circle class="trace" cx="70" cy="70" r="' + R + '"/></svg>' +
              '<div class="sat"><i></i></div>' +
              mascotte(themeName, { saison: saison === 'auto' ? saisonDu(new Date()) : saison }) +
              plan(scene && scene.devant) +
            '</div>' +
            '<div class="name" aria-hidden="true">' + letters + '</div>' +
            tagHtml +
          '</div>' +
          (complet ? '<button class="passer" type="button">Passer</button>' : '') +
        '</div>';
      this._trace = this.shadowRoot.querySelector('.trace');
      this._sat = this.shadowRoot.querySelector('.sat i') && this.shadowRoot.querySelector('.sat');
    }
  }
  if (!customElements.get('orbit-splash')) {
    customElements.define('orbit-splash', OrbitSplash);
  }
})();
