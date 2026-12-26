// Un solo paso para que los pedidos de prenzao.com lleguen a esta app. Sale en la entrada hasta que se haga.
import { useEffect, useState } from 'react';
import { PRACTICA } from '../nucleo/datos';
import { leerPortapapeles, toque } from '../nucleo/plataforma';
import { motor, useSincro } from '../nucleo/sync/estado';
import { avisar, Boton } from './kit';

let ultimo: { estado?: string; esperan?: number } | undefined; // lo que dijo la última vez, para no aparecer tarde
export function Conectar() {
  const st = useSincro();
  const [e, setE] = useState(ultimo);
  const [c, setC] = useState('');
  const [va, setVa] = useState(false);
  useEffect(() => {
    if (!PRACTICA && st.conexion !== 'sin')
      void motor()
        .then((m) => m.pagina())
        .then((r) => setE((ultimo = r)));
  }, [st.conexion]);
  if (PRACTICA || !e || !['libre', 'ocupada'].includes(e.estado ?? '')) return null;
  const unir = async (x: string) => {
    setVa(true);
    const r = await (await motor()).pagina(x);
    setVa(false);
    if (r.estado === 'mia') {
      toque.success();
      avisar('Listo. Los pedidos de prenzao.com llegan aquí');
      setE((ultimo = r));
    } else avisar(r.error ?? 'Intenta otra vez', 'ojo');
  };
  const listo = c.replace(/\W/g, '').length >= 12;
  return (
    <div className="sigue web">
      <span>
        {e.estado === 'ocupada' ? 'Trae prenzao.com a este equipo' : 'Conecta prenzao.com'}
        <small>
          {e.estado === 'ocupada' ? 'Hoy los pedidos llegan a una instalación anterior. ' : ''}
          {e.esperan ? `Hay ${e.esperan} ${e.esperan === 1 ? 'pedido esperando' : 'pedidos esperando'}. ` : ''}Escribe el código y los pedidos de la
          página llegan aquí.
        </small>
      </span>
      <input
        className="entrada"
        aria-label="Código de activación"
        placeholder="Código"
        autoCapitalize="characters"
        autoComplete="off"
        value={c}
        onChange={(x) => setC(x.target.value)}
      />
      <Boton
        disabled={va}
        onClick={async () => {
          if (listo) return void unir(c);
          const p = await leerPortapapeles();
          if (p) setC(p.trim());
          else avisar('Escribe el código de activación', 'ojo');
        }}
      >
        {va ? 'Conectando' : listo ? 'Conectar' : 'Pegar'}
      </Boton>
    </div>
  );
}
