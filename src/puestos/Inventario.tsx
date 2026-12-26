// Qué hay, cuándo se acaba y qué pedir. Se toca lo menos posible: contar de vez en cuando y anotar lo que llega.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ingredientesDe, precioEn } from '../nucleo/carta';
import { anotar, cambiar, guardar, mutar, uid, useCarta, useSede, useTabla, verAjustes } from '../nucleo/datos';
import { dinero, hace, plural } from '../nucleo/formato';
import { cantidad, costo, decir, enPaquetes, gramosEscritos, propuestos, uno } from '../nucleo/inventario';
import { compartir, toque } from '../nucleo/plataforma';
import { corto } from '../nucleo/redaccion';
import { llano } from '../nucleo/texto';
import type { Insumo, MovInv, Producto } from '../nucleo/tipos';
import { useInventario, type EstadoInsumo, type Inventario as Inv } from '../nucleo/usoInv';
import { useNegocio } from '../nucleo/datos';
import { useHoy } from '../nucleo/hooks';
import { alternarAgotado } from './Cocina';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fichas, Fila, Grupo, Hoja, Interruptor, quitarAviso, Vacio } from '../ui/kit';

const mover = (m: Omit<MovInv, 'id' | 'at' | 'by'>) => guardar('movs', { id: uid(), at: Date.now(), by: verAjustes().personId, ...m });
/** Se cambia sobre lo último guardado: dos toques seguidos no se pisan. */
const gastar = (p: string, i: string, n?: number) =>
  mutar('products', p, (c) => c && { ...c, gasta: [...(c.gasta ?? []).filter((g) => g.i !== i), ...(n ? [{ i, n }] : [])] });
const EN = { g: 'gramos', ml: 'mililitros', und: 'unidades' },
  CUANTOS = { g: 'Cuántos gramos', ml: 'Cuántos mililitros', und: 'Cuántas unidades' };
const haceQue = (t: number) => {
  const h = hace(t);
  return h === 'ahora' ? 'ahora mismo' : `hace ${h}`;
};

export function Inventario({ dueno }: { dueno: boolean }) {
  useEffect(quitarAviso, []);
  const sede = useSede(),
    inv = useInventario(sede.id);
  const [ver, setVer] = useState<'' | 'preparar' | 'recetas' | 'contar' | 'compras'>('');
  const [x, setX] = useState<EstadoInsumo | null>(null);
  const nuevo = useRef(false); // la primera vez va seguido: escoger, recetas y contar
  const cerrar = () => setVer(''),
    vivo = x && inv.de(x.i.id);
  const G: [string, (e: EstadoInsumo) => boolean][] = [
    ['Ya no hay', (e) => e.p.nivel === 'nada'],
    ['Se acaba hoy', (e) => e.p.nivel === 'hoy'],
    ['Hay que pedir', (e) => e.p.nivel === 'pedir'],
    ['Falta contarlos', (e) => e.p.nivel === 'sin'],
    ['Alcanza', (e) => e.p.nivel === 'bien'],
  ];
  const comprar = inv.l.filter((e) => ['nada', 'hoy', 'pedir'].includes(e.p.nivel));
  return (
    <div className="inv" data-inv>
      {!inv.l.length ? (
        <Vacio t="El inventario se lleva solo">
          Escoge qué cuidar, di cuánto lleva cada plato y cuenta una vez. Después cada venta descuenta sola y la app avisa antes de que se acabe.
          <br />
          {dueno ? (
            <Boton
              g
              tono="naranja"
              onClick={() => {
                nuevo.current = true;
                setVer('preparar');
              }}
            >
              Escoger qué cuidar
            </Boton>
          ) : (
            'Lo prepara un dueño, en Negocio.'
          )}
        </Vacio>
      ) : (
        <div className="acc3">
          <Boton tono="naranja" onClick={() => setVer('contar')}>
            Contar
          </Boton>
          {comprar.length > 0 && (
            <Boton tono="espresso" onClick={() => setVer('compras')}>
              Lista de compras
            </Boton>
          )}
        </div>
      )}
      <SinPlatos inv={inv} />
      {G.map(([t, f]) => {
        const l = inv.l.filter(f);
        return (
          l.length > 0 && (
            <section key={t}>
              <h2 className="sub">{t}</h2>
              {l.map((e) => (
                <Insu key={e.i.id} e={e} alTocar={() => setX(e)} />
              ))}
            </section>
          )
        );
      })}
      {dueno && inv.l.length > 0 && (
        <div className="acc3" style={{ marginTop: '2rem' }}>
          <Enlace onClick={() => setVer('recetas')}>Cuánto lleva cada plato</Enlace>
          <Enlace onClick={() => setVer('preparar')}>Agregar o quitar insumos</Enlace>
        </div>
      )}
      <Detalle e={vivo ?? null} sede={sede.id} dueno={dueno} cerrar={() => setX(null)} />
      <Contar abierta={ver === 'contar'} cerrar={cerrar} inv={inv} sede={sede.id} />
      <Compras abierta={ver === 'compras'} cerrar={cerrar} l={comprar} />
      <Preparar
        abierta={ver === 'preparar'}
        cerrar={cerrar}
        listo={() => {
          setVer(nuevo.current ? 'recetas' : '');
          nuevo.current = false;
        }}
      />
      <Recetas abierta={ver === 'recetas'} cerrar={cerrar} />
    </div>
  );
}

/** Una línea por insumo. La barra es de días, no de gramos: siete días llenan el pan. */
function Insu({ e, alTocar }: { e: EstadoInsumo; alTocar: () => void }) {
  const d = e.p.nivel === 'nada' ? 0 : e.p.nivel === 'hoy' ? 0.5 : (e.p.dias ?? (e.p.hay ? 3 : 0));
  return (
    <button
      type="button"
      className={`insu n-${e.p.nivel}`}
      onClick={() => {
        toque.tap();
        alTocar();
      }}
    >
      <span>
        <b>{e.i.nombre}</b>
        <small>{decir(e.i, e.p)}</small>
      </span>
      <strong>{e.p.hay == null ? '' : cantidad(e.p.hay, e.i.unidad)}</strong>
      <i aria-hidden style={{ '--v': Math.min(1, d / 7) } as React.CSSProperties} />
    </button>
  );
}

/** Si se acabó algo, los platos que lo llevan se apagan de un toque: en la caja y en la página. */
function SinPlatos({ inv }: { inv: Inv }) {
  const carta = useCarta(),
    sede = useSede(),
    dia = useHoy();
  const l = carta.filter(
    (p) =>
      p.active &&
      p.gasta?.length &&
      inv.platos(p) === 0 &&
      !p.porSede?.[sede.id]?.agotado &&
      !p.porSede?.[sede.id]?.oculto &&
      precioEn(p, sede.id) > 0,
  );
  if (!l.length) return null;
  return (
    <div className="ojo">
      <span>
        Con lo que hay no salen:{' '}
        {l
          .slice(0, 4)
          .map((p) => p.short)
          .join(', ')}
        {l.length > 4 ? ` y ${l.length - 4} más` : ''}.
      </span>
      <Boton
        tono="espresso"
        onClick={async () => {
          for (const p of l) await alternarAgotado(p, sede.id, dia);
        }}
      >
        Marcarlos acabados hoy
      </Boton>
    </div>
  );
}

function Detalle({ e, sede, dueno, cerrar }: { e: EstadoInsumo | null; sede: string; dueno: boolean; cerrar: () => void }) {
  const n = useNegocio(),
    movs = useTabla('movs');
  const [que, setQue] = useState<'' | 'compra' | 'conteo' | 'merma' | 'traslado' | 'ficha'>('');
  const [v, setV] = useState('');
  if (!e) return null;
  const { i, p, real } = e,
    otra = n.sedes.find((s) => s.id !== sede),
    q = i.paquete,
    num = Number(v.replace(',', '.')) || 0;
  const l = movs
    .filter((m) => m.insumo === i.id && (m.sede === sede || m.a === sede) && !m.deleted)
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);
  const fin = () => {
    setQue('');
    setV('');
  };
  const poner = async () => {
    const x = que as MovInv['tipo'],
      real = x === 'compra' && q ? num * q.trae : num;
    await mover({
      sede,
      insumo: i.id,
      tipo: x,
      n: real,
      a: x === 'traslado' ? otra?.id : undefined,
      costo: x === 'compra' && q?.precio ? num * q.precio : undefined,
    });
    toque.success();
    avisar(
      {
        compra: `Llegó ${cantidad(real, i.unidad)}`,
        conteo: `Quedan ${cantidad(real, i.unidad)}`,
        merma: 'Anotado',
        traslado: `Va para ${otra?.nombre}`,
      }[x],
    );
    fin();
  };
  const T = {
    compra: q ? `¿Cuánto llegó, en ${q.nombre.toLowerCase()}?` : `¿${CUANTOS[i.unidad]} llegaron?`,
    conteo: `¿${CUANTOS[i.unidad]} hay?`,
    merma: `¿${CUANTOS[i.unidad]} se dañaron?`,
    traslado: `¿${CUANTOS[i.unidad]} van para ${otra?.nombre}?`,
  };
  return (
    <Hoja
      abierta
      cerrar={que ? fin : cerrar}
      titulo={i.nombre}
      volverT={que ? 'Volver' : undefined}
      pie={
        que && que !== 'ficha' ? (
          <Boton g disabled={!v || (que !== 'conteo' && !num)} onClick={() => void poner()}>
            Guardar
          </Boton>
        ) : undefined
      }
    >
      {que === 'ficha' ? (
        <Ficha i={i} sede={sede} listo={fin} />
      ) : que ? (
        <Campo
          t={T[que]}
          ayuda={
            que === 'compra' && q && num
              ? `Son ${cantidad(num * q.trae, i.unidad)}`
              : que === 'conteo' && p.hay != null
                ? `La cuenta dice ${cantidad(p.hay, i.unidad)}. Escribe lo que veas, aunque no coincida.`
                : undefined
          }
        >
          <input className="entrada" inputMode="decimal" autoFocus value={v} onChange={(x) => setV(x.target.value.replace(/[^\d.,]/g, ''))} />
        </Campo>
      ) : (
        <>
          <p className={`inv-g n-${p.nivel}`}>
            <b>{p.hay == null ? 'Sin contar' : cantidad(p.hay, i.unidad)}</b>
            <span>{decir(i, p)}</span>
          </p>
          {p.dudoso && (
            <div className="ojo">Según las ventas ya debería haberse acabado hace rato. Cuéntalo otra vez, o falta anotar una compra.</div>
          )}
          <div className="acc3">
            <Boton tono="naranja" onClick={() => setQue('compra')}>
              Llegó
            </Boton>
            <Boton tono="espresso" onClick={() => setQue('conteo')}>
              Contar
            </Boton>
            <Boton tono="suave" onClick={() => setQue('merma')}>
              Se dañó
            </Boton>
            {otra && (
              <Boton tono="suave" onClick={() => setQue('traslado')}>
                Pasar a {otra.nombre}
              </Boton>
            )}
          </div>
          {!!p.diario && <Fila a="Se gasta en un día como hoy" b={cantidad(p.diario, i.unidad)} />}
          {!!p.hoyUsa && <Fila a="Falta gastar hoy" b={cantidad(p.hoyUsa, i.unidad)} />}
          {!!p.pide && (
            <Fila
              a="Conviene pedir"
              b={p.paquetes && q ? `${enPaquetes(i, p.paquetes)} (${cantidad(p.pide, i.unidad)})` : cantidad(p.pide, i.unidad)}
            />
          )}
          {p.contado && <Fila a="Último conteo" b={haceQue(p.contado)} />}
          {real && Math.abs(real.factor - 1) > 0.08 && (
            <div className="ojo">
              {real.factor > 1
                ? `Se gasta ${Math.round((real.factor - 1) * 100)} % más de lo que dicen las recetas. Se está sirviendo de más, se daña o falta anotar algo.`
                : `Se gasta ${Math.round((1 - real.factor) * 100)} % menos de lo que dicen las recetas. Revisa si la cantidad del plato es la real.`}
            </div>
          )}
          {l.length > 0 && (
            <>
              <h2 className="sub">Últimos movimientos</h2>
              {l.map((m) => (
                <Fila
                  key={m.id}
                  a={`${{ conteo: 'Conteo', compra: 'Llegó', merma: 'Se dañó', traslado: m.a === sede ? 'Vino de la otra sede' : 'Se pasó' }[m.tipo]}, ${haceQue(m.at)}`}
                  b={cantidad(m.n, i.unidad)}
                />
              ))}
              <Enlace
                onClick={() => {
                  void cambiar('movs', l[0].id, { deleted: 1 });
                  avisar('Se deshizo el último');
                }}
              >
                Deshacer el último
              </Enlace>
            </>
          )}
          {dueno && (
            <p style={{ marginTop: '1.5rem' }}>
              <Enlace onClick={() => setQue('ficha')}>Cómo se compra y cuánto tarda</Enlace>
            </p>
          )}
        </>
      )}
    </Hoja>
  );
}

function Ficha({ i, sede, listo }: { i: Insumo; sede: string; listo: () => void }) {
  const [d, setD] = useState(i),
    n = (x: string) => Math.max(0, Number(x.replace(/\D/g, ''))) || undefined;
  const poner = (c: Partial<Insumo>) => setD({ ...d, ...c }),
    q = d.paquete;
  return (
    <>
      <Campo t="Nombre">
        <input className="entrada" value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
      </Campo>
      <Grupo t="Se mide en">
        <Fichas
          valor={d.unidad}
          opciones={[
            { v: 'g', t: 'Gramos' },
            { v: 'ml', t: 'Mililitros' },
            { v: 'und', t: 'Unidades' },
          ]}
          poner={(unidad) => poner({ unidad })}
        />
      </Grupo>
      <Campo t="¿Cómo se compra?" ayuda="Como lo pides: bloques, bolsas, cajas.">
        <input
          className="entrada"
          value={q?.nombre ?? ''}
          onChange={(e) => poner({ paquete: { trae: q?.trae ?? 0, precio: q?.precio, nombre: e.target.value } })}
        />
      </Campo>
      <div className="pareja">
        <Campo t={`${CUANTOS[d.unidad]} trae`}>
          <input
            className="entrada"
            inputMode="numeric"
            value={q?.trae || ''}
            onChange={(e) => poner({ paquete: { nombre: q?.nombre ?? 'Paquetes', precio: q?.precio, trae: n(e.target.value) ?? 0 } })}
          />
        </Campo>
        <Campo t="Cuánto vale">
          <CampoPlata v={q?.precio ?? 0} poner={(precio) => poner({ paquete: { nombre: q?.nombre ?? 'Paquetes', trae: q?.trae ?? 0, precio } })} />
        </Campo>
      </div>
      <Campo t="¿Quién lo vende?">
        <input className="entrada" value={d.proveedor ?? ''} onChange={(e) => poner({ proveedor: e.target.value || undefined })} />
      </Campo>
      <div className="pareja">
        <Campo t="Días que tarda en llegar">
          <input
            className="entrada"
            inputMode="numeric"
            value={d.entrega ?? ''}
            placeholder="1"
            onChange={(e) => poner({ entrega: n(e.target.value) })}
          />
        </Campo>
        <Campo t="Días que dura fresco">
          <input className="entrada" inputMode="numeric" value={d.dura ?? ''} onChange={(e) => poner({ dura: n(e.target.value) })} />
        </Campo>
      </div>
      <Campo t="Avisar cuando queden" ayuda={`En ${EN[d.unidad]}. Sirve mientras la app aprende cuánto se vende.`}>
        <input
          className="entrada"
          inputMode="numeric"
          value={d.minimo?.[sede] ?? ''}
          onChange={(e) => {
            const m = { ...d.minimo },
              x = n(e.target.value);
            if (x) m[sede] = x;
            else delete m[sede];
            poner({ minimo: m });
          }}
        />
      </Campo>
      <Interruptor
        on={!!d.porPedido}
        poner={(v) => poner({ porPedido: v ? ['llevar', 'domicilio'] : undefined })}
        sub="Como la bolsa: uno por cada pedido para llevar o a domicilio"
      >
        Se gasta uno por pedido
      </Interruptor>
      <Boton
        g
        tono="naranja"
        onClick={async () => {
          await guardar('insumos', { ...d, paquete: d.paquete?.trae ? d.paquete : undefined });
          void anotar('inventario', `Cambió ${d.nombre}`);
          avisar('Guardado');
          listo();
        }}
      >
        Guardar
      </Boton>
    </>
  );
}

/** De a uno, con teclado grande: se cuenta con el celular en una mano. */
function Contar({ abierta, cerrar, inv, sede }: { abierta: boolean; cerrar: () => void; inv: Inv; sede: string }) {
  const orden = useMemo(
    () => (abierta ? [...inv.l].sort((a, b) => (a.p.contado ?? 0) - (b.p.contado ?? 0) || a.i.sort - b.i.sort).map((e) => e.i) : []),
    [abierta],
  );
  const [k, setK] = useState(0),
    [v, setV] = useState(''),
    i = orden[k];
  const fin = () => {
    setK(0);
    setV('');
    cerrar();
  };
  const sigue = async (saltar?: boolean) => {
    if (!saltar && v) {
      await mover({ sede, insumo: i.id, tipo: 'conteo', n: Number(v.replace(',', '.')) || 0 });
      toque.success();
    }
    setV('');
    if (k + 1 < orden.length) setK(k + 1);
    else {
      avisar('Conteo terminado');
      fin();
    }
  };
  if (!i) return null;
  return (
    <Hoja
      abierta={abierta}
      cerrar={fin}
      titulo="Contar"
      volverT="Terminar"
      sub={`${k + 1} de ${orden.length}. Primero lo que hace más tiempo no se cuenta.`}
      pie={
        <Boton g disabled={!v} onClick={() => void sigue()}>
          Siguiente
        </Boton>
      }
    >
      <div className="conta" key={i.id}>
        <h2>{i.nombre}</h2>
        <Campo
          t={`¿${CUANTOS[i.unidad]} hay?`}
          ayuda={i.paquete ? `Un ${uno(i.paquete.nombre)} trae ${cantidad(i.paquete.trae, i.unidad)}` : undefined}
        >
          <input
            className="entrada"
            inputMode="decimal"
            autoFocus
            value={v}
            onChange={(x) => setV(x.target.value.replace(/[^\d.,]/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && v) void sigue();
            }}
          />
        </Campo>
        <div className="acc3">
          {i.paquete &&
            [1, 2, 3, 5].map((x) => (
              <Boton key={x} tono="suave" onClick={() => setV(String(x * i.paquete!.trae))}>
                {enPaquetes(i, x)}
              </Boton>
            ))}
          <Boton tono="suave" onClick={() => setV('0')}>
            No hay
          </Boton>
          <Enlace onClick={() => void sigue(true)}>Saltar</Enlace>
        </div>
      </div>
    </Hoja>
  );
}

function Compras({ abierta, cerrar, l }: { abierta: boolean; cerrar: () => void; l: EstadoInsumo[] }) {
  const sede = useSede(),
    por = new Map<string, EstadoInsumo[]>();
  for (const e of l) {
    const k = e.i.proveedor || 'Sin proveedor';
    por.set(k, [...(por.get(k) ?? []), e]);
  }
  const cuanto = (e: EstadoInsumo) =>
    e.p.pide
      ? e.p.paquetes && e.i.paquete
        ? `${enPaquetes(e.i, e.p.paquetes)} (${cantidad(e.p.pide, e.i.unidad)})`
        : cantidad(e.p.pide, e.i.unidad)
      : 'cantidad por definir';
  const txt = (v: EstadoInsumo[]) => `Pedido de Prenzao ${sede.nombre}:\n${v.map((e) => `${e.i.nombre}: ${cuanto(e)}`).join('\n')}`;
  const total = l.reduce((a, e) => a + (e.p.paquetes && e.i.paquete?.precio ? e.p.paquetes * e.i.paquete.precio : 0), 0);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Lista de compras" sub="Cuenta con un día bueno de ventas, no con el promedio.">
      {[...por].map(([k, v]) => (
        <section key={k}>
          <h2 className="sub">{k}</h2>
          {v.map((e) => (
            <Fila key={e.i.id} a={e.i.nombre} b={cuanto(e)} />
          ))}
          <div className="acc3">
            <Boton tono="suave" onClick={() => void compartir(txt(v))}>
              Enviar esta lista
            </Boton>
          </div>
        </section>
      ))}
      {total > 0 && <p className="apunte">Vale {dinero(total)} con los últimos precios que anotaste.</p>}
    </Hoja>
  );
}

function Preparar({ abierta, cerrar, listo }: { abierta: boolean; cerrar: () => void; listo: () => void }) {
  const carta = useCarta(),
    ya = useTabla('insumos'),
    l = useMemo(() => propuestos(carta), [carta]);
  const [mas, setMas] = useState('');
  const esta = (n: string) => ya.find((i) => llano(i.nombre) === llano(n) && !i.deleted);
  const alternar = async (x: { nombre: string; unidad: Insumo['unidad']; platos: string[]; porPedido?: Insumo['porPedido'] }) => {
    const e = esta(x.nombre);
    toque.tap();
    if (e) return void cambiar('insumos', e.id, { active: !e.active });
    const id = uid();
    await guardar('insumos', { id, nombre: x.nombre, unidad: x.unidad, porPedido: x.porPedido, active: true, sort: ya.length });
    // lo que la carta ya dice (150 g de carne) o es obvio (un pan por plato) queda puesto; lo demás lo dice quien cocina
    for (const p of carta.filter((c) => x.platos.includes(c.id))) {
      const g = x.unidad === 'g' ? gramosEscritos(p, x.nombre) : /^pan /i.test(x.nombre) ? 1 : undefined;
      if (g) await gastar(p.id, id, g);
    }
  };
  const activos = ya.filter((i) => i.active && !i.deleted);
  return (
    <Hoja
      abierta={abierta}
      cerrar={cerrar}
      titulo="Qué cuidar"
      sub="Empieza por lo que más duele cuando se acaba. Salen de tu carta; agrega los que falten."
      pie={
        <Boton g disabled={!activos.length} onClick={listo}>
          {activos.length ? `Seguir con ${plural(activos.length, 'insumo', 'insumos')}` : 'Escoge al menos uno'}
        </Boton>
      }
    >
      <Fichas
        valor={activos.map((i) => llano(i.nombre))}
        opciones={[
          ...l,
          ...ya
            .filter((i) => !i.deleted && !l.some((x) => llano(x.nombre) === llano(i.nombre)))
            .map((i) => ({ nombre: i.nombre, unidad: i.unidad, platos: [] as string[] })),
        ].map((x) => ({ v: llano(x.nombre), t: x.nombre }))}
        poner={(k) => {
          const x =
            l.find((y) => llano(y.nombre) === k) ??
            ya.map((i) => ({ nombre: i.nombre, unidad: i.unidad, platos: [] as string[] })).find((y) => llano(y.nombre) === k);
          if (x) void alternar(x);
        }}
      />
      <div className="ing-a" style={{ marginTop: '1.5rem' }}>
        <input
          className="entrada"
          placeholder="Otro: servilletas, aceite"
          aria-label="Otro insumo"
          value={mas}
          onChange={(e) => setMas(e.target.value)}
        />
        <Boton
          tono="espresso"
          disabled={!mas.trim()}
          onClick={() => {
            void alternar({ nombre: corto(mas.trim()[0].toUpperCase() + mas.trim().slice(1)), unidad: 'und', platos: [] });
            setMas('');
          }}
        >
          Agregar
        </Boton>
      </div>
    </Hoja>
  );
}

/** Un número por insumo sirve para todos los platos que lo llevan; el que sea distinto se cambia aparte. */
function Recetas({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const carta = useCarta(),
    ins = useTabla('insumos')
      .filter((i) => i.active && !i.deleted && !i.porPedido)
      .sort((a, b) => a.sort - b.sort);
  const [k, setK] = useState(0),
    i = ins[Math.min(k, ins.length - 1)],
    sede = useSede();
  if (!abierta || !i) return null;
  const lleva = carta.filter(
    (p) =>
      p.active &&
      (p.gasta?.some((g) => g.i === i.id) ||
        ingredientesDe(p).some((x) => llano(corto(x)) === llano(i.nombre)) ||
        (/^pan /i.test(i.nombre) && propuestos([p]).some((x) => x.nombre === i.nombre))),
  );
  const de = (p: Producto) => p.gasta?.find((g) => g.i === i.id)?.n,
    poner = (p: Producto, n?: number) => gastar(p.id, i.id, n);
  const n = (x: string) => Number(x.replace(/\D/g, '')) || undefined,
    m = new Map(ins.map((x) => [x.id, x]));
  return (
    <Hoja
      abierta
      cerrar={() => {
        setK(0);
        cerrar();
      }}
      titulo={i.nombre}
      volverT="Terminar"
      sub={`${k + 1} de ${ins.length}. ¿${CUANTOS[i.unidad]} lleva cada uno?`}
      pie={
        <Boton
          g
          onClick={() => {
            if (k + 1 < ins.length) setK(k + 1);
            else {
              setK(0);
              cerrar();
              avisar('Listo. Ahora cuenta lo que hay');
            }
          }}
        >
          {k + 1 < ins.length ? 'Siguiente' : 'Terminar'}
        </Boton>
      }
    >
      <div key={i.id}>
        {lleva.length > 1 && (
          <Campo t="En todos">
            <input
              className="entrada"
              inputMode="numeric"
              placeholder="Pesa uno y escribe cuánto"
              onBlur={(e) => {
                const x = n(e.target.value);
                if (x) for (const p of lleva) void poner(p, x);
              }}
            />
          </Campo>
        )}
        {lleva.map((p) => {
          const c = costo(p, m),
            pr = precioEn(p, sede.id);
          return (
            <div className="rece" key={`${p.id}${de(p) ?? ''}`}>
              <span>
                <b>{p.short}</b>
                {c != null && pr > 0 && (
                  <small>
                    Cuesta {dinero(c)} y deja {dinero(pr - c)}
                  </small>
                )}
              </span>
              <input
                className="entrada"
                inputMode="numeric"
                aria-label={`${i.nombre} en ${p.short}`}
                defaultValue={de(p) ?? ''}
                onBlur={(e) => {
                  const x = n(e.target.value);
                  if (x !== de(p)) void poner(p, x);
                }}
              />
              <em>{i.unidad === 'und' ? 'und' : i.unidad}</em>
            </div>
          );
        })}
        {!lleva.length && <p className="apunte">Ningún plato lo nombra en su receta. Se lleva solo con conteos y compras.</p>}
      </div>
    </Hoja>
  );
}
