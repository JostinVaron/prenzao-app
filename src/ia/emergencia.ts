// Lo que no puede esperar a internet ni quedar a criterio de una IA. Texto fijo, tomado el 24-dic-2026 de:
// quemaduras: Mayo Clinic y gpnotebook (agua corriente fresca 10 a 20 min, sin hielo) · atragantamiento: Cruz Roja Americana y Mayo Clinic (5 golpes, 5 compresiones)
// fuego y gas: Bomberos de Bogotá (bogota.gov.co): nunca agua, tapar, cerrar el gas, no tocar interruptores, salir y llamar al 123.
import { llano } from '../nucleo/texto';

const L: [RegExp, string, string[]][] = [
  [
    /atragant|se (esta )?ahog|no puede respirar|asfixi/,
    'Atragantamiento: actúa ya.',
    [
      'Si tose con fuerza, déjalo toser y no le pegues en la espalda.',
      'Si no puede hablar, toser ni respirar: que alguien llame al 123 mientras tú ayudas.',
      'Inclínalo hacia adelante y dale 5 golpes entre los omóplatos con la base de la mano.',
      'Luego 5 compresiones: puño arriba del ombligo, hacia adentro y hacia arriba. A una embarazada, en el pecho.',
      'Alterna 5 y 5 hasta que salga o respire. Si se desmaya, empieza reanimación si sabes hacerlo y sigue con el 123 en altavoz.',
    ],
  ],
  [
    /(alergi|choque|ronchas?).*(respir|hinch|cierra|garganta|grave)|se (le )?(esta )?hinch|anafil/,
    'Puede ser una reacción alérgica grave: llama al 123 ya.',
    [
      'Si se le hinchan los labios o la lengua, le cuesta respirar o se marea, no esperes a ver si pasa.',
      'Pregúntale si carga epinefrina (autoinyector) y ayúdale a usarla como dice su empaque.',
      'Acuéstalo con los pies en alto. Si le cuesta respirar, déjalo sentado. No lo dejes solo.',
      'Guarda el plato y di exactamente qué llevaba.',
    ],
  ],
  [
    /huele a gas|olor a gas|fuga de gas|escape de gas|se sale el gas/,
    'Fuga de gas: cierra y salgan.',
    [
      'Apaga las llamas y cierra la llave de la pipeta o el registro, si puedes hacerlo sin riesgo.',
      'No prendas ni apagues luces, no enciendas nada y no uses el celular adentro.',
      'Abre puertas. El gas de pipeta se queda abajo, cerca del piso.',
      'Saca a todos y llama al 123 desde lejos. Nadie vuelve a entrar hasta que lo digan.',
    ],
  ],
  [
    /se (prendio|incendi)|incendio|hay fuego|en llamas|candela|se esta quemando (la|el|todo)/,
    'Fuego en la cocina: nunca le eches agua al aceite.',
    [
      'Si es una sartén o la freidora: apaga el gas y tápala con una tapa. No la muevas ni la destapes.',
      'Si es pequeño y tienes salida a la espalda, usa el extintor apuntando a la base.',
      'Si no se apaga enseguida o hay mucho humo: cierra el gas si puedes, saca a todos y llama al 123 desde afuera.',
    ],
  ],
  [
    /\b(se|me) (me |le )?quem(o|e)\b|quemadura|quemad[oa] (la|con)|se corto con aceite|le cayo aceite/,
    'Quemadura: agua ya, y sin hielo.',
    [
      'Aléjate del calor y pon la quemadura bajo agua corriente fresca, no helada, por 20 minutos.',
      'Quita anillos, pulseras y ropa cerca, antes de que se hinche. Lo que esté pegado a la piel no lo jales.',
      'Nada de hielo, crema dental, mantequilla ni aceite. No revientes las ampollas.',
      'Cúbrela con una gasa limpia, sin apretar.',
      'Llama al 123 o ve a urgencias si es grande, profunda, blanca o negra, si es en cara, manos, pies o genitales, o si fue con corriente.',
    ],
  ],
  [
    /\b(se|me) (le )?cort(o|e)\b|cortad(a|ura)|sangr/,
    'Cortada: presiona fuerte.',
    [
      'Presiona directo con un trapo o gasa limpia, sin destapar a cada rato, y sube la mano por encima del corazón.',
      'Si hay algo clavado, no lo saques.',
      'Si la sangre no para después de 10 minutos de presión, sale a chorros o se ve muy profunda: 123 o urgencias.',
      'Bota la comida que haya tocado la sangre y lava la mesa y el cuchillo antes de seguir.',
    ],
  ],
  [
    /se desmay|inconsciente|no responde|convulsi|infarto|dolor en el pecho/,
    'Llama al 123 ya y ponlo en altavoz.',
    [
      'Mira si responde y si respira. Díselo al 123 y haz lo que te indiquen.',
      'Si no respira normal, empieza reanimación si sabes: 30 compresiones fuertes en el centro del pecho, y sigue.',
      'No le des comida ni bebida. Despeja el espacio y que alguien espere la ambulancia afuera.',
    ],
  ],
  [
    /nos (estan )?rob|atrac|nos asalt|tiene (un )?(arma|cuchillo|pistola)/,
    'Nadie se hace el valiente: entrega lo que pidan.',
    [
      'No discutas ni lo persigas. Mira cómo es sin quedártele viendo.',
      'Cuando se vaya, cierra y llama al 123.',
      'No toquen nada de lo que tocó. Después anoten la hora y cuánto se llevó: en la app, «Meter o sacar plata», con la razón.',
    ],
  ],
];
/** «se quemó el pan» no es una emergencia. */
const COMIDA =
  /(quem|cort)\w* (el|la|los|las|un|una|unos|unas) (pan|panes|carne|pollo|papas?|queso|prenzao|hamburguesa|salsa|cebolla|tomate|plato|tocineta|patacon|salchicha|luz|internet|agua|bombillo)/;
export function emergencia(q: string): { t: string } | null {
  const k = llano(q).replace(/[¿?¡!.,]/g, ' ');
  if (COMIDA.test(k) || /(como|cuando) (hago|se hace)|video|manual|promo/.test(k)) return null;
  const x = L.find(([r]) => r.test(k));
  return x ? { t: [x[1], ...x[2].map((y) => `- ${y}`)].join('\n') } : null;
}
