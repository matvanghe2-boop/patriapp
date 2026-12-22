/** Un montant : « +2 000,00 € », « 300 k€ », ou un prix en devise « 100,00 USD ». */
const MONTANT = /([+−-]?\d[\d\s.,]*(?:k|Md?)?\s*€|\d[\d\s]*,\d{2}\s[A-Z]{2}[A-Za-z]\b)/;

/**
 * Une phrase dont seuls les montants se floutent en mode discret.
 *
 * Les messages (confirmations, notifications) sont des textes tout faits : sans
 * ce découpage, il faudrait masquer la phrase entière, et on ne saurait plus ce
 * qui vient d'être enregistré.
 */
export default function TexteMasque({ children }) {
  // Avec un groupe capturant, `split` rend les montants aux rangs impairs.
  return String(children ?? "")
    .split(MONTANT)
    .map((morceau, i) => (i % 2 ? <span key={i} className="ghost-blur">{morceau}</span> : morceau));
}
