# Inventario que se lleva solo

Avisa antes de que se acabe algo, dice cuánto pedir y casi no pide trabajo. 24 de diciembre de 2026.

## El recorrido

```mermaid
flowchart TD
  V[Entra un pedido<br>caja, mesa o página] --> C{¿Ya entró<br>a la cocina?}
  C -- No: sin pagar o sin aceptar --> N[No gasta nada]
  C -- Sí --> R[Receta de cada plato<br>menos lo que va «sin»]
  R --> H[Lo que hay =<br>último conteo + llegó − gastó − dañado ± traslados]
  K[Contar] --> H
  L[Llegó / Se dañó / Pasar a otra sede] --> H
  X[Se cambia o se cancela] --> H
  H --> P[Pronóstico<br>día de la semana × nivel reciente × hora]
  P --> D{¿Alcanza?}
  D -- Ya no hay --> A1[Un toque apaga los platos<br>en la caja y en la página]
  D -- No llega a hoy --> A2[Avisa la hora en que se acaba]
  D -- No llega hasta que surtan --> A3[Lista de compras por proveedor]
  D -- Sí --> A4[Silencio]
  K --> T{¿Coincide con<br>la cuenta?}
  T -- No --> F[Aprende el gasto real<br>y avisa si se sirve de más]
  F --> P
```

## Las reglas

| Tema | Regla | Por qué |
|---|---|---|
| Cuánto hay | No se guarda un número que sube y baja: se calcula cada vez desde el último conteo | Dos celulares sin internet no descuentan doble, y cancelar corrige solo |
| Qué gasta | Solo lo que entró a la cocina. «Sin tomate» no gasta tomate. La bolsa es una por pedido para llevar o a domicilio | Es lo que pasa en la plancha |
| Sin conteo | No se inventa: dice «Falta el primer conteo» | Un dato falso es peor que ninguno |
| Pronóstico | Fuerza de cada día de la semana × nivel de los últimos días (la mitad del peso cada 14) × a qué horas se vende en esa sede | Un viernes no se confunde con crecer |
| Hoy | Se corrige con lo que va vendido: entre 0,6 y 1,8 veces lo esperado | Si el día viene flojo no alarma |
| Pedir | Alcanza para lo que tarda en llegar más un día, contando con un día bueno (85 de cada 100) y sin pasarse de lo que dura fresco | Ni faltar ni botar |
| Pocos datos | Con menos de cinco días de ventas usa el mínimo que se ponga a mano | Todavía no sabe |
| Aprende | Entre dos conteos compara lo que falta con lo que dicen las recetas. Si se gasta 8 % más o menos, avisa | Ahí se ve si se sirve de más, se daña o no se anota |
| Avisos | Una vez por día y por insumo, al dueño y a la cocina | Si avisa mucho, nadie mira |
| Permisos | Todos cuentan y reciben; recetas y proveedores, solo el dueño | |

## Probado

- 60 negocios simulados por 10 semanas: 0 días sin producto de 2.940, con 2,3 pedidos al proveedor por semana.
- El error del pronóstico es 23,0 %, contra 46,2 % del promedio de siete días.
- La hora en que se acaba se equivoca 15 minutos en la mitad de los casos.
- Son simulaciones con ventas inventadas. Con las ventas reales la cifra cambia; la app la va midiendo.

## Lo que tiene que decir Prenzao

Pesar una vez cuánto lleva cada plato: queso, carnes, pollo y salsas. Son unos 20 minutos con una gramera. La app no lo supone.
