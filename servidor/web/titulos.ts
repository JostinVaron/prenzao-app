// Título y descripción de cada página: los usan el navegador, Google y el que recibe el enlace por WhatsApp.
const D = 'Prenzaos, hamburguesas, hot dogs, salchipapas y patacones hechos al momento en Bogotá. Pide a domicilio, para llevar o desde tu mesa.';
const T: Record<string, [string, string]> = {
  '/': ['Prenzao | Prenzaos y comidas rápidas en Bogotá', D],
  '/carta': ['Carta y precios | Prenzao', 'Todos los prenzaos, hamburguesas, hot dogs, salchipapas, patacones y bebidas, con su precio.'],
  '/historia': ['La historia | Prenzao', 'Un tráiler en el Parque Bonavista 2, una mamá que cocina y una sede nueva en El Tunal.'],
  '/sedes': ['Sedes y horarios | Prenzao', 'Prenzao Express en Bonavista 2 y Prenzao Tunal en la Cra 26: direcciones, horarios y teléfonos.'],
  '/alianzas': ['Alianzas | Prenzao', 'Eventos, proveedores y proyectos con vecinos. Cuéntanos tu idea.'],
  '/contacto': ['Contacto | Prenzao', 'Los teléfonos y el WhatsApp de cada sede de Prenzao.'],
  '/ayuda': [
    'Ayuda, peticiones y quejas | Prenzao',
    'Cómo pagar, cuánto vale el domicilio, cómo cancelar y cómo ponernos una queja con número y fecha.',
  ],
  '/terminos': ['Términos del servicio | Prenzao', 'Cómo funcionan los pedidos, los pagos, las cancelaciones y las devoluciones en Prenzao.'],
  '/imprimir': ['La carta para imprimir | Prenzao', D],
  '/datos': ['Tratamiento de datos personales | Prenzao', 'Qué datos te pedimos, para qué los usamos y cuándo los borramos.'],
  '/pedido': ['Mi pedido | Prenzao', D],
  '/seguir': ['Tu pedido en vivo | Prenzao', D],
  '/recibo': ['Tu recibo | Prenzao', D],
};
export const titulo = (r: string): [string, string] =>
  T[/^\/[1-6]\/?$/.test(r) ? '/carta' : `/${r.split('/')[1] ?? ''}`] ?? ['Esa página no existe | Prenzao', D];
