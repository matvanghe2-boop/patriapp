import "./Volume.css";

/** Un chiffre à côté d'un objet 3D, repéré par la couleur de ce qu'il mesure. */
export default function Chiffre({ couleur, children }) {
  return (
    <div className="volume-chiffre" style={{ "--q": couleur }}>
      {children}
    </div>
  );
}
