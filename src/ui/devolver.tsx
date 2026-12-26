// La plata de vuelta: cancelar un pedido pago siempre pregunta qué pasó con la plata, y lo pendiente no se olvida.
import { useState } from 'react';
import { pedirPermiso } from '../acceso/Autorizar';
import { pagado } from '../nucleo/cuentas';
import { anotar } from '../nucleo/datos';
import { celular, dinero, hora, limpiar } from '../nucleo/formato';
import { cancelar, devolverPlata } from '../nucleo/pedidos';
import { abrirWhatsApp, toque } from '../nucleo/plataforma';
import type { Metodo, Pedido } from '../nucleo/tipos';
import { avisar, Boton, Hoja, Motivo, Precio, Renglon } from './kit';

export function Cancelar({
  o,
  n,
  abierta,
  cerrar,
  motivos,
  titulo = '¿Por qué se cancela?',
  fin,
}: {
  o: Pedido;
  n: string;
  abierta: boolean;
  cerrar: () => void;
  motivos: string[];
  titulo?: string;
  fin?: () => void;
}) {
  const [m, setM] = useState<string | null>(null);
  const monto = pagado(o),
    entro = o.payments.find((p) => !p.anulado)?.metodo ?? 'efectivo';
  const hacer = async (motivo: string, medio: Metodo | 'pendiente' | 'igual') => {
    if (!(await pedirPermiso(`Cancelar el pedido ${n}`))) return;
    setM(null);
    cerrar();
    void anotar(
      'cancelacion',
      `Canceló el ${n} de ${dinero(o.total)}. ${motivo}${monto ? `. ${medio === 'pendiente' ? `Falta devolver ${dinero(monto)}` : `Devolvió ${dinero(monto)} en ${medio === 'igual' ? entro : medio}`}` : ''}`,
    );
    await cancelar(o.id, motivo, medio);
    toque.warn();
    avisar(medio === 'pendiente' ? `${n} cancelado. Queda por devolver ${dinero(monto)}` : `${n} cancelado`, 'ojo');
    fin?.();
  };
  return (
    <>
      <Motivo
        abierta={abierta && !m}
        titulo={titulo}
        sub={o.source === 'web' ? 'El cliente lo ve en su celular.' : 'Queda registrado. Ningún pedido se borra.'}
        opciones={motivos}
        boton={monto ? 'Seguir' : 'Cancelar pedido'}
        cerrar={cerrar}
        listo={(x) => (monto ? setM(x) : void hacer(x, 'igual'))}
      />
      <Hoja
        abierta={abierta && !!m}
        cerrar={() => setM(null)}
        tono="naranja"
        titulo="¿Cómo devuelves la plata?"
        sub="El cliente ya pagó. Se le devuelve hoy mismo y queda registrado."
      >
        <div className="plata-g">
          <span>Hay que devolver</span>
          <Precio v={monto} />
        </div>
        <Renglon t="Ya se la transferí" sub="Sale de la cuenta, no de la caja" onClick={() => void hacer(m!, 'transferencia')} />
        <Renglon t="Se la di en efectivo" sub="Se descuenta de la caja" onClick={() => void hacer(m!, 'efectivo')} />
        <Renglon t="La devuelvo en un rato" sub="Queda pendiente arriba hasta que la marques" onClick={() => void hacer(m!, 'pendiente')} />
      </Hoja>
    </>
  );
}

/** Una devolución pendiente: a quién, cuánto, a dónde. */
export function Pendiente({ o, n, cerrar }: { o: Pedido | null; n: string; cerrar: () => void }) {
  if (!o?.devol) return null;
  const tel = o.customer?.phone,
    d = o.devol;
  const hecho = async (medio: Metodo) => {
    if (!(await pedirPermiso(`Devolver ${dinero(d.monto)} del ${n}`))) return;
    cerrar();
    await devolverPlata(o.id, medio);
    void anotar('devolucion', `Devolvió ${dinero(d.monto)} del ${n} en ${medio}`);
    toque.success();
    avisar('Devolución registrada');
  };
  return (
    <Hoja abierta cerrar={cerrar} tono="naranja" titulo={`Devolver el ${n}`} volverT="Después">
      <div className="plata-g">
        <span>
          {limpiar(o.customer?.name ?? 'El cliente')} pagó a las {hora(o.payments[0]?.at ?? o.createdAt)}
        </span>
        <Precio v={d.monto} />
      </div>
      {d.llave ? (
        <Renglon
          t={d.llave}
          sub="Su llave, la escribió en la página. Tócala para copiarla"
          onClick={() => {
            void navigator.clipboard?.writeText(d.llave!);
            avisar('Llave copiada');
          }}
        />
      ) : (
        <p className="apunte">Aún no ha escrito a qué llave se la devolvemos. En su celular se lo estamos preguntando.</p>
      )}
      {d.llave && <div className="ojo">Antes de enviar, llámalo y que te repita la llave. Así nadie se queda con la plata de otro.</div>}
      {tel && (
        <div className="acc3">
          <Boton
            tono="verde"
            onClick={() =>
              abrirWhatsApp(
                tel,
                `Hola ${limpiar(o.customer?.name ?? '')}, te escribimos de Prenzao. Te vamos a devolver ${dinero(d.monto)} del pedido ${n}. ¿A qué llave Bre-B te los enviamos?`,
              )
            }
          >
            Escribirle al {celular(tel)}
          </Boton>
        </div>
      )}
      <h2 className="sub">Cuando la devuelvas</h2>
      <Renglon t="Ya se la transferí" sub="Sale de la cuenta, no de la caja" onClick={() => void hecho('transferencia')} />
      <Renglon t="Se la di en efectivo" sub="Se descuenta de la caja" onClick={() => void hecho('efectivo')} />
    </Hoja>
  );
}
