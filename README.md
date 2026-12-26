# Prenzao

> Para seguir el trabajo: [AGENTS.md](AGENTS.md) y [docs/CONTINUAR.md](docs/CONTINUAR.md). La versión 7 está en la rama `propuesta-7`, sin publicar.

La app de pedidos, cocina, domicilios y caja del **tráiler** y de **El Tunal**.
Un solo código para tablet, celular y computador. Funciona sin internet y se sincroniza sola cuando vuelve.

## Instalar

| Equipo | Cómo |
|---|---|
| Galaxy Tab A11, S25, Oppo y demás Android | APK en [Releases](https://github.com/JostinVaron/prenzao-app/releases). Se instala encima de la versión anterior y conserva los datos |
| iPhone y iPad | Safari, https://prenzao.com/app/, Compartir, *Agregar a inicio* |
| Computador o televisor | La misma dirección en Chrome |

Primer equipo: **Empezar aquí**. Los demás: **Conectar con otro equipo** y escanear el código de *Negocio, Ajustes, Equipos conectados*.
Para aprender: **Aprender a usarla**, en la pantalla de puestos. Cuatro lecciones señalan qué tocar, con pedidos inventados. En cada pantalla el **?** responde las dudas de ese momento.

## Puestos: cuatro apps en una

Al abrir se elige dónde se trabaja y el equipo lo recuerda. Tocar el logo vuelve a los puestos.

| Puesto | Combinación oficial | En qué se centra |
|---|---|---|
| Caja | crema sobre naranja | Toda la carta y la cuenta en una sola pantalla: categorías, buscador por nombre o ingrediente, pedidos en espera y cobro en dos toques |
| Cocina | crema sobre espresso | Un pedido enorme, todos a la vez o por tandas. Tiempo que queda, qué está en la plancha, qué lleva cada plato, avisos a la caja y se acabó por ingrediente |
| Domicilios | espresso sobre dorado | Qué llevar, la siguiente parada, ruta completa, mensajes listos, cuánto cambio cargar, no entregados y entrega de la plata |
| Negocio | naranja sobre crema | Ventas, carta, equipo, registro y ajustes. Solo dueños |

Regla de cada pantalla: **una pregunta arriba, una acción abajo**. Aparte hay una pantalla de turnos hacia el cliente.

## Reglas que cumple

- **Cuentas separadas por sede:** pedidos, numeración, caja y gastos. La carta es una sola, con precio, agotado y oculto por sede.
- **Agotado** dura el día y mañana vuelve solo.
- **Nada se borra:** cancelar devuelve la plata y queda en el historial. Todo avance se puede deshacer.
- **Pagos por partes:** efectivo más transferencia. Una devolución sale de la caja del momento en que se devuelve.
- **Sin precio no se vende.** Los productos con `precio_cop: null` en `prenzao-marca` esperan a que alguien ponga el precio.

## Marca

Todo sale de [`prenzao-marca`](https://github.com/JostinVaron/prenzao-marca): letra, paleta, logo, fotos y carta. Para traer cambios:

```bash
git -C ../prenzao-marca lfs pull
python3 herramientas/marca.py ../prenzao-marca
```

- Las formas salen de los glifos (`herramientas/marca.py`): el botón es la **I** acostada, la comida descansa en el **guion**, el PIN y la entrada a un puesto usan el hueco de la **O**, y el título, el logo y la acción nacen del borde con la unión de la **N**.
- Lo que se toca se prensa con el eje `PRNS` de Prenzao Prensa.
- Los puestos no llevan ícono: manda la letra. Si Jostin los dibuja, van en `src/marca/iconos/` (ahí está la medida) y aparecen solos. Los signos (más, menos, volver) salen de los glifos con `herramientas/signos.py`.
- Letra: Bold, Condensed, Precio y Prensa desde 24 px; Sans desde 18 px. Solo los colores de `color/paleta.json`.
- El logo nunca se deforma: en las animaciones solo se mueven sus piezas.

## Sonidos

Se generan con `herramientas/sonidos.py`. Cada uno avisa una cosa y solo suena en el puesto que debe actuar: pedido nuevo (cocina, insiste cada 20 s hasta que toquen la pantalla), pedido listo (caja), domicilio listo (domicilios), cobrado, demorado y no se puede. Tocar la pantalla no suena y no hay voz.

## Código

```
src/marca      logo, íconos y datos traídos de prenzao-marca
src/nucleo     lógica sin pantallas: cuentas, fusión, migración, lector de WhatsApp, datos
src/nucleo/sync  sincronización cifrada (AES-256-GCM) en vivo por el servidor propio
src/ui         piezas compartidas: pantalla, botones, cobro, comanda, la prensa
src/puestos    Caja, Cocina, Domicilios y Negocio
src/acceso     entrar con PIN, permisos y bloqueo
src/ayuda      textos de ayuda y lecciones guiadas
src/pantallas  primer arranque, turnos y pedido del cliente
pruebas        cuentas, fusión y migración (vitest) y recorrido con dos equipos (recorrido.py)
servidor       prenzao.com: página del cliente, pedidos y sincronización en vivo (Cloudflare)
```

```bash
npm install
npm run dev        # http://IP:5173 (agrega ?practica para datos inventados)
npm run build      # tipos + pruebas + build
```

**Sincronización:** los equipos se conectan en vivo a un Durable Object de Cloudflare (`servidor/src/index.ts`) que guarda cada registro cifrado. Cada cambio espera confirmación; si otro equipo escribió antes, el servidor devuelve su versión, el equipo fusiona y reintenta. Si la red bloquea la conexión en vivo, se consulta cada 2 s. Estrés: `pruebas/estres.py` (10 equipos y la página, con cortes y el servidor apagado a la fuerza).

**Pedidos de prenzao.com:** el servidor sí lee esos pedidos (nombre, celular, dirección y platos), porque el cliente los manda sin llave. Los precios los pone el servidor. Una sede solo recibe si está en horario, no está en pausa y tiene un equipo conectado.

**Cómo no se pierde nada:** cada equipo guarda todo en su disco y las pantallas leen de memoria. Si dos equipos cambian el mismo pedido sin señal, se fusiona por partes: el contenido, el estado y los pagos van por separado. Si toman el mismo número, el segundo queda como `12B` en todos.

## Seguridad

- Se entra con nombre y PIN. Cada quien crea el suyo la primera vez; el dueño además recibe un código de recuperación.
- **Dueño** hace todo. **Encargado** autoriza. **Equipo** trabaja en sus puestos y pide permiso ahí mismo para cancelar, devolver, descontar o mover plata.
- Cinco errores y toca esperar, cada vez más. Sin uso, el equipo se bloquea (5, 10 o 30 minutos). La cocina no se bloquea mientras está en uso.
- *Negocio, Registro* guarda quién entró, canceló, devolvió, descontó, cambió precios o cerró caja, y quién lo autorizó.
- Huella (Android) o Face ID (iPhone), por persona y por equipo. Está amarrada al PIN: si el PIN cambia, deja de servir. Autorizar siempre pide PIN.
- PIN con PBKDF2 y sal por persona. Los datos viajan cifrados. En el disco del equipo no van cifrados: los protege el bloqueo de pantalla de Android, así que debe estar activado.
- Equipo perdido: *Negocio, Ajustes, Equipos conectados, Sacar*. Se borra solo al conectarse y los demás siguen. Si copiaron el código del negocio, *Cambiar la llave*.
- En Android la llave del negocio se guarda cerrada con el almacén de llaves del teléfono (`Boveda.java`).
- *Negocio, Salud* muestra las fallas de la app y de la página, y las copias diarias de cada celular (las últimas siete). Si la página deja de contestar en horario, el celular avisa.
- Si la hora de un equipo está corrida, la app lo avisa.

## Equipos lentos

El *modo liviano* quita las animaciones y se activa solo con poca memoria o procesador (se cambia en *Ajustes, Este equipo*). Lo que no hace falta para vender se carga después.

## Dos entornos

| | Pruebas | Oficial |
|---|---|---|
| Rama | `pruebas` | `v1-prenzao` |
| Página | pruebas.prenzao.com | prenzao.com |
| Servidor y base de datos | `prenzao-pruebas` | `prenzao-pedidos` |
| App | «Prenzao Pruebas», ícono oscuro | «Prenzao» |

No comparten nada. Todo cambio va primero a `pruebas`; se pasa a `v1-prenzao` solo cuando Jostin lo aprueba.
En la app oficial, mientras no se prenda *Negocio, Ajustes, Ya vendemos de verdad*, la página muestra la carta pero no recibe pedidos (Ensayo).

## Publicar

- `push` a `pruebas` o a `v1-prenzao`: compila el APK de ese entorno, publica su servidor y su página.
- El APK se firma con el secreto `PRENZAO_SIGNING`. Sin esa misma firma Android no deja actualizar encima.
- Fotos nuevas de platos: ponlas en `servidor/web/fuente/fotos` y corre `python3 servidor/herramientas/fotos.py`.
