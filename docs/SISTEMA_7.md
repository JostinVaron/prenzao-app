# Sistema de diseño 7 (borrador)

Una idea manda: **la letra se prensa**. Prenzao Prensa tiene un eje, `PRNS` de 0 a 100, que aplasta la letra. Con eso se responde a cada acción; no hacen falta adornos.

## Piezas
| Pieza | Qué es | Dónde |
|---|---|---|
| **I acostada** | El botón. Extremos llenos y cintura suave | `.btn` |
| **Encaje** | Barra que lleva una «I» y repite su curva por fuera, con separación pareja. Sale del 1 y el 6: encajan sin tocarse. Es un `clip-path: shape()`; `--B` es el ancho del botón. Donde no existe `shape()` queda un borde redondo | `Encaje` en `servidor/web/piezas.tsx`, `.enc` en los dos `siete.css` |
| **Prensado** | Texto que se aplasta al aparecer o cambiar | `Prensado` |
| **Gota** | La del logo: puntos, paradas, avance, carga | `GotaS`, `.parada .orden` |
| **Bandeja** | Plato en bandeja negra con papel del logo, fondo transparente | `Bandeja` |
| **Escenario** | Lo pedido, vivo: mesa Toscana, bolsa con rayos X o moto | `Escenario.tsx` |
| **Horas** | El día dibujado de cada sede y dónde va la hora | `Inicio.tsx` |

## Reglas
- La jerarquía la hacen el tamaño y el color, no las cajas. Antes de poner una tarjeta, prueba con una línea.
- Una acción principal por pantalla, abajo, al alcance del pulgar.
- Una curva por borde. Nunca una ola que se repite.
- Bold desde 24 px, Sans desde 18 en la app. Toques de 44 px o más.
- Contraste medido (25-dic-2026, con código): papel sobre naranja 3,29; espresso sobre naranja 3,97; espresso sobre papel 13,03; dorado sobre espresso 6,77; papel sobre verde 6,01. Sobre naranja, solo letra grande y gruesa.
- Verde es plata que ya está o cosa lista. Dorado es atención. Naranja es la acción o el atraso.

## Cocina: por qué se ve así
A 2 metros una letra necesita cerca de 10 mm de alto (regla de 1/200 de la distancia, FAA; 16 a 22 minutos de arco). La Tab A11 tiene unos 7 px por mm (ESTIMADO, densidad supuesta). «Mexicano» mide unos 9,9 mm. «Prenzao» va pequeño porque se repite; lo que distingue al plato va gigante. Falta probarla con quien cocina.

## Lo que ya rechazó
Panes enmarcando todo. Olas en sierra. Cápsulas comunes. Diseños simples con cajas iguales. Tráiler en vectores («parece una caravana»). Efectos y frases con cara de IA. Texto encima de la comida.

## Ideas sin programar
- **Vueltas con billetes** (opción B de Cobrar): decir qué billetes entregar. Baja errores del cajero nuevo.
- **Encaje C en más sitios:** «Te dio» y «Devuelve» como dos piezas que encajan. Sirve para cuadre de caja (lo que debe haber y lo que hay) y para comparar sedes.
- **Pantalla del cliente** en la caja: el pedido armándose en la bandeja mientras el cajero marca.
- **Temporada:** la mesa cambia de objeto (hojas, luces) sin tocar la carta. No hay promoción aprobada.
- **Sonido propio** al confirmar: el golpe corto de la plancha.
- **Medir de verdad:** cuánta gente agrega, llega al pedido y paga, sin guardar datos personales.
