# Películas: la historia de Prenzao y la capacitación
Todo se dibuja con código a partir de la letra, el logo y la paleta. Los videos terminados no se guardan aquí porque pesan mucho.

- `marca.html`: la historia, vertical 1080 × 1920, 78 s a 110 pulsos por minuto. Cada escena empieza en un tiempo de la música (`S`).
- `taller.html?c=02_pedido`: un capítulo de la capacitación, 1920 × 1080. `todo.js` es el capítulo 0.
- `capturar.py`: usa la app y la página de verdad y guarda cada pantalla, dónde se toca y qué dice. Si cambia la app, se corre otra vez y los capítulos salen al día.
- `son.py` y `son_taller.py`: música y sonidos, hechos aquí. No hay pistas de nadie.

## Volver a hacerlos
1. App de prueba en el 4180 y servidor en el 8787 (`servir.sh`), y `python3 capturar.py`. Deja las fotos en `t/` y el guion en `cap.json`.
2. Una carpeta con estos archivos, `cap.json` y `f/` con esas fotos, las letras `Prenzao-Bold`, `PrenzaoSans-Regular`, `PrenzaoSans-Bold` y `PrenzaoCondensed-Bold` en woff2 y las fotos aprobadas que nombra `marca.html`. `f/pan.png` es el pan de la foto de la plancha, recortado.
3. `python3 -m http.server 8099` en esa carpeta.
4. `python3 filmar.py marca.html --ver 2,10,25` arma una hoja de cuadros para revisar antes de filmar.
5. `python3 son.py`, y `bash render.sh marca.html marca 77.5636 2 -14`. Para un capítulo: `python3 son_taller.py 02_pedido` y `bash render.sh "taller.html?c=02_pedido" 02_pedido <segundos> 2`.

La llave que se ve en los videos es «@ejemplo» y los pedidos son inventados.
