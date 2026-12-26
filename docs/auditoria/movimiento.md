# Auditoría de movimiento y detalle · Prenzao

## Alcance y límites
- Solo lectura del código. **Nada se probó en navegador ni teléfono**: lo de sensación, fps e interrupciones es inferido.
- No se pudo verificar la rama `v1-prenzao` ni el commit `607f2d9` (la consola no arrancó: falló `bwrap`).
- Lectura parcial: `app.css` casi todo el movimiento; `estilo.css` web por tramos; de los TSX solo partes. Caja.tsx, Negocio.tsx, Armar.tsx, Pedido.tsx y Pago.tsx no se leyeron. Las notas de esas pantallas tienen menos respaldo.
- Regalo: no encontré `servidor/web/Regalo.tsx` y no pude listar la carpeta. Sin nota.
- Regla del dueño respetada: no se propone quitar ninguna animación, ni confeti ni explosiones.

Rutas relativas a `prenzao-app/`. `app.css` = `src/estilo/app.css`; `estilo.css` = `servidor/web/estilo.css`.

## Notas
| Pantalla | Nota | Lo mejor | Lo que resta |
|---|---|---|---|
| Acceso (PIN, puestos) | 7,5 | Gota del PIN (app.css:3097-3118), temblor | Los pasos de Entrar cambian de golpe |
| Caja | 6,5 | La prensa del pedido (app.css:1578-1623) | Poner un plato salta |
| Cocina | 5,5 | Tiquete claro, timbre y toque | El renglón que más se toca no responde a la vista |
| Domicilios | 5 | Vibración y sonido al cobrar | Entregar solo deja un aviso |
| Negocio | 5,5 | Número prensado (app.css:3735) | Barras y subpantallas sin continuidad |
| Web: portada | 8 | Ola, letras prensadas, pan | Bucles con movimiento reducido |
| Web: agregar plato | 6 | Forma «I», vibración | `.pon` salta de ancho |
| Web: pedido | 5,5 | Hojas que suben | No hay salida ni paso entre preguntas |
| Web: pago | 6 | Prensado al confirmar | Con movimiento reducido el aviso no se ve |
| Web: seguimiento | 8 | Ola que llena, prensa viva | El estado y el avance cambian de golpe |
| Web: regalo | sin nota | | No localizado |

## Hallazgos

Curvas propuestas: salida `cubic-bezier(.23,1,.32,1)`, desplazamiento `cubic-bezier(.77,0,.175,1)`.

### Alto
| Dónde | Hoy | Propuesto |
|---|---|---|
| estilo.css:698-712 + 392-399 | `.fiesta` dura 2,6 s `forwards` y termina en `opacity:0`. Con movimiento reducido dura 0,01 ms: «¡Pago recibido!» no se ve | En `reduce`, otra animación de solo opacidad que conserve los 2,6 s |
| app.css:2919-2926, estilo.css:392-399 | Se acorta la duración pero no las repeticiones; los bucles `infinite` (app.css:2267, 2618; estilo.css:820-826, 918, 979) pueden parpadear | Añadir `animation-iteration-count:1!important` y, donde el estado importa, fundido suave |
| app.css:1727-1799 | `.cosa > button` (marcar plato) sin `:active` ni transición; `.cocido` y `.plancha` saltan | Prensar `.q`: `scale(.9)` 120 ms; fondo 160 ms; tachado que entra con `clip-path` 220 ms |
| src/ui/kit.tsx:316 | `Hoja` devuelve `null` al cerrar: entra con desliz y desaparece de golpe | Salida 180 ms `translateX(1.5rem)` + opacidad, transición reversible y `pointer-events:none` al cerrar |
| servidor/web/App.tsx:62,71,242,274 | Plato abierto y «elige» se desmontan sin salida (estilo.css:2133, 2140 solo entrada) | Bajar 200 ms y velo 160 ms, con transición para poder devolverse a mitad |
| estilo.css:1877-1931 | `.pon` pasa de 3,25 a 6,25 rem, cambia «+» por texto y color de golpe | La «I» se prensa (`scale(.92,1.08)` y vuelve, 220 ms) y el color entra con `clip-path` desde el botón; no animar `width` |

### Medio
| Dónde | Hoy | Propuesto |
|---|---|---|
| app.css:2181 y 3350 | Dos `@keyframes brota`; gana el segundo, así que el aviso hereda la escala de la burbuja | Renombrar `brota-aviso` |
| app.css:1090 | `.gota` usa curva de entrada lenta `cubic-bezier(.6,0,.8,.5)` 300 ms | `cubic-bezier(.77,0,.175,1)`, mismos 300 ms |
| app.css:345-350, kit.tsx:105 | Solo entra el contenido (220 ms); no hay salida | View Transition con salida 140 ms y entrada 220 ms |
| estilo.css:1467, 1480-1482 | `.btn` web: al tocar solo `brightness(.9)`, sin transición de filtro | `scale(.97)` con `transform 140ms` |
| kit.tsx:143-157 | `Boton` no vibra; `Renglon`, `Fichas`, `Contador` sí | `toque.tap()` en `Boton`, sin doblar donde ya hay `success` |
| app.css:1259-1282 | El borde naranja y el contador del plato en Caja aparecen de golpe | Contador entra 160 ms; la cifra se prensa `scaleY(.8)` |
| app.css:816 | El interruptor desliza la bolita (180 ms) pero el texto salta por `padding` | Dos textos fijos con fundido de opacidad 160 ms |
| Seguir.tsx:130-137, 158-161; estilo.css:332-339 | Título, figura y puntos de avance cambian en seco | Fundido 180 ms; la línea se llena con `scaleX` 500 ms y el punto nuevo se prensa |
| Seguir.tsx:121-124 | `.seg-ll` pasa de `translate3d` a `scaleX` en «preparando»: posible salto | Probar en equipo; fundir entre dos capas |
| app.css:2439-2449 | Barras de ventas cambian sin transición | Color 160 ms; al entrar, `scaleY` desde abajo 300 ms, 30 ms entre barras |
| src/acceso/Entrar.tsx:76-150 | Nombre, PIN, huella y olvido se sustituyen de golpe | Entrada 200 ms `translateY(.5rem)` + opacidad |

### Bajo
- app.css:3185 y 3242 animan `font-variation-settings` y `height` (recalculan la disposición). Son poco frecuentes; medir antes de tocar.
- estilo.css:535-541 anima `top`; usar `transform`.
- app.css:2904-2913 y 2919: el movimiento reducido apaga todo; mejor conservar fundidos cortos.

## 5 oportunidades de mayor impacto
1. **Cocina: prensar el tiquete.** Al marcar «hecho», el número se aplasta entre los dos panes (`Pan`, src/ui/hecho.tsx:6) en 260 ms. Es frecuente: corto y sin bloquear el siguiente toque.
2. **Agregar plato (web y Caja): la «I» que prensa** y entrega el número al total de abajo, 220 ms, interrumpible si se toca varias veces.
3. **Cerrar es parte del gesto:** salida para `Hoja`, plato abierto y velo.
4. **Seguimiento: la onda lleva el cambio.** El estado nuevo entra detrás del borde de ola (el mismo trazo de estilo.css:977) y la línea de avance se llena. En «¡Pago recibido!», cambiar el círculo por esa onda que sube, sin quitar el momento.
5. **Domicilios: «Entregado» prensado.** Los panes cierran sobre el número del pedido, 500 ms, como `Hecho` (pedidos poco frecuentes por persona).

Antes de todo, corregir los dos fallos de movimiento reducido.

## Pendiente de verificar
Probar en teléfono real y con «reducir movimiento»: cierres a mitad de camino, fps de `clip-path` y olas, y el salto de `.seg-ll`.

## Skills
Cargadas: emil-design-eng, find-animation-opportunities, animation-performance, gsap-core, huashu-motion, interrupt-ui. `review-animations` existe, pero solo la puede invocar el usuario. El `package.json` de la app no trae GSAP.
