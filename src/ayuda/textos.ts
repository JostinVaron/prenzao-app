// Ayuda de cada pantalla y lecciones guiadas. En palabras de todos los días.
export type Tema = 'puestos' | 'caja' | 'cuenta' | 'cobrar' | 'plata' | 'cocina' | 'domicilios' | 'negocio' | 'whatsapp' | 'entregar' | 'inventario';
export type Leccion = 'caja' | 'cocina' | 'domicilios' | 'plata';

export const AYUDA: Record<Tema, { titulo: string; leccion?: Leccion; l: [string, string][] }> = {
  puestos: {
    titulo: 'Los puestos',
    l: [
      [
        '¿Por dónde empiezo?',
        'Entra con tu nombre, toca Empezar turno y sigue los pasos: abrir la caja y revisar si falta algo. La franja dorada de «Ahora» te dice qué sigue.',
      ],
      ['¿Cómo termino?', 'Toca Terminar turno, abajo. Te muestra cuánto trabajaste y te avisa si queda algo sin cobrar o la caja abierta.'],
      ['Suena y sale una franja verde', 'Un cliente pidió en prenzao.com. Tócala, di en cuánto está y acepta: entra solo a la cocina.'],
      [
        'El pedido dice que aún no paga',
        'El cliente escogió efectivo. Si es de la mesa, espera en la caja: cóbrale y entra solo a la cocina. Si es a domicilio y no lo conoces, llámalo antes de aceptar.',
      ],
      ['Arriba dice Ensayo', 'Todavía no vendemos de verdad y prenzao.com no recibe pedidos. Lo cambia el dueño en Negocio, Ajustes.'],
      ['¿Cuál escojo?', 'El trabajo que vas a hacer ahora. El equipo se acuerda y la próxima vez abre ahí.'],
      ['¿Cómo cambio de puesto?', 'Toca el logo de Prenzao, arriba a la derecha, en cualquier pantalla.'],
      ['¿Y si llega otra persona?', 'Toca tu nombre, arriba, y que entre con el suyo. Así queda claro quién hizo cada cosa.'],
    ],
  },
  caja: {
    titulo: 'Tomar un pedido',
    leccion: 'caja',
    l: [
      ['¿Cómo agrego algo?', 'Tócalo. Cada toque suma uno. El menos quita uno.'],
      ['¿Cómo lo encuentro rápido?', 'Escribe en Buscar: sirve el nombre o un ingrediente, como «tocineta». O toca una categoría.'],
      ['¿Sin cebolla, con combo?', 'Toca el plato y sale una burbuja con sus cambios. También en la cuenta, tocando su nombre.'],
      ['Llegó otro cliente y este no se decide', 'Toca Dejar en espera. Después lo retomas arriba.'],
      ['Un plato sale gris', 'Se acabó hoy. Mañana vuelve solo.'],
    ],
  },
  cuenta: {
    titulo: 'La cuenta',
    leccion: 'caja',
    l: [
      ['¿Cómo cambio un plato?', 'Toca su nombre: ahí quitas ingredientes, agregas combo o escribes una nota.'],
      ['¿Para dónde va?', 'Toca Aquí, Llevar o Domicilio. El domicilio te pide la dirección.'],
      ['¿Me equivoqué?', 'Borrar todo se puede deshacer.'],
    ],
  },
  cobrar: {
    titulo: 'Cobrar',
    leccion: 'caja',
    l: [
      ['En efectivo', 'Escribe con cuánto paga y mira cuánto devolver. Toca «Ya cobré». Si dio justo, toca «Pagó exacto».'],
      [
        'Por transferencia',
        'Toca la cuenta, mira en tu celular que la plata llegó y confirma. Si no ha llegado, toca «No ha llegado»: el pedido queda esperando y entra solo a la cocina cuando el banco avise.',
      ],
      ['Todavía no paga', 'Toca «Aún no paga». Primero se paga y después se cocina: queda en «Esperan pagar» y no gasta comida.'],
      ['Paga una parte y una parte', 'Toca Las dos y escribe cuánto da en efectivo.'],
    ],
  },
  entregar: {
    titulo: 'Entregar',
    l: [
      ['¿Cuándo toco Entregado?', 'Cuando el cliente ya lo tiene en la mano.'],
      ['¿Lo marqué por error?', 'Toca Deshacer en el aviso de abajo.'],
    ],
  },
  whatsapp: {
    titulo: 'Pedidos de WhatsApp',
    l: [
      ['¿Cómo lo traigo?', 'En WhatsApp mantén oprimido el mensaje, toca Copiar, vuelve aquí y toca Pegar.'],
      ['¿Lee todo bien?', 'Marca con «¿Es este?» lo que no vio claro. Compáralo con el mensaje antes de seguir.'],
    ],
  },
  plata: {
    titulo: 'La plata de hoy',
    leccion: 'plata',
    l: [
      ['¿Para qué abrir la caja?', 'Para que la app sepa con cuánto empezaste y al final diga si cuadra.'],
      ['Compré algo con plata de la caja', 'Toca Anotar un gasto. Si no lo anotas, al cerrar va a faltar.'],
      ['¿Y al terminar?', 'Toca Cerrar la caja y cuenta billete por billete.'],
    ],
  },
  cocina: {
    titulo: 'La cocina',
    leccion: 'cocina',
    l: [
      ['Entró un pedido y no para de sonar', 'Toca la pantalla en cualquier parte: así sabe que ya lo viste.'],
      ['¿Qué pasa si toco un plato?', 'La primera vez queda en la plancha y empieza a contar. La segunda, queda hecho.'],
      ['¿Qué lleva este plato?', 'Toca «Qué lleva» al lado del plato.'],
      ['Hay muchos pedidos', 'Toca Tandas: junta los platos iguales para hacerlos de una vez.'],
      ['Se acabó un ingrediente', 'Toca Se acabó. La caja deja de vender todo lo que lo lleva.'],
      ['Le di Listo sin querer', 'Toca Deshacer, o búscalo en Ya salieron.'],
    ],
  },
  domicilios: {
    titulo: 'Los domicilios',
    leccion: 'domicilios',
    l: [
      ['¿Cómo salgo?', 'Marca los que llevas y toca Salir. Mira cuánto cambio cargar.'],
      [
        '¿Cómo escojo el orden?',
        'Toca en «Después siguen» el que quieras llevar primero. Con varias paradas puedes abrir la ruta completa en el mapa.',
      ],
      ['No me abren la puerta', 'Toca No lo pude entregar. Queda anotado y vuelve a la lista.'],
      ['¿Y la plata que recibí?', 'Al volver toca Entregar en caja y dásela a quien esté cobrando.'],
    ],
  },
  inventario: {
    titulo: 'El inventario',
    l: [
      [
        '¿Cómo sabe cuánto hay?',
        'Empieza en tu último conteo, suma lo que llegó y resta lo que lleva cada plato que entró a la cocina. Si cambias o cancelas un pedido, se corrige solo.',
      ],
      [
        '¿Cada cuánto cuento?',
        'Una vez por semana basta. Cuando lo que ves no coincide con la cuenta, escribe lo que ves: así aprende cuánto se gasta de verdad.',
      ],
      [
        '¿Cómo sabe cuándo se acaba?',
        'Mira cuánto se ha vendido cada día de la semana y a qué horas. Con cinco días de ventas ya avisa; mientras más días, más exacto.',
      ],
      ['Llegó un pedido del proveedor', 'Toca el insumo y después Llegó. Si no lo anotas, la app cree que se está acabando.'],
      ['Dice que se gasta más que la receta', 'Se está sirviendo de más, se está dañando o falta anotar algo. Pesa tres platos y compara.'],
    ],
  },
  negocio: {
    titulo: 'El negocio',
    l: [
      [
        '¿Cómo cambio un plato?',
        'La carta, la categoría y el plato. Ahí cambias precio, ingredientes, la frase y los alérgenos. Al guardar, la página cambia en ese momento.',
      ],
      ['¿Quién entra aquí?', 'Solo los dueños.'],
      ['¿Dónde veo quién hizo qué?', 'En Registro: entradas, devoluciones, descuentos y permisos.'],
      ['Se perdió un celular', 'Ajustes, Equipos conectados, «Sacar» al lado de ese celular. Se borra solo apenas tenga internet.'],
    ],
  },
};

/** en: qué se señala · toca: hay que tocarlo de verdad · hasta: se avanza cuando aparezca eso */
export interface Paso {
  en?: string;
  t: string;
  d?: string;
  toca?: boolean;
  hasta?: string;
  soloCel?: boolean;
}
export const LECCIONES: Record<Leccion, { nombre: string; que: string; pasos: Paso[] }> = {
  caja: {
    nombre: 'Tomar y cobrar un pedido',
    que: 'Dos minutos',
    pasos: [
      { t: 'Vamos a vender algo', d: 'Es una práctica: los pedidos son inventados y nada toca tu plata de verdad.' },
      { en: '[data-g=cats]', t: 'Aquí están las categorías', d: 'Toca una y la carta baja hasta ahí.' },
      { en: '[data-g=plato]', t: 'Toca este plato', d: 'Cada toque agrega uno.', toca: true },
      { en: '[data-g=buscar]', t: 'Si no lo ves, búscalo', d: 'Escribe parte del nombre o un ingrediente.' },
      { en: '[data-g=burbuja]', t: 'Ya entró al pedido', d: 'Si lo quieren sin algo, en combo o con adición, tócalo aquí. Se guarda solo.' },
      { en: '.bu-l', t: 'Toca un cambio', toca: true },
      { en: '[data-g=canal]', t: '¿Para dónde va?', d: 'Comer aquí, llevar o domicilio. Déjalo como está.' },
      { en: '[data-g=cobrar]', t: 'Ahora cobra', toca: true, hasta: '[data-g=metodo]' },
      { en: '[data-g=metodo]', t: 'Si no es efectivo', d: 'Aquí cambias a Nequi u otra forma. Déjalo así.' },
      { en: '[data-g=billete]', t: 'Toca Pagó exacto', toca: true, hasta: '.hecho' },
      { en: '.hecho .sand', t: 'Ese es el número del pedido', d: 'Díselo al cliente. Ya está sonando en la cocina.' },
    ],
  },
  cocina: {
    nombre: 'Sacar un pedido',
    que: 'Un minuto',
    pasos: [
      { t: 'Esta es la cocina', d: 'Un pedido a la vez, bien grande.' },
      { en: '.foco-cab', t: 'Cuál es y cuánto tiempo queda', d: 'Si se pasa, cambia de color y avisa.' },
      { en: '[data-g=cosa]', t: 'Toca el plato cuando lo pongas', d: 'Queda «en la plancha» y empieza a contar.', toca: true },
      { en: '[data-g=cosa]', t: 'Tócalo otra vez cuando esté hecho', toca: true },
      { en: '[data-g=lleva]', t: 'Si no recuerdas qué lleva', d: 'Aquí salen los ingredientes.' },
      { en: '[data-g=vistas]', t: 'Con muchos pedidos', d: 'Todos los muestra a la vez. Tandas junta los platos iguales.' },
      { en: '[data-g=avisar]', t: 'Habla con la caja sin gritar', d: 'Un toque y le llega el mensaje.' },
      { en: '[data-g=acabo]', t: 'Si se acaba un ingrediente', d: 'La caja deja de vender lo que lo lleva.' },
      { en: '[data-g=listo]', t: 'Todo hecho: toca Listo', toca: true },
      { t: 'La caja ya lo sabe', d: 'Si fue sin querer, toca Deshacer.' },
    ],
  },
  domicilios: {
    nombre: 'Llevar un domicilio',
    que: 'Un minuto',
    pasos: [
      { t: 'Esta es la ruta', d: 'Siempre ves la siguiente parada.' },
      { en: '.dir', t: 'A dónde vas' },
      { en: '[data-g=acciones]', t: 'Mapa, llamada y mensajes', d: 'Los mensajes ya vienen escritos.' },
      { en: '.cuenta-pie', t: 'Cuánto cobras' },
      { en: '[data-g=llegue]', t: 'Al llegar, toca aquí', toca: true, hasta: '[data-g=metodo]' },
      { en: '[data-g=billete]', t: 'Toca Pagó exacto', toca: true },
      { t: 'Entregado y cobrado', d: 'Al volver, entrega la plata en la caja.' },
    ],
  },
  plata: {
    nombre: 'Cuadrar la caja',
    que: 'Un minuto',
    pasos: [
      { t: 'La plata del día', d: 'Cuánto debe haber en la caja en este momento.' },
      { en: '[data-g=menu]', t: 'Toca Menú', d: 'Ahí está todo lo demás de la caja.', toca: true },
      { en: '[data-g=plata]', t: 'Entra a La plata de hoy', toca: true },
      { en: '.van', t: 'Esto debe haber', d: 'Con lo que arrancó, más lo vendido, menos los gastos.' },
      { en: '[data-g=gasto]', t: 'Si compras algo, anótalo aquí' },
      { en: '[data-g=cerrar]', t: 'Al final del día, cierra', toca: true },
      { en: '.medio .reng', t: 'Cuenta cada billete', d: 'La app suma sola.' },
      { en: '.pie .btn', t: 'Toca Ya conté', toca: true },
      { en: '.cab h1', t: 'Te dice si cuadra', d: 'Ya sabes cerrar la caja.' },
    ],
  },
};
