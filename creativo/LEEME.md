# Lo creativo y cómo se hace

| Carpeta | Qué trae |
|---|---|
| `escenas/` | Bandejas, papel, moto y mesa. `charola.py` y `mesa.py` y `moto.py` son de Blender (`bpy`); `papel.py` dibuja el papel con el logo; `arma.py` pone el recorte aprobado de cada plato sobre la bandeja; `exp.sh` exporta a `servidor/web/estatico/bandeja/`; `motoexp.py`, la moto |
| `muestra/` | Convierte la página en una muestra navegable sin servidor: `muestra.py` la arma, `shim.js` hace de servidor de mentiras, `pm.py` la recorre |
| `prompts/` | Prompt para imagen y video del prenzao |

Las rutas `/home/claude/...` de los scripts son del equipo donde se hicieron: cámbialas por las tuyas. Las fotos de los platos salen de `prenzao-marca/fotos-productos` (`git lfs pull`).

Reglas: bandeja negra, papel con el logo actual, mesa oscura, luz cálida, sin rayas de parrilla, sin texto sobre la comida. Son renders.

Videos terminados: `git fetch origin creativo-videos && git checkout creativo-videos`. El código de cada uno está en `publicidad/peliculas/`.
