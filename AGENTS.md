# Instrucciones para cualquier IA que siga este proyecto

Prenzao vende prenzaos y comidas rápidas en Bogotá. Este repo tiene dos cosas: la **app del equipo** (`src/`, `android/`) y la **página de los clientes con su servidor** (`servidor/`). El dueño es Jostin: **él aprueba todo; lo tuyo es borrador**.

## Lee en este orden
1. `docs/CONTINUAR.md`: en qué va, qué sigue y qué está por decidir.
2. `docs/SISTEMA_7.md`: el diseño de la versión 7, qué le gustó y qué rechazó.
3. `docs/AUDITORIA_7.md`: medidas de todas las pantallas y lo que falta para ser una app de empresa grande.
4. `docs/SEGURIDAD_7.md`: qué se cerró y qué sigue abierto.
5. `docs/NORMA.md`: 62 puntos que se revisan solos.
6. La marca vive en otro repo, `prenzao-marca` (letra, logo, paleta, fotos, `datos/menu.json`).

## Qué publica cada rama
| Rama | Qué pasa al subir |
|---|---|
| `v1-prenzao` | **Publica en prenzao.com, que ven clientes.** Solo con un sí explícito de Jostin |
| `pruebas` | Publica en pruebas.prenzao.com. También se le pregunta |
| `main` | Compila el APK |
| `propuesta-7` | No publica nada. **Aquí está el trabajo nuevo** |
| `respaldo-5.2`, `respaldo-6.3` | Versiones viejas para volver atrás |

## Reglas que Jostin repite
- Nada genérico ni con cara de plantilla. Solo letra, logo y colores Prenzao. Sin emojis.
- **No encerrar las cosas entre dos panes.** Los panes quedan en el logo.
- **Una sola curva suave por borde.** Las olas repetidas hacen sierra y no dejan leer.
- Nada de botones cilíndricos comunes: el botón es la «I» de Prenzao Bold acostada, y la barra que la lleva repite su curva por fuera, como encajan el 1 y el 6 de la letra, sin pegarse.
- No quitar animaciones. Lo animado es la letra que se prensa y la comida, no adornos.
- Nada de texto, flechas ni etiquetas encima de la comida. Las imágenes son renders: se dice «imágenes de referencia».
- Se dice «prenzaos», nunca «prenzados» (los `id` del código sí dicen `prenzado-`: no los cambies).
- Al cliente no se le menciona la IA. No inventes reseñas, promociones, cifras, horarios ni ingredientes.
- Si un dato no está, se pide. `precio_cop: null` no se rellena. Los platos con `conflicto: true` no publican ingredientes.
- No dibujar el tráiler por fuera sin fotos. No usar el logo oficial de Bre-B, solo el texto.
- Descuentos, nunca recargos. Primero se paga y después se cocina, salvo que el dueño diga otra cosa.
- Los cupones de Navidad que ya se entregaron tienen que seguir sirviendo (`/?regalo=CODIGO`).
- Nunca pidas ni escribas claves en el chat ni en el código: van en los secretos de GitHub y Cloudflare.
- No pongas pedidos de prueba en prenzao.com.

## Cómo hablarle a Jostin
Español colombiano, corto y directo. Tablas para números, viñetas para acciones. No es técnico: si él tiene que hacer algo, paso a paso y listo para copiar. Cada cifra dice CONFIRMADA, ESTIMADA o SUPUESTO con su fecha. Máximo 3 o 4 preguntas y solo si son críticas. Si algo está mal, se le dice de frente.

## Correr y probar
```bash
npm install && (cd servidor && npm install)
npm run dev                                   # la app
bash herramientas/revisar/srv.sh app          # servidor de mentiras en 8787 y app en 4180
npx tsc --noEmit && npx tsc --noEmit -p servidor
npx vitest run                                # 111 cuentas
node pruebas/norma.mjs                        # 62 puntos
bash pruebas/todo.sh                          # todo de punta a punta, 16 grupos (~12 min)
bash pruebas/todo.sh carta                    # uno solo
```
Las pruebas usan Playwright para Python. Prueba lo que cambiaste una vez y corre todo al final.

## Al terminar
Actualiza `docs/CONTINUAR.md` con lo que cambió. Una rama por propuesta. No subas a `v1-prenzao` ni a `pruebas` sin permiso.
