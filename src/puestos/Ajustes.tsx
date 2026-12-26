// Lo que se configura una vez: este equipo, los demás equipos, las sedes y los respaldos.
import { useEffect, useState } from 'react';
import {
  ajustar,
  anotar,
  guardar,
  mutar,
  guardarNegocio,
  guardarSede,
  PRACTICA,
  useAjustes,
  useNegocio,
  usePersonas,
  useTabla,
} from '../nucleo/datos';
import { dinero, hace, horaCorta, plural } from '../nucleo/formato';
import { useAhora } from '../nucleo/hooks';
import { compartir } from '../nucleo/plataforma';
import { exportarGastos, exportarRespaldo, exportarVentas, importarRespaldo } from '../nucleo/respaldo';
import { sonar, type Sonido } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Equipo, Persona, Sede } from '../nucleo/tipos';
import { Letra } from '../ui/dinero';
import { pedirPermiso } from '../acceso/Autorizar';
import { cerrarSesion } from '../acceso/sesion';
import { Efectivo, Reparto } from '../ui/reparto';
import { empezar, hechas } from '../ayuda/lecciones';
import { LECCIONES, type Leccion } from '../ayuda/textos';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fichas, Fila, Grupo, Hoja, Interruptor, Renglon, Vacio } from '../ui/kit';
import { hayHuella, COMO, ponerHuella, quitarHuella, tieneHuella } from '../acceso/huella';

const AVISOS: { v: Sonido; t: string }[] = [
  { v: 'nuevo', t: 'Pedido nuevo' },
  { v: 'listo', t: 'Pedido listo' },
  { v: 'domicilio', t: 'Domicilio' },
  { v: 'cobrado', t: 'Cobrado' },
  { v: 'pendiente', t: 'Demorado' },
  { v: 'no', t: 'No se puede' },
];

export function EsteEquipo() {
  const a = useAjustes();
  const n = useNegocio();
  return (
    <div className="angosto">
      <Campo t="Cómo se llama">
        <input
          className="entrada"
          defaultValue={a.deviceName}
          onBlur={(e) => e.target.value.trim() && void ajustar({ deviceName: e.target.value.trim() })}
        />
      </Campo>
      <Grupo t="Dónde está">
        <Fichas valor={a.sede} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre }))} poner={(sede) => void ajustar({ sede })} />
      </Grupo>
      <Grupo t="Tamaño de la letra">
        <Letra />
      </Grupo>
      <Interruptor on={!!a.liviano} poner={(liviano) => void ajustar({ liviano })} sub="Quita las animaciones. Úsalo si el equipo se siente lento">
        ¿Modo liviano?
      </Interruptor>
      <Interruptor on={a.soundOn} poner={(soundOn) => void ajustar({ soundOn })} sub="Solo suena cuando hay algo que hacer">
        ¿Avisar con sonido?
      </Interruptor>
      {a.soundOn && (
        <>
          <Interruptor on={a.fuerte} poner={(fuerte) => void ajustar({ fuerte })} sub="Para oírlo con la plancha prendida">
            ¿Timbre fuerte?
          </Interruptor>
          <Grupo t="Oír cada aviso">
            <Fichas<Sonido> opciones={AVISOS} poner={sonar} />
          </Grupo>
        </>
      )}
    </div>
  );
}

function Huellita({ yo }: { yo: Persona }) {
  const [hay, setHay] = useState(false);
  useAjustes();
  useEffect(() => {
    void hayHuella().then(setHay);
  }, []);
  if (!hay) return <p className="apunte">Este equipo no tiene huella ni reconocimiento facial activado.</p>;
  const on = tieneHuella(yo);
  return (
    <Interruptor
      on={on}
      poner={async (v) => {
        if (!v) return void quitarHuella(yo);
        if (await ponerHuella(yo)) avisar('Listo. La próxima vez entras así');
        else avisar('No se activó', 'ojo');
      }}
      sub="Úsalo solo en tu propio celular: cualquier huella guardada en este equipo entraría como tú"
    >
      Entrar con {COMO}
    </Interruptor>
  );
}

export function Seguridad() {
  const a = useAjustes();
  const yo = usePersonas().find((x) => x.id === a.personId);
  return (
    <div className="angosto">
      <Grupo t="Pedir PIN si nadie toca este equipo en" ayuda="La cocina no se bloquea mientras está en uso: pide el PIN al salir de ella.">
        <Fichas
          valor={String(a.bloqueoMin)}
          opciones={[
            { v: '5', t: '5 min' },
            { v: '10', t: '10 min' },
            { v: '30', t: '30 min' },
            { v: '0', t: 'Nunca' },
          ]}
          poner={(v) => {
            void ajustar({ bloqueoMin: Number(v) });
            void anotar('seguridad', `Bloqueo en ${v === '0' ? 'nunca' : `${v} min`}`);
          }}
        />
      </Grupo>
      {yo && !PRACTICA && <Huellita yo={yo} />}
      {yo && !PRACTICA && (
        <Renglon
          t="Cambiar mi PIN"
          sub="También te da un código de recuperación nuevo"
          onClick={async () => {
            await guardar('people', { ...yo, pinHash: undefined, recHash: undefined });
            cerrarSesion();
          }}
        />
      )}
      <p className="apunte" style={{ marginTop: '1.5rem' }}>
        Lo que viaja entre equipos va cifrado. En Android la llave del negocio queda cerrada en el chip del teléfono. Los pedidos guardados dependen
        del bloqueo de pantalla: déjalo activado.
      </p>
    </div>
  );
}

export function Equipos() {
  const a = useAjustes();
  const n = useNegocio();
  const st = useSincro();
  const ahora = useAhora();
  const equipos = useTabla('devices');
  const [ver, setVer] = useState<'' | 'qr' | 'rutas' | 'sacar'>('');
  const cerrar = () => setVer('');
  const [fuera, setFuera] = useState<Equipo | null>(null);
  const [srv, setSrv] = useState<Awaited<ReturnType<Awaited<ReturnType<typeof motor>>['equipos']>>>(null);
  const traer = () =>
    void motor()
      .then((m) => m.equipos())
      .then(setSrv);
  useEffect(() => {
    if (!PRACTICA && ver === '') traer();
  }, [ver, st.conexion, fuera]);
  const nivelDe = (id: string) => srv?.l.find((x) => x.id === id)?.nivel,
    mando = srv?.nivel === 2;
  if (PRACTICA) return <Vacio t="Estás en práctica">Aquí los equipos no se conectan.</Vacio>;
  return (
    <>
      {st.relojMalo && (
        <div className="ojo">La hora de este equipo no coincide con la de los otros. Ponla en automático en los ajustes de Android.</div>
      )}
      {equipos
        .filter((d) => !d.deleted && ahora - d.lastSeen < 30 * 86400000)
        .sort((x, y) => y.lastSeen - x.lastSeen)
        .map((d) => (
          <Renglon
            key={d.id}
            t={`${d.name}${d.id === a.deviceId ? ' (este)' : ''}`}
            sub={`${n.sedes.find((s) => s.id === d.sede)?.nombre ?? 'Sin sede'}, visto hace ${hace(d.lastSeen, ahora).replace('ahora', 'un momento')}${nivelDe(d.id) === 2 ? '. Manda: cambia la carta y los equipos' : nivelDe(d.id) === 1 ? '. Vende y cocina' : srv ? '. Tiene que escanear un código nuevo' : ''}`}
          >
            {d.id !== a.deviceId && mando && (
              <>
                {!!nivelDe(d.id) && (
                  <Boton
                    tono="suave"
                    onClick={async () => {
                      const sube = nivelDe(d.id) !== 2;
                      if (
                        !(await pedirPermiso(
                          sube ? `Dejar que ${d.name} cambie precios, la carta y los equipos` : `Que ${d.name} ya no cambie la carta ni los equipos`,
                          true,
                        ))
                      )
                        return;
                      if (await (await motor()).mando(d.id, sube)) {
                        void anotar('seguridad', `${d.name} ${sube ? 'ahora manda' : 'ya no manda'}`);
                        traer();
                      } else avisar('No se pudo. Tiene que quedar un equipo del dueño', 'ojo');
                    }}
                  >
                    {nivelDe(d.id) === 2 ? 'Quitar mando' : 'Dar mando'}
                  </Boton>
                )}
                <Boton tono="suave" onClick={() => setFuera(d)}>
                  Sacar
                </Boton>
              </>
            )}
          </Renglon>
        ))}
      {srv && !mando && <p className="apunte">Este equipo vende y cocina. Para meter o sacar equipos usa uno del dueño.</p>}
      <div className="acc3">
        {mando && (
          <Boton tono="naranja" onClick={() => setVer('qr')}>
            Conectar otro
          </Boton>
        )}
        <Boton tono="suave" onClick={() => setVer('rutas')}>
          {st.conexion === 'enVivo' ? 'Conectado en vivo' : st.conexion === 'respaldo' ? 'Conexión lenta' : 'Sin conexión'}
        </Boton>
      </div>
      {(mando || !srv) && (
        <p style={{ marginTop: '1.5rem' }}>
          <Enlace onClick={() => setVer('sacar')}>Empezar de cero con una llave nueva</Enlace>
        </p>
      )}
      <Hoja
        abierta={!!fuera}
        cerrar={() => setFuera(null)}
        titulo={`Sacar ${fuera?.name ?? ''}`}
        pie={
          <Boton
            g
            onClick={async () => {
              const d = fuera!;
              if (!(await pedirPermiso(`Sacar el equipo ${d.name}`, true))) return;
              if (!(await (await motor()).sacar(d.id))) return avisar('No hay conexión. Intenta otra vez', 'ojo');
              await mutar('devices', d.id, (c) => c && { ...c, deleted: 1 as const });
              void anotar('seguridad', `Sacó el equipo ${d.name}`);
              setFuera(null);
              avisar(`${d.name} quedó por fuera`);
            }}
          >
            Sacarlo
          </Boton>
        }
      >
        <p>
          Apenas tenga internet, ese equipo <b>borra todo lo que tiene</b> y queda por fuera. Los demás siguen trabajando igual.
        </p>
        <p style={{ marginTop: '1rem' }}>Si tenía ventas sin enviar, se pierden.</p>
        <p className="apunte" style={{ marginTop: '1rem' }}>
          Aunque alguien haya copiado el código, no puede volver a entrar: cada equipo tiene su propia credencial.
        </p>
      </Hoja>
      <Conectar abierta={ver === 'qr'} cerrar={cerrar} />
      <Rutas abierta={ver === 'rutas'} cerrar={cerrar} />
      <Hoja
        abierta={ver === 'sacar'}
        cerrar={cerrar}
        titulo="Cambiar la llave"
        pie={
          <Boton
            g
            onClick={async () => {
              if (!(await pedirPermiso('Cambiar la llave del negocio', true))) return;
              try {
                await (await motor()).cambiarLlave();
                avisar('Llave nueva lista');
                setVer('qr');
              } catch (e) {
                avisar((e as Error).message, 'ojo');
              }
            }}
          >
            Cambiar la llave
          </Boton>
        }
      >
        <p>Solo hace falta si alguien abrió un celular de ustedes y sacó sus archivos. Para un celular perdido basta con «Sacar».</p>
        <p style={{ marginTop: '1rem' }}>
          <b>Los demás equipos también se desconectan.</b> Conéctalos otra vez con el código nuevo.
        </p>
      </Hoja>
    </>
  );
}

export function Sedes() {
  const n = useNegocio();
  const [s, setS] = useState<Sede | null>(null);
  return (
    <>
      {n.sedes.map((x) => (
        <Renglon
          key={x.id}
          t={x.nombre}
          sub={`${x.meta ? `Meta ${dinero(x.meta)}` : 'Sin meta'}. Base ${dinero(x.base)}. Domicilio ${x.domicilio ? dinero(x.domicilio) : 'sin costo'}`}
          onClick={() => setS(x)}
        />
      ))}
      <EditarSede s={s} cerrar={() => setS(null)} />
    </>
  );
}

export function Tiempos() {
  const n = useNegocio();
  const min = (l: string[]) => l.map((v) => ({ v, t: `${v} min` }));
  return (
    <div className="angosto">
      <Grupo t="Un pedido debe salir en">
        <Fichas
          valor={String(n.prepTargetMin)}
          opciones={min(['6', '8', '10', '12', '15'])}
          poner={(v) => void guardarNegocio({ prepTargetMin: Number(v) })}
        />
      </Grupo>
      <Interruptor
        on={n.pagaPrimero !== false}
        poner={(pagaPrimero) => void guardarNegocio({ pagaPrimero })}
        sub="El pedido entra a la cocina cuando está pago. Apagado, se puede cocinar y cobrar después."
      >
        Primero se paga, después se cocina
      </Interruptor>
      <Grupo t="Recordar un cobro a los">
        <Fichas
          valor={String(n.reminderMinutes)}
          opciones={min(['3', '5', '10', '15'])}
          poner={(v) => void guardarNegocio({ reminderMinutes: Number(v) })}
        />
      </Grupo>
      <Grupo t="El día termina a las" ayuda="Lo que vendan después de medianoche cuenta para el día anterior.">
        <Fichas
          valor={String(n.dayCutoffHour)}
          opciones={['0', '2', '4', '6'].map((v) => ({ v, t: horaCorta(Number(v)) }))}
          poner={(v) => void guardarNegocio({ dayCutoffHour: Number(v) })}
        />
      </Grupo>
    </div>
  );
}

export function Cuentas() {
  const n = useNegocio();
  const [c, setC] = useState('');
  const quitar = (x: string) => {
    const antes = n.transferAccounts;
    void guardarNegocio({ transferAccounts: antes.filter((y) => y !== x) });
    avisar(`${x} ya no aparece`, 'ok', { t: 'Deshacer', fn: () => void guardarNegocio({ transferAccounts: antes }) });
  };
  return (
    <div className="angosto">
      {n.transferAccounts.map((x) => (
        <Renglon key={x} t={x}>
          <Enlace onClick={() => quitar(x)}>Quitar</Enlace>
        </Renglon>
      ))}
      <div style={{ height: '1.5rem' }} />
      <Campo t="Agregar otra">
        <input className="entrada" value={c} onChange={(e) => setC(e.target.value)} />
      </Campo>
      <Boton
        tono="naranja"
        disabled={!c.trim() || n.transferAccounts.includes(c.trim())}
        onClick={() => {
          void guardarNegocio({ transferAccounts: [...n.transferAccounts, c.trim()] });
          setC('');
        }}
      >
        Agregar
      </Boton>
    </div>
  );
}

export function Datos() {
  return (
    <div className="angosto">
      <Renglon t="Guardar un respaldo" sub="Una copia de todo, por si se pierden los equipos" onClick={() => void exportarRespaldo()} />
      {!PRACTICA && (
        <label className="reng" style={{ cursor: 'pointer' }}>
          <span className="t">
            <span className="pr">Recuperar un respaldo</span>
            <small>Suma lo que falte, sin borrar lo nuevo</small>
          </span>
          <input
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f)
                try {
                  await importarRespaldo(f);
                } catch (x) {
                  avisar(x instanceof SyntaxError ? 'Ese archivo no es un respaldo de Prenzao' : (x as Error).message, 'ojo');
                }
            }}
          />
        </label>
      )}
      <Renglon t="Ventas para Excel" onClick={() => void exportarVentas()} />
      <Renglon t="Gastos para Excel" onClick={() => void exportarGastos()} />
      <h2 className="sub">Aprender</h2>
      {(Object.keys(LECCIONES) as Leccion[]).map((k) => (
        <Renglon
          key={k}
          t={LECCIONES[k].nombre}
          sub={hechas().includes(k) ? 'Ya la hiciste en este equipo' : LECCIONES[k].que}
          onClick={() => empezar(k)}
        />
      ))}
      {import.meta.env.VITE_DEMO !== '1' && (
        <Renglon
          t={PRACTICA ? 'Salir de la práctica' : 'Practicar'}
          sub={PRACTICA ? 'Vuelve a los datos de verdad' : 'Para aprender sin tocar la plata de verdad'}
          onClick={() => {
            localStorage.setItem('pz.practica', PRACTICA ? '0' : '1');
            location.replace(location.pathname);
          }}
        />
      )}
    </div>
  );
}

export function EditarSede({ s, cerrar }: { s: Sede | null; cerrar: () => void }) {
  const [d, setD] = useState<Sede | null>(s);
  useEffect(() => {
    if (s) setD(s);
  }, [s]);
  if (!d) return null;
  const poner = (c: Partial<Sede>) => setD({ ...d, ...c });
  return (
    <Hoja
      abierta={!!s}
      cerrar={cerrar}
      titulo={d.nombre}
      pie={
        <Boton
          g
          onClick={async () => {
            await guardarSede(d.id, { ...d, whatsapp: d.whatsapp?.replace(/\D/g, '') });
            avisar('Sede guardada');
            cerrar();
          }}
        >
          Guardar
        </Boton>
      }
    >
      <Campo t="WhatsApp de esta sede" ayuda="El cliente puede escribir a este número.">
        <input className="entrada" inputMode="tel" value={d.whatsapp ?? ''} onChange={(e) => poner({ whatsapp: e.target.value })} />
      </Campo>
      <Campo t="Dirección" ayuda="Sale en el mensaje al cliente que recoge.">
        <input className="entrada" value={d.direccion ?? ''} onChange={(e) => poner({ direccion: e.target.value })} />
      </Campo>
      <div className="pareja">
        <Campo t="Abre">
          <input className="entrada" type="time" value={d.abre ?? ''} onChange={(e) => poner({ abre: e.target.value || undefined })} />
        </Campo>
        <Campo t="Cierra">
          <input className="entrada" type="time" value={d.cierra ?? ''} onChange={(e) => poner({ cierra: e.target.value || undefined })} />
        </Campo>
      </div>
      <h2 className="sub">Domicilios</h2>
      <Reparto d={d} poner={poner} />
      <Campo t="Domicilio desde" ayuda="Pedido mínimo para llevarlo. En cero, sin mínimo.">
        <CampoPlata v={d.minimo ?? 0} poner={(v) => poner({ minimo: v || undefined })} />
      </Campo>
      <h2 className="sub">Pagos en la página</h2>
      <Efectivo d={d} poner={poner} />
      <Campo t="Llave Bre-B" ayuda="El cliente solo la ve cuando ya hizo un pedido.">
        <input
          className="entrada"
          autoComplete="off"
          value={d.llave?.valor ?? ''}
          onChange={(e) => poner({ llave: { ...d.llave, valor: e.target.value.trim() } })}
        />
      </Campo>
      {d.llave?.valor && (
        <Campo t="¿A nombre de quién?" ayuda="El cliente lo compara antes de enviar la plata.">
          <input className="entrada" value={d.llave.nombre ?? ''} onChange={(e) => poner({ llave: { ...d.llave!, nombre: e.target.value } })} />
        </Campo>
      )}
      <Campo t="Meta de venta al día" ayuda="En cero no se muestra.">
        <CampoPlata v={d.meta} poner={(meta) => poner({ meta })} />
      </Campo>
      <Campo t="Base de la caja">
        <CampoPlata v={d.base} poner={(base) => poner({ base })} />
      </Campo>
    </Hoja>
  );
}

function Conectar({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [de, setDe] = useState<'' | 'equipo' | 'dueno'>('');
  const [codigo, setCodigo] = useState('');
  const [img, setImg] = useState('');
  const [vence, setVence] = useState(0);
  const ahora = useAhora();
  useEffect(() => {
    if (!abierta) {
      setDe('');
      setCodigo('');
      setImg('');
    }
  }, [abierta]);
  const pedir = async (q: 'equipo' | 'dueno') => {
    if (q === 'dueno' && !(await pedirPermiso('Conectar un celular que manda: cambia precios, la carta y los equipos', true))) return;
    setDe(q);
    setImg('');
    const c = await (await motor()).codigo(q === 'dueno');
    if (!c) {
      setDe('');
      return avisar('No se pudo. Necesitas internet y un equipo del dueño', 'ojo');
    }
    setCodigo(c);
    setVence(Date.now() + 10 * 60_000);
    const QR = (await import('qrcode')).default;
    setImg(await QR.toDataURL(c, { margin: 2, width: 560, color: { dark: '#241b13', light: '#fbeed1' } }));
    void anotar('seguridad', q === 'dueno' ? 'Mostró un código para un equipo del dueño' : 'Mostró un código para un equipo');
  };
  const quedan = Math.max(0, Math.ceil((vence - ahora) / 60_000));
  return (
    <Hoja
      abierta={abierta}
      cerrar={cerrar}
      titulo="Conectar otro equipo"
      sub={de ? 'En el otro equipo abre Prenzao, toca «Conectar con otro equipo» y escanea.' : undefined}
    >
      {!de ? (
        <>
          <h2 className="sub">¿Para quién es?</h2>
          <Renglon
            t="Para el equipo"
            sub="Vende, cocina y lleva. Puede decir qué se acabó, pero no cambia precios ni la carta"
            onClick={() => void pedir('equipo')}
          />
          <Renglon t="Para un dueño" sub="Además cambia precios, la carta, la página y los equipos" onClick={() => void pedir('dueno')} />
        </>
      ) : (
        <>
          <div className="qr">
            {img && quedan ? <img src={img} alt="Código para conectar" /> : img ? 'Este código ya venció' : 'Preparando el código'}
          </div>
          <p className="apunte">
            {quedan
              ? `Sirve una sola vez y vence en ${plural(quedan, 'minuto', 'minutos')}. Si alguien le toma una foto, después no le sirve.`
              : 'Pide otro para seguir.'}
          </p>
          <div className="acc3">
            {quedan > 0 && (
              <Boton tono="suave" onClick={() => void compartir(codigo)}>
                Enviar el código escrito
              </Boton>
            )}
            <Boton tono="suave" onClick={() => void pedir(de)}>
              Otro código
            </Boton>
          </div>
        </>
      )}
    </Hoja>
  );
}

function Rutas({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const st = useSincro();
  const QUE = { enVivo: 'En vivo', respaldo: 'Lenta: esta red no deja la conexión directa', sin: 'Sin conexión' };
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Conexión" sub="Los equipos hablan por el servidor de Prenzao. Todo viaja cifrado.">
      <Fila a="Estado" b={QUE[st.conexion]} />
      {st.demora != null && <Fila a="Un cambio tarda" b={`${(st.demora / 1000).toFixed(2).replace('.', ',')} s`} />}
      <Fila a="Por enviar" b={st.pendientes} />
      <div className="acc3">
        <Boton
          tono="suave"
          onClick={async () => {
            await (await motor()).republicar();
            avisar('Enviando todo otra vez');
          }}
        >
          Volver a enviar todo
        </Boton>
      </div>
    </Hoja>
  );
}
