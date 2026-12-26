// Franja de arriba: solo aparece cuando hay algo que atender ya. Empuja la pantalla, no la tapa.
import { lazy, Suspense, useEffect, useState } from 'react';
import { saldo, valorRenglon } from '../nucleo/cuentas';
import { anotar, puestosDe, PRACTICA, rolDe, useNegocio, useSede, useTabla, useYo } from '../nucleo/datos';
import { celular, dinero, hace, hora, limpiar } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { aceptar, cambiarMinutos, CANAL, marcarVisto } from '../nucleo/pedidos';
import { Cancelar, Pendiente } from './devolver';
import { abrirWhatsApp, avisarYa, llamar, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { motor, useEsperan, useSincro, type Esperando } from '../nucleo/sync/estado';
import type { Pedido } from '../nucleo/tipos';
import { asignar, useSueltos } from '../nucleo/cobros';
import { deQuien } from './pedido';
import { PUNTO } from '../nucleo/web';
import { avisar, Boton, Campo, CampoPlata, Fichas, Fila, Grupo, Hoja, Precio, Renglon } from './kit';

const Reconectar = lazy(() => import('./escaner').then((m) => ({ default: m.Reconectar })));

export const donde = (o: Pedido) => (o.punto ? PUNTO[o.punto] : CANAL[o.channel]);

const AJENO = 3 * 60000; // un pedido de la otra sede que nadie atiende en 3 minutos también suena aquí; verse, se ve siempre
/** Pedidos pagos que nadie ha visto, y los que faltan por aceptar. No depende de que la caja esté abierta. */
function usePorAceptar(cocina?: boolean) {
  const { porAceptar } = usePedidos();
  const todos = useTabla('orders');
  const sede = useSede();
  const yo = useYo();
  const ahora = useAhora();
  const manda = !!yo && rolDe(yo) !== 'equipo';
  const otros = manda ? todos.filter((o) => o.sede !== sede.id && !o.deleted && o.status === 'nuevo') : [];
  const pagos = todos.filter(
    (o) =>
      o.source === 'web' &&
      !o.deleted &&
      !o.visto &&
      o.status === 'preparando' &&
      o.payStatus === 'pagado' &&
      ahora - o.createdAt < 4 * 3600000 &&
      (o.sede === sede.id ? !cocina : manda),
  );
  const l = [...pagos, ...porAceptar, ...otros].sort((a, b) => a.createdAt - b.createdAt);
  return {
    l,
    suenan: l.filter(
      (o) =>
        (!o.para || o.para - ahora < 10 * 60000 || o.status !== 'nuevo') &&
        (o.sede === sede.id || ahora - Math.max(o.createdAt, o.status === 'nuevo' ? (o.para ?? 0) : 0) > AJENO),
    ),
    ahora,
  };
}
function useTimbre(l: Pedido[]) {
  const n = useNegocio();
  const ids = l.map((o) => o.id).join();
  // insiste hasta que alguien lo acepte: el cliente está esperando
  useEffect(() => {
    if (!ids) return;
    const o = l[0];
    sonar('nuevo');
    toque.warn();
    void avisarYa(
      o.payStatus === 'pagado' ? 'Pedido pagado' : 'Pedido de la página',
      `${n.sedes.find((s) => s.id === o.sede)?.nombre ?? ''}. ${donde(o)}, ${dinero(o.total)}`,
      o.id,
    );
    const t = setInterval(() => {
      sonar('nuevo');
      toque.warn();
    }, 12000);
    return () => clearInterval(t);
  }, [ids]);
}
/** Con la app bloqueada también se sabe que hay alguien esperando. */
export function Esperan() {
  const { l, suenan } = usePorAceptar();
  useTimbre(suenan);
  if (PRACTICA || !l.length) return null;
  return (
    <div className="arriba" role="status">
      <b>{l.length}</b>
      <span>
        {l.length === 1 ? 'Pedido de la página' : 'Pedidos de la página'}
        <small>Entra con tu PIN para atenderlo</small>
      </span>
    </div>
  );
}

export function Arriba({ cocina }: { cocina?: boolean } = {}) {
  const st = useSincro();
  const { l: porAceptar, suenan, ahora } = usePorAceptar(cocina);
  const sede = useSede();
  const neg = useNegocio();
  const et = useEtiquetas();
  const [ver, setVer] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  useTimbre(suenan);
  const de = (x: Pedido) => (x.sede !== sede.id ? `${neg.sedes.find((y) => y.id === x.sede)?.nombre}, ` : '') + donde(x);
  const sin = !PRACTICA && st.vinculado && st.conexion === 'sin' && ahora - (st.desde ?? ahora) > 8000;
  const o = porAceptar.find((x) => x.id === ver) ?? null;
  const p = porAceptar[0];
  const yo = useYo(),
    manda = !!yo && rolDe(yo) !== 'equipo',
    cajero = !!yo && puestosDe(yo).includes('caja');
  // alguien dice que ya pagó y el banco no nos ha avisado: una persona mira la cuenta
  const dicen = useEsperan().filter((e) => e.aviso && (e.sede === sede.id || manda) && ahora - e.aviso > (e.lector ? 40_000 : 0) && cajero);
  const [mira, setMira] = useState<Esperando | null>(null);
  const ids = dicen.map((e) => e.id).join();
  useEffect(() => {
    if (!ids) return;
    sonar('pendiente');
    toque.warn();
    const t = setInterval(() => sonar('pendiente'), 25000);
    return () => clearInterval(t);
  }, [ids]);
  const deben = useTabla('orders')
    .filter((x) => x.devol?.estado === 'pendiente' && !x.deleted && (x.sede === sede.id || manda))
    .sort((a, b) => a.updatedAt - b.updatedAt);
  const [dv, setDv] = useState<string | null>(null);
  const pagos = useSueltos(),
    pg = pagos[0];
  const [cual, setCual] = useState(false),
    [rep, setRep] = useState(false);
  const todos = useTabla('orders')
    .filter((x) => !x.deleted && x.status !== 'cancelado' && saldo(x) > 0 && ahora - x.createdAt < 12 * 3600_000)
    .sort(
      (a, b) =>
        Number(pg?.dudas.includes(b.id)) - Number(pg?.dudas.includes(a.id)) ||
        Number(saldo(b) === pg?.valor) - Number(saldo(a) === pg?.valor) ||
        b.createdAt - a.createdAt,
    );
  return (
    <>
      {/* cada aviso tiene su franja: un pedido por aceptar nunca tapa que no hay internet */}
      {st.sinPase ? (
        <button
          type="button"
          className="arriba sin"
          onClick={() => {
            toque.tap();
            setRep(true);
          }}
        >
          <span>
            Este equipo quedó desconectado de los demás<small>Escanea un código nuevo. No se pierde nada de lo que hay aquí</small>
          </span>
          <em>Conectar</em>
        </button>
      ) : sin ? (
        <div className="arriba sin" role="status">
          <span>Sin internet. Sigue trabajando{st.pendientes > 1 ? `: ${st.pendientes} cambios salen al volver` : ''}.</span>
        </div>
      ) : null}
      {p && (
        <button
          type="button"
          className="arriba"
          data-g="web"
          onClick={() => {
            toque.tap();
            porAceptar.length > 1 ? setLista(true) : setVer(p.id);
          }}
        >
          <b className="pr">{porAceptar.length > 1 ? porAceptar.length : et(p)}</b>
          <span>
            {porAceptar.length > 1 ? 'pedidos de la página' : `${de(p)}, ${dinero(p.total)}`}
            <small>
              {p.payStatus === 'pagado' && p.status === 'preparando'
                ? `Ya está pago. ${p.customer?.name ? limpiar(p.customer.name) : 'Entró a la cocina'}`
                : p.para && p.para > ahora
                  ? `Para cuando abran, a las ${hora(p.para)}`
                  : hace(p.createdAt, ahora) === 'ahora'
                    ? 'Acaba de llegar'
                    : `Espera desde hace ${hace(p.createdAt, ahora)}`}
            </small>
          </span>
          <em>Ver</em>
        </button>
      )}
      {pg && (
        <button
          type="button"
          className="arriba pago"
          onClick={() => {
            toque.tap();
            setCual(true);
          }}
        >
          <b className="pr">{dinero(pg.valor)}</b>
          <span>
            Entró un pago<small>{pg.dudas.length > 1 ? 'Hay varios pedidos de ese valor' : 'Ningún pedido espera ese valor'}</small>
          </span>
          <em>Ver</em>
        </button>
      )}
      {dicen.length > 0 && (
        <button
          type="button"
          className="arriba mira"
          onClick={() => {
            toque.tap();
            setMira(dicen[0]);
          }}
        >
          <b className="pr">{dinero(dicen[0].valor)}</b>
          <span>
            {limpiar(dicen[0].quien || dicen[0].nombre)} dice que pagó
            <small>Mira la cuenta{dicen.length > 1 ? `. Y ${dicen.length - 1} más` : ''}</small>
          </span>
          <em>Revisar</em>
        </button>
      )}
      {!p && !pg && !dicen.length && cajero && deben.length > 0 && (
        <button
          type="button"
          className="arriba mira"
          onClick={() => {
            toque.tap();
            setDv(deben[0].id);
          }}
        >
          <b className="pr">{dinero(deben[0].devol!.monto)}</b>
          <span>
            Falta devolver{deben.length > 1 ? `, y ${deben.length - 1} más` : ''}
            <small>{limpiar(deben[0].customer?.name ?? et(deben[0]))}</small>
          </span>
          <em>Devolver</em>
        </button>
      )}
      <Hoja abierta={rep && !!st.sinPase} cerrar={() => setRep(false)} titulo="Conectar este equipo">
        <ol className="pasos-l">
          <li>En el celular del dueño: Negocio, Ajustes, Equipos conectados.</li>
          <li>Toca «Conectar otro». Sale un código que dura diez minutos.</li>
          <li>Escanéalo con la cámara de este equipo, o cópialo y pégalo aquí.</li>
        </ol>
        <Suspense>
          <Reconectar listo={() => setRep(false)} />
        </Suspense>
      </Hoja>
      <Mirar e={mira} cerrar={() => setMira(null)} />
      <Pendiente o={deben.find((x) => x.id === dv) ?? null} n={dv ? et(deben.find((x) => x.id === dv)!) : ''} cerrar={() => setDv(null)} />
      <Hoja
        abierta={cual && !!pg}
        cerrar={() => setCual(false)}
        tono="naranja"
        titulo={pg ? `¿De quién son los ${dinero(pg.valor)}?` : ''}
        sub={pg ? `${pg.app}, ${hora(pg.at)}. ${pg.texto}` : ''}
      >
        {todos.slice(0, 30).map((x) => (
          <Renglon
            key={x.id}
            num={et(x)}
            t={deQuien(x)}
            sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
            v={dinero(saldo(x))}
            onClick={() => {
              setCual(false);
              void asignar(pg!, x.id);
              toque.success();
            }}
          />
        ))}
        <Renglon
          t="No es de un pedido"
          sub="Se quita este aviso"
          onClick={() => {
            setCual(false);
            void asignar(pg!);
          }}
        />
      </Hoja>
      <Hoja abierta={lista && porAceptar.length > 0} cerrar={() => setLista(false)} tono="naranja" titulo="Pedidos de la página">
        {porAceptar.map((x) => (
          <Renglon
            key={x.id}
            num={et(x)}
            t={de(x)}
            sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
            v={dinero(x.total)}
            onClick={() => setVer(x.id)}
          />
        ))}
      </Hoja>
      {o && o.status === 'preparando' ? (
        <Pagado
          key={o.id}
          o={o}
          n={et(o)}
          cerrar={() => {
            setVer(null);
            if (porAceptar.length < 2) setLista(false);
          }}
        />
      ) : (
        o && (
          <Aceptar
            key={o.id}
            o={o}
            n={et(o)}
            cerrar={() => {
              setVer(null);
              if (porAceptar.length < 2) setLista(false);
            }}
          />
        )
      )}
    </>
  );
}

/** Se confirma mirando el banco, nunca con la foto que mande el cliente. */
export function Mirar({ e, cerrar }: { e: Esperando | null; cerrar: () => void }) {
  const [va, setVa] = useState(false);
  if (!e) return null;
  const di = async (si: boolean) => {
    setVa(true);
    const r = await (await motor()).resolver(e.id, si);
    setVa(false);
    if (!r) return avisar('No se pudo. Revisa el internet e intenta otra vez', 'ojo');
    toque.success();
    void anotar('caja', `${si ? 'Confirmó a mano' : 'No vio'} el pago de ${dinero(e.valor)} de ${e.nombre}`);
    avisar(si ? 'Pago confirmado. Ya entró a la cocina' : 'Le avisamos que aún no llega');
    cerrar();
  };
  return (
    <Hoja
      abierta
      cerrar={cerrar}
      tono="naranja"
      titulo="¿Entró esta plata?"
      volverT="Después"
      pie={
        <Boton g disabled={va} onClick={() => void di(true)}>
          Sí, está en la cuenta
        </Boton>
      }
    >
      <div className="plata-g">
        <span>Busca un ingreso de exactamente</span>
        <Precio v={e.valor} />
      </div>
      <p className="grande">
        <b>{limpiar(e.quien || e.nombre)}</b>
        {e.celular ? `, ${celular(e.celular)}` : ''}
      </p>
      <p className="apunte">
        Pidió a las {hora(e.at)} y dice que envió a las {hora(e.aviso ?? e.at)}. Ese valor no lo tiene nadie más.
      </p>
      <div className="ojo">Abre la app del banco y míralo ahí. Un pantallazo no sirve: se puede falsificar.</div>
      <div className="acc3">
        <Boton tono="suave" disabled={va} onClick={() => void di(false)}>
          No aparece
        </Boton>
      </div>
    </Hoja>
  );
}

/** Pedido pago: ya está en la cocina. Solo se confirma que alguien lo vio, y si hace falta se cambia el tiempo. */
function Pagado({ o, n, cerrar }: { o: Pedido; n: string; cerrar: () => void }) {
  const [no, setNo] = useState(false);
  const tel = o.customer?.phone,
    dom = o.channel === 'domicilio',
    op = [...new Set([o.prometido ?? 15, ...(dom ? [25, 35, 45, 60] : [10, 15, 20, 30])])].sort((a, b) => a - b).slice(0, 5);
  return (
    <Hoja
      abierta
      tono="verde"
      cerrar={cerrar}
      titulo={`Pedido ${n}, pagado`}
      volverT="Después"
      pie={
        <>
          <div className="cuenta-pie">
            <span>Ya pagó</span>
            <Precio v={o.total} />
          </div>
          <Boton
            g
            onClick={() => {
              cerrar();
              void marcarVisto(o.id);
              toque.success();
            }}
          >
            Lo vi, a la plancha
          </Boton>
        </>
      }
    >
      <p className="grande">
        <b>{donde(o)}</b>
        {o.customer?.name ? `, ${limpiar(o.customer.name)}` : ''}
        {tel ? `, ${celular(tel)}` : ''}
      </p>
      {dom && (
        <p className="dir">
          {limpiar(o.customer?.address ?? '')}
          {o.customer?.distancia && (
            <>
              <br />
              <small>
                {o.customer.distancia}
                {o.deliveryFee ? `. Domicilio ${dinero(o.deliveryFee)}` : '. Domicilio sin costo'}
              </small>
            </>
          )}
        </p>
      )}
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
      {o.note && <div className="ojo">{limpiar(o.note)}</div>}
      <Grupo t={dom ? '¿En cuánto le llega?' : '¿En cuánto está?'} ayuda="El cliente lo ve en su celular apenas lo cambies.">
        <Fichas
          valor={String(o.prometido ?? 15)}
          opciones={op.map((x) => ({ v: String(x), t: `${x} min` }))}
          poner={(v) => void cambiarMinutos(o.id, Number(v))}
        />
      </Grupo>
      <div className="acc3">
        {tel && (
          <Boton
            tono="suave"
            onClick={() => abrirWhatsApp(tel, `Hola ${limpiar(o.customer?.name ?? '')}, te escribimos de Prenzao por tu pedido ${n}.`)}
          >
            Escribirle
          </Boton>
        )}
        <Boton tono="suave" onClick={() => setNo(true)}>
          No podemos hacerlo
        </Boton>
      </div>
      <Cancelar
        o={o}
        n={n}
        abierta={no}
        cerrar={() => setNo(false)}
        titulo="¿Por qué no?"
        motivos={['Se acabó un ingrediente', 'Está fuera de nuestra zona', 'Ya vamos a cerrar', 'Hay demasiados pedidos']}
        fin={cerrar}
      />
    </Hoja>
  );
}

function Aceptar({ o, n, cerrar }: { o: Pedido; n: string; cerrar: () => void }) {
  const neg = useNegocio();
  const [fee, setFee] = useState(o.deliveryFee);
  const [no, setNo] = useState(false);
  const dom = o.channel === 'domicilio';
  const op = dom ? [25, 35, 45, 60] : [10, 15, 20, 30];
  const [min, setMin] = useState(dom ? 35 : Math.max(10, neg.prepTargetMin <= 10 ? 10 : 15));
  const tel = o.customer?.phone;
  return (
    <Hoja
      abierta
      tono="naranja"
      cerrar={cerrar}
      titulo={`Pedido ${n}`}
      volverT="Después"
      pie={
        <>
          <div className="cuenta-pie">
            <span>Total</span>
            <Precio v={o.subtotal + (dom ? fee : 0)} />
          </div>
          <Boton
            g
            data-g="aceptar"
            onClick={async () => {
              cerrar();
              const x = await aceptar(o.id, { domicilio: fee, minutos: min });
              toque.success();
              avisar(x ? `${n} ya está en cocina` : 'Otra persona ya lo atendió', x ? 'ok' : 'ojo');
            }}
          >
            Aceptar
          </Boton>
        </>
      }
    >
      {o.source === 'web' && o.pagaCon?.metodo === 'efectivo' && (
        <div className="ojo">Aún no paga: es en efectivo {dom ? 'contra entrega. Si no lo conoces, llámalo antes de aceptar' : 'al recoger'}.</div>
      )}
      {o.para && o.para > Date.now() && <div className="ojo">Lo pidieron con el local cerrado. Es para las {hora(o.para)}.</div>}
      <p className="grande">
        <b>{donde(o)}</b>
        {o.customer?.name ? `, ${limpiar(o.customer.name)}` : ''}
        {tel ? `, ${celular(tel)}` : ''}
      </p>
      {dom && (
        <p className="dir">
          {limpiar(o.customer?.address ?? '')}
          {o.customer?.distancia && (
            <>
              <br />
              <small>
                {o.customer.distancia}
                {o.deliveryFee ? `. Domicilio ${dinero(o.deliveryFee)}` : '. Domicilio sin costo'}
              </small>
            </>
          )}
        </p>
      )}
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
      {o.note && <div className="ojo">{limpiar(o.note)}</div>}
      <p className="apunte">
        {o.payStatus === 'pagado'
          ? 'Ya está pago.'
          : o.pagaCon?.metodo === 'efectivo'
            ? `Paga en efectivo${o.pagaCon.billete ? ` con ${dinero(o.pagaCon.billete)}` : ''}.`
            : o.pagaCon?.cuenta
              ? `Paga a la ${o.pagaCon.cuenta}. Queda pagado solo cuando llega el aviso del banco; si no lo tienes activado, míralo antes de entregar.`
              : 'Paga por transferencia al recibir.'}
      </p>
      {dom && (
        <Campo t="Valor del domicilio" ayuda={o.domPend ? 'El cliente está esperando este valor.' : undefined}>
          <CampoPlata v={fee} poner={setFee} />
        </Campo>
      )}
      <Grupo t={dom ? '¿En cuánto le llega?' : '¿En cuánto está?'}>
        <Fichas valor={String(min)} opciones={op.map((x) => ({ v: String(x), t: `${x} min` }))} poner={(v) => setMin(Number(v))} />
      </Grupo>
      <div className="acc3">
        {tel && dom && (
          <Boton tono="espresso" onClick={() => llamar(tel)}>
            Llamarlo
          </Boton>
        )}
        {tel && (
          <Boton
            tono="verde"
            onClick={() => abrirWhatsApp(tel, `Hola ${limpiar(o.customer?.name ?? '')}, te escribimos de Prenzao por tu pedido ${n}.`)}
          >
            Escribirle
          </Boton>
        )}
        <Boton tono="suave" onClick={() => setNo(true)}>
          No podemos
        </Boton>
      </div>
      <Cancelar
        o={o}
        n={n}
        abierta={no}
        cerrar={() => setNo(false)}
        titulo="¿Por qué no?"
        motivos={['Se acabó un ingrediente', 'Está fuera de nuestra zona', 'Ya vamos a cerrar', 'Hay demasiados pedidos']}
        fin={cerrar}
      />
    </Hoja>
  );
}
