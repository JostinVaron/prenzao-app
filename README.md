# Prenzao

La app de pedidos, cocina, domicilios y caja del **tráiler** y de **El Tunal**.
Un solo código para tablet, celular y computador. Funciona sin internet y se sincroniza sola cuando vuelve.

## Instalar

| Equipo | Cómo |
|---|---|
| Galaxy Tab A11, S25, Oppo y demás Android | APK en [Releases](https://github.com/JostinVaron/prenzao-app/releases). Se instala encima de la versión anterior y conserva los datos |
| iPhone y iPad | Safari, https://jostinvaron.github.io/prenzao-app/, Compartir, *Agregar a inicio* |
| Computador o televisor | La misma dirección en Chrome |

Primer equipo: **Empezar aquí**. Los demás: **Conectar con otro equipo** y escanear el código de *Negocio, Ajustes, Conectar otro equipo*.
Para aprender sin tocar la plata de verdad: **Practicar primero**.

## Pantallas

| Pantalla | Qué hace |
|---|---|
| Vender | Carta con fotos y la comanda al lado. Combos, notas según los ingredientes del plato, descuento, WhatsApp |
| Cocina | Tiquetes grandes sobre fondo Espresso. El número se va prensando a medida que el pedido se demora |
| Entregar | Listos, en camino y en la plancha. Mapa, llamar, avisar y cobrar al entregar |
| Caja | Turno con base, entradas, retiros, gastos con foto y cierre contando billetes |
| Negocio | Por sede o las dos juntas: ventas, carta, equipo, nómina y ajustes. Solo quien ve la plata |
| Turnos | Para un televisor o tablet hacia el cliente: qué está en la plancha y qué ya puede recoger |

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

- Solo la familia Prenzao: Bold y Condensed Bold para títulos, botones y platos; Sans para texto; Precio para totales; Prensa (variable) para los números de pedido.
- Solo los cinco colores de `color/paleta.json` y sus tramas. Sin `#fff`, sin `#000`, sin rojo.
- Íconos propios en `src/marca/Iconos.tsx`, macizos y a dos tonos. Cero emojis.
- El logo nunca se deforma: en las animaciones solo se mueven sus piezas.

## Código

```
src/marca      logo, íconos y datos traídos de prenzao-marca
src/nucleo     lógica sin pantallas: cuentas, fusión, migración, lector de WhatsApp, datos
src/nucleo/sync  sincronización cifrada (AES-256-GCM) por rutas Nostr
src/ui         piezas compartidas: botones, hojas, cobro, comanda, la prensa
src/pantallas  una por archivo
pruebas        cuentas, fusión entre equipos y migración
relay          servidor de enlace propio, opcional
```

```bash
npm install
npm run dev        # http://IP:5173 (agrega ?practica para datos inventados)
npm run build      # tipos + pruebas + build
```

**Cómo no se pierde nada:** cada equipo guarda todo en su disco y las pantallas leen de memoria. Si dos equipos cambian el mismo pedido sin señal, se fusiona por partes: el contenido, el estado y los pagos van por separado. Si toman el mismo número, el segundo queda como `12B` en todos.

## Publicar

- `push` a `main`: actualiza la web, y si el mensaje dice `[release]` publica el APK oficial.
- `push` a una rama `v1-*`: publica un APK **de prueba**.
- El APK se firma con el secreto `PRENZAO_SIGNING`. Sin esa misma firma Android no deja actualizar encima.
