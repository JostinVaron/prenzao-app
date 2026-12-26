import { useMemo, useState } from 'react';
import { desdeCocina, pagosVivos, saldo } from '../nucleo/cuentas';
import { useSede, useTabla, useYo } from '../nucleo/datos';
import { celular, dinero, limpiar, minutos, primerNombre } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { anotarEnPedido, avanzar, devolver, ENTREGO, moverCaja, pagar, turnoAbierto } from '../nucleo/pedidos';
import { abrirMapa, abrirRuta, abrirWhatsApp, llamar, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Pedido } from '../nucleo/tipos';
import { Cobrar } from '../ui/cobrar';
import { avisar, Boton, Enlace, Fila, Hoja, Motivo, Pantalla, Precio, Renglon, useRuta, Vacio } from '../ui/kit';
import { avanzarConDeshacer, deQuien, queLleva } from '../ui/pedido';

const hace = (t: number, ahora: number) => {
  const m = minutos(t, ahora);
  return m < 1 ? 'hace un momento' : `hace ${m} min`;
};
/** La persona en la calle ve solo la siguiente parada. */
export function Domicilios({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver, inicio } = useRuta<{ v: 'ruta' | 'cargar' | 'cobrar' | 'plata'; id?: string }>({ v: 'ruta' });
  const { listos, camino, cocina, hoy } = usePedidos();
  const et = useEtiquetas();
  const ahora = useAhora();
  const yo = useYo();
  const sede = useSede();
  const turno = turnoAbierto(useTabla('turnos'), sede.id);
  const [lleva, setLleva] = useState<string[]>([]);
  const [primero, setPrimero] = useState<string | null>(null);
  const [escribir, setEscribir] = useState(false);
  const [no, setNo] = useState(false);
  const salen = listos.filter((o) => o.channel === 'domicilio');
  const faltan = cocina.filter((o) => o.channel === 'domicilio');
  const o = camino.find((x) => x.id === primero) ?? camino[0];
  // plata en efectivo que recibí en domicilios y aún no he entregado en la caja
  const mia = useMemo(() => {
    const desde = Math.max(0, ...(turno?.moves ?? []).filter((m) => m.by === yo?.id && m.motivo.startsWith(ENTREGO)).map((m) => m.at));
    const l = hoy
      .filter((x) => x.channel === 'domicilio')
      .flatMap((x) => pagosVivos(x).map((p) => ({ p, x })))
      .filter(({ p }) => p.metodo === 'efectivo' && p.by === yo?.id && p.at > desde);
    return { l, total: l.reduce((a, { p }) => a + p.monto, 0) };
  }, [hoy, turno, yo?.id]);
  const p = { tono: 'dorado' as const, dir, nombre: r.v + (r.id ?? '') };
  const elegidos = salen.filter((x) => lleva.includes(x.id));
  const cambioDe = (l: Pedido[]) =>
    l.reduce(
      (a, x) =>
        a +
        Math.max(0, (x.pagaCon?.metodo === 'efectivo' && x.pagaCon.billete ? x.pagaCon.billete : 0) - saldo(x)) *
          (saldo(x) > 0 && x.pagaCon?.billete ? 1 : 0),
      0,
    );

  if (r.v === 'cobrar') {
    const x = camino.find((y) => y.id === r.id);
    if (!x)
      return (
        <Vacio t="Ese ya se entregó">
          <Boton g onClick={inicio}>
            Seguir
          </Boton>
        </Vacio>
      );
    return (
      <Cobrar
        tono="dorado"
        total={saldo(x)}
        sugerido={x.pagaCon}
        volver={volver}
        listo={async ({ pagos, cambio }) => {
          if (!pagos.length) return volver();
          await pagar(x.id, pagos);
          await avanzar(x.id, 'entregado');
          sonar('cobrado');
          toque.success();
          avisar(
            cambio ? `Devuelve ${dinero(cambio)}` : `${et(x)} entregado y cobrado`,
            'ok',
            cambio ? { t: 'Ya devolví', fn: () => {} } : undefined,
          );
          inicio();
        }}
      />
    );
  }
  if (r.v === 'plata')
    return (
      <Pantalla
        {...p}
        titulo="Entregar en caja"
        volver={volver}
        pie={
          <Boton
            g
            disabled={!mia.total || !turno}
            onClick={async () => {
              await moverCaja(turno!.id, 0, `${ENTREGO}: ${primerNombre(yo?.name)}, ${dinero(mia.total)}`);
              toque.success();
              avisar(`Quedó anotado: ${dinero(mia.total)}`);
              volver();
            }}
          >
            {turno ? 'Ya la entregué' : 'La caja está cerrada'}
          </Boton>
        }
      >
        <div className="angosto">
          <div className="van">
            Entrega esta plata
            <Precio v={mia.total} />
          </div>
          {mia.l.map(({ p: g, x }) => (
            <Fila key={g.id} a={`${et(x)}, ${limpiar(x.customer?.address ?? '')}`} b={dinero(g.monto)} />
          ))}
          <p className="apunte" style={{ marginTop: '1rem' }}>
            Cuéntala con quien esté en la caja antes de tocar el botón.
          </p>
        </div>
      </Pantalla>
    );
  const Plata = mia.total > 0 && <Renglon t="Entregar en caja" sub={`Llevas ${dinero(mia.total)} en efectivo`} onClick={() => ir({ v: 'plata' })} />;
  if (r.v === 'cargar' || !o)
    return (
      <Pantalla
        {...p}
        titulo={salen.length ? '¿Cuáles llevas?' : 'Domicilios'}
        volver={o ? volver : puestos}
        volverT={o ? 'Ruta' : 'Puestos'}
        ayuda="domicilios"
        pie={
          elegidos.length ? (
            <>
              <div className="cuenta-pie">
                {elegidos.every((x) => saldo(x) <= 0) ? (
                  <b className="ya-pago">Todo está pago</b>
                ) : (
                  <>
                    <span>{cambioDe(elegidos) ? 'Carga de cambio' : 'Vas a cobrar'}</span>
                    <Precio v={cambioDe(elegidos) || elegidos.reduce((a, x) => a + Math.max(0, saldo(x)), 0)} />
                  </>
                )}
              </div>
              <Boton
                g
                onClick={async () => {
                  toque.success();
                  for (const x of elegidos) await avanzar(x.id, 'enviado');
                  setLleva([]);
                  inicio();
                }}
              >
                Salir con {elegidos.length}
              </Boton>
            </>
          ) : undefined
        }
      >
        {salen.length > 0 && (
          <div className="paradas">
            {salen.map((x) => {
              const k = lleva.indexOf(x.id),
                [calle, ...resto] = limpiar(x.customer?.address ?? deQuien(x)).split(',');
              return (
                <button
                  type="button"
                  key={x.id}
                  className="reng parada"
                  aria-pressed={k >= 0}
                  onClick={() => {
                    toque.tap();
                    setLleva(k >= 0 ? lleva.filter((i) => i !== x.id) : [...lleva, x.id]);
                  }}
                >
                  <span className="orden" aria-hidden="true">
                    {k >= 0 ? k + 1 : ''}
                  </span>
                  <span className="t">
                    <b>{calle}</b>
                    {(resto.length > 0 || x.customer?.name) && (
                      <span className="casa">
                        {[
                          resto
                            .join(',')
                            .trim()
                            .replace(/^./, (y) => y.toUpperCase()),
                          primerNombre(x.customer?.name),
                        ]
                          .filter(Boolean)
                          .join('. ')}
                      </span>
                    )}
                    <small>
                      El {et(x)}: {queLleva(x)}. Espera {hace(x.statusAt, ahora).replace('hace ', 'desde hace ')}
                    </small>
                    <em className={saldo(x) > 0 ? 'cobra' : ''}>{saldo(x) > 0 ? `Cobras ${dinero(saldo(x))}` : 'Ya está pago'}</em>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {!salen.length && !faltan.length && !mia.total && <Vacio t="Nada por llevar">Cuando un domicilio esté listo suena y aparece aquí.</Vacio>}
        {faltan.length > 0 && (
          <>
            <h2 className="sub">Ya casi salen</h2>
            {faltan.map((x) => (
              <Renglon
                key={x.id}
                num={et(x)}
                t={limpiar(x.customer?.address ?? deQuien(x))}
                sub={`En cocina, entró ${hace(desdeCocina(x), ahora)}`}
              />
            ))}
          </>
        )}
        {Plata}
      </Pantalla>
    );
  const debe = saldo(o);
  const billete = o.pagaCon?.billete;
  const otros = camino.filter((x) => x.id !== o.id);
  const quien = o.customer?.name ? ` ${primerNombre(o.customer.name)}` : '';
  const decir = (t: string) => {
    setEscribir(false);
    abrirWhatsApp(o.customer?.phone, t);
  };
  return (
    <Pantalla
      {...p}
      titulo={`Lleva el ${et(o)}`}
      nombre={`ruta${o.id}`}
      volver={puestos}
      volverT="Puestos"
      ayuda="domicilios"
      pie={
        <>
          <div className="cuenta-pie">
            <span>{debe > 0 ? 'Cobra' : 'Ya está pago'}</span>
            {debe > 0 && <Precio v={debe} />}
          </div>
          <Boton g data-g="llegue" onClick={() => (debe > 0 ? ir({ v: 'cobrar', id: o.id }) : void avanzarConDeshacer(o, et(o), 'entregado'))}>
            {debe > 0 ? 'Ya llegué' : 'Entregado'}
          </Boton>
        </>
      }
    >
      <div className="dos">
        <div>
          <p className="dir">{limpiar(o.customer?.address ?? 'Sin dirección')}</p>
          {o.customer?.distancia && <p className="apunte">{o.customer.distancia}</p>}
          <p className="grande">
            {deQuien(o)}
            {o.customer?.phone ? `, ${celular(o.customer.phone)}` : ''}
          </p>
          <div className="acc3" data-g="acciones">
            {o.customer?.address && (
              <Boton tono="espresso" onClick={() => abrirMapa(o.customer!.address!, o.customer!.lugar)}>
                Ver mapa
              </Boton>
            )}
            {o.customer?.phone && (
              <Boton tono="espresso" onClick={() => llamar(o.customer!.phone!)}>
                Llamar
              </Boton>
            )}
            <Boton tono="verde" onClick={() => setEscribir(true)}>
              Escribirle
            </Boton>
          </div>
        </div>
        <div>
          {debe > 0 && billete && billete > debe ? (
            <div className="ojo">
              Paga con {dinero(billete)}. Lleva {dinero(billete - debe)} de vueltas.
            </div>
          ) : null}
          {debe > 0 && o.pagaCon?.metodo === 'transferencia' && (
            <div className="ojo">Dijo que paga por transferencia{o.pagaCon.cuenta ? ` a ${o.pagaCon.cuenta}` : ''}.</div>
          )}
          {o.note && <div className="ojo">{limpiar(o.note)}</div>}
          <p className="grande">{queLleva(o)}</p>
          <p className="apunte">
            Salió {hace(o.statusAt, ahora)}. Pidió {hace(o.createdAt, ahora)}.
          </p>
          <Enlace onClick={() => setNo(true)}>No lo pude entregar</Enlace>
        </div>
      </div>
      {otros.length > 0 && (
        <>
          <h2 className="sub">Después siguen</h2>
          {otros.map((x) => (
            <Renglon
              key={x.id}
              num={et(x)}
              t={limpiar(x.customer?.address ?? '')}
              sub="Toca para llevar este primero"
              onClick={() => setPrimero(x.id)}
            />
          ))}
          <Enlace onClick={() => abrirRuta([o, ...otros].map((x) => x.customer?.address ?? '').filter(Boolean))}>Ver toda la ruta en el mapa</Enlace>
        </>
      )}
      {salen.length > 0 && (
        <Renglon
          t={salen.length === 1 ? 'Hay otro listo' : `Hay ${salen.length} más listos`}
          sub="Para llevar en este viaje"
          onClick={() => ir({ v: 'cargar' })}
        />
      )}
      {Plata}
      <Hoja
        abierta={escribir}
        tono="dorado"
        cerrar={() => setEscribir(false)}
        titulo="¿Qué le decimos?"
        sub="Se abre WhatsApp con el mensaje escrito."
      >
        <Renglon
          t="Voy en camino"
          onClick={() => decir(`Hola${quien}, tu pedido de Prenzao va en camino.${debe > 0 ? ` Son ${dinero(debe)}.` : ''}`)}
        />
        <Renglon t="Ya estoy afuera" onClick={() => decir(`Hola${quien}, ya estoy afuera con tu pedido de Prenzao.`)} />
        <Renglon
          t="No encuentro la dirección"
          onClick={() =>
            decir(`Hola${quien}, traigo tu pedido de Prenzao y no encuentro la dirección: ${o.customer?.address ?? ''}. ¿Me mandas tu ubicación?`)
          }
        />
        <Renglon t="Me demoro un poco" onClick={() => decir(`Hola${quien}, tu pedido de Prenzao va un poco demorado, pero ya va para allá.`)} />
      </Hoja>
      <Motivo
        abierta={no}
        titulo="¿Qué pasó?"
        sub="El pedido vuelve a la lista de los que están por llevar y la razón queda anotada."
        opciones={['No abrieron', 'No contestan', 'La dirección está mal', 'No lo quiso recibir']}
        boton="Volver con el pedido"
        cerrar={() => setNo(false)}
        listo={async (m) => {
          setNo(false);
          await anotarEnPedido(o.id, `No se pudo entregar: ${m}`, 'aviso');
          await devolver(o.id, 'listo');
          avisar(`El ${et(o)} volvió a la lista`, 'ojo');
        }}
      />
    </Pantalla>
  );
}
