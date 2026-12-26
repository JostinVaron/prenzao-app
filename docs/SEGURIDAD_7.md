# Seguridad (25-dic-2026)

**Lo que está en prenzao.com es la 6.4 y todavía tiene lo que aquí dice «cerrado en la rama».** Este archivo no debe salir del repo privado.

## Cerrado en la rama `propuesta-7`
| Riesgo | Arreglo |
|---|---|
| Un equipo sin mando podía cambiar el PIN del dueño o crear otro dueño | `src/nucleo/fusion.ts`, `limitar` |
| Pago de Wompi: alguien podía pagarse a sí mismo con la referencia de un pedido nuestro | Solo cuenta el aviso firmado por Wompi, `servidor/src/api.ts` |
| Un SMS, WhatsApp o correo que diga «Recibiste $…» podía pasar por pago | `AvisosPago.java` los ignora. **Sin compilar todavía** |
| Un cliente llamado «Recibiste» podía quedarse con el pago de otro; «te envió una solicitud» contaba como plata | `src/nucleo/plata.ts` |
| Un extraño podía gastar el cupo de IA o crear salas sin fin | `api.ts`, `sala.ts` |
| Un extraño podía dejar al dueño sin intentos de activación | Límite por conexión y general |
| Los cupones usados podían revivir al cambiar la llave | Viajan con la llave |
| Nombre y llave del cliente se guardaban hasta 400 días; la página promete 7 | Se borran a los 7 |
| Quejas falsas tapaban las de verdad | Primero las que nadie ha contestado |
| Las llaves de publicar las veían todos los pasos de GitHub | Solo el paso que publica; acciones fijadas por SHA |

## Abierto
- Huellas de los cupones y del código de activación en el repo: si el repo se filtra se pueden adivinar sin conexión.
- `contents: write` y la llave de firma quedan a la vista de los pasos que siguen en `android.yml`.
- PIN de cuatro números.
- Un equipo sin mando todavía puede cambiar campos de pedidos y turnos.
- El repo `prenzao-marca` es **público**: ahí están la fuente sin licencia, el logo y la carta.

## Herramientas
Cargaron semgrep, supply-chain, fp-check, variant-analysis, constant-time, differential-review, insecure-defaults y sharp-edges de Trail of Bits; attack-surface, threat-model y el escaneo de claude-security. `security-guidance` no es una skill que se abra: revisa sola lo que se edita.

El escaneo completo dejó 79 candidatos y **se quedó sin presupuesto antes de verificarlos**. El segundo, solo de `servidor/src`, no arrancó por el límite de uso. Para terminarlo, en la carpeta del repo:
```
/claude-security:claude-security Scan codebase: solo servidor/src, esfuerzo medio
```
semgrep: 126 reglas, 124 archivos, 0 hallazgos. npm audit: 0. Detalle en `docs/auditoria/`; ahí quedó también lo que se descartó.
