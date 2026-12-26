# Auditoría de la 7 (25-dic-2026)

La 6.4 sacó 6,7 de 10 con criterio del auditor (`docs/auditoria/INFORME.md`, 17 pantallas). La 7 no tiene nota: la pone Jostin. **Ningún premio está garantizado**; Awwwards califica diseño 40 %, usabilidad 30 %, creatividad 20 % y contenido 10 % (awwwards.com/about-evaluation). Aquí va lo que sí se puede medir.

## Página
Lighthouse 13, celular simulado, servidor local, CONFIRMADO 25-dic-2026.

| Pantalla | Velocidad | Accesibilidad | Buenas prácticas | SEO | Lo principal se ve en |
|---|---|---|---|---|---|
| Inicio 6.4 | 100 | 100 | 100 | | 1,5 s |
| Inicio 7 | 97 a 100 | 100 | 100 | 100 | 1,3 a 2,5 s |
| Carta 7 | 99 | 100 | 100 | 100 | 1,8 s |
| Historia 7 | 99 | 100 | 100 | | 2,0 s |
| Sedes y Contacto 7 | 100 | 100 | 100 | | 0,8 a 1,4 s |

El inicio nuevo pesa 522 KB contra 329 KB: es más lento que el de la 6.4. El SEO sin número se midió en modo de pruebas, que se esconde de los buscadores a propósito.

| Pedir | Toques | Letras | Segundos (ESTIMADOS, modelo KLM) |
|---|---|---|---|
| Cliente nuevo a domicilio | 8 | 44 | 34 |
| Cliente que vuelve | 3 | 0 | 7 |
| Lo mismo por WhatsApp | 12 | 113 | 67, sin contar la espera |

Son los mismos toques de la 6.4. Los datos que se piden siguen por debajo del promedio de 11,3 campos que mide Baymard.

## Arreglado en la 7
| Falla de la 6.4 | Ahora |
|---|---|
| Sumaba $2.000 de domicilio antes de preguntar la distancia | Dice «más el domicilio» hasta saberlo |
| 35 s sin señal en el pago y no avisaba | Avisa y dice que no pague dos veces |
| «¡Pago recibido!» no se alcanzaba a leer con movimiento reducido | Se queda 2,6 s |
| En cocina el atraso se veía más tranquilo que lo normal | Naranja es tarde, dorado está por vencer, crema va bien |
| «Sin internet» se escondía si había un pedido web esperando | Siempre visible |
| Inicio y Caja contaban distinto lo que falta cobrar | La misma cuenta |
| Pedido en computador con media pantalla vacía | La escena ocupa esa mitad |
| Bandeja cortada en portátiles bajitos (nació en la 7) | Cabe entera |

## Pruebas
Resultado de la última corrida: ver `docs/PRUEBAS_7.md`.

## Qué le falta a la app para una empresa grande
| Falta | Por qué importa | Necesita |
|---|---|---|
| Factura electrónica y documento equivalente DIAN | Obligación tributaria: confirmar con un contador cuál les toca y desde cuándo | Proveedor autorizado y RUT del negocio |
| Impresora de comandas y tiquete | Hoy todo es pantalla | Escoger impresora |
| Datáfono conectado | Hoy se anota a mano | Contrato con el adquirente |
| Proveedores | El inventario ya anota compras, merma y traslados; falta quién vende, a cuánto y qué se debe | Diseño |
| Recetas llenas | Sin cuánto lleva cada plato, «Lo que más deja» y el inventario no pueden calcular | Que Jostin las pase |
| Horarios y turnos planeados | Hoy solo se marca entrada y salida | Reglas de cada sede |
| Permisos por acción | Hoy es dueño, encargado o equipo | Decidir quién hace qué |
| Clientes y fidelización | Hoy solo reconoce a quien vuelve en su celular | Autorización de datos, Ley 1581 |
| Exportar a contabilidad y API | Hoy sale a Excel | Saber qué programa usa el contador |
| Rappi, DiDi y similares en la misma cocina | Evita copiar pedidos a mano | Alianza con cada una |
| Más de dos sedes | Nacen escritas en `src/nucleo/migrar.ts`; falta crearlas desde la app | Diseño |
| PIN más fuerte | Cuatro números se adivinan si alguien se lleva el equipo | Seis números o bloqueo del teléfono |

## Sin comprobar
Teléfono y tableta reales, uso con cocineros y cajeros de verdad, y el APK: el cambio de `AvisosPago.java` no se ha compilado.
