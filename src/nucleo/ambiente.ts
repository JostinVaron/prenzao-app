// Dos mundos que nunca se tocan: Pruebas (para ensayar cambios) y Oficial (el negocio). Cada uno tiene su servidor, su página y su app.
export const PRUEBAS = import.meta.env.VITE_AMBIENTE === 'pruebas';
export const SITIO = PRUEBAS ? 'https://pruebas.prenzao.com' : 'https://prenzao.com';
/** La segunda dirección es el mismo servidor: sirve si el dominio falla. */
export const SERVIDORES = PRUEBAS
  ? [SITIO, 'https://prenzao-pruebas.varonjostin.workers.dev']
  : [SITIO, 'https://prenzao-pedidos.varonjostin.workers.dev'];
export const APK = `${SITIO}/app/${PRUEBAS ? 'PrenzaoPruebas' : 'Prenzao'}.apk`;
