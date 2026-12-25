// Cupón de regalo en la caja. Se carga solo cuando alguien lo abre.
import { sonar } from '../nucleo/sonido';
import { anotar, cortoId, PRACTICA, verSede } from '../nucleo/datos';
import { dinero } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import { motor } from '../nucleo/sync/estado';
import type { Pedido } from '../nucleo/tipos';
import { ponerComanda, useComanda, verComanda } from './comanda';
import { Escaner } from './escaner';
import { avisar, Boton, Hoja } from './kit';

export const pedirRegalo = async (codigo: string, para?: string) =>
  PRACTICA ? null : (await motor()).sala<{ estado: 'sirve' | 'usado' | 'no' | 'otra'; at?: number }>('regalo', { codigo, para, sede: verSede().id });
/** Se escanea el QR del cupón o se escribe el código que trae al lado. */
export function Cupon({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const c = useComanda();
  const probar = async (t: string) => {
    const codigo = (t.match(/[?&]regalo=([\w-]+)/)?.[1] ?? (/^[\w -]{8,12}$/.test(t.trim()) ? t : '')).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!codigo) return false;
    const x = await pedirRegalo(codigo);
    if (x?.estado === 'sirve') {
      ponerComanda({ regalo: { codigo, para: cortoId() + cortoId() }, descuento: 0 });
      toque.success();
      sonar('cobrado');
      cerrar();
      return true;
    }
    sonar('no');
    avisar(
      !x
        ? 'Para revisar el cupón se necesita internet'
        : x.estado === 'usado'
          ? `Ese cupón ya se usó el ${new Date(x.at!).toLocaleString('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}`
          : x.estado === 'otra'
            ? 'Ese cupón solo sirve en Prenzao Tunal'
            : 'Ese cupón no es nuestro',
      'ojo',
    );
    await new Promise((f) => setTimeout(f, 2500)); // la cámara lo sigue viendo: que no repita el aviso
    return false;
  };
  return (
    <Hoja
      abierta={abierta}
      tono="naranja"
      cerrar={cerrar}
      titulo="Cupón de regalo"
      sub="Cubre hasta $100.000 de comida, para una persona y una sola vez. Lo demás se cobra."
    >
      {c.regalo ? (
        <Boton
          ancho
          tono="suave"
          onClick={() => {
            ponerComanda({ regalo: undefined });
            cerrar();
          }}
        >
          Quitar el cupón
        </Boton>
      ) : (
        abierta && <Escaner probar={probar} boton="Usar el cupón" escrito="O escribe el código" falla="" />
      )}
    </Hoja>
  );
}

/** Se gasta en el servidor antes de crear el pedido: dos cajas a la vez no usan el mismo cupón. */
export async function gastar(): Promise<boolean> {
  const r = verComanda().regalo!,
    x = await pedirRegalo(r.codigo, r.para);
  if (x?.estado === 'sirve') return true;
  if (x) ponerComanda({ regalo: undefined });
  sonar('no');
  avisar(x ? 'Ese cupón ya se usó. Se quitó del pedido' : 'Para gastar el cupón se necesita internet', 'ojo');
  return false;
}
export const anota = (o: Pedido) => void anotar('descuento', `Cupón de regalo en el ${o.number}: ${dinero(o.descuento ?? 0)}`);
