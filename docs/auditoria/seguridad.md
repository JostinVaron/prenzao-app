# Auditoría de seguridad · prenzao-app (solo lectura, 2026-12-26)

## Alcance y límites
- Verificado solo leyendo el código. No se ejecutó ningún exploit ni prueba.
- Bash no funcionó (falta un socket interno del sandbox): **no se corrieron semgrep ni `npm audit`**, ni se confirmó la rama `v1-prenzao` ni el commit 607f2d9. Se leyó la copia de trabajo.
- Sin revisar o revisado solo en parte: `pagina.ts`, `ia.ts`, `boveda`, el resto de `cofre.ts`, el código web que genera el id del pedido y `GuardiaService`.
- Rutas relativas a `prenzao-app/`.

## Hallazgos

### 1. ALTA: un equipo sin mando puede volverse dueño en los demás equipos
`src/nucleo/fusion.ts:71` y `:80-82` (se aplica en `src/nucleo/sync/motor.ts:530` y `src/nucleo/datos.ts:348`).
- `limitar` solo protege `owner`, `rol`, `active` y `name` de una ficha que ya existe. `pinHash`, `recHash` y `deleted` pasan tal cual.
- Una ficha **nueva** pasa completa (`!a`), incluso con `rol:'dueno'`.
- **Explotación:** alguien con un equipo de nivel 1 (tiene la llave) y la app alterada envía la ficha del dueño con un `pinHash` propio y entra como dueño en la tablet del negocio. También puede crear un dueño nuevo o borrar al real.
- **Arreglo:** si el registro viene de un equipo sin mando, conservar `pinHash`, `recHash` y `deleted`; aceptar `pinHash` solo si la ficha no tenía. Forzar `rol:'equipo'` y `owner:false` en fichas nuevas, o rechazarlas. Aplicar el mismo criterio a `products` y `config` nuevos.

### 2. ALTA, condicional: pago falso con un mensaje
`android/app/src/main/java/co/prenzao/app/AvisosPago.java:81-89`, `servidor/src/sala.ts:704-741`.
- El filtro es solo por paquete de la app elegida. No mira el remitente, y `fijar` acepta cualquier paquete.
- **Condición:** que como "banco" esté elegida una app de SMS o de mensajería (por ejemplo, si el banco avisa por SMS).
- **Explotación:** el cliente ve su valor exacto ($16.999), manda al teléfono del negocio "Recibiste $16.999" y el pedido queda pagado sin intervención humana.
- **Arreglo:** prohibir apps de SMS y mensajería en `fijar`. Si el SMS es necesario, filtrar por el remitente corto del banco.
- No se sabe qué app está elegida hoy en el negocio: conviene mirarlo.

### 3. MEDIA: cambiar la llave reactiva los cupones usados
`src/nucleo/sync/motor.ts:140-150`, `servidor/src/api.ts:39-43`, `servidor/src/regalos.ts:26-30`.
- La tabla `regalos` vive en la sala y no se pasa a la nueva. `nueva` solo mueve el puntero de la Puerta, y `entregar()` (`sala.ts:507-515`) tampoco incluye `regalos`.
- **Explotación:** tras "perdí un equipo, llave nueva", un cupón ya canjeado vuelve a salir "sirve".
- El mismo camino deja atrás los pedidos en pago y rompe los enlaces de seguimiento.
- **Arreglo:** que el servidor traslade `regalos`, `web`, `espera` y `num:` de la sala vieja a la nueva, o guardar los cupones en `Puerta`.

### 4. MEDIA: la llave vieja puede seguir recibiendo pedidos con datos personales
`src/nucleo/sync/motor.ts:148`, `servidor/src/api.ts:27`.
- El traslado ignora el error y la respuesta (`.catch(daIgual)`, sin mirar `ok`). Sin señal, o con 401 o 403, la app sigue como si hubiera salido bien y prenzao.com continúa en la sala vieja.
- Los pedidos web viajan en claro (`w/…`): nombre, celular y dirección.
- **Explotación:** el equipo robado, no sacado antes, sigue viendo los pedidos nuevos. Incluso con traslado correcto conserva los registros de la sala vieja, porque esta no se borra.
- **Arreglo:** abortar el cambio de llave si la Puerta no confirma, y vaciar y cerrar la sala vieja.

### 5. MEDIA: `/api/puerta` salta el límite de salas y permite bloquear la activación
`servidor/src/sala.ts:103` y `:149-150`, `servidor/src/api.ts:23-24`, `servidor/src/puerta.ts:13`.
- `nivel()` llama a `entra` con `ip=''`, así que no se ejecuta `puedeAbrir`.
- **Explotación:** un POST anónimo con `sala`, `clave.ficha` y `eq` inventados crea una sala sin límite y queda como DUENO. Con eso gasta los 10 intentos de código por hora, que son globales: el dueño real no puede activar. Además llena el almacenamiento.
- **Arreglo:** pasar la IP a `nivel()`, no crear salas desde `/api/puerta` y contar los intentos de activación por IP además del tope global.

### 6. BAJA: el webhook de Wompi no confirma con Wompi
`servidor/src/api.ts:161-165`.
- El comentario dice que la transacción se confirma con Wompi, pero `e.data.transaction` va directo a `anotarTx`. Además, quien envía elige `signature.properties`.
- **Explotación:** con un solo evento legítimo capturado se puede reusar su firma (poniendo la cadena firmada en otro campo de `data`) y adjuntar una transacción inventada para cualquier pedido. Sin un evento capturado o el secreto no se puede.
- **Arreglo:** consultar `GET /transactions/{id}` como en `api.ts:132` y usar esa respuesta; fijar en el servidor las propiedades firmadas.

### 7. BAJA: el domicilio gratis lo decide el cliente
`src/nucleo/cerca.ts:34`, `servidor/src/sala.ts:944`.
- Enviar `cerca:true` sin ubicación, o las coordenadas de la sede, deja el envío en $0 y evita el control de `maxMin`.
- Es una decisión de diseño documentada en el código.
- **Arreglo:** sin ubicación verificable, cobrar y que la caja lo descuente; o confirmación manual.

### 8. BAJA: la espera del PIN se salta cambiando la hora
`src/nucleo/datos.ts:478-488`.
- El bloqueo usa `Date.now()` y `localStorage`; adelantar el reloj del equipo lo anula. El PIN es de 4 dígitos.
- **Arreglo:** usar el reloj del servidor o monotónico, y PIN de 6 dígitos para dueño y encargado.

## Descartado
- Precio de productos o total enviado por el cliente: salen del menú (`sala.ts:912-942`).
- Carrera de cupón entre dos cajas: Durable Object con `INSERT OR IGNORE`.
- Transacción Wompi reutilizada en otro pedido: la referencia lleva el id y se compara el monto.
- Aviso bancario repetido: deduplicado por id y huella (la huella vive en memoria).
- Seguimiento con fuga de datos: la respuesta no trae celular ni dirección. La aleatoriedad del id generado por la web **no se verificó**.
- Fuerza bruta en línea del código de activación: tope de 10 por hora. Su huella sin sal está en `wrangler.jsonc`; el riesgo fuera de línea depende de su longitud, que no se conoce.
- Fuerza bruta de cupones en la tarjeta pública: sin límite, pero no se conoce la longitud del código.
- Valores por defecto de producción: `AMBIENTE=oficial` y sin `SIN_LIMITE`; el cupón de prueba solo sirve en pruebas.
- PQR ajena: exige radicado y contacto, con límite por IP.
- Cifrado entre equipos: AES-GCM con IV aleatorio y HKDF, sin fallo demostrable. No ata el registro a su id (requiere un servidor hostil).

## Herramientas
- Skill cargada: `variant-analysis:variant-analysis`.
- Existen pero se denegó el permiso: `claude-security:claude-security`, `static-analysis:semgrep`, `insecure-defaults:audit`, `sharp-edges:sharp-edges`, `supply-chain-risk-auditor:supply-chain-risk-auditor`, `fp-check:fp-check`.
- No existe: `security-guidance`.
