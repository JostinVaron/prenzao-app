import { useEffect, useMemo, useRef, useState } from 'react';
import { agotadoEn, CATEGORIAS, visibleEn } from '../nucleo/carta';
import { unidades } from '../nucleo/cuentas';
import { mutar, useCarta, useNegocio, useSede } from '../nucleo/datos';
import { limpiar, minutos } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { useAhora, useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { avanzar, CANAL, devolver } from '../nucleo/pedidos';
import { pantallaEncendida, toque } from '../nucleo/plataforma';
import { sonar, useTimbreBloqueado } from '../nucleo/sonido';
import type { Producto } from '../nucleo/tipos';
import { avisar, Boton, Pantalla, Renglon, useRuta } from '../ui/kit';
import { Pan } from '../ui/hecho';
import { queLleva } from '../ui/pedido';

const hechas = new Set<string>(); // qué ya salió de cada pedido, solo en esta pantalla
const vistos = new Set<string>();
const llave = (o: { id: string; cambios?: number }) => `${o.id}/${o.cambios ?? 0}`;

/** Un pedido a la vez, enorme. Los demás esperan al lado. */
export function Cocina({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver } = useRuta<{ v: 'foco' | 'junto' | 'acabo' }>({ v: 'foco' });
  const n = useNegocio();
  const ahora = useAhora();
  const { cocina } = usePedidos();
  const et = useEtiquetas();
  const [foco, setFoco] = useState<string | null>(null);
  const [, re] = useState(0);
  const mudo = useTimbreBloqueado();
  const o = cocina.find((x) => x.id === foco) ?? cocina[0];
  useEffect(() => { void pantallaEncendida(true); return () => void pantallaEncendida(false); }, []);
  // El timbre insiste cada 20 s hasta que alguien toque la pantalla: así ningún pedido se pierde en el ruido
  const nuevos = cocina.filter((x) => !vistos.has(llave(x)));
  const hayNuevos = nuevos.map(llave).join();
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; cocina.forEach((x) => vistos.add(llave(x))); re((x) => x + 1); return; }
    if (!hayNuevos) return;
    sonar('nuevo'); toque.warn();
    const t = setInterval(() => sonar('nuevo'), 20000);
    return () => clearInterval(t);
  }, [hayNuevos]);
  const visto = () => { if (nuevos.length) { nuevos.forEach((x) => vistos.add(llave(x))); re((x) => x + 1); } };
  // un pedido demorado avisa una sola vez
  const tarde = cocina.filter((x) => minutos(x.createdAt, ahora) >= n.prepTargetMin * 1.5).length;
  const antes = useRef(tarde);
  useEffect(() => { if (tarde > antes.current) sonar('pendiente'); antes.current = tarde; }, [tarde]);
  const listo = async () => {
    if (!o) return;
    const x = o, num = et(o);
    toque.success();
    setFoco(null);
    await avanzar(x.id, 'listo');
    avisar(`${num} listo`, 'ok', { t: 'Deshacer', fn: () => { void devolver(x.id, 'preparando'); setFoco(x.id); } });
  };
  const junto = useMemo(() => {
    const m = new Map<string, number>();
    cocina.forEach((x) => x.items.forEach((i) => { const k = i.name + (i.note ? `|${i.note}` : ''); m.set(k, (m.get(k) ?? 0) + i.qty); i.extras?.forEach((e) => m.set(e.name, (m.get(e.name) ?? 0) + i.qty)); }));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [cocina]);
  const p = { tono: 'espresso' as const, dir, nombre: r.v };

  if (r.v === 'acabo') return <SeAcabo base={p} volver={volver} />;
  if (r.v === 'junto') return (
    <Pantalla {...p} titulo="Todo lo que falta" volver={volver} volverT="Cocina" fondo="var(--espresso)">
      <div style={{ color: 'var(--ajo)' }}>{junto.map(([k, q]) => { const [a, b] = k.split('|'); return <div className="cosa" key={k}><span className="q pr">{q}</span><span className="que">{a}{b && <span className="nota-c">{limpiar(b)}</span>}</span></div>; })}{!junto.length && <div className="vacio"><span className="pr">Nada pendiente</span></div>}</div>
    </Pantalla>
  );
  const min = o ? minutos(o.createdAt, ahora) : 0;
  const k = Math.min(1, min / (n.prepTargetMin * 1.5));
  const cambio = o?.cambios && o.log.some((e) => e.status === 'cambio' && e.detail !== 'Datos del pedido' && ahora - e.at < 5 * 60000);
  const siguen = cocina.filter((x) => x.id !== o?.id);
  return (
    <div style={{ height: '100%' }} onPointerDown={visto}>
      <Pantalla {...p} nombre="foco" titulo="Cocina" volver={puestos} volverT="Puestos" fondo="var(--espresso)" sangre>
        {!o ? <div className="vacio" style={{ color: 'var(--ajo)' }}><span className="pr">Todo salió</span><p>{mudo ? 'Toca la pantalla una vez para prender el timbre.' : 'Cuando entre un pedido suena el timbre.'}</p><p style={{ marginTop: '1.5rem' }}><Boton tono="suave" onClick={() => ir({ v: 'acabo' })}>Se acabó algo</Boton></p></div> : (
          <div className="coc">
            <section className="foco-w"><div className="foco" key={o.id}>
              <div className="foco-cab">
                <div className={`reloj ${k >= 1 ? 'tarde' : ''}`} style={{ ['--k' as string]: k }}><Pan /><div className="num" style={{ fontVariationSettings: `'PRNS' ${Math.round(k * 45)}`, fontSize: et(o).length > 2 ? '3.25rem' : undefined }}>{et(o)}</div><Pan aba /></div>
                <div className="de"><b>{CANAL[o.channel]}</b>{unidades(o.items) > 1 && <span>Son {unidades(o.items)} en total</span>}{o.customer?.name && <span>{limpiar(o.customer.name)}</span>}<span className={k >= 1 ? 'tarde' : ''}>{min < 1 ? 'Acaba de entrar' : `Lleva ${min} min`}{k >= 1 ? ', va tarde' : ''}</span></div>
              </div>
              {o.customer?.urgent && <span className="nota-c">Con afán</span>}
              {cambio && <span className="nota-c">Cambió, revísalo otra vez</span>}
              {o.items.map((i) => {
                const h = `${llave(o)}/${i.id}`, ya = hechas.has(h);
                return <button type="button" key={i.id} className={`cosa ${ya ? 'ya' : ''}`} aria-pressed={ya} onClick={() => { toque.tap(); ya ? hechas.delete(h) : hechas.add(h); re((x) => x + 1); }}><span className="q pr">{i.qty}</span><span className="que">{i.name}{i.extras?.map((e) => <span className="mas" key={e.productId}>con {e.name.toLowerCase()}</span>)}{i.note && <span className="nota-c">{limpiar(i.note)}</span>}</span></button>;
              })}
              {o.note && <span className="nota-c">{limpiar(o.note)}</span>}
            </div><button type="button" className="btn listo" onClick={() => void listo()}><span>Listo el {et(o)}</span></button></section>
            <aside className="siguen-w"><div className="siguen">
              {siguen.length > 0 && <h2>{siguen.length === 1 ? 'Sigue' : `Siguen ${siguen.length}`}</h2>}
              {siguen.map((x) => <Renglon key={x.id} num={et(x)} t={!vistos.has(llave(x)) ? 'Nuevo' : minutos(x.createdAt, ahora) < 1 ? 'Recién entró' : `Hace ${minutos(x.createdAt, ahora)} min`} sub={queLleva(x)} onClick={() => setFoco(x.id)} />)}
              <div className="acc3">{cocina.length > 1 && <Boton tono="espresso" onClick={() => ir({ v: 'junto' })}>Ver todo junto</Boton>}<Boton tono="espresso" onClick={() => ir({ v: 'acabo' })}>Se acabó algo</Boton></div>
              {mudo && <div className="ojo">Toca la pantalla para prender el timbre.</div>}
            </div></aside>
          </div>
        )}
      </Pantalla>
    </div>
  );
}

export function alternarAgotado(p: Producto, sede: string, dia: string) {
  toque.tap();
  const ya = agotadoEn(p, sede, dia);
  void mutar('products', p.id, (c) => c && { ...c, porSede: { ...c.porSede, [sede]: { ...c.porSede?.[sede], agotado: ya ? undefined : dia, _h: hlcNow() } } });
}
function SeAcabo({ base, volver }: { base: { tono: 'espresso'; dir: '' | 'ade' | 'atr'; nombre: string }; volver: () => void }) {
  const sede = useSede();
  const dia = useHoy();
  const carta = useCarta().filter((p) => visibleEn(p, sede.id));
  return (
    <Pantalla {...base} titulo="¿Qué se acabó?" volver={volver} volverT="Cocina">
      <p className="apunte">La caja deja de ofrecerlo de inmediato. Mañana vuelve solo.</p>
      {CATEGORIAS.map((c) => { const l = carta.filter((p) => p.category === c.id); return l.length ? <section key={c.id}><h2 className="sub">{c.nombre}</h2><div className="dos">{l.map((p) => { const a = agotadoEn(p, sede.id, dia); return <Renglon key={p.id} t={p.short} sub={a ? 'Se acabó hoy' : undefined}><Boton tono={a ? 'dorado' : 'suave'} onClick={() => alternarAgotado(p, sede.id, dia)}>{a ? 'Ya hay' : 'Se acabó'}</Boton></Renglon>; })}</div></section> : null; })}
    </Pantalla>
  );
}
