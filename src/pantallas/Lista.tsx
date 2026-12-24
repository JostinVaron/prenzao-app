// Antes de abrir: la app revisa sola lo que puede fallar un viernes por la noche y dice qué falta, en orden.
import { daIgual } from '../nucleo/calma';
import { useEffect, useState } from 'react';
import { precioEn } from '../nucleo/carta';
import { Avisos, enAndroid, Guardia, type EstadoAvisos, type EstadoGuardia } from '../nucleo/cobros';
import { guardarSede, PRACTICA, useCarta, useNegocio, useSede, useTabla } from '../nucleo/datos';
import { dinero, plural } from '../nucleo/formato';
import { turnoAbierto } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Sede } from '../nucleo/tipos';
import { APK, SITIO } from '../nucleo/ambiente';
import { Reparto } from '../ui/reparto';
import { conMando } from '../ui/mando';
import { leerQR, qrValido } from '../nucleo/qr';
import { avisar, Boton, Campo, Enlace, Hoja, Interruptor, Renglon } from '../ui/kit';

interface Cosa {
  k: string;
  t: string;
  sub: string;
  ok: boolean;
  luego?: boolean;
}
let g: EstadoGuardia | null = null,
  b: EstadoAvisos | null = null,
  pag = '',
  nueva = '';
const mia = Number(__VERSION__.split('build.')[1] ?? 0);
const oyen = new Set<() => void>();
const mirar = async () => {
  if (PRACTICA) return;
  if (enAndroid && mia)
    void fetch(`${SITIO}/app/version.json`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((x: { v: string; n: number }) => {
        nueva = x.n > mia ? x.v : '';
        oyen.forEach((f) => f());
      })
      .catch(daIgual);
  if (enAndroid) {
    g = await Guardia.estado().catch(() => null);
    b = await Avisos.estado().catch(() => null);
  }
  const e = await motor()
    .then((m) => m.pagina())
    .catch(() => ({}) as { estado?: string });
  if (e.estado) pag = e.estado;
  oyen.forEach((f) => f());
};
export function useLista(): Cosa[] {
  const [, sube] = useState(0);
  const st = useSincro(),
    n = useNegocio(),
    sede = useSede(),
    carta = useCarta(),
    turnos = useTabla('turnos');
  useEffect(() => {
    const f = () => sube((x) => x + 1);
    oyen.add(f);
    void mirar();
    const v = () => {
      if (!document.hidden) void mirar();
    };
    document.addEventListener('visibilitychange', v);
    return () => {
      oyen.delete(f);
      document.removeEventListener('visibilitychange', v);
    };
  }, [st.conexion]);
  const abren = n.sedes.filter((s) => s.web !== false);
  const sinPrecio = carta.filter((p) => p.active && !precioEn(p, sede.id)),
    sinRev = carta.filter((p) => p.active && p.porConfirmar).length;
  const sinHora = abren.filter((s) => !s.abre || !s.cierra),
    sinLlave = abren.filter((s) => !s.llave?.valor);
  const nom = (l: Sede[]) => l.map((s) => s.nombre).join(' y ');
  return [
    ...(nueva
      ? [{ k: 'nueva', t: 'Hay una versión nueva', sub: 'Tócala, descárgala e instálala encima. No borra nada', ok: false, luego: true }]
      : []),
    {
      k: 'pagina',
      t: 'prenzao.com llega a esta app',
      sub:
        pag === 'mia'
          ? 'Conectada'
          : pag === 'libre'
            ? 'Falta el código de activación'
            : pag === 'ocupada'
              ? 'Está en una instalación anterior. Tráela con tu código'
              : 'Revisando. Necesita internet',
      ok: pag === 'mia' || !pag,
    },
    {
      k: 'hora',
      t: 'Horario de cada sede',
      sub: sinHora.length
        ? `Falta en ${nom(sinHora)}`
        : abren.map((s) => `${s.nombre} ${s.abre} a ${s.cierra}`).join(', ') || 'Ninguna sede recibe pedidos',
      ok: !sinHora.length && !!abren.length,
    },
    ...(enAndroid && g
      ? [
          {
            k: 'avisos',
            t: 'Permiso para avisar',
            sub: g.avisos ? 'Puede sonar y mostrar pedidos' : 'Sin esto no suena ningún pedido',
            ok: g.avisos,
          },
          {
            k: 'guardia',
            t: 'Suena con la app cerrada',
            sub: g.corriendo ? 'Está pendiente de los pedidos' : 'Cierra y abre la app para encenderlo',
            ok: g.corriendo,
          },
          {
            k: 'bateria',
            t: 'Que el celular no la duerma',
            sub: g.bateria ? 'La batería no la apaga' : 'Samsung apaga las apps para ahorrar',
            ok: g.bateria,
          },
        ]
      : []),
    {
      k: 'llave',
      t: 'Llave Bre-B para cobrar',
      sub: sinLlave.length ? `Falta en ${nom(sinLlave)}. Sin ella en la página solo se paga en efectivo` : 'La página ya la muestra',
      ok: !sinLlave.length,
    },
    {
      k: 'caja',
      t: 'Caja abierta',
      sub: turnoAbierto(turnos, sede.id) ? 'Abierta' : 'Se abre desde Caja, con la base',
      ok: !!turnoAbierto(turnos, sede.id),
    },
    { k: 'sonido', t: 'Probar el timbre', sub: 'Escúchalo desde donde vas a estar', ok: true, luego: true },
    ...(enAndroid && b
      ? [
          {
            k: 'banco',
            t: 'Los pagos por llave se confirman solos',
            sub:
              b.bancos.length && b.permiso
                ? `Lee los avisos de ${b.bancos.map((x) => x.app).join(' y ')}`
                : 'Se activa en el celular donde llega el aviso del banco',
            ok: !!b.bancos.length && b.permiso,
            luego: true,
          },
        ]
      : []),
    {
      k: 'domicilio',
      t: 'Domicilios',
      sub: abren
        .map((s) => `${s.nombre}: ${s.domicilio ? `sin costo hasta ${s.gratisMin ?? 10} min a pie, después ${dinero(s.domicilio)}` : 'sin costo'}`)
        .join('. '),
      ok: true,
      luego: true,
    },
    {
      k: 'precio',
      t: 'Precios',
      sub: sinPrecio.length
        ? `${plural(sinPrecio.length, 'producto', 'productos')} sin precio no se venden: ${sinPrecio
            .slice(0, 3)
            .map((p) => p.short)
            .join(', ')}`
        : 'Completos',
      ok: !sinPrecio.length,
      luego: true,
    },
    {
      k: 'rev',
      t: 'Ingredientes',
      sub: sinRev ? `${plural(sinRev, 'plato', 'platos')} por aprobar. La página no los muestra` : 'Aprobados',
      ok: !sinRev,
      luego: true,
    },
  ];
}
export const useFaltan = () => useLista().filter((x) => !x.ok && !x.luego).length;

export function Lista({ abierta, cerrar, negocio }: { abierta: boolean; cerrar: () => void; negocio: (e: React.MouseEvent) => void }) {
  const l = useLista();
  const [ver, setVer] = useState<string | null>(null);
  const tocar = (k: string, e: React.MouseEvent) => {
    if (k === 'nueva') window.open(APK, '_blank');
    else if (k === 'avisos') void Guardia.ajustesAvisos();
    else if (k === 'bateria') void Guardia.bateria();
    else if (k === 'sonido') {
      sonar('nuevo');
      toque.warn();
      if (enAndroid && g) void Guardia.probar();
    } else if (k === 'banco' || k === 'llave' || k === 'domicilio') setVer(k);
    else if (k === 'caja') avisar('Entra a Caja y toca Abrir caja');
    else if (k !== 'guardia') negocio(e);
  };
  const Fila = (x: Cosa) => (
    <button
      type="button"
      className="reng rev-r"
      key={x.k}
      onClick={(e) => {
        toque.tap();
        tocar(x.k, e);
      }}
    >
      <i className={`punto ${x.ok ? 'si' : x.luego ? '' : 'no'}`} />
      <span className="t">
        <b>{x.t}</b>
        <small>{x.sub}</small>
      </span>
    </button>
  );
  const faltan = l.filter((x) => !x.ok && !x.luego),
    luego = l.filter((x) => x.luego && (!x.ok || x.k === 'sonido' || x.k === 'domicilio')),
    bien = l.filter((x) => x.ok && x.k !== 'sonido' && x.k !== 'domicilio');
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Antes de abrir" tono="naranja">
      <Renglon t="Si algo falla" sub="Qué hacer sin internet, sin banco o con un pago raro" onClick={() => setVer('falla')} />
      {faltan.length > 0 && (
        <>
          <h2 className="sub">Falta para abrir</h2>
          {faltan.map(Fila)}
        </>
      )}
      {!faltan.length && (
        <p className="grande">
          <b>Todo listo para abrir.</b>
        </p>
      )}
      <h2 className="sub">Puede esperar</h2>
      {luego.map(Fila)}
      {bien.length > 0 && (
        <>
          <h2 className="sub">Ya está</h2>
          {bien.map(Fila)}
        </>
      )}
      <Banco
        abierta={ver === 'banco'}
        cerrar={() => {
          setVer(null);
          void mirar();
        }}
      />
      <Datos k={ver} cerrar={() => setVer(null)} />
      <SiFalla abierta={ver === 'falla'} cerrar={() => setVer(null)} />
    </Hoja>
  );
}

function Datos({ k, cerrar }: { k: string | null; cerrar: () => void }) {
  const n = useNegocio();
  const [v, setV] = useState<Record<string, { llave: string; nombre: string; s: Sede; qr?: string }>>({});
  useEffect(() => {
    if (k) setV(Object.fromEntries(n.sedes.map((s) => [s.id, { llave: s.llave?.valor ?? '', nombre: s.llave?.nombre ?? '', s, qr: s.llave?.qr }])));
  }, [k]);
  const pon = (id: string, x: object) => setV({ ...v, [id]: { ...v[id], ...x } });
  const guardar = async () => {
    if (!conMando()) return;
    for (const s of n.sedes) {
      const x = v[s.id];
      if (x)
        await guardarSede(
          s.id,
          k === 'llave'
            ? { llave: x.llave.trim() ? { ...s.llave, valor: x.llave.trim(), nombre: x.nombre.trim() || undefined, qr: x.qr } : undefined }
            : { domicilio: x.s.domicilio, gratisMin: x.s.gratisMin, maxMin: x.s.maxMin, lat: x.s.lat, lng: x.s.lng },
        );
    }
    toque.success();
    avisar('Guardado. Ya sale en prenzao.com');
    cerrar();
  };
  return (
    <Hoja
      abierta={k === 'llave' || k === 'domicilio'}
      cerrar={cerrar}
      titulo={k === 'llave' ? 'Llave Bre-B' : 'Domicilios'}
      sub={
        k === 'llave'
          ? 'Es la llave que das para que te transfieran. El cliente ve el nombre para saber que es la correcta.'
          : 'La página mide la distancia y le dice al cliente cuánto vale antes de pedir.'
      }
      pie={
        <Boton g onClick={() => void guardar()}>
          Guardar
        </Boton>
      }
    >
      {n.sedes.map(
        (s) =>
          v[s.id] && (
            <div key={s.id}>
              <h2 className="sub">{s.nombre}</h2>
              {k === 'llave' ? (
                <>
                  <Campo t="La llave">
                    <input
                      className="entrada"
                      autoComplete="off"
                      autoCapitalize="none"
                      value={v[s.id].llave}
                      onChange={(e) => pon(s.id, { llave: e.target.value })}
                    />
                  </Campo>
                  <Campo t="A nombre de quién está">
                    <input className="entrada" autoComplete="off" value={v[s.id].nombre} onChange={(e) => pon(s.id, { nombre: e.target.value })} />
                  </Campo>
                  {!!v[s.id].llave && !LLAVE.test(v[s.id].llave.trim()) && (
                    <div className="ojo">Revisa la llave. Puede ser tu celular, tu correo, tu cédula o una que empieza por @.</div>
                  )}
                  {!!v[s.id].llave && !v[s.id].nombre.trim() && (
                    <div className="ojo">Falta el nombre. Con él, el cliente sabe que le paga a la persona correcta.</div>
                  )}
                  <LeerQR qr={v[s.id].qr} poner={(qr) => pon(s.id, { qr })} />
                  {n.sedes.length > 1 && !!v[s.id].llave && n.sedes.some((x) => v[x.id]?.llave !== v[s.id].llave) && (
                    <Enlace
                      onClick={() =>
                        setV(
                          Object.fromEntries(
                            n.sedes.map((x) => [x.id, { ...v[x.id], llave: v[s.id].llave, nombre: v[s.id].nombre, qr: v[s.id].qr }]),
                          ),
                        )
                      }
                    >
                      Usar esta misma en todas las sedes
                    </Enlace>
                  )}
                </>
              ) : (
                <Reparto d={v[s.id].s} poner={(c) => pon(s.id, { s: { ...v[s.id].s, ...c } })} />
              )}
            </div>
          ),
      )}
    </Hoja>
  );
}

const LLAVE = /^(@[\w.-]{3,40}|\d{5,15}|[^@\s]+@[^@\s]+\.[a-z]{2,})$/i;
/** El QR que da el banco. Con él la página arma uno con el valor exacto de cada pedido. */
function LeerQR({ qr, poner }: { qr?: string; poner: (t?: string) => void }) {
  const [va, setVa] = useState(false);
  const leer = async (f?: File) => {
    if (!f) return;
    setVa(true);
    try {
      const jsQR = (await import('jsqr')).default,
        im = await createImageBitmap(f),
        c = document.createElement('canvas');
      let t: string | undefined;
      for (const lado of [900, 1600, 500]) {
        // un pantallazo grande o una foto movida se leen mejor a otro tamaño
        const k = Math.min(1, lado / Math.max(im.width, im.height));
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        const x = c.getContext('2d', { willReadFrequently: true })!;
        x.drawImage(im, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height);
        t = jsQR(d.data, d.width, d.height)?.data;
        if (t) break;
      }
      if (!t) avisar('No se ve ningún QR en esa imagen', 'ojo');
      else if (!qrValido(t)) avisar('Ese QR no es de recibir pagos, o es de un solo uso', 'ojo');
      else {
        poner(t.trim());
        toque.success();
      }
    } catch {
      avisar('No se pudo leer la imagen', 'ojo');
    }
    setVa(false);
  };
  const de = qr && leerQR(qr)?.find((x) => x[0] === '59')?.[1];
  return qr ? (
    <Renglon t="QR del banco" sub={`Leído${de ? `. Recibe ${de}` : ''}. La página le pone el valor de cada pedido`}>
      <Enlace onClick={() => poner(undefined)}>Quitar</Enlace>
    </Renglon>
  ) : (
    <label className="btn suave ancho">
      {va ? 'Leyendo' : 'Agregar el QR del banco, si lo tienes'}
      <input
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void leer(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );
}

/** Plan de contingencia, a la mano del que está atendiendo. */
const FALLA: [string, string[]][] = [
  [
    'Se fue el internet del trailer o del local',
    [
      'Prende los datos de otro celular y compártelos.',
      'La caja y la cocina siguen funcionando sin internet. Lo que vendas se guarda y sube después.',
      'La página deja de abrir pagos sola a los dos o tres minutos: nadie paga un pedido que ustedes no ven.',
    ],
  ],
  [
    'El cliente dice que pagó y no aparece',
    [
      'Toca «Revisar» en el aviso de arriba y busca ese valor exacto en la app del banco.',
      'Si está, toca «Sí, está en la cuenta». Si no, toca «No aparece» y al cliente le sale qué revisar.',
      'Nunca apruebes con un pantallazo.',
    ],
  ],
  [
    'El celular del banco se apagó o perdió la señal',
    [
      'Los pagos dejan de confirmarse solos. La página lo sabe y le dice al cliente que una persona lo revisa.',
      'Entra al banco desde otro celular y confirma a mano, uno por uno.',
    ],
  ],
  [
    'Entró plata y no se sabe de quién es',
    [
      'Sale una franja verde con el valor. Tócala y escoge el pedido.',
      'Si no es de nadie, márcala como «No es de un pedido» y revisa si toca devolverla.',
    ],
  ],
  [
    'No podemos hacer un pedido que ya pagaron',
    [
      'Ábrelo desde la franja verde y toca «No podemos hacerlo». Si ya lo habías visto: Caja, Menú, Pedidos de hoy, «Cancelar pedido».',
      'Escoge si devuelves en efectivo, por transferencia o más tarde. Queda pendiente arriba hasta que lo marques devuelto.',
    ],
  ],
  [
    'Hay demasiados pedidos',
    ['Pausa la página aquí abajo. Los que ya pagaron siguen su camino.', 'También puedes subirles los minutos: el cliente lo ve al instante.'],
  ],
  [
    'La página o la app no abren',
    [
      'Toma los pedidos en la caja o por WhatsApp, como siempre.',
      'Si es la app, ciérrala y ábrela. No la desinstales: ahí está lo que falta por subir.',
    ],
  ],
  [
    'Se perdió o se dañó un equipo',
    [
      'En Negocio, Ajustes, Equipos conectados, toca «Sacar» al lado de ese celular: apenas tenga internet se borra solo.',
      'Los demás siguen trabajando. En el celular nuevo, toca «Conectar con otro equipo» y escanea el código.',
    ],
  ],
];
function SiFalla({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const n = useNegocio();
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Si algo falla" tono="naranja">
      {n.sedes.map((s) => (
        <Interruptor
          key={s.id}
          on={s.web !== false}
          poner={(web) => {
            if (!conMando()) return;
            void guardarSede(s.id, { web });
            avisar(web ? `${s.nombre} recibe pedidos` : `${s.nombre} en pausa. La página ya no recibe`);
          }}
          sub={s.web !== false ? 'Recibe pedidos de la página' : 'En pausa'}
        >{`Página de ${s.nombre}`}</Interruptor>
      ))}
      <dl className="dudas">
        {FALLA.map(([t, l]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>
              <ol>
                {l.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
            </dd>
          </div>
        ))}
      </dl>
    </Hoja>
  );
}

// una app de mensajes no sirve de banco: cualquiera podría escribir «te enviaron $50.000»
const CHAT = /whatsapp|telegram|messag|mms|sms|\.gm$|mail|instagram|facebook|orca/i;
function Banco({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [e, setE] = useState<EstadoAvisos | null>(b);
  const ver = () =>
    void Avisos.estado()
      .then((x) => {
        b = x;
        setE(x);
      })
      .catch(daIgual);
  useEffect(() => {
    if (!abierta) return;
    ver();
    const t = setInterval(ver, 2000);
    return () => clearInterval(t);
  }, [abierta]);
  useEffect(() => {
    if (abierta && e?.permiso && !e.bancos.length && !e.aprende) void Avisos.aprender({ min: 10 });
  }, [abierta, e?.permiso, e?.bancos.length]);
  const apps = [...new Map((e?.vistos ?? []).filter((x) => !CHAT.test(x.pkg)).map((x) => [x.pkg, x])).values()];
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Pagos por llave" tono="naranja">
      <p className="apunte">
        Cuando el banco avise «recibiste $24.500», la app busca el pedido que vale eso y lo marca pagado. Si hay dos iguales, te pregunta. Solo mira
        la app de banco que escojas.
      </p>
      {!e?.permiso ? (
        <>
          <h2 className="sub">1. Dale permiso de leer avisos</h2>
          <p className="apunte">Se abre una lista: busca Prenzao y enciéndela.</p>
          <Boton g onClick={() => void Avisos.permiso()}>
            Abrir la lista
          </Boton>
          <h2 className="sub">Si sale apagada o dice «restringido»</h2>
          <p className="apunte">
            Android lo bloquea en apps que no vienen de la tienda. Abre los datos de la app, toca los tres puntos de arriba, luego Permitir ajustes
            restringidos, y vuelve aquí.
          </p>
          <Boton tono="suave" onClick={() => void Avisos.datosApp()}>
            Abrir los datos de la app
          </Boton>
        </>
      ) : e.bancos.length ? (
        <>
          {e.bancos.map((x) => (
            <Renglon key={x.pkg} t={x.app} sub="Sus avisos confirman pagos">
              <Enlace onClick={() => void Avisos.fijar({ pkg: x.pkg, on: false }).then(ver)}>Quitar</Enlace>
            </Renglon>
          ))}
          <p className="apunte">Para probar: toma un pedido de $1.000 por cobrar en transferencia y mándate $1.000 a la llave.</p>
        </>
      ) : (
        <>
          <h2 className="sub">2. Enséñale cuál es tu banco</h2>
          <p className="apunte">Pídele a alguien que te mande $1.000 a la llave. Cuando llegue el aviso, aparece aquí abajo.</p>
          {apps.map((x) => (
            <button
              type="button"
              className="reng"
              key={x.pkg}
              onClick={() => {
                toque.success();
                void Avisos.fijar({ pkg: x.pkg, on: true }).then(ver);
              }}
            >
              <span className="t">
                <b>{x.app}</b>
                <small>{x.texto}</small>
              </span>
            </button>
          ))}
          {!apps.length && <div className="ojo">Esperando el aviso. Deja esta pantalla abierta.</div>}
        </>
      )}
    </Hoja>
  );
}
