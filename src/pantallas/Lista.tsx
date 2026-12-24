// Antes de abrir: la app revisa sola lo que puede fallar un viernes por la noche y dice qué falta, en orden.
import { useEffect, useState } from 'react';
import { precioEn } from '../nucleo/carta';
import { Avisos, enAndroid, Guardia, type EstadoAvisos, type EstadoGuardia } from '../nucleo/cobros';
import { guardarSede, PRACTICA, useCarta, useNegocio, useSede, useTabla } from '../nucleo/datos';
import { plural } from '../nucleo/formato';
import { turnoAbierto } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Sede } from '../nucleo/tipos';
import { avisar, Boton, Campo, CampoPlata, Enlace, Hoja, Renglon } from '../ui/kit';

interface Cosa { k: string; t: string; sub: string; ok: boolean; luego?: boolean }
let g: EstadoGuardia | null = null, b: EstadoAvisos | null = null, pag = '';
const oyen = new Set<() => void>();
const mirar = async () => {
  if (PRACTICA) return;
  if (enAndroid) { g = await Guardia.estado().catch(() => null); b = await Avisos.estado().catch(() => null); }
  const e = await motor().then((m) => m.pagina()).catch(() => ({}) as { estado?: string });
  if (e.estado) pag = e.estado;
  oyen.forEach((f) => f());
};
function useLista(): Cosa[] {
  const [, sube] = useState(0);
  const st = useSincro(), n = useNegocio(), sede = useSede(), carta = useCarta(), turnos = useTabla('turnos');
  useEffect(() => { const f = () => sube((x) => x + 1); oyen.add(f); void mirar(); const v = () => { if (!document.hidden) void mirar(); }; document.addEventListener('visibilitychange', v); return () => { oyen.delete(f); document.removeEventListener('visibilitychange', v); }; }, [st.conexion]);
  const abren = n.sedes.filter((s) => s.web !== false);
  const sinPrecio = carta.filter((p) => p.active && !precioEn(p, sede.id)), sinRev = carta.filter((p) => p.active && p.porConfirmar).length;
  const sinHora = abren.filter((s) => !s.abre || !s.cierra), sinLlave = abren.filter((s) => !s.llave?.valor), sinDom = abren.filter((s) => s.canales.includes('domicilio') && !s.domicilio);
  const nom = (l: Sede[]) => l.map((s) => s.nombre).join(' y ');
  return [
    { k: 'pagina', t: 'prenzao.com llega a esta app', sub: pag === 'mia' ? 'Conectada' : pag === 'libre' ? 'Falta el código de activación' : pag === 'ocupada' ? 'Está en una instalación anterior. Tráela con tu código' : 'Revisando. Necesita internet', ok: pag === 'mia' || !pag },
    { k: 'hora', t: 'Horario de cada sede', sub: sinHora.length ? `Falta en ${nom(sinHora)}` : abren.map((s) => `${s.nombre} ${s.abre} a ${s.cierra}`).join(', ') || 'Ninguna sede recibe pedidos', ok: !sinHora.length && !!abren.length },
    ...(enAndroid && g ? [
      { k: 'avisos', t: 'Permiso para avisar', sub: g.avisos ? 'Puede sonar y mostrar pedidos' : 'Sin esto no suena ningún pedido', ok: g.avisos },
      { k: 'guardia', t: 'Suena con la app cerrada', sub: g.corriendo ? 'Está pendiente de los pedidos' : 'Cierra y abre la app para encenderlo', ok: g.corriendo },
      { k: 'bateria', t: 'Que el celular no la duerma', sub: g.bateria ? 'La batería no la apaga' : 'Samsung apaga las apps para ahorrar', ok: g.bateria },
    ] : []),
    { k: 'llave', t: 'Llave Bre-B para cobrar', sub: sinLlave.length ? `Falta en ${nom(sinLlave)}. Sin ella la página no ofrece pagar por llave` : 'La página ya la muestra', ok: !sinLlave.length },
    { k: 'caja', t: 'Caja abierta', sub: turnoAbierto(turnos, sede.id) ? 'Abierta' : 'Se abre desde Caja, con la base', ok: !!turnoAbierto(turnos, sede.id) },
    { k: 'sonido', t: 'Probar el timbre', sub: 'Escúchalo desde donde vas a estar', ok: true, luego: true },
    ...(enAndroid && b ? [{ k: 'banco', t: 'Los pagos por llave se confirman solos', sub: b.bancos.length && b.permiso ? `Lee los avisos de ${b.bancos.map((x) => x.app).join(' y ')}` : 'Se activa en el celular donde llega el aviso del banco', ok: !!b.bancos.length && b.permiso, luego: true }] : []),
    { k: 'domicilio', t: 'Valor del domicilio', sub: sinDom.length ? `Sin valor fijo en ${nom(sinDom)}: lo escribes al aceptar cada pedido` : 'Fijo', ok: !sinDom.length, luego: true },
    { k: 'precio', t: 'Precios', sub: sinPrecio.length ? `${plural(sinPrecio.length, 'producto', 'productos')} sin precio no se venden: ${sinPrecio.slice(0, 3).map((p) => p.short).join(', ')}` : 'Completos', ok: !sinPrecio.length, luego: true },
    { k: 'rev', t: 'Ingredientes', sub: sinRev ? `${plural(sinRev, 'plato', 'platos')} por aprobar. La página no los muestra` : 'Aprobados', ok: !sinRev, luego: true },
  ];
}
export const useFaltan = () => useLista().filter((x) => !x.ok && !x.luego).length;

export function Lista({ abierta, cerrar, negocio }: { abierta: boolean; cerrar: () => void; negocio: (e: React.MouseEvent) => void }) {
  const l = useLista();
  const [ver, setVer] = useState<string | null>(null);
  const tocar = (k: string, e: React.MouseEvent) => {
    if (k === 'avisos') void Guardia.ajustesAvisos(); else if (k === 'bateria') void Guardia.bateria();
    else if (k === 'sonido') { sonar('nuevo'); toque.warn(); if (enAndroid && g) void Guardia.probar(); }
    else if (k === 'banco' || k === 'llave' || k === 'domicilio') setVer(k);
    else if (k === 'caja') avisar('Entra a Caja y toca Abrir caja'); else if (k !== 'guardia') negocio(e);
  };
  const Fila = (x: Cosa) => <button type="button" className="reng rev-r" key={x.k} onClick={(e) => { toque.tap(); tocar(x.k, e); }}><i className={`punto ${x.ok ? 'si' : x.luego ? '' : 'no'}`} /><span className="t"><b>{x.t}</b><small>{x.sub}</small></span></button>;
  const faltan = l.filter((x) => !x.ok && !x.luego), luego = l.filter((x) => x.luego && (!x.ok || x.k === 'sonido')), bien = l.filter((x) => x.ok && x.k !== 'sonido');
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Antes de abrir" tono="naranja">
      {faltan.length > 0 && <><h2 className="sub">Falta para abrir</h2>{faltan.map(Fila)}</>}
      {!faltan.length && <p className="grande"><b>Todo listo para abrir.</b></p>}
      <h2 className="sub">Puede esperar</h2>{luego.map(Fila)}
      {bien.length > 0 && <><h2 className="sub">Ya está</h2>{bien.map(Fila)}</>}
      <Banco abierta={ver === 'banco'} cerrar={() => { setVer(null); void mirar(); }} />
      <Datos k={ver} cerrar={() => setVer(null)} />
    </Hoja>
  );
}

function Datos({ k, cerrar }: { k: string | null; cerrar: () => void }) {
  const n = useNegocio();
  const [v, setV] = useState<Record<string, { llave: string; nombre: string; dom: number }>>({});
  useEffect(() => { if (k) setV(Object.fromEntries(n.sedes.map((s) => [s.id, { llave: s.llave?.valor ?? '', nombre: s.llave?.nombre ?? '', dom: s.domicilio }]))); }, [k]);
  const pon = (id: string, x: object) => setV({ ...v, [id]: { ...v[id], ...x } });
  const guardar = async () => {
    for (const s of n.sedes) { const x = v[s.id]; if (x) await guardarSede(s.id, k === 'llave' ? { llave: x.llave.trim() ? { ...s.llave, valor: x.llave.trim(), nombre: x.nombre.trim() || undefined } : undefined } : { domicilio: x.dom }); }
    toque.success(); avisar('Guardado. Ya sale en prenzao.com'); cerrar();
  };
  return (
    <Hoja abierta={k === 'llave' || k === 'domicilio'} cerrar={cerrar} titulo={k === 'llave' ? 'Llave Bre-B' : 'Valor del domicilio'} sub={k === 'llave' ? 'Es la llave que das para que te transfieran. El cliente ve el nombre para saber que es la correcta.' : 'Lo que se le cobra al cliente. En cero, lo escribes al aceptar cada pedido.'} pie={<Boton g onClick={() => void guardar()}>Guardar</Boton>}>
      {n.sedes.map((s) => v[s.id] && <div key={s.id}><h2 className="sub">{s.nombre}</h2>{k === 'llave' ? <><Campo t="La llave"><input className="entrada" autoComplete="off" autoCapitalize="none" value={v[s.id].llave} onChange={(e) => pon(s.id, { llave: e.target.value })} /></Campo><Campo t="A nombre de quién está"><input className="entrada" autoComplete="off" value={v[s.id].nombre} onChange={(e) => pon(s.id, { nombre: e.target.value })} /></Campo></> : <Campo t="Valor"><CampoPlata v={v[s.id].dom} poner={(dom) => pon(s.id, { dom })} /></Campo>}</div>)}
    </Hoja>
  );
}

// una app de mensajes no sirve de banco: cualquiera podría escribir «te enviaron $50.000»
const CHAT = /whatsapp|telegram|messag|mms|sms|\.gm$|mail|instagram|facebook|orca/i;
function Banco({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [e, setE] = useState<EstadoAvisos | null>(b);
  const ver = () => void Avisos.estado().then((x) => { b = x; setE(x); }).catch(() => {});
  useEffect(() => { if (!abierta) return; ver(); const t = setInterval(ver, 2000); return () => clearInterval(t); }, [abierta]);
  useEffect(() => { if (abierta && e?.permiso && !e.bancos.length && !e.aprende) void Avisos.aprender({ min: 10 }); }, [abierta, e?.permiso, e?.bancos.length]);
  const apps = [...new Map((e?.vistos ?? []).filter((x) => !CHAT.test(x.pkg)).map((x) => [x.pkg, x])).values()];
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Pagos por llave" tono="naranja">
      <p className="apunte">Cuando el banco avise «recibiste $24.500», la app busca el pedido que vale eso y lo marca pagado. Si hay dos iguales, te pregunta. Solo mira la app de banco que escojas.</p>
      {!e?.permiso ? <>
        <h2 className="sub">1. Dale permiso de leer avisos</h2><p className="apunte">Se abre una lista: busca Prenzao y enciéndela.</p><Boton g onClick={() => void Avisos.permiso()}>Abrir la lista</Boton>
        <h2 className="sub">Si sale apagada o dice «restringido»</h2><p className="apunte">Android lo bloquea en apps que no vienen de la tienda. Abre los datos de la app, toca los tres puntos de arriba, luego Permitir ajustes restringidos, y vuelve aquí.</p><Boton tono="suave" onClick={() => void Avisos.datosApp()}>Abrir los datos de la app</Boton>
      </> : e.bancos.length ? <>
        {e.bancos.map((x) => <Renglon key={x.pkg} t={x.app} sub="Sus avisos confirman pagos"><Enlace onClick={() => void Avisos.fijar({ pkg: x.pkg, on: false }).then(ver)}>Quitar</Enlace></Renglon>)}
        <p className="apunte">Para probar: toma un pedido de $1.000 por cobrar en transferencia y mándate $1.000 a la llave.</p>
      </> : <>
        <h2 className="sub">2. Enséñale cuál es tu banco</h2><p className="apunte">Pídele a alguien que te mande $1.000 a la llave. Cuando llegue el aviso, aparece aquí abajo.</p>
        {apps.map((x) => <button type="button" className="reng" key={x.pkg} onClick={() => { toque.success(); void Avisos.fijar({ pkg: x.pkg, on: true }).then(ver); }}><span className="t"><b>{x.app}</b><small>{x.texto}</small></span></button>)}
        {!apps.length && <div className="ojo">Esperando el aviso. Deja esta pantalla abierta.</div>}
      </>}
    </Hoja>
  );
}
