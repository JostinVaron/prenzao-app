# Prenzao

La app de pedidos, cocina, domicilios y caja del **tráiler** y de **El Tunal**.
Un solo código para tablet, celular y computador. Funciona sin internet y se sincroniza sola cuando vuelve.

## Instalar

| Equipo | Cómo |
|---|---|
| Galaxy Tab A11, S25, Oppo y demás Android | APK en [Releases](https://github.com/JostinVaron/prenzao-app/releases). Se instala encima de la versión anterior y conserva los datos |
| iPhone y iPad | Safari, https://jostinvaron.github.io/prenzao-app/, Compartir, *Agregar a inicio* |
| Computador o televisor | La misma dirección en Chrome |

Primer equipo: **Empezar aquí**. Los demás: **Conectar con otro equipo** y escanear el código de *Negocio, Ajustes, Equipos conectados*.
Para aprender sin tocar la plata de verdad: **Practicar primero**.

## Puestos: cuatro apps en una

Al abrir se elige dónde se trabaja y el equipo lo recuerda. Tocar el logo vuelve a los puestos.

| Puesto | Combinación oficial | En qué se centra |
|---|---|---|
| Caja | crema sobre naranja | Tomar el pedido paso a paso: qué pide, si está bien, para dónde va, cómo paga y cuánto devolver |
| Cocina | crema sobre espresso | Un pedido a la vez, enorme. Los demás esperan al lado. También marca lo que se acabó |
| Domicilios | espresso sobre dorado | Qué llevar, la siguiente dirección, cuánto cobrar y cuánto cambio cargar |
| Negocio | naranja sobre crema | Ventas, carta, equipo y ajustes. Solo quien ve la plata |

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

- Las formas salen de los glifos (`herramientas/marca.py`): el botón es la **I** acostada, la comida descansa en el **guion**, la portada de Caja es la panza de la **D**, el PIN y la entrada a un puesto usan el hueco de la **O**, y el título, el logo y la acción nacen del borde con la unión de la **N**.
- Lo que se toca se prensa con el eje `PRNS` de Prenzao Prensa.
- Íconos (`herramientas/prensados.py`): los panes del logo más letras de Prenzao Bold.
- Letra: Bold, Condensed, Precio y Prensa desde 24 px; Sans desde 18 px. Solo los colores de `color/paleta.json`.
- El logo nunca se deforma: en las animaciones solo se mueven sus piezas.

## Sonidos

Se generan con `herramientas/sonidos.py`. Cada uno avisa una cosa y solo suena en el puesto que debe actuar: pedido nuevo (cocina, insiste cada 20 s hasta que toquen la pantalla), pedido listo (caja), domicilio listo (domicilios), cobrado, demorado y no se puede. Tocar la pantalla no suena y no hay voz.

## Código

```
src/marca      logo, íconos y datos traídos de prenzao-marca
src/nucleo     lógica sin pantallas: cuentas, fusión, migración, lector de WhatsApp, datos
src/nucleo/sync  sincronización cifrada (AES-256-GCM) por rutas Nostr
src/ui         piezas compartidas: pantalla, botones, cobro guiado, comanda, la prensa
src/puestos    Caja, Cocina, Domicilios y Negocio
src/pantallas  entrada, quién está, turnos y pedido del cliente
pruebas        cuentas, fusión y migración (vitest) y recorrido con dos equipos (recorrido.py)
relay          servidor de enlace propio, opcional
```

```bash
npm install
npm run dev        # http://IP:5173 (agrega ?practica para datos inventados)
npm run build      # tipos + pruebas + build
```

**Cómo no se pierde nada:** cada equipo guarda todo en su disco y las pantallas leen de memoria. Si dos equipos cambian el mismo pedido sin señal, se fusiona por partes: el contenido, el estado y los pagos van por separado. Si toman el mismo número, el segundo queda como `12B` en todos.

## Seguridad

- PIN con PBKDF2 y sal por persona. Los PIN viejos se fortalecen solos al usarlos.
- Equipo perdido: *Negocio, Ajustes, Equipos conectados, Se perdió o robaron un equipo*. Cambia la llave y ese equipo deja de recibir datos.
- Si la hora de un equipo está corrida, la app lo avisa.

## Dominio

Con `app.prenzao.com` apuntando a GitHub Pages, los enlaces para clientes usan ese dominio solos. Para compilar el APK con él: `VITE_WEB=https://app.prenzao.com/`.

## Publicar

- `push` a `main`: actualiza la web, y si el mensaje dice `[release]` publica el APK oficial.
- `push` a una rama `v1-*`: publica un APK **de prueba**.
- El APK se firma con el secreto `PRENZAO_SIGNING`. Sin esa misma firma Android no deja actualizar encima.
