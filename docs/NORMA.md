# Norma Prenzao

Lo que sí o sí tiene que tener la app, la página y el servidor antes de vender. Versión 6.2, 24 de diciembre de 2026.

Cada punto dice cómo se comprueba. **M** lo revisa una máquina en cada subida, **P** una prueba que usa la app como una persona, **A** un Android simulado, **R** está revisado a mano, **T** falta un teléfono o una persona de verdad.

## De dónde sale

Qué hace mal una IA cuando construye sola:

| Hallazgo | Fuente |
|---|---|
| 69 fallas en 15 aplicaciones hechas por cinco agentes. Lo que más falla es quién puede hacer qué, y la lógica del negocio: cuatro de cinco dejaron pedir cantidades negativas | Tenzai, dic 2025, en [SecurityWeek](https://www.securityweek.com/vibe-coding-tested-ai-agents-nail-sqli-but-fail-miserably-on-security-controls/) y [@IT, 9 feb 2026](https://atmarkit.itmedia.co.jp/ait/articles/2602/09/news029.html) |
| 434 fallas explotables. Las más comunes: sin límite de intentos y se cae con carga (93), autorización y secretos a la vista | Xint, en [SecurityWeek](https://www.securityweek.com/vibe-coded-apps-riddled-with-exploitable-security-flaws/) |
| El agente casi nunca pone una defensa que no le pidieron | Tenzai, en [@IT](https://atmarkit.itmedia.co.jp/ait/spv/2602/09/news029.html) |

Qué exige un sistema serio: [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) (servidor), [OWASP MASVS](https://mas.owasp.org/MASVS/) (teléfono), [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (que cualquiera la pueda usar), las heurísticas de Nielsen, Ley 1480 de 2011 con los cambios de la [Ley 2439 de 2024](https://www1.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=257116), Ley 1581 de 2012 y Ley 2232 de 2022.

## 1. Quién puede hacer qué

| # | Sí o sí | Prueba |
|---|---|---|
| 1 | Cada celular tiene su propia credencial; no hay una clave compartida | P `ataque` |
| 2 | El código para unir otro equipo dura diez minutos y sirve una vez | P `orden` |
| 3 | Un equipo de cocina no cambia precios, carta, sedes ni permisos, ni alterando su app | P `carta`, M |
| 4 | Un celular perdido se saca y se borra solo | P `orden` |
| 5 | Siempre queda al menos un equipo del dueño | R |
| 6 | Cada persona entra con su PIN; cinco errores hacen esperar | P `recorrido` |
| 7 | Quien no maneja plata no ve las ventas, ni preguntándole al ayudante | P `insumos` |
| 8 | Descuentos, devoluciones y permisos piden el PIN de un dueño y quedan en el registro | P `recorrido` |
| 9 | Nadie más se puede quedar con prenzao.com sin el código de activación | P `ataque` |
| 10 | El cliente solo ve su pedido, y sin su celular ni su dirección | P `ataque` |

## 2. La plata

| # | Sí o sí | Prueba |
|---|---|---|
| 11 | El precio lo pone el servidor, nunca el celular del cliente | P `ataque` |
| 12 | Cantidades negativas, con decimales o gigantes se rechazan | P `ataque` |
| 13 | Un pedido repetido por mala señal entra una sola vez | P `estres` |
| 14 | El pago lo confirma el banco o una persona que lo miró, no un pantallazo | P `prepago` |
| 15 | Un aviso del banco no paga dos pedidos | P `ataque` |
| 16 | Primero se paga y después se cocina, salvo que el dueño diga otra cosa | P `prepago` |
| 17 | Lo que se devuelve queda anotado y no se pierde | P `prepago` |
| 18 | La caja cuadra: base, ventas, gastos y devoluciones | M |
| 19 | Pago en línea firmado y verificado directo con la pasarela | P `pagos` |
| 20 | El total con domicilio se ve antes de pagar | P `rapido` |

## 3. El servidor

| # | Sí o sí | Prueba |
|---|---|---|
| 21 | Límite de intentos en todo lo que recibe: pedir, quejas, códigos, equipos, IA, fallas | M, P `ataque` |
| 22 | Un envío roto o gigante recibe un «no», no tumba nada | P `ataque`, `orden` |
| 23 | Consultas a la base siempre con parámetros | M |
| 24 | Candados de navegador: qué código corre, qué se puede incrustar, solo https | M, P `ataque` |
| 25 | Otra página no puede leer las respuestas | P `orden` |
| 26 | Nada de lo que escribe un cliente se ejecuta | M, P `ataque` |
| 27 | El servidor no abre direcciones que le mande un extraño | M |
| 28 | Ninguna clave en el código; los secretos viven en GitHub y Cloudflare | M |
| 29 | Lo del negocio llega cifrado: el servidor guarda, no lee | P `estres` |
| 30 | Aguanta un pico: 1.392 pedidos en 60 segundos, con el servidor apagándose a la mitad y sin perder ni repetir uno | P `estres` |
| 31 | Pruebas y negocio van separados: dirección, app y datos | P |
| 32 | Se puede volver a la versión anterior en minutos | `Plan_contingencia` |

## 4. Los datos

| # | Sí o sí | Prueba |
|---|---|---|
| 33 | Se trabaja sin internet y al volver todo queda igual en todos los equipos. El primer pedido de un equipo recién conectado llega a los demás en menos de 2 s | P `estres`, `insumos` |
| 34 | Dos personas cambian lo mismo y ninguna pisa a la otra | M |
| 35 | Nombre, celular y dirección quedan cerrados con llave en el disco, y la copia diaria también | P `cofre`, A |
| 36 | La llave la guarda el almacén de llaves de Android | A |
| 37 | Si el teléfono pierde la llave, no se pierde una venta | P `cofre` |
| 38 | A los 90 días el pedido queda sin celular ni dirección; a quien no vuelve en un año se le olvida | P `cofre` |
| 39 | La copia se restaura completa en un equipo vacío | P `cofre` |
| 40 | Android no copia los datos a otra nube | M |
| 41 | Actualizar no borra nada | P `cofre` |
| 42 | Queda quién hizo qué y a qué hora | P `recorrido` |

## 5. El teléfono

| # | Sí o sí | Prueba |
|---|---|---|
| 43 | Timbra con la app cerrada y quitada de recientes | A |
| 44 | Girar, recibir una llamada o quedarse sin memoria no pierde lo que se hacía | A |
| 45 | Si Android la cierra, abre como estaba | A |
| 46 | Solo https con certificados públicos y, desde Android 16, en los registros de transparencia | M |
| 47 | Código ofuscado, firmado siempre con la misma llave | A |
| 48 | Nadie puede mirar la app por dentro | M |
| 49 | Pide un permiso cuando hace falta y explica para qué | R |
| 50 | Probada en la Tab A11, el S25 y el celular de quien lleva domicilios | **T** |

## 6. Que cualquiera la pueda usar

| # | Sí o sí | Prueba |
|---|---|---|
| 51 | Cero fallas en las reglas automáticas de WCAG 2.2 AA en 76 pantallas | M `accesible` |
| 52 | Contraste de 4,5 en texto y 3 en letra grande | M |
| 53 | Ninguna letra de menos de 15 px, y dos tamaños más para quien ve poco | M |
| 54 | Todo lo que se toca mide 44 px o más, y no se corre debajo del dedo | P `tamanos`, `recorrido` |
| 55 | Nada se sale, se corta ni queda tapado: 246 pantallas en once tamaños, del celular más angosto a la tableta | P `tamanos` |
| 56 | Se puede usar solo con teclado y con lector de pantalla | P `orden`, M |
| 57 | Un estado nunca se dice solo con color | R |
| 58 | Quien no quiere movimiento no lo ve | M |
| 59 | Un adulto mayor la usa sin ayuda | **T** |

## 7. Que sea fácil

| # | Sí o sí | Prueba |
|---|---|---|
| 60 | Quien vuelve pide sin escribir una letra | P `rapido` |
| 61 | Se dice en cuánto llega antes de pagar | P `rapido` |
| 62 | Cambia un ingrediente sin escribir | P `recorrido` |
| 63 | Se puede cancelar desde la página mientras no esté en la plancha | P `orden` |
| 64 | No hay que crear cuenta | P |
| 65 | El pedido se sigue en vivo, sin recargar | P `recorrido` |
| 66 | Lo escrito no se pierde si se recarga | P `orden` |
| 67 | Cada error dice qué pasó y qué hacer | P `orden` |
| 68 | Lo que se hace por error se puede deshacer | P `recorrido` |
| 69 | Una sola acción fuerte por pantalla | Revisión |
| 70 | La app dice qué falta ahora y lleva a resolverlo | P `insumos` |
| 71 | Responde preguntas con el dato exacto, sin internet | P `insumos` 40 de 40 |

## 8. Rápida y firme

| # | Sí o sí | Prueba |
|---|---|---|
| 72 | La página arranca con menos de 60 KB | M |
| 73 | Llega dibujada desde el servidor: con mala señal ya se lee | P |
| 74 | Ninguna foto de más de 230 KB, en formatos modernos y del tamaño justo | M |
| 75 | Un cambio en la carta sale en la página en menos de 3 segundos | P `carta` |
| 76 | Una falla en el celular de un cliente se ve en Negocio, Salud | P `orden` |
| 77 | Ningún error se calla | M |
| 78 | Si la página se cae, el celular avisa | A |
| 79 | Cada subida pasa las pruebas antes de publicarse | M |
| 80 | Dependencias al día y sin fallas conocidas | M |

## 9. La carta y el inventario

| # | Sí o sí | Prueba |
|---|---|---|
| 81 | Un solo sitio para cambiar precio, ingredientes y frase; de ahí salen la caja, la cocina, la página, Google y el papel | P `carta` |
| 82 | Corrige tildes, comas y mayúsculas solo | P `carta` |
| 83 | No publica ingredientes sin confirmar | P |
| 84 | Lo que es un dato («asado», «ahumado») se pregunta antes de escribirlo, y si la IA propone algo que no es verdad se bota sola: 8 de 32 frases el 24 de diciembre | M |
| 85 | Se puede volver a como estaba | P `carta` |
| 86 | Alérgenos en cada plato, confirmados por una persona | P `carta` |
| 87 | El inventario descuenta con cada pedido y se corrige si se cancela | P `insumos` |
| 88 | Avisa antes de que se acabe, y aprende de las ventas | M: 0 días sin producto en 2.940 simulados |
| 89 | Nunca inventa cuánto lleva un plato | P |

## 10. La ley

| # | Sí o sí | Prueba |
|---|---|---|
| 90 | Quién vende: nombre, NIT, dirección, correo y teléfono (Ley 1480, art. 50) | Listo; **lo llena el dueño** en Negocio, prenzao.com, Datos legales |
| 91 | Precio total, imágenes «de referencia» y tiempo de entrega antes de pagar | P `rapido` |
| 92 | Queja con número, fecha y hora, y forma de ver en qué va | P `carta` |
| 93 | Devolución completa en máximo 15 días calendario; aquí, el mismo día | Términos |
| 94 | Para qué se usan los datos, cuánto se guardan y cómo borrarlos (Ley 1581) | Página de datos |
| 95 | Enlace a la Superintendencia de Industria y Comercio | P |
| 96 | Sin bolsas plásticas de punto de pago (Ley 2232): se cuenta la bolsa kraft | Inventario |
| 97 | RUT con la actividad de restaurante | **T: el contador** |

## 11. Que no parezca hecha por una IA

| # | Sí o sí | Prueba |
|---|---|---|
| 98 | Solo la letra, el logo y la paleta de Prenzao | M |
| 99 | Las formas salen de la letra: botones con cintura, panes del logo | Revisión |
| 100 | Sin emojis, flechas en botones, rayas largas, brillos ni etiquetas de relleno | M |
| 101 | Sin cifras, reseñas, premios ni promociones inventadas | Revisión |
| 102 | Sin palabras vacías: «experiencia única», «explosión de sabor» | M |
| 103 | Lo que responde la IA lo dice | P `insumos` |
| 104 | La IA nunca recibe nombres, celulares ni direcciones | M |
| 105 | Son prenzaos | M |
| 106 | Ningún anuncio de algo que no existe | Revisión |

## Lo que falta para decir «cumple todo»

1. **50 y 59**: tener la app en la Tab A11 y dejar que la use alguien mayor, sin ayudarle.
2. **90**: escribir los datos legales en la app.
3. **97**: actualizar el RUT.

## Cómo se corre

```
npm run build && node pruebas/norma.mjs -v        # lo que revisa la máquina
python3 pruebas/accesible.py                       # WCAG en cada pantalla
python3 pruebas/tamanos.py                         # diez tamaños
python3 pruebas/{orden,prepago,ataque,carta,cofre,insumos,rapido,recorrido}.py
```
