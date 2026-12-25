// Cupón de regalo en la caja. Se carga solo cuando alguien lo abre.
import { sonar } from '../nucleo/sonido';
import { cortoId, PRACTICA, verSede } from '../nucleo/datos';
import { toque } from '../nucleo/plataforma';
import { motor } from '../nucleo/sync/estado';
import { ponerComanda, useComanda } from './comanda';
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
    <Hoja abierta={abierta} tono="naranja" cerrar={cerrar} titulo="Cupón de regalo" sub="Cubre toda la comida del pedido. Sirve una sola vez.">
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
