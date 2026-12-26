// El manual completo, en frases cortas. Lo consulta el ayudante y de aquí salen los videos de capacitación.
// Cada nombre entre comillas es un botón que existe: si cambia en la pantalla, cambia aquí.
/** Plan de contingencia, a la mano del que está atendiendo. */
export const FALLA: [string, string[]][] = [
  [
    'Se fue el internet del trailer o del local',
    [
      'Prende los datos de otro celular y compártelos.',
      'La caja y la cocina siguen funcionando sin internet. Lo que vendas se guarda y sube después.',
      'La página deja de abrir pagos sola a los dos o tres minutos: nadie paga un pedido que ustedes no ven.',
    ],
  ],
  [
    'El cliente dice que pagó y no aparece',
    [
      'Toca «Revisar» en el aviso de arriba y busca ese valor exacto en la app del banco.',
      'Si está, toca «Sí, está en la cuenta». Si no, toca «No aparece» y al cliente le sale qué revisar.',
      'Nunca apruebes con un pantallazo.',
    ],
  ],
  [
    'El celular del banco se apagó o perdió la señal',
    [
      'Los pagos dejan de confirmarse solos. La página lo sabe y le dice al cliente que una persona lo revisa.',
      'Entra al banco desde otro celular y confirma a mano, uno por uno.',
    ],
  ],
  [
    'Entró plata y no se sabe de quién es',
    [
      'Sale una franja verde con el valor. Tócala y escoge el pedido.',
      'Si no es de nadie, márcala como «No es de un pedido» y revisa si toca devolverla.',
    ],
  ],
  [
    'No podemos hacer un pedido que ya pagaron',
    [
      'Ábrelo desde la franja verde y toca «No podemos hacerlo». Si ya lo habías visto: Caja, Menú, Pedidos de hoy, «Cancelar pedido».',
      'Escoge si devuelves en efectivo, por transferencia o más tarde. Queda pendiente arriba hasta que lo marques devuelto.',
    ],
  ],
  [
    'Hay demasiados pedidos',
    ['Pausa la página aquí abajo. Los que ya pagaron siguen su camino.', 'También puedes subirles los minutos: el cliente lo ve al instante.'],
  ],
  [
    'La página o la app no abren',
    [
      'Toma los pedidos en la caja o por WhatsApp, como siempre.',
      'Si es la app, ciérrala y ábrela. No la desinstales: ahí está lo que falta por subir.',
    ],
  ],
  [
    'Se perdió o se dañó un equipo',
    [
      'En Negocio, Ajustes, Equipos conectados, toca «Sacar» al lado de ese celular: apenas tenga internet se borra solo.',
      'Los demás siguen trabajando. En el celular nuevo, toca «Conectar con otro equipo» y escanea el código.',
    ],
  ],
];

export const MANUAL: [string, string][] = [
  // --- entrar y equipos
  [
    'Entrar a la app y empezar turno',
    'Toca tu nombre, escribe tu PIN y toca Empezar turno. Al terminar, toca Terminar turno: muestra cuánto trabajaste y avisa si queda algo sin cobrar o la caja abierta.',
  ],
  [
    'Primer equipo del negocio, instalar la app por primera vez',
    'Abre la app, escoge «Empezar aquí» si es el primer equipo, pon tu nombre, crea tu PIN y guarda el código de recuperación que te da. Escoge la sede.',
  ],
  [
    'Conectar otro celular o tableta, agregar un equipo',
    'En el equipo del dueño: Negocio, Ajustes, Equipos conectados, y muestra el código. «Para el equipo» vende y cocina; «Para un dueño» además cambia precios, carta y equipos. En el celular nuevo toca «Conectar con otro equipo» y escanea. Cada código sirve una vez y dura diez minutos.',
  ],
  [
    'Se perdió un celular, sacar un equipo',
    'Negocio, Ajustes, Equipos conectados, «Sacar» al lado de ese celular. Se borra solo apenas tenga internet. Si crees que abrieron el celular y copiaron sus archivos, usa también «Empezar de cero con una llave nueva».',
  ],
  [
    'Olvidé mi PIN, cambiar el PIN',
    'Un dueño entra a Negocio, El equipo, toca tu nombre y te lo borra: al entrar creas uno nuevo. Si eres el único dueño, usa tu código de recuperación al entrar. Para cambiarlo: Negocio, Ajustes, Seguridad, «Cambiar mi PIN».',
  ],
  ['Entrar con huella', 'Negocio, Ajustes, Seguridad. Úsala solo en tu propio celular: cualquier huella guardada en ese equipo entraría como tú.'],
  [
    'Actualizar la app, versión nueva',
    'En la entrada toca «Antes de abrir». Si hay versión nueva sale ahí: descárgala e instálala encima, sin desinstalar. No borra nada.',
  ],
  [
    'Cambiar de sede este equipo, letra más grande, timbre',
    'Negocio, Ajustes, Letra y sonido: ahí está el tamaño de la letra, el timbre y en qué sede está este equipo. También se apagan las animaciones si el equipo se siente lento.',
  ],
  [
    'Código de activación de la página',
    'Es la clave del dueño que hace que los pedidos de prenzao.com lleguen a esta app. Se escribe una sola vez, en la entrada o en Negocio, prenzao.com. La app funciona sin él: solo dejan de llegar los pedidos hechos en la página. No se puede leer desde la app.',
  ],
  [
    'No suena el timbre, no me avisa cuando entra un pedido',
    'Sube el volumen del celular y toca la pantalla una vez: Android no deja sonar nada antes del primer toque. En «Antes de abrir» toca «Probar el timbre» y revisa que «Permiso para avisar», «Suena con la app cerrada» y «Que el celular no la duerma» estén en verde. En Negocio, Ajustes, Letra y sonido, se puede poner más fuerte.',
  ],
  // --- personas y permisos
  [
    'Agregar un empleado, roles y permisos',
    'Negocio, El equipo, persona nueva. Dueño: hace todo. Encargado: autoriza descuentos, devoluciones y cancelaciones, pero no ve las ventas del negocio. Equipo: trabaja en sus puestos y para lo delicado pide permiso ahí mismo. También escoges en qué puestos entra y cuánto se le paga por día.',
  ],
  [
    'Pide permiso, necesita autorización',
    'Descuentos, devoluciones y cancelaciones las autoriza un dueño o encargado con su PIN, ahí mismo y sin cambiar de persona. Queda en Registro quién lo autorizó.',
  ],
  [
    'Horas trabajadas y pagarle a alguien, nómina, adelanto',
    'Caja, Menú, La plata de hoy, «Pagarle a alguien». Escoge la persona, días trabajados, extra o descuento. Un adelanto se descuenta solo en su próxima nómina.',
  ],
  // --- caja
  [
    'Tomar un pedido',
    'Entra a Caja y toca cada plato: cada toque suma uno. La burbuja que sale sirve para quitar ingredientes, ponerlo en combo o agregarle algo. Escoge Aquí, Llevar o Domicilio y toca Cobrar.',
  ],
  [
    'Cobrar, dar vueltas, pago mitad y mitad',
    'En Cobrar escoge cómo paga. Efectivo: toca el billete que te dan y sale en grande cuánto devolver. Transferencia: toca la cuenta y confirma cuando veas la plata en el banco. Mitad y mitad: toca «Las dos» y escribe cuánto da en efectivo.',
  ],
  [
    'El cliente todavía no paga',
    'Toca «Aún no paga». Queda en «Esperan pagar» y no entra a la cocina hasta que pague. Un encargado puede tocar «Cocinar sin cobrar» y queda escrito quién lo decidió.',
  ],
  ['Hacer un descuento', 'En la cuenta, antes de cobrar. Lo autoriza un dueño o encargado con su PIN y queda en Registro.'],
  [
    'Pedido de WhatsApp',
    'Copia el mensaje del cliente. En Caja, Menú, «Llegó por WhatsApp», toca Pegar: se arma solo con platos, notas, dirección y forma de pago. Revisa lo que quede marcado con «¿Es este?».',
  ],
  [
    'Cambiar o cancelar un pedido ya tomado, devolver la plata',
    'Caja, Menú, Pedidos de hoy, busca por número, plato o cliente y ábrelo. «Cambiar el pedido» avisa a la cocina y ajusta la plata. «Cancelar pedido» pregunta por qué y cómo se devuelve: efectivo, transferencia o más tarde. Lo pendiente por devolver queda arriba hasta que lo marques.',
  ],
  ['Dejar un pedido en espera', 'En la cuenta toca «Dejar en espera» y atiende al siguiente. Se retoma arriba, en «en espera».'],
  ['Entregar un pedido', 'En Caja toca «por entregar» y marca Entregado cuando el cliente ya lo tenga en la mano. Si fue sin querer, toca Deshacer.'],
  [
    'Abrir la caja, base',
    'Caja, «Abrir caja»: escribe con cuánta plata arrancas. Las ventas en efectivo del día hechas antes de abrir también cuentan.',
  ],
  [
    'Cerrar la caja, cuadre, faltante o sobrante',
    'Caja, Menú, La plata de hoy, «Cerrar la caja». Cuenta cada billete, toca «Ya conté» y te dice si cuadra, sobra o falta. Si falta, revisa primero un gasto sin anotar, un cobro marcado como efectivo que fue transferencia, o unas vueltas mal dadas.',
  ],
  [
    'Anotar un gasto o una compra',
    'Caja, Menú, La plata de hoy, «Anotar un gasto»: cuánto, en qué, dónde y cómo se pagó. Puedes tomarle foto a la factura. Si salió de la caja, se descuenta del cierre.',
  ],
  ['Meter o sacar plata de la caja', 'Caja, Menú, La plata de hoy, «Meter o sacar plata». Es plata que cambia de sitio, no una venta ni una compra.'],
  // --- cocina
  [
    'Usar la cocina',
    'Sale un pedido a la vez, el más antiguo primero. Toca un plato al ponerlo en la plancha y otra vez cuando esté hecho. Al final toca Listo. «Uno», «Todos» y «Tandas» cambian la vista; Tandas junta los platos iguales de varios pedidos.',
  ],
  [
    'Se acabó un ingrediente o un plato',
    'Cocina, «Se acabó»: escoge el ingrediente o el plato. La caja y la página dejan de ofrecer todo lo que lo lleva. Mañana vuelve solo; si llega antes, toca «Ya hay».',
  ],
  ['La cocina le avisa a la caja', 'En el pedido toca el botón de avisar y escoge el mensaje: le llega a la caja sin gritar.'],
  [
    'Cuánto se puede demorar un pedido, cambiar la meta',
    'Negocio, Ajustes, Tiempos: «Un pedido debe salir en». Pasado ese tiempo la cocina lo marca tarde y suena.',
  ],
  // --- domicilios
  [
    'Llevar domicilios',
    'En Domicilios marca los que llevas y toca Salir: te dice cuánto cambio cargar. Tienes mapa, llamada y mensajes escritos. Al llegar toca Llegué, cobra si falta y listo. Al volver toca «Entregar en caja».',
  ],
  [
    'Valor y zona del domicilio',
    'Negocio, Ajustes, Sedes. Escoges hasta cuántos minutos a pie va sin costo, cuánto vale más lejos, hasta dónde se lleva y el pedido mínimo. La página lo calcula antes de que el cliente pague.',
  ],
  ['No pude entregar un domicilio', 'Toca «No lo pude entregar» y escoge la razón. Vuelve a la lista de los que están por llevar y queda anotado.'],
  // --- la página
  [
    'Cómo pide un cliente en la página',
    'Entra a prenzao.com o escanea el QR de la mesa, escoge plato, quita ingredientes o lo arma en combo, escribe su nombre y paga por Bre-B o en efectivo. Ve en vivo en qué va su pedido. No necesita crear cuenta ni bajar nada.',
  ],
  [
    'Llega un pedido de la página',
    'Suena y sale una franja verde. Si ya pagó por Bre-B entra solo a la cocina. Si paga en efectivo, tócalo, di en cuántos minutos está y acéptalo; si es domicilio y no lo conoces, llámalo antes.',
  ],
  ['Los QR de las mesas', 'Son seis: mesas 1, 2 y 3, la caja y dos en la barra. El pedido llega diciendo de cuál salió.'],
  [
    'Pausar la página, dejar de recibir pedidos',
    'Negocio, prenzao.com, apaga la sede. También en «Antes de abrir», «Si algo falla». Los que ya pagaron siguen su camino.',
  ],
  [
    'Modo ensayo y vender de verdad',
    'Mientras diga Ensayo, la página muestra la carta y no recibe pedidos. Para arrancar: Negocio, Ajustes, prende «Ya vendemos de verdad».',
  ],
  ['Horario de la sede', 'Negocio, Ajustes, Sedes: hora en que abre y cierra. Lo que pidan con la sede cerrada queda para cuando abra.'],
  [
    'Cambiar un plato de la carta: precio, ingredientes, nombre o frase',
    'Negocio, La carta, la categoría y el plato. Al guardar, la caja, la cocina y la página cambian en ese momento. La app corrige tildes y propone frases. Solo se puede desde un equipo del dueño.',
  ],
  [
    'Un plato no sale en la página o en la caja',
    'Puede ser por tres cosas: no tiene precio en esta sede, está marcado como acabado hoy, o está apagado en La carta.',
  ],
  [
    'Confirmar ingredientes de los platos',
    'Negocio, prenzao.com, «Revisar ingredientes». Mientras no los apruebes, la página no muestra qué lleva ese plato.',
  ],
  [
    'Datos legales de la página',
    'Negocio, prenzao.com, «Datos legales»: nombre, NIT, dirección del local, correo y teléfono. Usa la dirección del local, no la de la casa: es público.',
  ],
  [
    'Quejas y peticiones de clientes',
    'Negocio, prenzao.com, «Peticiones y quejas». Hay que responder en máximo 15 días hábiles; el cliente la ve en la página con su número.',
  ],
  [
    'Pago por Bre-B, llave',
    'En la entrada, «Antes de abrir», «Llave Bre-B para cobrar»: escribe la llave y a nombre de quién está. Cada pedido de la página pide un valor exacto y así se sabe de quién es la plata.',
  ],
  [
    'Que los pagos se confirmen solos',
    'En el celular donde llegan los avisos del banco: «Antes de abrir», «Los pagos por llave se confirman solos». Da el permiso y pide que alguien mande una transferencia pequeña para enseñarle cuál es el banco. Funciona aunque la app esté cerrada.',
  ],
  ['PSE y tarjetas', 'Todavía no están prendidas. En la página se paga por Bre-B o en efectivo.'],
  // --- negocio
  [
    'Ver las ventas, reportes, Excel',
    'Negocio, Ventas: por día, a qué hora y qué se vende. Para Excel: Negocio, Ajustes, Copias y archivos, «Ventas para Excel» o «Gastos para Excel».',
  ],
  [
    'Armar el inventario',
    'Negocio, Inventario. Escoge qué insumos cuidar, cómo se compran, cuánto lleva cada plato y cuenta lo que hay. Desde ahí descuenta solo con cada venta y avisa a qué hora se acaba algo.',
  ],
  [
    'Lista de compras',
    'Negocio, Inventario, Lista de compras: sale por proveedor y con cuánto pedir. Se manda por WhatsApp. Cuando llegue, toca el insumo y «Llegó».',
  ],
  [
    'Ver quién hizo qué',
    'Negocio, Registro: entradas, cancelaciones, devoluciones, descuentos y cambios de precio, con hora y persona. No se puede borrar.',
  ],
  [
    'Copia de seguridad, recuperar datos',
    'La app guarda una copia diaria en cada equipo Android. Para sacar una: Negocio, Ajustes, Copias y archivos, «Guardar un respaldo». Para volver: «Recuperar un respaldo», que suma lo que falte sin borrar lo nuevo.',
  ],
  ['Revisar que todo funcione, fallas', 'Negocio, Salud: la página, los equipos, la conexión, las copias y las fallas de hoy.'],
  [
    'Sin internet',
    'La caja y la cocina siguen funcionando sin internet y al volver se ponen al día solas. Dos equipos no se ven entre ellos mientras tanto, y la página deja de recibir pagos a los dos o tres minutos.',
  ],
  [
    'Practicar sin dañar nada',
    'En la entrada, «Aprender a usarla», o Negocio, Ajustes, Copias y archivos, práctica. Son pedidos inventados. Para volver, «Salir de la práctica».',
  ],
];
