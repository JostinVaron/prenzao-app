// Editar un plato viendo lo mismo que ve el cliente. Se corrige solo, aconseja cómo contarlo y sale en la página al guardar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIAS, ingredientesDe, nombreCompleto, precioEn } from '../nucleo/carta';
import { anotar, guardar, uid, useCarta, useNegocio, useTabla } from '../nucleo/datos';
import { dinero, hora } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { toque } from '../nucleo/plataforma';
import { ALERGENOS, alergenos, completar, frase, ideas, ingredientes, nombre, presentar, revisar, texto, type Idea } from '../nucleo/redaccion';
import { useSincro } from '../nucleo/sync/estado';
import type { Producto } from '../nucleo/tipos';
import { Foto } from '../ui/foto';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fichas, Grupo, Hoja, Interruptor } from '../ui/kit';
import { masIdeas } from '../ia/pedir';

export const platoNuevo = (category: string, sort: number): Producto => ({
  id: '',
  name: '',
  short: '',
  category,
  price: 0,
  description: '',
  sort,
  active: true,
});
type Guardado = Pick<
  Producto,
  'name' | 'short' | 'category' | 'price' | 'description' | 'ing' | 'frase' | 'alerg' | 'porConfirmar' | 'porSede' | 'active'
>;
const foto = (p: Producto): Guardado => ({
  name: p.name,
  short: p.short,
  category: p.category,
  price: p.price,
  description: p.description,
  ing: p.ing,
  frase: p.frase,
  alerg: p.alerg,
  porConfirmar: p.porConfirmar,
  porSede: p.porSede,
  active: p.active,
});

export function EditarPlato({ p, cerrar }: { p: Producto | null; cerrar: () => void }) {
  return p && <Editor key={p.id || 'nuevo'} p={p} cerrar={cerrar} />;
}

function Editor({ p, cerrar }: { p: Producto; cerrar: () => void }) {
  const n = useNegocio(),
    carta = useCarta(),
    st = useSincro();
  const [d, setD] = useState<Producto>(p);
  const [ing, setIng] = useState<string[]>(() => ingredientesDe(p));
  const [px, setPx] = useState<Record<string, number>>(() => Object.fromEntries(n.sedes.map((s) => [s.id, precioEn(p, s.id)])));
  const [sel, setSel] = useState(-1);
  const [bien, setBien] = useState(!p.porConfirmar);
  const poner = (c: Partial<Producto>) => setD((x) => ({ ...x, ...c }));
  const oculta = (s: string) => !!d.porSede?.[s]?.oculto;
  const dudas = revisar({ nombre: d.short, frase: d.frase, ing });
  const usados = useMemo(() => [...new Set(carta.flatMap((x) => ingredientesDe(x)))], [carta]);
  const propuesta = alergenos(ing, d.category),
    faltaAlerg = ing.length > 0 && !d.alerg;
  const salvar = async () => {
    const short = nombre(d.short),
      precios = n.sedes.map((s) => px[s.id] ?? 0),
      base = precios.find((x) => x > 0) ?? 0;
    const porSede = { ...d.porSede };
    for (const s of n.sedes) porSede[s.id] = { ...porSede[s.id], price: px[s.id] && px[s.id] !== base ? px[s.id] : undefined, _h: hlcNow() };
    const name =
      d.name.trim() && d.name !== p.name
        ? nombre(d.name)
        : d.short === p.short && d.category === p.category && d.name
          ? d.name
          : nombreCompleto(short, d.category);
    const f: Producto = {
      ...d,
      id: d.id || uid(),
      short,
      name,
      price: base,
      porSede,
      ing,
      description: ing.length ? `${texto(ing)}.` : '',
      frase: d.frase?.trim() ? frase(d.frase) : undefined,
      porConfirmar: bien ? false : d.porConfirmar,
    };
    const cambios = [
      p.short !== short && 'nombre',
      texto(ingredientesDe(p)) !== texto(ing) && 'ingredientes',
      (p.frase ?? '') !== (f.frase ?? '') && 'frase',
      p.category !== d.category && 'categoría',
      JSON.stringify(p.alerg) !== JSON.stringify(f.alerg) && 'alérgenos',
    ].filter(Boolean);
    await guardar('products', f);
    for (const s of n.sedes)
      if (p.id && precioEn(p, s.id) !== px[s.id])
        void anotar('precio', `${short} en ${s.nombre}: de ${dinero(precioEn(p, s.id))} a ${dinero(px[s.id])}`);
    if (!p.id || cambios.length)
      void anotar('carta', p.id ? `Cambió ${short}: ${cambios.join(', ')}` : `Agregó ${short} a la carta`, {
        antes: p.id ? JSON.stringify({ id: p.id, ...foto(p) }) : undefined,
      });
    toque.success();
    avisar(st.conexion === 'sin' ? 'Guardado. Sale en la página apenas vuelva internet' : 'Guardado. Ya sale en prenzao.com');
    cerrar();
  };
  return (
    <Hoja
      abierta
      cerrar={cerrar}
      titulo={d.id ? d.short : 'Plato nuevo'}
      pie={
        <Boton g disabled={!d.short.trim()} onClick={() => void salvar()}>
          Guardar y publicar
        </Boton>
      }
    >
      <div className="plato">
        <Vista d={d} ing={ing} precio={Math.min(...Object.values(px).filter((x) => x > 0), Infinity)} bien={bien} />
        <div className="plato-f">
          <Campo t="Nombre">
            <input
              className="entrada"
              lang="es-CO"
              spellCheck
              autoCapitalize="sentences"
              value={d.short}
              onChange={(e) => poner({ short: e.target.value })}
              onBlur={() => poner({ short: nombre(d.short) })}
            />
          </Campo>
          <div className="precios">
            {n.sedes.map((s) => (
              <div key={s.id}>
                <Campo t={`Precio en ${s.nombre}`}>
                  <CampoPlata
                    v={px[s.id]}
                    poner={(v) =>
                      setPx((a) => ({
                        ...a,
                        ...(Object.values(a).every((y) => y === a[s.id]) ? Object.fromEntries(n.sedes.map((q) => [q.id, v])) : { [s.id]: v }),
                      }))
                    }
                  />
                </Campo>
                <Interruptor
                  on={!oculta(s.id)}
                  poner={(v) => poner({ porSede: { ...d.porSede, [s.id]: { ...d.porSede?.[s.id], oculto: !v, _h: hlcNow() } } })}
                >
                  Se vende aquí
                </Interruptor>
              </div>
            ))}
          </div>

          <Grupo
            t="¿Qué lleva?"
            ayuda={ing.length ? 'Toca uno para cambiarlo o contarlo mejor.' : 'Escribe varios separados por comas: se acomodan solos.'}
          >
            <div className="ings">
              {ing.map((x, i) => (
                <button
                  type="button"
                  key={x}
                  className="ing"
                  aria-pressed={sel === i}
                  onClick={() => {
                    toque.tap();
                    setSel(sel === i ? -1 : i);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            {sel >= 0 && ing[sel] && (
              <Ingrediente
                key={sel}
                x={ing[sel]}
                primero={!sel}
                ultimo={sel === ing.length - 1}
                cambia={(t) => {
                  const l = ingredientes(t);
                  setIng((a) => (l.length ? [...a.slice(0, sel), ...l, ...a.slice(sel + 1)] : a));
                }}
                quita={() => {
                  setIng((a) => a.filter((_, k) => k !== sel));
                  setSel(-1);
                }}
                mueve={(m) => {
                  setIng((a) => {
                    const b = [...a];
                    [b[sel], b[sel + m]] = [b[sel + m], b[sel]];
                    return b;
                  });
                  setSel(sel + m);
                }}
              />
            )}
            <Agregar
              usados={usados}
              pon={(t) => {
                const l = ingredientes(t);
                const nuevos = l.filter((x) => !ing.includes(x));
                setIng([...ing, ...nuevos]);
                if (t.trim() && l.join(', ').toLowerCase() !== t.trim().toLowerCase()) avisar(`Quedó así: ${l.join(', ')}`);
                setSel(-1);
              }}
            />
          </Grupo>
          {!bien && (
            <div className="ojo">
              La carta v4.3 y el menú de noviembre dicen cosas distintas de este plato. Hasta que confirmes, el cliente no ve qué lleva.
              <br />
              <Boton tono="espresso" onClick={() => setBien(true)}>
                Sí, lleva esto
              </Boton>
            </div>
          )}

          <Frase d={d} ing={ing} poner={(f) => poner({ frase: f })} />
          {dudas.length > 0 && (
            <div className="ojo">
              {dudas.map((x) => (
                <p key={x}>{x}.</p>
              ))}
            </div>
          )}

          <Grupo
            t="Contiene"
            ayuda={
              faltaAlerg
                ? propuesta.length
                  ? 'Marcamos lo que parece llevar. Confírmalo con quien cocina: de esto depende la salud de alguien.'
                  : 'No reconocimos ninguno. Marca los que lleve.'
                : 'El cliente lo ve en el plato.'
            }
          >
            <Fichas
              valor={d.alerg ?? propuesta}
              opciones={ALERGENOS.map((a) => ({ v: a, t: a[0].toUpperCase() + a.slice(1) }))}
              poner={(a) => {
                const l = d.alerg ?? propuesta;
                poner({ alerg: l.includes(a) ? l.filter((x) => x !== a) : [...l, a] });
              }}
            />
            {faltaAlerg && (
              <Boton tono="suave" onClick={() => poner({ alerg: propuesta })}>
                Confirmar
              </Boton>
            )}
          </Grupo>

          <details className="mas-d">
            <summary>Para la cocina</summary>
            <Grupo t="Parte de la carta">
              <Fichas valor={d.category} opciones={CATEGORIAS.map((c) => ({ v: c.id, t: c.nombre }))} poner={(category) => poner({ category })} />
            </Grupo>
            <Campo t="Minutos en la plancha" ayuda="La cocina avisa cuando se cumplen. Vacío: no avisa.">
              <input
                className="entrada"
                inputMode="numeric"
                value={d.minutos ?? ''}
                onChange={(e) => poner({ minutos: Math.min(90, Number(e.target.value.replace(/\D/g, ''))) || undefined })}
              />
            </Campo>
            <Campo t="Cómo se hace" ayuda="Lo ve la cocina al tocar «Qué lleva».">
              <textarea
                className="entrada"
                lang="es-CO"
                spellCheck
                rows={4}
                value={d.receta ?? ''}
                onChange={(e) => poner({ receta: e.target.value || undefined })}
              />
            </Campo>
            {d.id && (
              <Interruptor on={d.active} poner={(active) => poner({ active })} sub="Si lo apagas, sale de la página y de la caja en las dos sedes">
                Está en la carta
              </Interruptor>
            )}
          </details>
          {p.id && (
            <Antes
              id={p.id}
              volver={(g) => {
                const x: Producto = { ...d, ing: undefined, frase: undefined, alerg: undefined, ...g };
                setD(x);
                setIng(ingredientesDe(x));
                setPx(Object.fromEntries(n.sedes.map((s) => [s.id, precioEn(x, s.id)])));
                setBien(!x.porConfirmar);
                toque.tap();
                avisar('Quedó como antes. Guarda para publicarlo');
              }}
            />
          )}
        </div>
      </div>
    </Hoja>
  );
}

/** Lo mismo que ve el cliente en su celular. */
function Vista({ d, ing, precio, bien }: { d: Producto; ing: string[]; precio: number; bien: boolean }) {
  return (
    <aside className="vista" aria-label="Así lo ve el cliente">
      <span className="vista-f">
        <Foto id={d.foto} />
      </span>
      <h2>{d.name && d.short ? nombreCompleto(d.short, d.category) : d.short || 'Sin nombre'}</h2>
      <b>{Number.isFinite(precio) ? dinero(precio) : 'Sin precio: no sale en la página'}</b>
      {d.frase && <p>{frase(d.frase)}</p>}
      {bien ? <p className="vista-i">{texto(ing)}</p> : <p className="vista-i">Pregúntanos qué lleva</p>}
      {!!d.alerg?.length && <small>Contiene {texto(d.alerg).toLowerCase()}</small>}
    </aside>
  );
}

function Ingrediente({
  x,
  primero,
  ultimo,
  cambia,
  quita,
  mueve,
}: {
  x: string;
  primero: boolean;
  ultimo: boolean;
  cambia: (t: string) => void;
  quita: () => void;
  mueve: (m: 1 | -1) => void;
}) {
  const [t, setT] = useState(x);
  const [duda, setDuda] = useState<Idea | null>(null);
  useEffect(() => {
    setT(x);
    setDuda(null);
  }, [x]);
  const l = ideas(x);
  return (
    <div className="ing-e">
      <input
        className="entrada"
        lang="es-CO"
        spellCheck
        value={t}
        aria-label={`Cambiar ${x}`}
        onChange={(e) => setT(e.target.value)}
        onBlur={() => t.trim() && t !== x && cambia(t)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') cambia(t);
        }}
      />
      {duda ? (
        <div className="ing-q">
          <p>¿Es verdad que es «{duda.por || duda.t}»? El cliente te lo puede reclamar.</p>
          <Boton tono="espresso" onClick={() => cambia(duda.t)}>
            Sí, es así
          </Boton>
          <Enlace onClick={() => setDuda(null)}>No</Enlace>
        </div>
      ) : (
        l.length > 0 && (
          <div className="ing-i">
            {l.map((i) => (
              <button
                type="button"
                key={i.t}
                onClick={() => {
                  toque.tap();
                  i.dato ? setDuda(i) : cambia(i.t);
                }}
              >
                {i.t}
                {i.dato && <small>Si es cierto</small>}
              </button>
            ))}
          </div>
        )
      )}
      <div className="ing-m">
        {!primero && <Enlace onClick={() => mueve(-1)}>Antes</Enlace>}
        {!ultimo && <Enlace onClick={() => mueve(1)}>Después</Enlace>}
        <Enlace onClick={quita}>Quitar</Enlace>
      </div>
    </div>
  );
}

function Agregar({ usados, pon }: { usados: string[]; pon: (t: string) => void }) {
  const [t, setT] = useState('');
  const l = completar(t.split(',').pop() ?? '', usados);
  const va = (x: string) => {
    if (!x.trim()) return;
    pon(x);
    setT('');
  };
  return (
    <>
      <div className="ing-a">
        <input
          className="entrada"
          lang="es-CO"
          spellCheck
          placeholder="Agregar ingrediente"
          aria-label="Agregar ingrediente"
          value={t}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') va(t);
          }}
        />
        <Boton tono="espresso" disabled={!t.trim()} onClick={() => va(t)}>
          Agregar
        </Boton>
      </div>
      {l.length > 0 && (
        <div className="ing-i">
          {l.map((x) => (
            <button type="button" key={x} onClick={() => va([...t.split(',').slice(0, -1), x].join(', '))}>
              {x}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Frase({ d, ing, poner }: { d: Producto; ing: string[]; poner: (f?: string) => void }) {
  const base = useMemo(() => presentar(ing, d.category), [ing, d.category]);
  const [extra, setExtra] = useState<string[]>([]);
  const [va, setVa] = useState(false);
  const pedidas = useRef(0);
  const l = [...extra, ...base].filter((x) => x !== d.frase).slice(0, 5),
    k = (d.frase ?? '').length;
  return (
    <Grupo t="Una frase que antoje" ayuda={`Se lee debajo del nombre. ${k ? `${k} de 90 letras` : 'Es opcional'}`}>
      <textarea
        className="entrada"
        lang="es-CO"
        spellCheck
        rows={2}
        maxLength={120}
        value={d.frase ?? ''}
        placeholder="Escribe una o toca una de abajo"
        aria-label="Frase del plato"
        onChange={(e) => poner(e.target.value || undefined)}
        onBlur={() => d.frase && poner(frase(d.frase))}
      />
      {ing.length > 1 && (
        <div className="ing-i largas">
          {l.map((x) => (
            <button
              type="button"
              key={x}
              onClick={() => {
                toque.tap();
                poner(x);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {ing.length > 1 && (
        <Boton
          tono="suave"
          disabled={va}
          onClick={async () => {
            setVa(true);
            const r = await masIdeas(d.short, ing, d.category, ++pedidas.current);
            setVa(false);
            if (r.length) setExtra(r);
            else avisar('Ahora no hay más ideas. Las de arriba sirven sin internet', 'ojo');
          }}
        >
          {va ? 'Pensando' : 'Más ideas'}
        </Boton>
      )}
    </Grupo>
  );
}

function Antes({ id, volver }: { id: string; volver: (g: Partial<Producto>) => void }) {
  const reg = useTabla('registro');
  const l = useMemo(
    () =>
      reg
        .filter((r) => r.tipo === 'carta' && r.antes?.includes(`"id":"${id}"`))
        .sort((a, b) => b.at - a.at)
        .slice(0, 8),
    [reg, id],
  );
  if (!l.length) return null;
  return (
    <details className="mas-d">
      <summary>Cómo estaba antes</summary>
      {l.map((r) => {
        let g: Producto;
        try {
          g = JSON.parse(r.antes!) as Producto;
        } catch {
          return null;
        }
        return (
          <div key={r.id} className="antes">
            <div>
              <b>
                {new Date(r.at).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}, {hora(r.at)}
              </b>
              <p>{g.ing ? texto(g.ing) : g.description}</p>
              {g.frase && <p>{g.frase}</p>}
            </div>
            <Boton tono="suave" onClick={() => volver(g)}>
              Volver a esto
            </Boton>
          </div>
        );
      })}
    </details>
  );
}
