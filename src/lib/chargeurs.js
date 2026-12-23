/** Un chargeur qui se souvient de ce qu'il a reçu : `charger.module` (voir components/differe.jsx). */
export function garder(importer) {
  const charger = () =>
    importer().then((m) => {
      charger.module = m;
      return m;
    });
  charger.module = null;
  return charger;
}
