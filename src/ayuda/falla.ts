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
