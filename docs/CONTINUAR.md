# Dónde vamos (25-dic-2026)

El 26 dic 2026 Jostin pidió publicar y compilar la **7** (versión 7.0.0). La 6.4 quedó guardada en `respaldo-6.4`: para volver atrás, subir esa rama a `v1-prenzao`. Verifica en GitHub Actions cómo terminó.

## Qué pidió
> «quiero es premio UX en absolutamente todo, empezando por la pagina web […] una página web completa de prenzao (y todas sus funciones y páginas extra) […] y una app mejorada de lo que ya tenemos para nuestros empleados […] pos/administrativa/inteligente/funcional para una empresa grande»

## Qué dijo de los bocetos
| Pantalla | Su comentario | Qué se hizo en la 7 |
|---|---|---|
| Todo | «Esa manía de encerrar todo en sandwiches […] se ve como un recurso demasiado explotado» | Los panes salieron de toda la app y la página |
| Cocina | Sí, si es la mejor para un cocinero y se lee | Nombre del plato de 9,9 mm de alto en la Tab A11, nota en franja completa, color según el atraso |
| Cobrar | «tantas ondulación […] generan un efecto sierra» y pidió más propuestas | Tres opciones en `docs/propuestas/cobrar_tres_opciones.jpg`. La A está programada |
| Domicilios | «mejoró en creatividad, falta refinar» | Ruta con paradas en gota y dirección gigante |
| Pedido del cliente | «wow, mejoró mucho», pero con botones cilíndricos comunes | Encaje: la barra repite la curva de la «I» |

## Qué hay en la 7
**Página:** inicio con bandejas que se deslizan, carta, pedido que se arma en vivo (mesa, bolsa con rayos X, moto), pago, seguimiento, historia, sedes, alianzas, contacto, ayuda, términos y datos. Menú a pantalla completa y barra viva del pedido.
**App:** Cocina, Cobrar, Domicilios y Caja nuevas; en Ventas, «Rumbo» (cómo va el día contra el mismo día de otras semanas y con cuánto cerraría, por sede) y «Lo que más deja» (ganancia por plato).
**Seguridad:** ver `docs/SEGURIDAD_7.md`.

Para verla navegando, sin servidor: https://claude.ai/artifact/UZiDMkKcsBV581sLvZVANV (privada de Jostin). Se vuelve a hacer con `creativo/muestra/`.

## Decide Jostin
1. ¿Se publica la 7 en pruebas.prenzao.com?
2. Cobrar: A «Las vueltas» (1 toque), B «El cajón» (dice qué billetes devolver, 2 toques) o C «Te dio y devuelve» con teclado (4 toques, usa el encaje del 1 y el 6).
3. Decidido 26 dic: no va lema («suena IA»). El inicio dice solo «Prenzaos».
4. Texto de la historia (`servidor/web/Paginas.tsx`). Sale del guion de «La luz», que tampoco ha aprobado. El inicio dice que en El Tunal «también prende la plancha»: solo vale si ya abrió.
5. Ingredientes de los 22 platos con conflicto y precios que faltan.
6. Decidido 26 dic: Tunal NO ha abierto. Se ve «Aún no abre» y el servidor rechaza pedidos (variable `POR_ABRIR` en `servidor/wrangler.jsonc`; quítala el día que abra, y en `datos.ts` la línea `s.id !== 'tunal'`). Antes: ¿Cuándo se prende «Ya vendemos de verdad»?
7. Qué app de banco avisa los pagos y si ya existen las llaves de Wompi.
8. Voz real y fotos del tráiler para el video «La luz».

## Contradicciones que hay que cerrar
- **Tres paletas.** El código usa `paleta.json` (#E65404, #E1A526, #30261D, #EFDBB4, #006939). Las instrucciones de su proyecto dicen #E35205, #F2A900, #382F2D, #EFDBB2 y #00843D.
- La marca pide crema sobre naranja. Da 3,29 a 1: solo cumple en letra grande y gruesa. En la 7 no hay letra pequeña crema sobre naranja.
- La W de Prenzao Bold se lee como H en «W12». Por ahora esa W va en Prenzao Sans; lo de fondo es redibujarla.
- Domicilio: el 22-dic era en bicicleta y a pie; el 25-dic pidió moto.

## Sigue, en orden
1. Que la vea Jostin y corregir lo que diga.
2. Subir a `pruebas` con su permiso y probar en su celular, un iPhone y la Tab A11. Nada de esto se ha visto en un teléfono real.
3. Terminar el escaneo de seguridad (`docs/SEGURIDAD_7.md`).
4. Llevar a la app el resto de pantallas que solo cambiaron de color y forma: Inventario, Equipo, Registro, Ajustes, Salud, cierre de caja.
5. Lo que falta para empresa grande (`docs/AUDITORIA_7.md`), empezando por factura electrónica, impresora y datáfono.

## Mapa de lo creativo
| Qué | Dónde |
|---|---|
| Capturas de la 7 | `docs/propuestas/` |
| Bandejas, papel, moto y bolsa: cómo se hacen | `creativo/escenas/` |
| Prompt de imagen y video | `creativo/prompts/` |
| Videos de marca y capacitación: código | `publicidad/peliculas/` |
| Videos terminados | rama `creativo-videos` |
| Panfletos y tarjetas QR | `publicidad/` |
| Lienzo de bocetos de la página | https://claude.ai/artifact/FUhpSi5U29PkPgP1Rcs7gg (privado) |
| Requisitos, contingencia, cupones, guiones y estados 6.1 a 6.4 | Proyecto de Claude «Prenzao - Negocio Plan y Ejecución», carpeta `PRENZAO/` |


## 26 dic 2026

- Cobrar en efectivo es la opción C (`src/ui/cobrar.tsx`, `src/ui/vueltas.tsx`). Los videos de capacitación todavía muestran la pantalla vieja de cobrar.
- A Jostin le gusta la interfaz de domicilios «¿Cuáles llevas?»: no cambiarla.
- El repo quedó público el 25-26 dic: pedirle que lo vuelva privado.
