import { useState } from 'react';
import { saldo, sinPagar, textoPago, valorRenglon } from '../nucleo/cuentas';
import { pedirPermiso } from '../acceso/Autorizar';
import { anotar, usePersonas, useTabla } from '../nucleo/datos';
import { celular, dinero, hora, limpiar } from '../nucleo/formato';
import { useEtiquetas } from '../nucleo/hooks';
import { anularPago, avanzar, CANAL, cocinarSinPagar, devolver, ESTADO, mensajeCliente, siguiente } from '../nucleo/pedidos';
import { abrirWhatsApp, toque } from '../nucleo/plataforma';
import type { Estado, Pedido } from '../nucleo/tipos';
import { Cancelar } from './devolver';
import { avisar, Boton, Enlace, Fila, Motivo, nombreCorto, Pantalla, Renglon, type Tono } from './kit';

export const HACE: Record<string, string> = { listo: 'Listo', enviado: 'Salió', entregado: 'Entregado' };
const DICHO: Record<string, string> = { listo: 'listo', enviado: 'va en camino', entregado: 'entregado' };

/** Avanza y siempre deja deshacer: un toque por error no se vuelve problema. */
export async function avanzarConDeshacer(o: Pedido, numero: string, a?: Estado) {
  const s = a ?? siguiente(o);
  if (!s) return;
  const antes = o.status;
  toque.success();
  await avanzar(o.id, s);
  avisar(`${numero} ${DICHO[s]}`, 'ok', { t: 'Deshacer', fn: () => void devolver(o.id, antes) });
}
export const queLleva = (o: Pedido) =>
  o.items.map((r) => `${r.qty} ${r.name}${r.extras?.length ? ` con ${r.extras.map((e) => e.name.toLowerCase()).join(' y ')}` : ''}`).join(', ');
export const deQuien = (o: Pedido) => limpiar(o.customer?.name ?? '') || CANAL[o.channel];

const MOTIVOS = ['El cliente desistió', 'Quedó mal tomado', 'Se agotó', 'No contestó', 'Muy lejos'];
export function VerPedido({
  id,
  tono,
  volver,
  cambiar,
  cobrar,
}: {
  id: string;
  tono: Tono;
  volver: () => void;
  cambiar: (o: Pedido) => void;
  cobrar: (o: Pedido) => void;
}) {
  const o = useTabla('orders').find((x) => x.id === id);
  const personas = usePersonas();
  const et = useEtiquetas();
  const [baja, setBaja] = useState(false);
  const [dev, setDev] = useState<string | null>(null);
  const [historia, setHistoria] = useState(false);
  if (!o) return null;
  const sig = siguiente(o);
  const debe = saldo(o);
  const vivo = o.status !== 'cancelado';
  return (
    <Pantalla
      tono={tono}
      titulo={`Pedido ${et(o)}`}
      volver={volver}
      nombre={id}
      dir="ade"
      pie={
        !vivo ? undefined : debe > 0 ? (
          <>
            <div className="cuenta-pie">
              <span>Por cobrar</span>
              <span className="precio">{dinero(debe)}</span>
            </div>
            <Boton g onClick={() => cobrar(o)}>
              Cobrar
            </Boton>
          </>
        ) : sig ? (
          <Boton g onClick={() => void avanzarConDeshacer(o, et(o))}>
            {sig === 'listo' ? 'Ya está listo' : HACE[sig]}
          </Boton>
        ) : undefined
      }
    >
      <div className="dos">
        <div>
          <p className="apunte">
            {CANAL[o.channel]}. {sinPagar(o) ? 'Espera el pago para entrar a la cocina' : ESTADO[o.status]}. Entró a las {hora(o.createdAt)}.
          </p>
          {o.items.map((r) => (
            <Fila
              key={r.id}
              a={
                <>
                  <b>{r.qty}</b> {r.name}
                  {r.extras?.map((e) => ` + ${e.name}`)}
                  {r.note && (
                    <>
                      <br />
                      <b>{limpiar(r.note)}</b>
                    </>
                  )}
                </>
              }
              b={dinero(valorRenglon(r))}
            />
          ))}
          {o.deliveryFee > 0 && <Fila a="Domicilio" b={dinero(o.deliveryFee)} />}
          {!!o.descuento && <Fila a="Descuento" b={dinero(-o.descuento)} />}
          <Fila total a="Total" b={dinero(o.total)} />
          {o.note && <div className="ojo">{limpiar(o.note)}</div>}
          {debe < 0 && <div className="ojo">Se cobraron {dinero(-debe)} de más. Devuelve el pago que sobra.</div>}
          {o.customer?.name && <Fila a="Cliente" b={limpiar(o.customer.name)} />}
          {o.customer?.phone && <Fila a="Celular" b={celular(o.customer.phone)} />}
          {o.customer?.address && <Fila a="Dirección" b={limpiar(o.customer.address)} />}
        </div>
        <div>
          {o.payments.map((p) => (
            <Renglon
              key={p.id}
              t={p.metodo === 'efectivo' ? 'Efectivo' : (p.cuenta ?? 'Transferencia')}
              sub={p.anulado ? `Devuelto: ${p.anulado.motivo ?? ''}` : `Pagó a las ${hora(p.at)}`}
              v={dinero(p.monto)}
            >
              {!p.anulado && vivo && <Enlace onClick={() => setDev(p.id)}>Devolver</Enlace>}
            </Renglon>
          ))}
          {sinPagar(o) && (
            <Renglon
              t="Cocinar sin cobrar"
              sub="Lo decide el encargado"
              onClick={async () => {
                if (!(await pedirPermiso(`Cocinar el ${et(o)} sin cobrar`))) return;
                void anotar('caja', `Mandó a cocina el ${et(o)} sin cobrar`);
                await cocinarSinPagar(o.id);
                avisar(`${et(o)} entró a la cocina`);
              }}
            />
          )}
          {vivo && <Renglon t="Cambiar el pedido" onClick={() => cambiar(o)} />}
          <Renglon t="Avisar por WhatsApp" onClick={() => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, et(o)))} />
          {['listo', 'enviado', 'entregado'].includes(o.status) && (
            <Renglon
              t="Devolver a cocina"
              onClick={() => {
                void devolver(o.id, 'preparando');
                avisar(`${et(o)} volvió a la cocina`);
              }}
            />
          )}
          {vivo && <Renglon t="Cancelar pedido" onClick={() => setBaja(true)} />}
          <Renglon t="Qué ha pasado" onClick={() => setHistoria(!historia)} />
          {historia &&
            [...o.log].reverse().map((e, k) => (
              <Fila
                key={k}
                a={
                  <>
                    {e.status === 'pago'
                      ? 'Cobrado'
                      : e.status === 'devolucion'
                        ? 'Devolución'
                        : e.status === 'cambio'
                          ? 'Cambio'
                          : e.status === 'aviso'
                            ? 'Cocina'
                            : (ESTADO[e.status as Estado] ?? 'Nota')}
                    {e.detail ? `: ${limpiar(e.detail)}` : ''}
                    {e.by ? `, por ${nombreCorto(personas, e.by)}` : ''}
                  </>
                }
                b={hora(e.at)}
              />
            ))}
        </div>
      </div>
      <Cancelar o={o} n={et(o)} abierta={baja} cerrar={() => setBaja(false)} motivos={MOTIVOS} fin={volver} />
      <Motivo
        abierta={!!dev}
        titulo="¿Por qué se devuelve?"
        sub="La plata sale de la caja y el pedido queda por cobrar."
        opciones={['Se cobró dos veces', 'Era otra forma de pago', 'Reclamo del cliente']}
        boton="Devolver el pago"
        cerrar={() => setDev(null)}
        listo={async (m) => {
          if (!(await pedirPermiso(`Devolver un pago del pedido ${et(o)}`))) return;
          void anotar('devolucion', `Devolvió un pago del ${et(o)}. ${m}`);
          await anularPago(o.id, dev!, m);
          setDev(null);
          avisar('Pago devuelto');
        }}
      />
    </Pantalla>
  );
}
export const estadoCorto = (o: Pedido) =>
  o.status === 'cancelado' ? 'Cancelado' : sinPagar(o) ? 'Espera el pago' : saldo(o) > 0 ? 'Por cobrar' : textoPago(o);
