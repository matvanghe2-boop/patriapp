/*!
 * Orbit — Header réutilisable (<orbit-header>)
 * Version 2.1.0 — fichier fabriqué par `npm run modules` dans le dépôt Orbit :
 * ne pas le modifier ici, la prochaine synchronisation l'écraserait.
 *
 * Web Component autonome, sans dépendance, sans asset externe, sans appel réseau.
 * Un seul fichier, à poser dans n'importe quel projet du réseau :
 *
 *   <script src="https://orbit-umber-sigma.vercel.app/orbit-header.js" defer></script>
 *   <orbit-header app-name="Patrium" theme="finance"></orbit-header>
 *
 * Attributs (tous optionnels) :
 *   app-name   — nom affiché à gauche                      (défaut: "Orbit")
 *   theme      — space | music | finance | media | travel | video | study | gaming | esport |
 *                gift | shopping | force | coeur | agenda | default
 *   accent     — couleur CSS qui écrase tout le reste, ex. "#F59E0B"
 *   accent-var — variable CSS du site à utiliser comme accent, ex. "--gold"
 *   hub-url    — URL du hub Orbit                          (défaut: HUB_URL ci-dessous)
 *   github     — URL du dépôt ; absent = lien masqué
 *   links      — liens en plus, "Label:/url, Autre:https://…"
 *   badge      — texte de la pastille ; "" ou "none" pour la retirer
 *   appearance — auto | light | dark                       (défaut: auto)
 *   solid      — présent = fond opaque (pas de blur)
 *   static     — présent = le header défile, il ne reste pas collé en haut
 *   compact    — présent = hauteur réduite, mascotte plus petite
 *   pastille   — présent = plus de barre : seulement le pingouin, à glisser dans
 *                la barre du site quand celui-ci a déjà la sienne
 *   mood       — humeur du pingouin : record | hausse | baisse | victoire | promo | fete
 *   calm       — présent = pingouin immobile (ni clin d'œil, ni sommeil, ni rebond)
 *   season     — auto | noel | none : bonnet en décembre   (défaut: auto)
 *   sleep-after— secondes sans geste avant la sieste       (défaut: 120, 0 = jamais)
 *   signaler   — id du projet dans Orbit pour le lien « Idée ou bug » ;
 *                "none" pour le retirer                    (défaut: tiré de app-name)
 *
 * Emplacement `onglets` : les onglets du site, accueillis dans la barre.
 *   <orbit-header app-name="Clutch"><nav slot="onglets">…</nav></orbit-header>
 *
 * Couleurs : par défaut elles sont ÉCHANTILLONNÉES sur le site au montage —
 * fond réel, couleur de texte réelle, et variable d'accent si le site en
 * définit une (--accent, --primary, --brand…). Elles se resynchronisent seules
 * quand le site change de thème. Surcharge possible à tout moment via
 * --orbit-header-bg / -text / -accent / -border.
 */
(function () {
  'use strict';
  var VERSION = '2.1.0';
  var HUB_URL = 'https://orbit-umber-sigma.vercel.app';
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
    ':where(.dort) .zz{animation:zz 3.2s ease-in-out infinite}.zz-2{animation-delay:1.1s}',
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
  var CSS = [
    ':host{display:block;',
      '--_auto-bg:rgba(255,255,255,.78);--_auto-solid:#fff;--_auto-text:#0f172a;',
      '--_auto-border:rgba(15,23,42,.10);--_auto-accent:#6366F1;--_auto-doux:.8;',
      '--_bg:var(--orbit-header-bg,var(--_auto-bg));',
      '--_solid:var(--orbit-header-bg,var(--_auto-solid));',
      '--_text:var(--orbit-header-text,var(--_auto-text));',
      '--_border:var(--orbit-header-border,var(--_auto-border));',
      '--_accent:var(--orbit-header-accent,var(--_auto-accent));',
      '--p-dark:#1e293b;--p-light:#f8fafc;--p-beak:#FB923C;--p-accent:var(--_accent);}',
    ':host([hidden]){display:none}',
    '.bar{position:sticky;top:0;z-index:100;background:var(--_bg);color:var(--_text);',
      'border-bottom:1px solid var(--_border);backdrop-filter:blur(10px) saturate(150%);',
      '-webkit-backdrop-filter:blur(10px) saturate(150%);',
      'font:400 .9rem/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
      'padding:.7rem 1.25rem;box-sizing:border-box}',
    ':host([static]) .bar{position:static}',
    ':host([solid]) .bar{backdrop-filter:none;-webkit-backdrop-filter:none;',
      'background:var(--_solid)}',
    ':host([compact]) .bar{padding:.45rem 1rem}',
    '.wrap{max-width:1200px;margin:0 auto;display:flex;align-items:center;',
      'justify-content:space-between;gap:1rem}',
    '.brand{display:flex;align-items:center;gap:.7rem;min-width:0;color:inherit;',
      'text-decoration:none;flex-shrink:1}',
    '.mascot{width:38px;height:38px;flex-shrink:0;display:block;overflow:visible;',
      'transition:transform .35s cubic-bezier(.34,1.56,.64,1)}',
    ':host([compact]) .mascot{width:30px;height:30px}',
    '.brand:hover .mascot,.brand:focus-visible .mascot{transform:translateY(-3px) rotate(-6deg) scale(1.08)}',
    '.name{font-weight:650;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;',
      'text-overflow:ellipsis;font-size:.98rem}',
    ':host([compact]) .name{font-size:.9rem}',
    'nav{display:flex;align-items:center;gap:1.15rem;flex-shrink:0}',
    'nav a{font-size:.85rem;color:inherit;text-decoration:none;opacity:var(--_auto-doux);',
      'white-space:nowrap;transition:opacity .2s,color .2s;border-radius:4px}',
    'nav a:hover{opacity:1;color:var(--_accent)}',
    'a:focus-visible{outline:2px solid var(--_accent);outline-offset:3px;border-radius:6px}',
    '.signal{display:inline-flex;align-items:center;gap:.35rem}',
    '.signal svg{width:16px;height:16px;display:block}',
    '.badge{display:inline-flex;align-items:center;gap:.4rem;font-size:.72rem;',
      'letter-spacing:.02em;opacity:var(--_auto-doux);border-left:1px solid var(--_border);',
      'padding-left:.95rem;white-space:nowrap}',
    '.dot{width:6px;height:6px;border-radius:50%;background:var(--_accent);flex-shrink:0;',
      'box-shadow:0 0 0 3px color-mix(in srgb,var(--_accent) 22%,transparent)}',
    '.onglets{display:none;min-width:0;flex:1}',
    '.avec-onglets .onglets{display:block;overflow-x:auto;scrollbar-width:none}',
    '.onglets::-webkit-scrollbar{display:none}',
    '.avec-onglets .badge{display:none}',
    '::slotted([slot="onglets"]){display:flex;align-items:center;gap:.25rem;white-space:nowrap}',
    ':host([pastille]){display:inline-block;vertical-align:middle;line-height:0;flex-shrink:0}',
    '.pastille{position:relative;display:inline-grid;place-items:center;width:40px;height:40px;',
      'color:var(--_text);border-radius:50%;text-decoration:none;',
      'background:color-mix(in srgb,var(--_accent) 12%,transparent);',
      'box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--_accent) 32%,transparent);',
      'transition:background .2s}',
    '.pastille:hover{background:color-mix(in srgb,var(--_accent) 22%,transparent)}',
    '.pastille .mascot{width:29px;height:29px}',
    '.pastille:hover .mascot,.pastille:focus-visible .mascot{transform:translateY(-2px) rotate(-6deg) scale(1.1)}',
    ':host([pastille][compact]) .pastille{width:34px;height:34px}',
    ':host([pastille][compact]) .pastille .mascot{width:25px;height:25px}',
    '[data-scheme="dark"]{--p-dark:#475569}',
    CSS_MASCOTTE,
    ':host([calm]) .mood,:host([calm]) .sweat,:host([calm]) .glint,:host([calm]) .glint-doux,',
      ':host([calm]) .cotillon,:host([calm]) .zz{animation:none}',
    '@media (max-width:680px){.badge{display:none}nav{gap:.9rem}.bar{padding:.6rem .9rem}',
      '.signal span{display:none}.signal svg{width:18px;height:18px}',
      '.avec-onglets .wrap{flex-wrap:wrap;row-gap:.45rem}',
      '.avec-onglets .onglets{order:3;flex-basis:100%}}',
    '@media (max-width:420px){nav a.optional{display:none}.name{font-size:.9rem}}',
    '@media (pointer:coarse){nav a{padding:.7rem .3rem;margin:-.7rem -.3rem}}',
    '@media (prefers-reduced-motion:reduce){.mascot,.yeux{transition:none}',
      '.brand:hover .mascot,.pastille:hover .mascot{transform:none}',
      '.mood,.sweat,.glint,.glint-doux,.cotillon,.zz{animation:none}}'
  ].join('');
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function parseLinks(raw) {
    if (!raw) return [];
    return raw.split(',').map(function (chunk) {
      var i = chunk.indexOf(':');
      if (i < 0) return null;
      var label = chunk.slice(0, i).trim();
      var url = chunk.slice(i + 1).trim();
      return label && url ? { label: label, url: url } : null;
    }).filter(Boolean);
  }
  function safeUrl(url) {
    var u = String(url).trim();
    return /^(https?:\/\/|\/|\.|#|mailto:)/i.test(u) ? u : '#';
  }
  function idProjet(nom) {
    return nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  var BULLE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true"><path d="M20 15a3 3 0 0 1-3 3H9l-5 4V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/>' +
      '<path d="M12 8v4M12 14.6v.1"/></svg>';
  function contraste(a, b) {
    var clarte = function (c) {
      return [0.2126, 0.7152, 0.0722].reduce(function (somme, poids, i) {
        var v = c[i] / 255;
        return somme + poids * (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      }, 0) + 0.05;
    };
    var x = clarte(a), y = clarte(b);
    return x > y ? x / y : y / x;
  }
  function discretion(fg, bg) {
    for (var o = 0.66; o < 1; o += 0.02) {
      var vu = [0, 1, 2].map(function (i) { return fg[i] * o + bg[i] * (1 - o); });
      if (contraste(vu, bg) >= 4.6) return o.toFixed(2);
    }
    return '1';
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
    for (var n = el; n; n = n.parentElement) {
      var c = toRGB(getComputedStyle(n).backgroundColor);
      if (c && c[3] >= 0.1) { bg = c; break; }
    }
    if (!bg) {
      bg = matchMedia('(prefers-color-scheme:dark)').matches ? [15, 23, 42, 1] : [255, 255, 255, 1];
    }
    out.scheme = luminance(bg) < 0.5 ? 'dark' : 'light';
    out.bg = rgba(bg, out.scheme === 'dark' ? 0.72 : 0.78);
    out.solid = rgba(bg, 1);
    var fg = toRGB(getComputedStyle(el).color);
    if (!fg || Math.abs(luminance(fg) - luminance(bg)) < 0.25) {
      fg = out.scheme === 'dark' ? [226, 232, 240, 1] : [15, 23, 42, 1];
    }
    out.text = rgba(fg, 1);
    out.doux = discretion(fg, bg);
    out.border = rgba(fg, out.scheme === 'dark' ? 0.14 : 0.1);
    var rootStyle = getComputedStyle(el);
    var names = accentVarAttr ? [accentVarAttr].concat(ACCENT_VARS) : ACCENT_VARS;
    for (var i = 0; i < names.length; i++) {
      var a = toRGB(rootStyle.getPropertyValue(names[i]));
      if (a && a[3] > 0.5 && Math.abs(luminance(a) - luminance(bg)) > 0.15) {
        out.accent = rgba(a, 1);
        break;
      }
    }
    return out;
  }
  var OBSERVED = ['app-name', 'theme', 'accent', 'accent-var', 'hub-url', 'github',
                  'links', 'badge', 'appearance', 'solid', 'static', 'compact', 'mood',
                  'pastille', 'season', 'signaler', 'calm'];
  var GESTES = ['pointermove', 'pointerdown', 'keydown', 'scroll'];
  class OrbitHeader extends HTMLElement {
    static get observedAttributes() { return OBSERVED; }
    static get version() { return VERSION; }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
    }
    connectedCallback() {
      this.render();
      this._sync = this.applyPalette.bind(this);
      this._mq = matchMedia('(prefers-color-scheme:dark)');
      this._mq.addEventListener('change', this._sync);
      this._bientot = function () {
        if (this._prevue) return;
        this._prevue = requestAnimationFrame(function () {
          this._delai = setTimeout(function () {
            this._prevue = 0;
            this.applyPalette();
          }.bind(this), 0);
        }.bind(this));
      }.bind(this);
      this._mo = new MutationObserver(this._bientot);
      var opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] };
      this._mo.observe(document.documentElement, opts);
      if (document.body) this._mo.observe(document.body, opts);
      this._raf = requestAnimationFrame(this._sync);
      this._vivre();
    }
    disconnectedCallback() {
      if (this._mq) this._mq.removeEventListener('change', this._sync);
      if (this._mo) this._mo.disconnect();
      cancelAnimationFrame(this._raf);
      cancelAnimationFrame(this._prevue);
      clearTimeout(this._delai);
      this._prevue = 0;
      clearTimeout(this._vie);
      clearTimeout(this._oeil);
      if (this._geste) {
        for (var i = 0; i < GESTES.length; i++) removeEventListener(GESTES[i], this._geste, true);
        this._geste = null;
      }
    }
    _vivre() {
      this._actif = performance.now();
      this._geste = function () {
        this._actif = performance.now();
        if (this._dort) this._dormir(false);
      }.bind(this);
      for (var i = 0; i < GESTES.length; i++) {
        addEventListener(GESTES[i], this._geste, { capture: true, passive: true });
      }
      var suite = function () {
        this._vie = setTimeout(suite, 2600 + Math.random() * 4200);
        if (document.hidden || this.hasAttribute('calm') ||
            matchMedia('(prefers-reduced-motion:reduce)').matches) return;
        var seuil = parseFloat(this.attr('sleep-after', '120'));
        if (seuil > 0 && performance.now() - this._actif > seuil * 1000) this._dormir(true);
        else this._cligner();
      }.bind(this);
      this._vie = setTimeout(suite, 1800);
    }
    _pingouin() { return this.shadowRoot && this.shadowRoot.querySelector('.mascot'); }
    _cligner() {
      var p = this._pingouin();
      if (!p || this._dort) return;
      p.classList.add('cligne');
      this._oeil = setTimeout(function () { p.classList.remove('cligne'); }, 150);
    }
    _dormir(oui) {
      this._dort = oui;
      var p = this._pingouin();
      if (p) p.classList.toggle('dort', oui);
    }
    refresh() { this.applyPalette(); }
    applyPalette() {
      var appearance = this.attr('appearance', 'auto');
      var p = sniffPalette(this, this.getAttribute('accent-var'));
      var scheme = appearance === 'auto' ? p.scheme : appearance;
      var style = this.style;
      var poser = function (nom, valeur) {
        if (style.getPropertyValue(nom) !== valeur) style.setProperty(nom, valeur);
      };
      if (appearance === 'auto') {
        poser('--_auto-bg', p.bg);
        poser('--_auto-solid', p.solid);
        poser('--_auto-text', p.text);
        poser('--_auto-border', p.border);
        poser('--_auto-doux', p.doux);
      }
      if (p.accent && !this.getAttribute('accent')) poser('--_auto-accent', p.accent);
      var bar = this.shadowRoot && this.shadowRoot.querySelector('.bar,.pastille');
      if (bar && bar.dataset.scheme !== scheme) bar.dataset.scheme = scheme;
    }
    attributeChangedCallback() { if (this._sync) this.render(); }
    attr(name, fallback) {
      var v = this.getAttribute(name);
      return v === null || v === '' ? fallback : v;
    }
    _adresseSignal(appName, hubUrl) {
      var id = this.attr('signaler', idProjet(appName));
      if (id === 'none' || !/^https?:/i.test(hubUrl)) return '';
      try { return new URL('/signaler?projet=' + encodeURIComponent(id), hubUrl).href; } catch (e) { return ''; }
    }
    render() {
      var themeName = this.attr('theme', 'default');
      var accentAttr = this.getAttribute('accent');
      var saison = this.attr('season', 'auto');
      this.style.setProperty('--_auto-accent', THEMES[themeName] || THEMES.default);
      var appName = this.attr('app-name', 'Orbit');
      var hubUrl = safeUrl(this.attr('hub-url', HUB_URL));
      var pingouin = mascotte(themeName, {
        mood: this.getAttribute('mood'),
        saison: saison === 'auto' ? saisonDu(new Date()) : saison
      });
      var teinte = accentAttr ? ' style="--_accent:' + esc(accentAttr) + '"' : '';
      if (this.hasAttribute('pastille')) {
        this.shadowRoot.innerHTML =
          '<style>' + CSS + '</style>' +
          '<a class="pastille" part="pastille" href="' + esc(hubUrl) + '" title="Hub Orbit"' +
            ' aria-label="' + esc(appName) + ' — retour au hub Orbit"' + teinte + '>' + pingouin + '</a>';
        if (this._dort) this._dormir(true);
        this.applyPalette();
        return;
      }
      var github = this.getAttribute('github');
      var badge = this.getAttribute('badge');
      if (badge === null) badge = 'Réseau Orbit';
      var extra = parseLinks(this.getAttribute('links')).map(function (l) {
        return '<a class="optional" href="' + esc(safeUrl(l.url)) + '">' + esc(l.label) + '</a>';
      }).join('');
      var githubLink = github
        ? '<a class="optional" href="' + esc(safeUrl(github)) +
          '" target="_blank" rel="noopener noreferrer">GitHub</a>'
        : '';
      var signal = this._adresseSignal(appName, hubUrl);
      var signalLink = signal
        ? '<a class="signal" href="' + esc(signal) + '" target="_blank" rel="noopener noreferrer"' +
          ' title="Une idée ou un bug ?" aria-label="Signaler une idée ou un bug">' +
          BULLE + '<span>Idée ou bug</span></a>'
        : '';
      var badgeHtml = (badge && badge !== 'none')
        ? '<span class="badge"><span class="dot"></span>' + esc(badge) + '</span>'
        : '';
      this.shadowRoot.innerHTML =
        '<style>' + CSS + '</style>' +
        '<header class="bar" part="bar"' + teinte + '>' +
          '<div class="wrap">' +
            '<a class="brand" href="' + esc(hubUrl) + '" aria-label="' + esc(appName) +
              ' — retour au hub Orbit">' +
              pingouin +
              '<span class="name">' + esc(appName) + '</span>' +
            '</a>' +
            '<div class="onglets" part="onglets"><slot name="onglets"></slot></div>' +
            '<nav aria-label="Réseau Orbit">' +
              extra +
              '<a href="' + esc(hubUrl) + '">Hub</a>' +
              githubLink +
              signalLink +
              badgeHtml +
            '</nav>' +
          '</div>' +
        '</header>';
      var slot = this.shadowRoot.querySelector('slot');
      var bar = this.shadowRoot.querySelector('.bar');
      var accueillir = function () {
        bar.classList.toggle('avec-onglets', slot.assignedElements().length > 0);
      };
      slot.addEventListener('slotchange', accueillir);
      accueillir();
      if (this._dort) this._dormir(true);
      this.applyPalette();
    }
  }
  arrivee();
  if (!customElements.get('orbit-header')) {
    customElements.define('orbit-header', OrbitHeader);
  }
})();
