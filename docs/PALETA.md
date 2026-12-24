# Paleta calibrada

Punto de partida: `color/paleta.json` del repo prenzao-marca. 24 de diciembre de 2026. **Borrador para auditar.**
Cálculos con ColorAide 8.18: ΔE2000 (menos de 2 no se nota, más de 10 es otro color) y contraste WCAG.

| Color | Repo | Ahora | Cambio | Por qué |
|---|---|---|---|---|
| Naranja Brasa | #E65404 | **#E65404** | 0 | Es la firma. En pantallas de gama amplia se muestra con más croma: `display-p3 .857 .345 .09` |
| Espresso Tostado | #30261D | **#241B13** | ΔE 3,5 | Sobre naranja el contraste sube de 3,97 a 4,54: por fin se puede escribir letra pequeña encima. Queda a ΔE 15,5 del café de Burger King |
| Crema Ajo | #EFDBB4 | **#EFDBB4** | 0 | |
| Papel | #F7F0E2 | **#FBEED1** | ΔE 5,3 | El de antes estaba a ΔE 1,6 del crema de Burger King (#F5EBDC): casi el mismo, y es el crema que usan todas las páginas hechas con IA. Ahora está a 4,9 y es más cálido |
| Dorado Plancha | #E1A526 | **#E1A526** | 0 | |
| Verde Cilantro | #006939 | **#006939** | 0 | Solo para decir «sí», «listo» o «abierto» |

## Contraste

| Combinación | Antes | Ahora | Uso |
|---|---|---|---|
| Papel sobre naranja | 3,29 | 3,24 | Letra de 19 px en negrita para arriba |
| Espresso sobre naranja | 3,97 | 4,54 | Letra pequeña |
| Espresso sobre papel | 13,03 | 14,71 | Todo el texto |
| Espresso sobre dorado | 6,77 | 7,74 | Precios y avisos |
| Papel sobre verde | 6,01 | 5,93 | Estados |

## Reglas

1. Naranja, dorado y verde nunca van juntos en una pieza. Es la combinación de Qbano, el competidor más parecido.
2. Naranja y verde se confunden para quien no ve el rojo (ΔE 10,7): un estado siempre lleva palabra.
3. Un color suelto no se puede registrar como marca; una combinación con una forma, sí (Decisión 486, art. 135 h). Lo que protege a Prenzao es el logo con sus panes, no el naranja.

## Qué hay que igualar

- El repo prenzao-marca y las instrucciones del proyecto todavía dicen los tonos de antes (`#E35205`, `#F2A900`, `#382F2D`, `#EFDBB2`, `#F7F0E2`, `#00843D`).
- Para imprenta mandan los Pantone; falta la prueba de color en papel.
