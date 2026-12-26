Claude escribió este archivo a partir de las fuentes que nombra (26-12-2026). Cuando dice que algo falta o no está, habla solo de esas fuentes. Nadie del negocio ha confirmado las respuestas: salen del código y de `auditoria/seguridad*.md`. Lo que no se sabe está en «Preguntas para Jostin».

Rutas relativas a `prenzao-app/`. «S1», «S2», «S3» = `auditoria/seguridad.md`, `seguridad2.md`, `seguridad3.md`.

## system

**Propósito:** POS de un negocio de comida (caja, equipos, cupones, nómina, inventario, ayudante de IA) y página de pedidos de prenzao.com.

**Partes**
| Parte | Dónde | Qué hace |
|---|---|---|
| App POS | `src/` | React; guarda cifrado en el equipo y sincroniza con la sala. También se compila a `servidor/public/app` [.github/workflows/servidor.yml:51] |
| Android (Capacitor) | `android/` | Envoltorio nativo: lector de avisos del banco, bóveda, huella, guardia en segundo plano, recibir texto compartido |
| Worker | `servidor/src/` | API y páginas. Dos Durable Objects: `Sala` (un negocio: equipos, registros, pedidos, cupones, cupo de IA) y `Puerta` (a qué sala llegan los pedidos web; PQR) [servidor/wrangler.jsonc:12-18] |
| Web pública | `servidor/web/` | Carta, pedido, seguimiento, pago, PQR |

**En quién confía:** Cloudflare (Worker, Durable Objects, AI, registros), Wompi (pago en línea), GitHub Actions y sus acciones de terceros (compilan, firman y publican), Android (almacén de llaves), y la app del teléfono elegida como «banco», cuyas notificaciones marcan pedidos como pagados [android/app/src/main/java/co/prenzao/app/AvisosPago.java:79-89, según S1 #2].

**Despliegue:** el flujo publica `pruebas` en pruebas.prenzao.com y `v1-prenzao` en prenzao.com [.github/workflows/servidor.yml:6]. No se comprobó qué hay hoy desplegado.

## adversaries

Alcance supuesto: **cualquiera en internet** (rutas públicas, CORS no frena clientes que no son navegadores).

| Actor | Qué tiene |
|---|---|
| Anónimo de internet | Las rutas públicas; puede crear salas propias |
| Cliente | Además, el enlace (id) de su pedido |
| Equipo de nivel 1 (empleado o teléfono robado) | Llave del negocio y ficha; puede usar la app alterada |
| Equipo dueño | Todo lo de la sala |
| Otra app o persona que escribe al teléfono del negocio | Puede notificar (SMS, mensajería) o compartir `text/plain` [android/app/src/main/AndroidManifest.xml:30-32] |
| Cadena de suministro | Dependencias npm y Gradle, acciones de GitHub sin fijar por SHA (S3 §1) |
| Quien tiene el teléfono en la mano | PIN de 4 dígitos, archivos del equipo |

**Puntos de entrada**
| Entrada | Control | Código |
|---|---|---|
| `GET` de páginas, `/?regalo=` | ninguno (S2) | `servidor/src/index.ts:18` |
| `HTTP/WS /api/sala/<32 hex>` | llave y ficha, **que el primero define** | `api.ts:10-11`, `sala.ts:98-148` |
| `POST /api/puerta` | llave de una sala; dueño para código, PQR, respuesta y mudanza | `api.ts:13-64` |
| `POST /api/pqr` | radicar: 5/h por IP; consultar: contacto, 15/h por IP | `api.ts:65-84`, `puerta.ts:23-51` |
| `POST /api/falla` | 20/h por IP | `api.ts:86-90`, `sala.ts:310` |
| `GET /api/vivo`, `/api/menu`, `WS /api/carta` | ninguno; 1500 sockets en total | `api.ts:12, 91-98`, `sala.ts:163` |
| `POST /api/pedido` | validación de menú; 20/10 min por IP | `api.ts:99-102`, `sala.ts:869` |
| `/api/pedido/<id>` y `/{avise,devolver,suelta,cancelar}` | solo conocer el id | `api.ts:103-120, 168-176` |
| `GET /api/pago/<id>[?tx=]` | id; la transacción se pide a Wompi sin llave | `api.ts:121-154` |
| `POST /api/wompi` | firma SHA-256 con `WOMPI_EVT` | `api.ts:155-167` |

(Los archivos `api.ts`, `sala.ts`, `puerta.ts` están en `servidor/src/`.)

## assets

**Fronteras de confianza y dónde se aplican**
| Frontera | Dónde | Estado |
|---|---|---|
| Internet → Worker | `index.ts:15-25`; cuerpos acotados en `base.ts:27-51` | aplicada por ruta |
| Internet → sala ajena | `sala.ts:98-148` (clave y ficha por SHA-256) | aplicada |
| Anónimo → sala propia → recursos compartidos (IA, almacenamiento) | `api.ts:10-11`, `sala.ts:240-249` | **no aplicada** (S2 A1; el código leído sigue igual) |
| Nivel 1 → dueño, en el servidor | `sala.ts:213-239, 265-266`; `api.ts:27` | aplicada en equipos, pase, mando, sacar y puerta; no en `aviso`, `resolver` ni `poner` (`sala.ts:272-276`; S3 §3) |
| Nivel 1 → dueño, al fusionar registros en la app | `src/nucleo/fusion.ts:70-86` | **parcial**: fichas nuevas y `pinHash`, `recHash`, `deleted` pasan (S1 #1) |
| Servidor → equipos | registros cifrados; los pedidos web van en claro | S2 §1 |
| Wompi → Worker | `api.ts:128-137, 155-167`, `wompi.ts` | débil (S2 A2, S1 #6) |
| Banco → app | `AvisosPago.java`, `sala.ts:704-741` | filtra por paquete, no por remitente (S1 #2) |
| Texto de cliente → modelo de IA → acción en la app | `servidor/src/ia.ts`, `src/ia/` | sin revisar el código que aplica las propuestas (S2 §3) |
| Origen web | `base.ts:53-69` | lista cerrada, sin cookies |

**Qué proteger**
- Dinero: pedidos pagados, cupones, valor y llave de cobro, caja y nómina [servidor/src/sala.ts, src/nucleo/fusion.ts]
- Datos personales: nombre, celular, dirección, ubicación, PQR (Ley 1581) [servidor/src/puerta.ts:23-58]
- Llave del negocio, fichas de equipos, pases, PIN [servidor/src/sala.ts:98-148]
- Código de activación [servidor/src/puerta.ts:10-21]
- Secretos: `WOMPI_INT`, `WOMPI_EVT`, `WOMPI_PUB` (pública), token y cuenta de Cloudflare [.github/workflows/servidor.yml:31-35]; llave de firma del APK [.github/workflows/android.yml:74-97, según S3]
- Disponibilidad: recibir pedidos, cupo diario de IA, almacenamiento [servidor/wrangler.jsonc:20]
- Integridad de la carta, la caja y el registro de auditoría [src/nucleo/fusion.ts]
- Integridad del APK que sirve prenzao.com (S3 §1)

**Escenarios principales** (todos de S1–S3, hallados por lectura; ningún exploit ejecutado)
| Prioridad | Amenaza | Fuente |
|---|---|---|
| Alta | Equipo de nivel 1 se hace dueño o reescribe auditoría, pedidos y sueldos | S1 #1, S3 §3 |
| Alta | Anónimo gasta el cupo de IA con salas inventadas | S2 A1 |
| Alta, condicional | Pago falso con un mensaje, si el «banco» es app de SMS o mensajería | S1 #2 |
| Alta, condicional | Pago marcado con una transacción de otro comercio Wompi | S2 A2 |
| Alta | Secretos y llave de firma al alcance de pasos de CI de terceros | S3 §1 |
| Media | Llave nueva reactiva cupones; la llave vieja puede seguir recibiendo pedidos | S1 #3, #4 |
| Media | `/api/puerta` salta el límite de salas y agota los intentos de activación | S1 #5 |
| Media | Pedidos falsos; PQR reales enterradas; datos guardados más de lo que dice la política | S2 M1–M3 |
| Baja | Webhook reusable, envío gratis por el cliente, espera del PIN, PIN probable sin conexión, alarmas falsas, cifrado local que falla abierto | S1 #6–8, S2 B1–B2, S3 §3 |

## out-of-scope

Lo que sigue reporta lo que dice el propio repositorio y no exime nada de la auditoría.
- El domicilio gratis según lo que declare el cliente está documentado como decisión de diseño [src/nucleo/cerca.ts:26, según S3].
- No se leyeron `README.md` ni `docs/` para buscar otras exclusiones.

## production

| Directorio de `prenzao-app/` | Contenido (por nombres de archivo y lo leído) |
|---|---|
| `src/` | App POS |
| `servidor/` | Worker (`src/`), web pública (`web/`), `wrangler.jsonc`; `public/` recibe la app compilada |
| `android/` | Proyecto Capacitor y plugins Java |
| `.github/` | Flujos `android.yml`, `prueba-android.yml`, `servidor.yml`, `todo.yml` |
| `pruebas/` | Pruebas |
| `herramientas/` | Guiones de marca y sonidos |
| `publicidad/` | Material publicitario y sus guiones |
| `docs/` | Documentos |
| `public/` | Iconos y estáticos de la app |
| `dist/`, `node_modules/` | Salida de compilación y dependencias |

## facts

- **Lenguajes:** TypeScript/TSX (app, Worker, web), Java (Android), Python y JS (pruebas, herramientas).
- **Sesiones:** sin cookies. `Authorization: Bearer <clave>.<ficha>`, pase de un solo uso en `x-pase`, de 10 minutos (`sala.ts:114-147, 217-223`). La primera clave que llega a una sala queda fijada; el primer equipo es DUEÑO (`sala.ts:98-107, 135-137`). `nivel()` entra con `ip=''` y salta `puedeAbrir` (`sala.ts:103, 149-150`). Una semana de «mudanza» admite equipos sin pase (`sala.ts:136, 146`).
- **Límites:** `frenar` en SQLite (`base.ts:71-79`); se apaga con `SIN_LIMITE=1`, que no aparece en `vars` de `wrangler.jsonc`. IA: 60/h y 400/día por sala (240 y 1600 para continuaciones), sin tope global (`sala.ts:240-248`). Altas 12/h por IP; salas nuevas 12/día por IP (`puerta.ts:59-61`); código de activación 10/h en total (`puerta.ts:13`).
- **Valores por defecto:** `AMBIENTE=oficial` en el Worker principal; `pruebas` con `workers_dev: true` (`wrangler.jsonc:19, 23-36`). Si `AMBIENTE` no es `oficial`, CORS admite `http://localhost` (`base.ts:57`). Huellas SHA-256 sin sal de los códigos de activación en el repositorio (`wrangler.jsonc:19, 35`). `observability` activo (`wrangler.jsonc:21`): la llave puede viajar en `Sec-WebSocket-Protocol` (S2 §3).
- **Serialización y escape:** JSON con `nosniff` y `no-store` (`base.ts:21-22`); textos de PQR y avisos sin `<>` ni controles (`api.ts:30-33, 67-71, 106-110`); `pagina.ts` escapa título y JSON y la tarjeta lleva CSP con nonce (S2 §3).
- **Cifrado local:** AES-GCM (`src/nucleo/cofre.ts:123-138`); si falla el almacén de Android, falla abierto (S2 B2). `localStorage` guarda la llave cerrada o en claro según ese caso.
- **Android:** `allowBackup="false"` y `networkSecurityConfig` (`AndroidManifest.xml:5-6`); exportados: actividad principal (incluye `SEND text/plain`), `ArranqueReceiver`, `AvisosPago` (protegido por permiso de sistema) (`:21, 41, 48`). Depuración del WebView solo si `VITE_PRUEBA=1` (`capacitor.config.ts:9`).
- **Rutas:** `servidor/src/index.ts`, `servidor/src/api.ts`; parámetros de sala en `sala.ts:156-275`.
- **CI:** token de Cloudflare y claves Wompi en `env` de todo el job (`servidor.yml:31-35`); Wompi se sube con `wrangler secret bulk` solo fuera de `pruebas` y si las tres existen (`servidor.yml:77-83`).

**No leído:** `wompi.ts`, `ia.ts`, `tarjeta.ts`, `pagina.ts`, `regalos.ts`, los plugins Java (salvo búsquedas en `Avisos*`), casi todo `src/`, `android.yml`; lo que se dice de ellos viene de S1–S3. No se ejecutó nada ni se consultó prenzao.com. Algunos archivos cuyo nombre indica secretos no se leyeron.

## Preguntas para Jostin

1. ¿Está prenzao.com en producción con clientes reales? ¿Qué rama está desplegada hoy?
2. ¿Qué app está elegida como «banco» en el teléfono del negocio? ¿Alguna es de SMS o mensajería?
3. ¿Están puestas en producción las tres llaves de Wompi? ¿El pago en línea está activo?
4. ¿El plan de Cloudflare es gratis o de pago? (Decide si el abuso de la IA corta el servicio o cuesta dinero.) ¿Hay reglas WAF, Turnstile o límites puestos en el panel, fuera del repositorio?
5. ¿Cuántas sedes y equipos hay? ¿Los empleados usan equipos propios? ¿Confías en que un equipo de nivel 1 no sea alterado?
6. ¿`resolver` y `aviso` sin exigir dueño son a propósito para la caja?
7. ¿Qué largo tienen el código de activación y los códigos de cupón?
8. ¿`pruebas.prenzao.com` o el `workers.dev` de pruebas tienen datos reales? ¿Las llaves o el cupo de IA se comparten con producción?
9. ¿Quién puede empujar a `v1-*` y `pruebas`? ¿El repositorio es público?
10. ¿Qué es lo que más te dolería perder: dinero, datos de clientes o poder vender? (Las prioridades de arriba las puso Claude.)
11. ¿Cuánto tiempo deben guardarse las PQR y los datos de pedidos?
