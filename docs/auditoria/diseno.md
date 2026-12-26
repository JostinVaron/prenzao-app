# Auditoría visual Prenzao 6.4 (jurado, solo lectura)

Borrador: Jostin decide. Base: 21 capturas. Movimiento no evaluado (imágenes fijas). Medidas en px CSS. Paleta de `color/paleta.json`: Naranja `#E65404`, Espresso `#30261D`, Crema `#F7F0E2` (pantalla) / `#EFDBB4`, Dorado `#E1A526`, Verde `#006939`.
Aviso: las capturas parecen usar un Espresso más oscuro y otro crema que `paleta.json` (conflicto ya anotado en AUDITORIA.md con `docs/PALETA.md`). Es a ojo, sin medir píxeles.

## Veredicto
No es genérica por la letra ni por el color. Lo es porque casi todo es **caja redondeada o píldora del mismo peso, apilada sobre crema, con media pantalla vacía**.

**Propio (conservar y extender):** la familia Prenzao en títulos; el precio `$33.000` con `$` y miles volados; la **prensa** (dos panes que aprietan un número: Negocio, pago, seguimiento); el borde ondulado aplastado; las barras con cintura; la web de carta con foto grande; el número de turno gigante.
**De plantilla:** píldoras crema iguales (Cobrar, Ventas); lista de tarjetas con borde fino (Domicilios, Caja); filas etiqueta-valor con hairline (Ventas); columna centrada de 544 px en escritorio; botones oscuros en tercios (pie de Cocina).

## Notas (jerarquía / marca / detalle)

| Pantalla | J | M | D |
|---|---|---|---|
| tab-inicio | 6 | 8 | 6 |
| tab-caja-cuenta | 6 | 5 | 6 |
| tab-cobrar | 4 | 4 | 4 |
| tab-cocina-llena | 8 | 7 | 6 |
| tab-cocina-tarde | 5 | 6 | 4 |
| tab-domicilios-lista | 3 | 3 | 4 |
| tab-negocio | 7 | 8 | 6 |
| tab-ventas | 5 | 4 | 5 |
| cel-inicio | 5 | 7 | 3 |
| cel-caja | 6 | 5 | 6 |
| cel-cobrar | 4 | 4 | 4 |
| cel-domicilios-ruta | 4 | 4 | 3 |
| web-inicio | 8 | 9 | 7 |
| web-agrega | 5 | 7 | 5 |
| web-plato | 7 | 7 | 7 |
| web-pedido | 5 | 5 | 6 |
| web-pago | 8 | 9 | 7 |
| web-seguir-a | 6 | 8 | 3 |
| web-regalo2 | 7 | 5 | 5 |
| webpc-inicio | 8 | 8 | 6 |
| webpc-pedido | 3 | 3 | 5 |

## Defecto principal y propuesta

**tab-inicio.** Cuatro franjas (buscador, aviso, turno, puestos) pesan parecido; la tarjeta Cocina queda como un bloque negro con dos óvalos.
→ Fundir "Antes de abrir" y "Ahora" en una franja Dorado `#E1A526` de 752×96. Caja 752×360 en Naranja con la comanda 570 asomando; Cocina, Domicilios y Negocio en tres de 240×280. En Cocina, los panes cerrados (hueco 8) si está al día y abiertos según los pedidos en cola, con el número a 112 entre ellos.

**tab-caja-cuenta.** Rejilla de catálogo: foto pequeña en caja dentro de tarjeta, idéntica 22 veces; la cuenta es apenas un total en la esquina.
→ Quitar borde y marco interior: foto recortada de 264×150 sobre el fondo, nombre Bold 22 debajo, precio 20 volado. Lo elegido: número Bold 40 en Naranja junto al nombre, sobre una base `#EFDBB4` con borde ondulado. Total a 40 px, pegado a "Cobrar".

**tab-cobrar.** 570 px vacíos (43 % del alto), total repetido arriba y abajo, 13 píldoras iguales.
→ Total una sola vez: bloque Naranja 800×240 con la prensa (panes crema 455×60) y `$33.000` a 96. Medios en 4 columnas 182×88 (Efectivo doble). "¿Con cuánto paga?" como billetes de 368×120, valor a 36 y vuelto a 24 en Verde `#006939`. Ocupar hasta y=1300 y quitar el pie.

**tab-cocina-llena.** Buena, pero 340 px vacíos en la comanda y "Siguen" es una lista genérica con tres "10 min" iguales.
→ Platos a 40 px y cantidad en ficha de 88×88; la nota "sin cebolla" a 28 en Dorado y ancho completo. "Siguen" en tres fichas verticales 240×140, número 56, con barra de prensa que se cierra según el tiempo.

**tab-cocina-tarde.** El atraso es **menos urgente que lo normal**: Dorado, cabecera más baja (88 contra 106) y número "1" diminuto; 730 px vacíos.
→ Atraso: cabecera Naranja `#E65404` de 800×240, número 160, "3 min tarde" 40 en crema y panes de la prensa cerrándose sobre el número. A tiempo: cabecera crema. Platos a 48.

**tab-domicilios-lista.** La pantalla más de plantilla: tres tarjetas blancas, radios vacíos y 800 px de nada. Dirección, plata y pedido pesan igual.
→ Cada pedido es una bolsa de 752×240: número 80 en bloque Dorado de 176, dirección Bold 32, "Pagado" en Verde o "Cobra $X" en Naranja. Abajo, fija, la ruta punteada del mosaico de Inicio (752×200) que suma paradas al marcar, y botón "Salir con 2" de 752×96 Naranja.

**tab-negocio.** Cabecera de prensa excelente; debajo, mosaico bento con cajas crema vacías (Equipo, Registro, Inventario).
→ Esas tres más Salud y Ajustes en filas de 72 sin caja, título Bold 24. El alto liberado va a la prensa (800×360, cifra 96) cuyos panes se separan según la meta del día, solo si la meta existe como dato.

**tab-ventas.** Panel SaaS: píldoras, filas con hairline, barras rectas grises; la tarjeta Naranja tiene 500 px muertos.
→ `$839.500` a 104 dentro de la prensa, con "37 pedidos, $22.689 cada uno" debajo. Barras con la cintura de Inicio, 88 de ancho, Espresso al 20 % y la punta en Naranja. Medios de pago como un solo pan cortado en tres tajadas, 752×88.

**cel-inicio.** Roto: "1 por hacer" tapa el pan de Cocina, el ticket corta "1 Prenza..." y el turno cae en 4 líneas.
→ Tarjetas de 160×184; texto arriba (80 px) y dibujo en zona exclusiva abajo (96 px). Ticket solo con número 40. Turno: texto a una línea y botón de 328×52 debajo.

**cel-caja.** Cabecera naranja de dos pisos (116) más buscador y categorías: la comida empieza en y=322.
→ Cabecera de 64 con "4 por cobrar" como sello de número; buscador como botón de 48 en la fila de categorías. Fotos de 156×110 sin marco.

**cel-cobrar.** Nube de 7 píldoras de anchos al azar; el total queda escondido abajo a 24 px.
→ Total 64 en prensa, arriba (328×120). Medios en rejilla 3×2 de 104×64 y "Aún no paga" como enlace. Vuelto en filas de 328×64.

**cel-domicilios-ruta.** Seis estilos de botón compitiendo, aviso Verde de 106 px y "Entregar en caja" cortado.
→ Aviso a 56. Dirección Bold 36 sobre bloque Dorado. Mapa, Llamar y Escribir en tres de 104×64, iguales, en Espresso. "Entregado" 328×72. Lo demás tras "No lo pude entregar".

**web-inicio.** Lo mejor. Debajo, lista plana y repetitiva; la categoría arriba choca con la dirección truncada "11:59 p...".
→ Horario en una sola línea corta a 13 px sin truncar. Cada 4 platos, una foto a sangre de 360×200 sin texto encima. Activo: la franja Naranja con ondulado arriba y abajo.

**web-agrega.** Tres capas abajo (oferta, enlaces, carrito) se comen 228 px de 800.
→ Una sola barra Espresso de 88; la oferta sube como fila de 72 dentro de la lista, bajo la Criolla. "Cambiarle algo" y "Ya no lo quiero" en la ficha del plato.

**web-plato.** Formulario de delivery cualquiera: radios circulares y divisores.
→ Extras como fichas de 156×140 con su foto, que al elegirse caen entre dos panes dibujados fuera de la foto. Aro Dorado de 4 px en lo elegido.

**web-pedido.** Carrito genérico: miniatura, stepper, hairlines y textarea con tirador del navegador.
→ El pedido como comanda crema `#EFDBB4` de borde ondulado, 328 de ancho, foto 96×96, total Bold 48 volado al pie. Quitar el tirador (`resize:none`).

**web-pago.** Muy propia. Los pasos 1-2-3 son lo más estándar y el 3 queda cortado.
→ Bloque Naranja de 320 de alto (hoy 430), cifra 80. Los tres pasos caben antes de y=800; copiar en botones de 96×48.

**web-seguir-a.** Error visible: el texto cae sobre la ola Naranja, partido en dos fondos. La **W en Bold se lee como H** ("H2"; igual "W1" en Cocina). Revisar glifo.
→ La ola empieza 32 px bajo el párrafo. Cuatro estados como la prensa: panes separados 160, 96, 40 y 8 px (con su animación actual intacta). Puntos de progreso fuera.

**web-regalo2.** Casa en líneas finas, ladrillos, lápiz y regla: decorado de render IA; la marca solo está en la caja.
→ Fondo plano Espresso, caja al 90 % del ancho (324), sin utilería. "100% de regalo" a 48 en Dorado. La caja se abre entre los dos panes de la prensa.

**webpc-inicio.** "PRENZAOS" dos veces (128 y 56) y categorías cortadas en "M".
→ Quitar el título del panel; lista desde y=80 con nombres a 26. Categorías en columna o en dos filas dentro de los 717 px de la foto.

**webpc-pedido.** La vista de celular estirada: 368 px vacíos a cada lado.
→ Dos columnas: comanda ondulada Naranja de 480 fija a la izquierda (x=64) con foto y total 96 en prensa; formulario de 600 a la derecha (x=616). Sin barra inferior.

## Las 5 más débiles
1. tab-domicilios-lista
2. webpc-pedido
3. cel-domicilios-ruta
4. tab-cobrar (y cel-cobrar, mismo defecto)
5. tab-cocina-tarde

## Regla transversal
**La prensa como gramática:** el número que importa (total, turno, atraso, venta) va siempre entre los dos panes, y la distancia entre ellos cuenta el estado. Solo una prensa por pantalla; el resto, sin caja.
