# Auditoría Prenzao 6.4 · 25 de diciembre de 2026

Commit `607f2d9`, rama `v1-prenzao`. Todo en local, con datos inventados. No se cambió código ni se publicó nada. **Las propuestas son borradores: decide Jostin.**

## Nota por pantalla (0 a 10)
La nota es criterio del auditor. Promedio de todas: **6,7**. Meta: 9.

| Pantalla | Jerarquía | Marca | Toques | Estados | Accesibilidad | Movimiento | Nota |
|---|---|---|---|---|---|---|---|
| Regalo | 8 | 8 | 9 | 8 | 9 | 8 | 8,3 |
| Inicio y carta web | 8 | 9 | 9 | 8 | 8 | 8 | 8,3 |
| Seguimiento web | 7 | 9 | 9 | 6 | 7 | 8 | 7,7 |
| Acceso y PIN | 7 | 7 | 8 | 8 | 8 | 7,5 | 7,6 |
| Pago web | 8 | 9 | 8 | 6 | 7 | 6 | 7,3 |
| Negocio | 7 | 8 | 8 | 7 | 8 | 5,5 | 7,2 |
| Agregar plato web | 6 | 7 | 9 | 8 | 7 | 6 | 7,2 |
| Inicio de la app | 6 | 8 | 8 | 5 | 8 | 7 | 7,0 |
| Plato web | 7 | 7 | 8 | 5 | 8 | 6 | 6,8 |
| Caja | 6 | 5 | 9 | 6 | 6 | 6,5 | 6,4 |
| Ventas | 5 | 5 | 8 | 7 | 8 | 5,5 | 6,4 |
| Cobrar | 4 | 4 | 9 | 7 | 7 | 6 | 6,2 |
| Cocina | 6 | 7 | 9 | 4 | 4 | 5,5 | 5,9 |
| Tu pedido web, celular | 5 | 5 | 7 | 5 | 8 | 5,5 | 5,9 |
| La ruta del domicilio | 4 | 4 | 8 | 7 | 7 | 5 | 5,8 |
| Domicilios | 3 | 3 | 8 | 6 | 8 | 5 | 5,5 |
| Tu pedido web, computador | 3 | 3 | 7 | 5 | 8 | 5,5 | 5,2 |

El movimiento se juzgó leyendo el código, no en un teléfono real.

## Altos
1. **Un equipo sin mando puede cambiar el PIN del dueño, borrarlo o crear otro dueño.** `src/nucleo/fusion.ts:71-82`. Probado con la función real: el PIN ajeno queda. Hace falta un equipo ya conectado y la app alterada. Arreglo: rechazar esos campos si no vienen de un equipo con mando.
2. **Cocina: el atraso se ve más tranquilo que lo normal.** A tiempo es Naranja, tarde es Dorado. «Va 2 min tarde» mide 18,6 px en la Tab. `tab-cocina-tarde`, `tab-cocina-antes`.
3. **El aviso «Sin internet» desaparece si hay un pedido de la página esperando.** También el de «equipo desconectado». `src/ui/arriba.tsx`: solo se muestra uno de los tres. `tab-inicio-sinred`.
4. **La página suma $2.000 de domicilio antes de preguntar la distancia.** El total dice $19.000 y el renglón dice «Según qué tan lejos». `web-pedido`.
5. **Pago falso por mensaje (condicional).** Si como banco se elige una app de SMS o de mensajes, un texto «Recibiste $16.999» puede marcar el pedido como pagado. `AvisosPago.java:81`. Leído en el código, no probado.

## Medios
- Crema sobre Naranja da 3,24 a 1. En letra pequeña se exigen 4,5. Pasa en Cocina con 17 a 21 px. Espresso sobre Naranja da 4,54.
- Seguimiento: el texto cae sobre la ola naranja. `web-seguir-a`.
- La W se lee como H: «W1» parece «H1», y con ese número se llama al cliente.
- Inicio dice «2 por cobrar» y Caja dice «4»: `App.tsx:332` no cuenta los domicilios sin pagar y `Caja.tsx:82` sí.
- Con «reducir movimiento», la pantalla «¡Pago recibido!» no alcanza a verse. El estado de abajo sí lo dice.
- Página de pago: 35 segundos sin señal y no avisa. `web-pago-sinred35`.
- Al cambiar la llave de los equipos, los cupones usados podrían volver a servir (`motor.ts:140`) y un fallo del traslado no se avisa (`motor.ts:148`). Leído en el código.
- `/api/puerta` crea salas sin límite. Leído en el código.
- Domicilios, Cobrar y el pedido en computador: cajas iguales y media pantalla vacía.
- Inicio en celular: la etiqueta de Cocina tapa el dibujo y la comanda sale cortada.
- 22 platos sin ingredientes confirmados: la Criolla no dice qué lleva.

## Medidas
| Qué | Resultado |
|---|---|
| Lighthouse página, celular | Accesibilidad 100, buenas prácticas 100, SEO 69 (en pruebas se bloquea a los buscadores a propósito) |
| Lighthouse app, celular (entrada) | Accesibilidad 98, buenas prácticas 100 |
| Página, 4G lento y procesador 4 veces más lento | Lo principal se ve en 2,6 s, sin saltos |
| App web, igual condición, primera vez | 7,7 s. En la APK no se descarga |
| Caja, un plato en efectivo exacto | 3 toques |
| Página, domicilio hasta la pantalla de pago | 7 toques, más escribir |
| semgrep | 126 reglas, 124 archivos, 0 hallazgos |
| npm audit | 0 vulnerabilidades |

## Los 10 cambios de mayor impacto
1. Cerrar el permiso del PIN del dueño.
2. Cocina nueva (`propuestas/Antes_y_despues_cocina.png`).
3. «Sin internet» siempre visible.
4. Total de la página sin domicilio supuesto, con la bandeja (`Antes_y_despues_pedido.png`).
5. Cobrar por franjas (`Antes_y_despues_cobrar.png`).
6. Domicilios como ruta (`Antes_y_despues_domicilios.png`).
7. Bloquear apps de mensajes como banco.
8. Redibujar la W o llamar los pedidos «Página 1».
9. Contraste de letra pequeña sobre Naranja.
10. El número se prensa entre los panes al marcar «Listo» y «Entregado».

## Contradicciones
- `paleta.json`, la app y las instrucciones del proyecto tienen tres Espressos y tres cremas distintos. Las propuestas usan `paleta.json`.
- La marca pide crema sobre Naranja; en letra pequeña eso no cumple el contraste.

## Lo que no se hizo
- Teléfono y tableta reales, simulador, cierre de caja completo y todas las pantallas en los cuatro tamaños.
- `code-review-graph` y el encargo de flujo: no se corrieron.
- La lista sale de la misma sesión que hizo la app; conviene que Jostin mire las capturas con ojo propio.

## Skills y costo
- Cargaron: impeccable, hallmark, interface-design, ui-ux-pro-max, frontend-design, web-design-guidelines, mobile-native, emil-design-eng, find-animation-opportunities, animation-performance, gsap-core, huashu-motion, interrupt-ui, variant-analysis.
- No cargaron: claude-security, static-analysis, insecure-defaults, sharp-edges, supply-chain-risk-auditor y fp-check (permiso negado); review-animations (solo la puede abrir Jostin); security-guidance (la tarea no la encontró, aunque está instalada).
- Costo de los encargos: 3.09 USD (CONFIRMADA, 25 dic 2026). No incluye este chat.

Detalle: `diseno.md`, `movimiento.md`, `seguridad.md`.
