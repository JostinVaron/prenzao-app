// Lo que lee Google: cada local con su horario y, en la carta, cada plato con el precio de este momento. Nada que la página no diga.
import type { MenuWeb, SedeWeb } from './tipos';
const URL0 = 'https://prenzao.com';
export function google(m: MenuWeb, carta: boolean) {
  const local = (s: SedeWeb) => ({
    '@context': 'https://schema.org',
    '@type': 'FastFoodRestaurant',
    '@id': `${URL0}/#${s.id}`,
    name: `Prenzao ${s.nombre}`,
    url: `${URL0}/`,
    menu: `${URL0}/carta`,
    image: `${URL0}/sitio/compartir.jpg`,
    telephone: s.whatsapp ? `+57${s.whatsapp.replace(/\D/g, '').slice(-10)}` : undefined,
    servesCuisine: 'Comida rápida colombiana',
    acceptsReservations: false,
    currenciesAccepted: 'COP',
    address: { '@type': 'PostalAddress', streetAddress: s.direccion, addressLocality: 'Bogotá', addressCountry: 'CO' },
    geo: s.lat && s.lng ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } : undefined,
    openingHoursSpecification:
      s.abre && s.cierra
        ? {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
            opens: s.abre,
            closes: s.cierra,
          }
        : undefined,
  });
  const l: object[] = m.sedes.filter((s) => (s as SedeWeb & { porque?: string }).porque !== 'pronto').map(local);
  if (carta)
    l.push({
      '@context': 'https://schema.org',
      '@type': 'Menu',
      name: 'Carta de Prenzao',
      url: `${URL0}/carta`,
      inLanguage: 'es-CO',
      hasMenuSection: m.cats
        .map((c) => ({
          '@type': 'MenuSection',
          name: c.nombre,
          hasMenuItem: m.platos
            .filter((p) => p.cat === c.id && Object.values(p.precio).some((x) => x > 0))
            .map((p) => ({
              '@type': 'MenuItem',
              name: p.nombre,
              description: p.frase ?? (p.ing?.length ? p.ing.join(', ') : undefined),
              offers: { '@type': 'Offer', price: Math.min(...Object.values(p.precio).filter((x) => x > 0)), priceCurrency: 'COP' },
            })),
        }))
        .filter((s) => s.hasMenuItem.length),
    });
  return l;
}
