// Lo que el ayudante puede pedirle a la app. Aquí solo se describe: los datos y las cuentas los pone el celular, que es el único que los puede leer.
// Las definiciones viven en el servidor para que nadie use la IA de Prenzao para otra cosa.
const t = (type: string, description?: string, x: object = {}) => ({ type, ...(description ? { description } : {}), ...x }),
  uno = (de: string[], d?: string) => t('string', d, { enum: de }),
  h = (name: string, description: string, properties: Record<string, object> = {}, required: string[] = []) => ({
    type: 'function' as const,
    function: { name, description, parameters: { type: 'object', properties, required } },
  });
const PERIODOS = [
  'hoy',
  'ayer',
  'esta_semana',
  'semana_pasada',
  'este_mes',
  'mes_pasado',
  'ultimos_7',
  'ultimos_30',
  'ultimos_56',
  'lunes',
  'martes',
  'miercoles',
  'jueves',
  'viernes',
  'sabado',
  'domingo',
  'fechas',
];
const DIA = 'hoy, ayer o AAAA-MM-DD';

export const HERRAMIENTAS = [
  h('pedidos', 'Pedidos de la sede en este momento, con platos, notas, minutos y saldo.', {
    ver: uno(['cocina', 'listos', 'camino', 'por_cobrar', 'por_aceptar', 'todos_hoy', 'cancelados_hoy'], 'Sin esto, todos los que siguen abiertos'),
    numero: t('string', 'Un pedido, por su número'),
    cliente: t('string', 'Nombre que dijo quien pregunta'),
  }),
  h(
    'orden_cocina',
    'Orden exacto para sacar lo que hay en cocina: qué va primero, qué platos iguales hacer juntos, qué va tarde y cuánto demoraría un pedido nuevo. Úsala si hay afán, fila, atraso o preguntan por dónde empezar.',
  ),
  h(
    'ventas',
    'Ventas reales ya sumadas, con comparación contra otro periodo y su porcentaje. Sirve para totales, crecimiento, lo más o menos vendido, horas pico, promedio por pedido y proporciones. Para costumbres (a qué hora, qué día, qué plato) usa un periodo largo: ultimos_30 o ultimos_56.',
    {
      periodo: uno(PERIODOS, 'Un día de la semana es el más reciente que ya pasó. Con «fechas» llena desde y hasta'),
      desde: t('string', 'AAAA-MM-DD'),
      hasta: t('string', 'AAAA-MM-DD'),
      comparar: t('boolean', 'true: contra el periodo anterior igual (viernes con viernes; hoy con el mismo día de la semana pasada a esta hora)'),
      por: uno(
        ['dia', 'dia_semana', 'hora', 'plato', 'categoria', 'canal', 'pago', 'sede', 'origen'],
        'Cómo separar. canal: comer aquí, llevar o domicilio. origen: página, WhatsApp o caja',
      ),
      plato: t('string', 'Solo este plato'),
      solo_dia: uno(
        ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'],
        'Solo esos días, sumando todas las semanas del periodo',
      ),
      sede: uno(['esta', 'todas', 'trailer', 'tunal'], 'Sin esto, todas'),
      orden: uno(['plata', 'unidades'], 'Por plato o categoría: qué manda'),
      menos: t('boolean', 'true para empezar por lo que menos se vende'),
    },
    ['periodo'],
  ),
  h('pronostico', 'Cuánto se espera vender un día, según las ventas pasadas del mismo día de la semana.', { dia: t('string', DIA + ' o mañana') }, [
    'dia',
  ]),
  h(
    'gastos',
    'Gastos anotados y lo que queda después de restarlos a las ventas.',
    { periodo: uno(PERIODOS), desde: t('string', DIA), hasta: t('string', DIA), por: uno(['categoria', 'dia', 'sede']) },
    ['periodo'],
  ),
  h('caja', 'Cuánto efectivo debe haber ahora en la caja de esta sede y de dónde sale.'),
  h(
    'cuenta',
    'Total de unos productos con los precios de hoy, y las vueltas con billetes. Úsala siempre que haya productos y plata.',
    {
      productos: t('string', 'Como lo diría un cliente: «2 prenzaos mexicanos sin cebolla y 1 combo»'),
      paga_con: t('number'),
      entre: t('number', 'Dividir entre cuántas personas'),
      domicilio: t('number'),
      descuento: t('number', 'Pesos'),
      descuento_porcentaje: t('number'),
    },
    ['productos'],
  ),
  h(
    'calcular',
    'Cualquier otra cuenta. Nunca calcules de cabeza. Admite + - * / ^ ( ) % redondear(x) techo(x) piso(x) min(a,b) max(a,b) suma(...) promedio(...).',
    { expresion: t('string', 'Ejemplo: 45000*(1-15%) o promedio(12000,18000)') },
    ['expresion'],
  ),
  h('carta', 'Busca en la carta: ingredientes, precio, alérgenos, cómo se hace y si está acabado.', {
    plato: t('string'),
    con: t('string', 'Que lleve este ingrediente'),
    sin: t('string', 'Que no lleve este ingrediente'),
    categoria: t('string'),
    hasta: t('number', 'Precio máximo'),
  }),
  h('inventario', 'Qué hay, cuándo se acaba, qué comprar y a quién.', { insumo: t('string', 'Uno solo. Sin esto, lo que hay que mirar') }),
  h('equipo', 'Quién está trabajando y cuántas horas lleva cada quien.', {
    periodo: uno(PERIODOS),
    desde: t('string', DIA),
    hasta: t('string', DIA),
  }),
  h(
    'ayuda_app',
    'Cómo se usa la app o la página, paso por paso. Úsala siempre que pregunten cómo se hace algo, dónde queda o por qué algo no sale.',
    {
      tema: t('string', 'Palabras clave de lo que quieren hacer'),
    },
  ),
  h(
    'preparar_pedido',
    'Deja un pedido armado en la caja para que la persona lo revise y lo cobre. No lo envía.',
    { pedido: t('string', 'Productos, cantidades y notas, como los dijo la persona'), canal: uno(['aqui', 'llevar', 'domicilio']) },
    ['pedido'],
  ),
  h(
    'proponer',
    'Pone un botón para que la persona confirme un cambio. Tú no lo ejecutas: di que toque el botón.',
    {
      accion: uno([
        'se_acabo',
        'ya_hay',
        'pausar_pagina',
        'abrir_pagina',
        'cambiar_precio',
        'anotar_gasto',
        'marcar_listo',
        'avisar_caja',
        'cambiar_minutos',
        'abrir_pantalla',
      ]),
      que: t(
        'string',
        'se_acabo y ya_hay: plato o ingrediente. cambiar_precio: plato. anotar_gasto: en qué. marcar_listo, avisar_caja y cambiar_minutos: número del pedido. abrir_pantalla: caja, plata, cocina, domicilios, ventas, inventario, carta, equipo, registro, equipos, sedes, pagina, legal, ajustes',
      ),
      valor: t('number', 'Precio, gasto o minutos'),
      texto: t('string', 'Mensaje para la caja'),
    },
    ['accion'],
  ),
];
export const NOMBRES = new Set(HERRAMIENTAS.map((x) => x.function.name));
