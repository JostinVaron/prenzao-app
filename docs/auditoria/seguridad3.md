# Seguridad 3 — Prenzao (26-12-2026), solo lectura

Rutas relativas a `prenzao-app/`.

## Skills y límites

- **Cargadas (6):** `static-analysis:semgrep`, `supply-chain-risk-auditor:supply-chain-risk-auditor`, `fp-check:fp-check`, `variant-analysis:variant-analysis`, `constant-time-analysis:constant-time-analysis`, `differential-review:differential-review`. **Negadas:** ninguna.
- **semgrep:** no se volvió a correr. Dato recibido: 126 reglas, 124 archivos, 0 hallazgos. `npm audit`: 0.
- **supply-chain:** NO se corrieron `collect.py` ni `render.py` (Bash falla: `bwrap: Can't get type of source /tmp/claude-http-….sock`). No hay datos de mantenedores, abandono ni scripts de instalación. Lo de abajo es revisión manual.
- **constant-time:** NO se corrió el analizador. Revisión manual.
- **differential-review:** no aplicado. No hay una base ni un diff que comparar, y no se pudo leer git.
- **variant-analysis:** búsqueda manual leyendo archivos. Sin Grep ni Glob y con el grafo vacío, NO es un barrido exhaustivo.
- **fp-check:** verificación estándar leyendo el código. No se ejecutó ninguna PoC, así que las puertas "PoC" son solo razonadas. Para 3 (y 7) se contó la pérdida de plata como impacto real, aunque la puerta 3 de la skill solo nombra RCE, escalada o fuga.

## 1) Cadena de suministro

| Sev. | Hallazgo | Evidencia |
|---|---|---|
| ALTA | La llave de firma queda al alcance de pasos posteriores: `signing.env` (con las claves del keystore) se vuelca a `$GITHUB_ENV` y el `.jks` queda en `RUNNER_TEMP`. Los leen Gradle y las acciones `upload-artifact@v4` y `softprops/action-gh-release@v2` (etiqueta móvil, de terceros) | `.github/workflows/android.yml:74-77, 87, 97` |
| ALTA | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` y las tres claves Wompi están en `env` de todo el job: cualquier script de instalación de `npm ci`, plugin de vite o prueba los lee | `servidor.yml:28-35`, `npm ci` en `:45` |
| MEDIA | `contents: write` para todo el flujo; checkout deja el token guardado mientras corren `npm ci`, el build y Gradle | `android.yml:12-13, 30, 49, 52` |
| MEDIA | prenzao.com sirve el APK del Release no borrador más reciente con nombre `Prenzao-*`, prerelease incluidas. Cualquier rama `v1-*` publica uno | `android.yml:6, 96-104`; `servidor.yml` paso "Instalador de Android" |
| MEDIA | Ninguna acción fijada por SHA: `checkout@v4`, `setup-node@v4`, `setup-java@v4`, `upload-artifact@v4`, `softprops/action-gh-release@v2` | `android.yml:30-97`, `servidor.yml:37-38`, `todo.yml:20-21` |
| BAJA | Gradle 9.8.2 sin `distributionSha256Sum` | `android/gradle/wrapper/gradle-wrapper.properties:3` |
| BAJA | `pip install playwright` sin versión | `todo.yml:23` |
| BAJA | `secrets: inherit` pasa todos los secretos al flujo llamado | `android.yml:111` |

- **Dependencias:** `package.json` y `servidor/package.json` usan rangos `^`; el CI usa `npm ci` (depende del lockfile, no revisado). `overrides` fuerza `tar`, `minimatch` y `glob`. No vi nombres sospechosos, pero eso no prueba que no haya riesgo.
- **Android:** versiones fijas en `variables.gradle` y `build.gradle:10-11`; repositorios `google()` y `mavenCentral()`. `app/build.gradle:54` acepta cualquier `libs/*.jar` (carpeta no listada). No revisé `capacitor*.gradle` ni el jar del wrapper.
- **Flujos revisados:** `android.yml`, `servidor.yml`, `todo.yml`. Puede haber otros: no pude listar la carpeta.
- **Arreglo:** fijar por SHA; pasar las claves de firma solo en `env` del paso de Gradle; secretos solo en los pasos `wrangler`; `persist-credentials: false`; publicar el Release en un job aparte; servir solo Releases que no sean prerelease (ajustando qué rama es la oficial).

## 2) fp-check de los hallazgos 1–8

| # | Veredicto | Evidencia y condición |
|---|---|---|
| 1 | **VERDADERO (alta)** | `fusion.ts:71` deja pasar fichas nuevas; `:80-82` solo protege `owner, rol, active, name`; `motor.ts:530` y `datos.ts:348-353` lo aplican. Atacante: equipo inscrito de nivel 1 con la app alterada |
| 2 | **VERDADERO, condicional** | `AvisosPago.java:79-89` filtra por paquete y texto de plata, no por remitente; `AvisosPlugin.java:66-71` acepta cualquier paquete; `sala.ts:713-741` casa por valor. Solo si el "banco" es una app de SMS o mensajería. No verifiqué `entro()` ni qué app está elegida |
| 3 | **VERDADERO (media)** | `regalos.ts:26-35` la tabla es por sala; `sala.ts:507-515` no la entrega; `api.ts:39-43` solo mueve el puntero |
| 4 | **VERDADERO (media)** | `motor.ts:148` ignora error y respuesta. Los pedidos web van en claro (`motor.ts:526-527`) |
| 5 | **VERDADERO (media)** | `sala.ts:149-150` `ip=''` salta `:103`; `:135-137` el primero queda DUEÑO; `api.ts:23-26`; tope global `puerta.ts:13`. No revisé límites externos de Cloudflare |
| 6 | **VERDADERO (baja)** | `api.ts:161-165`: el emisor elige `properties` y no se consulta a Wompi; `wompi.ts:17-25` confía en el objeto. Requiere un evento firmado capturado, cosa difícil |
| 7 | **VERDADERO (baja), diseño aceptado** | `cerca.ts:34`, `sala.ts:944`. Documentado en `cerca.ts:26`; el daño es un domicilio. Es decisión de negocio más que fallo |
| 8 | **VERDADERO (baja)** | `datos.ts:478-487` usa `Date.now()` y `localStorage`. Exige el equipo en la mano |

Resultado: 8 verdaderos, 0 falsos.

## 3) Variantes

### Del hallazgo 1 (equipo sin mando)

`limitar` solo mira `products`, `config` y `people` (`fusion.ts:71`).

| Sev. | Qué puede hacer | Evidencia |
|---|---|---|
| ALTA | **Reescribir o esconder el registro de auditoría**: "nunca se edita", pero gana el texto `canon` mayor; con un `_hlc` más alto se reemplaza la entrada | `fusion.ts:31`, `canon` `:11-21` |
| ALTA | Pedidos: añadir pagos o anulaciones (la anulación no se deshace), cambiar ítems y total, `deleted`, `devol` (estado, monto, llave), borrar datos con `olvidado` | `fusion.ts` `fusionarPedido` |
| ALTA | `people` existente: además de `pinHash/recHash/deleted`, pasan **`puestos`** (permisos) y **`dailyRate`** (sueldo) | `fusion.ts:80-82`, `tipos.ts:197-208` |
| MEDIA | Turnos de caja: movimientos, `closedAt`, `expected`, `counted`, `diff`, borrado | `fusion.ts` rama `turnos`, `tipos.ts:177-193` |
| MEDIA | Jornadas, gastos/nómina, insumos e inventario: cualquier campo y `deleted` | `fusion.ts:71` |
| MEDIA | Servidor: `aviso` y `resolver` no exigen `manda`: un nivel 1 puede dar un pedido por pagado. Puede ser intencional para la caja | `sala.ts:272-273` (frente a `:213-227`) |
| MEDIA | Servidor: `poner` acepta cualquier registro y `pub` (estado público) sin mirar el nivel | `sala.ts:395-403` |

**Relacionado:** `pinHash` se sincroniza y el PIN es de 4 dígitos: quien tenga un equipo inscrito puede probar los 10.000 sin conexión contra el hash (`datos.ts:431-445`). El bloqueo de `:461` no lo impide. Los hashes viejos son SHA-256 sin sal aleatoria (`:446`).

**Arreglo:** lista blanca por tabla para nivel 1; `registro` solo por inserción (el existente gana); proteger `puestos`, `dailyRate`, `pinHash`, `recHash`, `deleted`.

### Del aviso que tapa a otro (`src/ui/arriba.tsx`)

| Sev. | Variante | Líneas |
|---|---|---|
| MEDIA | Un pedido por aceptar (`p`) oculta "equipo desconectado" y con él el único botón para reconectar | `135-173` |
| BAJA | El mismo `p` oculta "Sin internet" y el conteo de cambios pendientes | `135, 174-177` |
| MEDIA | "Falta devolver" desaparece si hay pedido, pago suelto o "dice que pagó" | `212` |
| BAJA | De varios pagos sueltos solo se muestra `pagos[0]`, sin "y N más" | `121-122, 188-190` |

**Arreglo:** franjas independientes, o una cola con contador; la de desconexión, siempre visible.

## 4) Comparaciones en tiempo constante

| Comparación | Dónde | Juicio |
|---|---|---|
| Firma del webhook Wompi: `suma !== checksum` | `api.ts:164` | No es constante y el lado esperado sale de un secreto. Explotarlo por red es poco realista. Usar `crypto.subtle.timingSafeEqual`. BAJA |
| Hash de clave y de ficha del equipo (`===`) | `sala.ts:102, 119` | Compara SHA-256 de la entrada: no permite recuperar el secreto. Sin riesgo práctico |
| Código de activación (hash `!==`) | `puerta.ts:14` | Igual, y con tope y pausa. Sin riesgo práctico |
| PIN y código de recuperación (`===`) | `datos.ts:441, 446` | Local; quien mide ya tiene el hash. Sin relevancia |
| Huellas de cupones (`includes`) | `regalos.ts:24` | Las huellas están en el repositorio. Sin relevancia |

No revisé otras comparaciones (IA, sala pública, Java).

## Orden sugerido

1. Lista blanca para nivel 1 y `registro` inmutable (hallazgo 1 y variantes).
2. Secretos y llave de firma en los flujos.
3. Hallazgo 2: mirar hoy qué app está elegida como banco.

## Anexo: fp-check completo, hallazgos 1–8

**Método y desviaciones.** Los 1, 2 y 5 cruzan 3 o más fronteras o código asíncrono, y la skill pide verificación profunda. Sus fases se hicieron en línea, sin los agentes del plugin (pediste no usar subagentes) y sin seguimiento por tareas. Las referencias cruzadas son parciales (sin Grep). Las PoC ejecutables y las pruebas unitarias se **omiten en los 8**: la tarea es de solo lectura y la consola falla. Las PoC son pseudocódigo comprobado contra el código leyendo, no corriendo. `entro()` (`plata.ts:22-36`) ya se verificó, lo que corrige la nota del hallazgo 2.

Puerta 3: la skill nombra RCE, escalada o fuga. Aquí también se da por cumplida con pérdida directa de plata (2, 3, 6, 7) o bloqueo provocado por un atacante (5). Con la lectura estricta, 3, 5, 7 y quizá 6 no la pasarían: serían fallos reales, pero no "vulnerabilidades" en el sentido de la skill.

### Fases 1 a 3

| # | Fronteras y flujo (F1) | Contrato y protecciones del entorno (F1) | Referencias cruzadas (F1) |
|---|---|---|---|
| 1 | Equipo nivel 1 → sala (`poner`, `sala.ts:395-403`) → `motor.ts:528-538` → `recibirLote` → base local | AES-GCM protege frente a externos, no frente a quien tiene la llave. El nivel lo pone el servidor y no se falsifica. El servidor no puede leer los campos | `limitar`: `datos.ts:349`. Login: `datos.ts:443` |
| 2 | Tercero → SMS → Android → `AvisosPago` → `sala.aviso` → `confirmar` | Android garantiza el paquete, no el remitente. `entro` exige verbo de entrada | `fijar`: `AvisosPlugin.java:67`. Cruce local: `plata.ts:40` |
| 3 | Dueño → `cambiarLlave` → `/api/puerta` → sala nueva | El almacenamiento de cada Durable Object es aislado: la tabla no se hereda | `entregar`: `api.ts:56, 61` (no en `nueva`) |
| 4 | App → `/api/puerta` → `Puerta.pasar` (`puerta.ts:62-64`) | `pasar` solo mueve si `vieja` es la actual. Sin reintento visto | `cambiarLlave`, `motor.ts:140-151` |
| 5 | Anónimo → `api.ts:23` → `nivel` → `autorizado` → `Puerta.abrir` | Formatos de sala, clave y ficha: los elige el atacante. Límites de Cloudflare: no revisados | `puedeAbrir`: `sala.ts:103` |
| 6 | Emisor HTTP → `api.ts:157-165` → `anotarTx` → `cobro` | TLS protege el evento en tránsito. SHA-256 sobre texto concatenado sin separadores | `anotarTx` también en `api.ts:135`, que sí consulta a Wompi |
| 7 | Cliente → pedido → `envio` | Precios del menú sí se fijan en servidor; la ubicación no se puede comprobar | `sala.ts:944`, `cerca.ts:27-35` |
| 8 | Persona con el equipo → reloj y PIN → `esperaPin` | El sistema permite cambiar la hora. `localStorage` es local | `anotarIntento`, `datos.ts:479-488` |

| # | Control del atacante (F2) | Límites matemáticos (F2) | Carrera (F2) | Impacto real y tipo de control (F3) |
|---|---|---|---|---|
| 1 | Sí: el registro entero | N/A. Basta un `_hlc` mayor | N/A: la fusión no depende del orden | Escalada a dueño. Control primario |
| 2 | Sí: el texto del SMS | `16999`: sin `SALE`, `recibi` casa, `0 < v < 5.000.000`, un solo pedido en espera | Sala de un solo hilo | Pedido sin pagar. Primario |
| 3 | Indirecto: portador del cupón, tras un cambio de llave | N/A | N/A | Cupón canjeado dos veces. Primario |
| 4 | Sí, si se corta la red; el portador del equipo robado se beneficia | N/A | N/A | Fuga de datos personales. Primario |
| 5 | Sí, todo el cuerpo | 10 intentos por hora globales (`puerta.ts:13`): 10 peticiones lo agotan. `alta:` es por sala y no frena salas nuevas | El contador es atómico | Bloqueo de la activación. El tope de códigos sigue intacto |
| 6 | Solo con un evento firmado capturado | `sha(S+t+secreto)` es igual si `properties=['x']` y `x=S` | N/A; `timestamp` no caduca | Pedido dado por pago. Primario |
| 7 | Sí: `cerca`, `lugar` | `min ≤ hasta` o `cerca && hasta > 0` dan 0 | N/A | Pierde un domicilio. Quien reparte como compensación: solo dicho en un comentario, no verificado |
| 8 | Sí, con el equipo en la mano | 10.000 PIN, promedio 5.000. Tras el quinto fallo hay que mover el reloj en cada intento; a unos 20 s son unas 28 h | N/A | Entrar como otro. Es el control primario ante quien no lee el almacenamiento |

### Fase 4: PoC

| # | PoC (pseudocódigo) | PoC negativa (no funciona si…) |
|---|---|---|
| 1 | `poner(seal({t:'people', r:{...dueño, pinHash: hashPin('0000'), _hlc: ahora}}))` → la tablet acepta → entrar con 0000 | se cambian `rol`, `owner`, `name` o `active`: `limitar` los restaura |
| 2 | pedido por llave de 16.999 → SMS "Recibiste $16.999" al negocio → `aviso` → `confirmar` | el banco elegido no es app de mensajes, hay dos pedidos candidatos o el texto dice "pagaste" |
| 3 | canjear cupón → cambiar llave → `?regalo` en la sala nueva → "sirve" | no se cambia la llave |
| 4 | cambiar llave sin señal → `puerta` falla y se ignora → pedido web entra a la sala vieja → el equipo viejo lo lee | la Puerta confirma, para pedidos nuevos; o el equipo fue sacado antes (`sala.ts:210`) |
| 5 | 10 × `POST /api/puerta {sala: aleatoria, clave: k.f, eq, codigo:'X'}` → el dueño recibe "código" | la página ya apunta a esa sala (`puerta.ts:12`) |
| 6 | evento capturado `S,t,c` → `{data:{x:S, transaction:{APPROVED,COP,ref,monto}}, signature:{properties:['x'], checksum:c}, timestamp:t}` | no hay evento ni secreto, o `monto < total` (`sala.ts:792`) |
| 7 | pedido a domicilio con `cerca:true` y sin `lugar` → envío 0 | se manda una ubicación lejana real, o `gratisMin` es 0 |
| 8 | 5 fallos → adelantar la hora → otro intento | no hay acceso a los ajustes de hora del equipo |

### Fase 5: abogado del diablo

Los 13 puntos de `false-positive-patterns.md` (✓ = revisado y no tumba el hallazgo; — = no aplica):

| Punto | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| 1 cadena de validación (y 1a condiciones) | ✓ | ✓ solo app de mensajes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2 código defensivo | ✓ | ✓ | — | — | ✓ | ✓ | — | ✓ |
| 3 ruta de datos confirmada | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 4 origen de los datos | ✓ equipo inscrito | ✓ externo | ✓ | ✓ | ✓ | ✓ con captura | ✓ | ✓ físico |
| 5 lógica de límites | — | ✓ | — | — | ✓ | ✓ | ✓ | ✓ |
| 6 TOCTOU | — | — | — | — | — | — | — | — |
| 7 contrato y fronteras | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 8 almacenamiento interno o externo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ reloj del usuario |
| 9 no es solo apariencia | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 10 concurrencia | — | — | — | — | — | — | — | — |
| 11 impacto real | ✓ | ✓ | ✓ menor | ✓ | ✓ menor | ✓ | ✓ menor | ✓ débil |
| 12 defensa en profundidad | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 13 lista aplicada a cada uno | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

Las 7 preguntas de la verificación estándar:

| # | ¿Me lo invento o exagero? (P1–P5: apariencia, confianza, prueba, profundidad, alucinación) | ¿Lo descarto de más o invento mitigaciones? (P6–P7) |
|---|---|---|
| 1 | No: líneas releídas. El atacante es alguien con equipo inscrito, no un anónimo | No hay otra validación en la ruta leída |
| 2 | Depende de una configuración no verificada | El filtro por valor único no protege: el cliente conoce el valor |
| 3 | No. Hacen falta cambio de llave y un cupón usado | No vi otro traslado de `regalos` |
| 4 | No. Requiere fallo del traslado, o registros previos | `sacar` mitiga solo si se usó |
| 5 | Es disponibilidad, no robo de datos | No conozco los límites de Cloudflare |
| 6 | La captura es muy improbable | El comentario de `api.ts:163` promete una confirmación que no está |
| 7 | Es diseño declarado | La mitigación del repartidor no está verificada |
| 8 | Impacto débil; existe una vía más fácil (PIN sin conexión) | El contador persiste, pero `hasta` depende del reloj |

### Fase 6: puertas y veredicto

1 proceso, 2 alcance, 3 impacto, 4 PoC (solo pseudocódigo), 5 matemática, 6 entorno. "Pasa\*" en proceso: completo salvo lo declarado arriba.

| # | 1 | 2 | 3 | 4 | 5 | 6 | Veredicto |
|---|---|---|---|---|---|---|---|
| 1 | pasa\* | pasa | pasa | pasa | pasa (N/A) | pasa | BUG 1 TRUE POSITIVE: escalada desde nivel 1 |
| 2 | pasa\* | pasa, si el banco es mensajería | pasa | pasa | pasa | pasa | BUG 2 TRUE POSITIVE (condicional): pago falso |
| 3 | pasa\* | pasa | pasa (plata) | pasa | pasa (N/A) | pasa | BUG 3 TRUE POSITIVE: cupón reutilizable |
| 4 | pasa\* | pasa | pasa | pasa | pasa (N/A) | pasa | BUG 4 TRUE POSITIVE: traslado sin confirmar |
| 5 | pasa\* | pasa | pasa (bloqueo) | pasa | pasa | pasa, Cloudflare sin revisar | BUG 5 TRUE POSITIVE: bloqueo de activación |
| 6 | pasa\* | pasa, solo con captura | pasa (plata) | pasa | pasa | pasa | BUG 6 TRUE POSITIVE (baja): firma reutilizable |
| 7 | pasa\* | pasa | pasa (plata, menor) | pasa | pasa | pasa | BUG 7 TRUE POSITIVE (baja, diseño aceptado) |
| 8 | pasa\* | pasa, físico | pasa (débil) | pasa | pasa | pasa | BUG 8 TRUE POSITIVE (baja) |

**Total: 8 TRUE POSITIVE, 0 FALSE POSITIVE**, con las reservas anteriores.

**Cadenas:** 1 + PIN sin conexión dan entrada como dueño por dos vías. 4 + 3: un cambio de llave mal terminado deja al equipo viejo leyendo pedidos y a la sala nueva sin cupones usados.

### Cierre: comprobaciones algebraicas y puertas

| # | Condición (puerta 5) |
|---|---|
| 3 | `h ∈ regalos(vieja)` y, tras cambiar la llave, `regalos(nueva) = ∅` → la consulta no devuelve fila → `!y` es verdadero → "sirve" (`regalos.ts:29-30`) |
| 4 | Si `puerta()` lanza o responde error, `motor.ts:148-149` sigue igual hasta `iniciar()`; `Puerta.sala` queda en la vieja porque solo `pasar` la cambia (`puerta.ts:62-64`) |
| 5 | `frenar` devuelve `c >= n` con `n = 10` en la ventana de 1 h (`base.ts:71-79`): tras 10 intentos ajenos, el del dueño ve `c ≥ 10` y se rechaza. Se anotan hasta 30, así que insistir lo mantiene |
| 6 | Entrada del hash original: `v1‖v2‖v3‖t‖secreto`. Falsa: `S‖t‖secreto` con `S = v1‖v2‖v3`. Cadenas idénticas, mismo SHA-256 |
| 7 | Sin `lugar`: `valor = (cerca ∧ hasta > 0) ? 0 : cobro`. Con `cerca = true` y `hasta = 10`, `valor = 0` |
| 8 | Espera = `max(0, hasta − ahora)`. Si `ahora' ≥ hasta`, espera = 0 |

**Hallazgo 5 y Cloudflare:** `servidor/wrangler.jsonc` no declara ningún límite de peticiones. Las reglas WAF o de límite puestas en el panel de Cloudflare no se pueden ver desde el repositorio. La puerta 6 del 5 queda **condicionada** a que no exista una.

**Puerta 1 (proceso):** queda **parcial en los 8**. Faltan PoC ejecutadas (omitidas: solo lectura, consola caída) y una búsqueda completa de referencias cruzadas (sin Grep, grafo vacío). La skill exige las seis puertas para un TRUE POSITIVE, así que en rigor los veredictos son **provisionales por lectura de código**, no confirmados por ejecución. Para cerrarlos: correr las PoC del anexo en un entorno de pruebas y buscar todos los llamadores.
