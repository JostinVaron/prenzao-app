# Auditoría de seguridad 2 · prenzao-app (solo lectura, 2026-12-26)

## Cómo se hizo y límites
- Solo lectura de código. No se ejecutó ningún exploit, prueba ni escáner, y no se tocó prenzao.com.
- Bash falló (`bwrap: Can't get type of source /tmp/claude-http-d229e9c1176052ab.sock`); no había Grep ni Glob. No se usó `ctx_execute` (corre fuera del sandbox). Sin búsqueda global: lo que no se abrió no está cubierto.
- Grafo de código vacío.
- Única consulta externa: documentación de Wompi (Context7).
- Sin revisar: código de la app que ejecuta las herramientas del ayudante y muestra sus propuestas, `motor.ts` (salvo lo del informe 1), plugins Java (`Boveda`, `GuardiaService`, `ArranqueReceiver`), `file_paths.xml`, dependencias.
- Rutas relativas a `prenzao-app/`.

## 1. Modelo de amenazas

### Activos
1. Plata: pedidos pagados, cupones, valor y llave de cobro.
2. Datos personales (nombre, celular, dirección, ubicación, PQR).
3. Disponibilidad: recibir pedidos, cupo diario de IA, almacenamiento de Cloudflare.
4. Llave del negocio, fichas de equipos, código de activación.
5. Integridad de la carta y de la caja.

### Actores
| Actor | Qué tiene |
|---|---|
| Anónimo de internet | las rutas públicas; puede crear salas propias |
| Cliente | además, el enlace de su pedido |
| Equipo nivel 1 (empleado, o teléfono robado) | llave del negocio y ficha |
| Equipo dueño | todo lo de la sala |
| Proveedores (Cloudflare, Wompi, modelos de IA) | lo que reciben |
| App instalada en el teléfono del negocio | puede notificar o compartir texto |

### Fronteras de confianza
- Internet → Worker (`servidor/src/index.ts:18-20`).
- Worker → Durable Object `Sala`: cualquier `/api/sala/<32 hex>` llega a una sala, exista o no (`api.ts:10-11`).
- Anónimo → sala propia → **recursos compartidos** (IA, almacenamiento): esta frontera no está puesta (hallazgo A1).
- Servidor → equipos: registros cifrados; los pedidos web llegan en claro.
- Servidor → Wompi (A2). Cliente → modelo de IA (notas y texto libre).

### Rutas públicas
| Ruta | Control | Límite |
|---|---|---|
| `GET /`, `/carta`, `/1-6`, `/ayuda`, `/terminos`, `/datos`, `/imprimir`, `/pedido…`, `/seguir/id`, `/recibo/id` | ninguno | no |
| `GET /?regalo=CÓDIGO` | huella | no |
| `GET /api/vivo`, `/api/menu` | ninguno | no |
| `WS /api/carta` | ninguno | 1500 en total |
| `POST /api/pedido` | validación de menú | 20/10 min/IP |
| `GET/WS /api/pedido/id` | id aleatorio | 12 sockets |
| `POST /api/pedido/id/{avise,devolver,suelta,cancelar}` | id | solo `avise` |
| `GET /api/pago/id[?tx=]` | id | no |
| `POST /api/wompi` | firma | no |
| `POST /api/pqr` (radicar, consultar) | contacto | 5/h y 15/h por IP |
| `POST /api/falla` | ninguno | 20/h/IP |
| `POST /api/puerta` | llave de una sala | ver informe 1, #5 |
| `HTTP/WS /api/sala/hex` | llave y ficha, **que el primero define** | 12 salas/día/IP |

## 2. Hallazgos nuevos

### A1. ALTA: cualquiera gasta el cupo de IA y la usa como chat propio
`servidor/src/api.ts:10-11`, `servidor/src/sala.ts:98-107`, `:135-137`, `:240-249`, `servidor/src/ia.ts:186-197`.

**Ruta**
1. `POST /api/sala/<32 hex inventados>?ia=1&eq=a` con `Authorization: Bearer <43 caracteres>.<43 caracteres>` inventados.
2. `autorizado` fija esa clave en una sala nueva; `entra` registra a `a` como DUEÑO porque la sala está vacía.
3. Se llama a `pensar` con el binding `AI` de producción (`wrangler.jsonc:20`). El atacante controla `ahora` (7.000 caracteres, dentro del mensaje de sistema) y hasta 24 turnos.

**Impacto**
- Los topes (400 y 1.600 al día) son **por sala**, no globales. Un POST con el último turno `tool` entra además en el cubo de 1.600.
- Con la fórmula de `ia.ts:148`, una llamada grande ronda unos cientos de neuronas (estimación mía): bastan decenas para agotar las 10.000 gratis del día. El negocio se queda sin ayudante. Con plan de pago, cuesta dinero.
- Una sola IP puede crear 12 salas al día; con el #5 del informe 1, sin límite.

**Arreglo mínimo** (en `api.ts`, antes de reenviar a la sala):
`if (u.searchParams.has('ia') && (await env.PUERTA.getByName('principal').ver()) !== m[1]) return mal('Sin permiso', 403);`
y un tope global diario en `Puerta`.

### A2. ALTA, condicional: el retorno de Wompi no comprueba de qué comercio es el pago
`servidor/src/api.ts:128-137`, `servidor/src/wompi.ts:17-25`.

`GET /api/pago/<id>?tx=<tx>` pide la transacción **sin llave** y solo compara la referencia, `APPROVED`, `COP` y el monto. No mira el comercio.

**Condiciones, ninguna comprobada**
- Las tres llaves de Wompi están puestas en producción.
- Wompi sigue respondiendo esa consulta sin llave. Su documentación se contradice: una página dice que ahora da 404 sin llave privada; otra describe una «consulta pública» con datos del comercio ocultos.

**Ruta si se cumplen**
1. El cliente crea un pedido con pago `pasarela` y conoce su id y total.
2. Con **su propio** comercio Wompi cobra ese monto con referencia `<id>.x` (se paga a sí mismo).
3. Llama `/api/pago/<id>?tx=<su tx>`: el pedido queda pagado.

**Si da 404:** no hay fraude, pero la confirmación al volver de pagar no funciona y solo queda el webhook.

**Arreglo:** consultar con `Authorization: Bearer <llave privada>` (secreto nuevo `WOMPI_PRV`) y confirmar en sandbox que rechaza transacciones de otro comercio; o quitar esta vía y confiar solo en el webhook firmado.

**Corrige el informe 1, #6:** su arreglo («consultar como en `api.ts:132`») heredaría este mismo problema.

### M1. MEDIA: pedidos falsos sin pagar llenan la app
`servidor/src/sala.ts:866-869`, `:891-908`, `:1025-1028`.

**Ruta**
- `POST /api/pedido` con `canal:'aqui'`, `pago:'efectivo'`, `idem` nuevo cada vez. No pide celular y se salta los topes de efectivo (`:901` excluye `aqui`). Cada uno se escribe en `reg` y baja a todos los equipos: 20 cada 10 min por IP (unos 2.880 al día), sin tope global.
- Con `llevar` o `domicilio` y celulares inventados: 4 por IP, y esos **sí timbran** (`:560`).
- Pedidos `llave` sin pagar: 8 por IP hasta el tope global de 300 (`:908`). Con unas 38 IP nadie más puede pagar por la página.
- Con el celular de otra persona se le bloquea pedir en efectivo (`:905`).

Condiciones: página en modo oficial, sede abierta y que acepte efectivo en caja.

**Arreglo:** Turnstile en `/api/pedido` y un tope global de efectivo pendiente por sede (p. ej. 30). Para `aqui`, exigir `punto`, sabiendo que solo frena lo casual.

### M2. MEDIA: las PQR reales se pueden enterrar
`servidor/src/puerta.ts:23-32`.
- La app solo trae las 60 más recientes, sin paginar, y el tope es 5 por hora **por IP**.
- **Ruta:** 61 `POST /api/pqr` (12 IP en una hora, o una IP en 13 horas) sacan de la vista todas las reales. Hay 15 días hábiles para responderlas.
- **Arreglo:** paginar, mostrar primero las sin responder y poner Turnstile. Crecen además sin tope en `Puerta`.

### M3. MEDIA (cumplimiento, Ley 1581): el servidor guarda más de lo que dice la política
Política: `servidor/web/Sitio.tsx:375` y `:392-393` («se borran del servidor a los siete días»; sin pago, «en pocas horas»).
- **PQR** con nombre, contacto y texto: en claro y para siempre (`puerta.ts:28`; no hay ningún borrado en la clase).
- **`devol.llave`** (a menudo el celular): se copia a la fila `web`, que dura 400 días (`sala.ts:835`, `:668`). A los 7 días solo se borra la copia `g/<id>/dev`. `GET /api/pedido/<id>` la sigue devolviendo.
- **`quien`** (nombre de quien dice haber pagado): si el pedido vence sin pago, nadie lo limpia (`sala.ts:803`, `:646-648`, `:816`) y queda 400 días.
- El formulario de PQR no muestra aviso ni enlace de autorización junto al envío (`Sitio.tsx:156-202`).

**Arreglo:** en `limpiar`, a los 7 días quitar `quien` y `devol.llave` de `web.v`; poner plazo de borrado a las PQR (y decirlo en la política); enlazar `/datos` en el formulario.

### B1. BAJA: alarma falsa y saturación de la carta en vivo
- 10 `POST /api/falla` en 10 minutos desde una IP muestran «La página está fallando» al equipo (`api.ts`, ruta `/api/falla`; `sala.ts:309-335`). Además desplazan las fallas reales (se guardan 60).
- 1.500 sockets anónimos a `/api/carta` dejan sin actualización en vivo a los clientes; queda el refresco cada 30 s (`sala.ts:163`).
- **Arreglo:** contar IP distintas para la alerta y limitar sockets por IP.

### B2. BAJA: el cifrado local falla abierto y en silencio
`src/nucleo/boveda.ts:7-14`, `src/nucleo/cofre.ts:40`, `:137-138`, `:152-155`.
- Si el almacén de llaves de Android falla, la llave del cofre se guarda en claro en `localStorage`; si el cofre no abre, los datos se escriben sin cifrar. Nadie se entera.
- **Explotación:** requiere ese fallo más acceso a los archivos del teléfono (root o forense; `allowBackup=false`).
- **Arreglo:** mostrar un aviso al dueño en Salud cuando ocurra.

## 3. Lo revisado sin hallazgo demostrable
- **XSS:** `pagina.ts` escapa título y JSON; la tarjeta limpia el código a `A-Z0-9` y lleva CSP con nonce; el HTML sale de Preact SSR.
- **CORS:** lista cerrada de orígenes, sin cookies.
- **Cabeceras:** `public/_headers` trae CSP, HSTS y `nosniff`. No se verificó que lleguen a las páginas que arma el Worker (`/`, `/carta`): comprobarlo con `curl -I`.
- **Enumeración de pedidos:** el id es `crypto.randomUUID()` (`servidor/web/Pedido.tsx:188`). Cierra el pendiente del informe 1.
- **Enumeración de cupones:** `/?regalo=` no tiene límite; no se conoce el largo de los códigos, así que no se afirma nada.
- **Inyección al ayudante:** el texto del cliente puede llegar al modelo; hay filtro de turnos, lista de herramientas y confirmación por botón según las instrucciones. No se revisó el código de la app que aplica las propuestas: **pendiente**, no descartado.
- **AndroidManifest y `red.xml`:** sin texto en claro, solo autoridades del sistema, `allowBackup=false`; los componentes exportados no muestran abuso demostrable.
- **Registros:** no se vio registro de datos de clientes. Con `observability` activo, conviene mirar que no se guarde `Sec-WebSocket-Protocol` (lleva la llave).

## 4. Orden sugerido
A1 (una línea) → comprobar A2 (¿hay llaves de Wompi?) → M1 → M3 → M2.

## Skills
| Skill | Resultado |
|---|---|
| `claude-security:attack-surface-analysis` | Cargada. Su proceso no se ejecutó: exige subagentes. |
| `insecure-defaults:audit` | Cargada. Su flujo no se ejecutó: es multiagente. |
| `sharp-edges:sharp-edges` | Cargada y aplicada a mano. |
| `claude-security:claude-security` | No cargó: `Shell command failed for pattern "!`date -u +%Y%m%d-%H%M%S`": [stderr] bwrap: Can't get type of source /tmp/claude-http-d229e9c1176052ab.sock: No such file or directory` |
| `claude-security:threat-model` | Negada: `Skill claude-security:threat-model cannot be used with Skill tool due to disable-model-invocation. Ask the user to run /claude-security:threat-model themselves`. El modelo de la sección 1 es propio y no replica su flujo. |

También estaba activa `superpowers:using-superpowers` (inyectada al inicio).
