// La barra viva. Quieta es la cinta Prenzao; con un pedido andando, lo que importa va prensado entre los panes del logo
// y la barra se va llenando con la ola de la marca. Mira el estado real del pedido, no hace cuánto se pidió.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Seguimiento } from '../src/tipos';
import { memoria, plata, useSeguir, type Linea, type Menu } from './datos';
import { desfase, reloj, useTic } from './Pago';
import { GotaS, Logo, Pan, Prensado, vibra } from './piezas';

export interface Ultimo {
  id: string;
  at: number;
  sede: string;
  l: Linea[];
  cerrado?: string;
}
export const ultimo = () => {
  const u = memoria.leer<Ultimo | null>('pz.ultimo', null);
  return u && u.id && Date.now() - u.at < 24 * 3600_000 ? { ...u, l: u.l ?? [] } : null;
};
const RATO = 25 * 60_000; // lo que se queda un pedido ya entregado
/** Lo que ya no le sirve a nadie deja de salir. */
export const vigente = (s: Seguimiento | null, u: Ultimo | null) =>
  !!s &&
  !!u &&
  u.cerrado !== s.estado &&
  (['entregado'].includes(s.estado)
    ? Date.now() - (s.finAt ?? s.at) < RATO
    : s.estado === 'cancelado'
      ? s.devol?.estado === 'pendiente' || Date.now() - (s.finAt ?? s.at) < RATO * 3
      : s.estado === 'vencido'
        ? Date.now() - s.at < 3 * 3600_000
        : true);

/** Cuánto va del pedido, de 0 a 1, y los minutos que faltan. Lo usan la barra y la página del pedido. */
export function avanceDe(p: Seguimiento) {
  const ya = Date.now() + desfase(p),
    pasa = p.desde && p.min ? (ya - p.desde) / (p.min * 60000) : 0;
  const v = {
    porpagar: 0.06,
    vencido: 0,
    nuevo: 0.14,
    preparando: 0.2 + 0.56 * Math.min(1, Math.max(0, pasa)),
    listo: p.canal === 'domicilio' ? 0.8 : 1,
    enviado: 0.9,
    entregado: 1,
    cancelado: 0,
  }[p.estado];
  return { v, quedan: p.min && p.desde ? Math.ceil(p.min - (ya - p.desde) / 60000) : 0 };
}
/** La moto no hace falta: el pan va montado en la ola. */
export const EnOla = ({ c = '' }: { c?: string }) => (
  <span class={`en-ola ${c}`} aria-hidden="true">
    <span class="ola-t" />
    <span class="monta">
      <Pan />
      <i />
      <Pan aba />
    </span>
  </span>
);
const Mordido = () => (
  <span class="mordido" aria-hidden="true">
    <Pan />
    <i />
    <Pan aba />
  </span>
);

export function Barra({
  m,
  n,
  total,
  ir,
  repetir,
  en,
}: {
  m: Menu;
  n: number;
  total: number;
  ir: (r: string) => void;
  repetir: (l: Linea[]) => void;
  en: string;
}) {
  const [u, setU] = useState<Ultimo | null>(null);
  useEffect(() => {
    setU(ultimo());
  }, [en]);
  const { s: p, no } = useSeguir(u && !no0(u) ? u.id : null);
  useEffect(() => {
    if (no && u) {
      memoria.poner('pz.ultimo', null);
      setU(null);
    }
  }, [no]); // ya no existe: no se vuelve a preguntar
  useTic(p ? 1000 : 60000);
  if (en.startsWith('/seguir') || en.startsWith('/recibo')) return null;
  if (p && u && !no && vigente(p, u)) {
    const { v, quedan } = avanceDe(p),
      caja = p.pago === 'efectivo' && !p.pagado;
    const E: Record<string, [string, string, string, ComponentChildren]> = {
      porpagar: p.aviso
        ? [
            'e',
            'Buscando tu pago',
            'Te avisamos apenas llegue',
            <Prensado>
              <GotaS c="late" />
            </Prensado>,
          ]
        : p.cocina
          ? [
              'e',
              `Falta tu pago: ${plata(p.total)}`,
              'Toca para pagar',
              <Prensado quieto>{p.vence ? reloj(p.vence - Date.now() - desfase(p)) : '$'}</Prensado>,
            ]
          : [
              'e',
              'Avisando a la cocina',
              'En un momento te abrimos el pago',
              <Prensado>
                <GotaS c="late" />
              </Prensado>,
            ],
      vencido: ['x', 'Se venció el tiempo para pagar', 'Si ya enviaste la plata, entra y avísanos', <Prensado quieto>0:00</Prensado>],
      nuevo: [
        'e',
        caja ? (p.canal === 'aqui' ? 'Paga en la caja' : 'Confirmando') : 'Pago recibido',
        caja
          ? p.canal === 'aqui'
            ? `Di tu número. Son ${plata(p.total)}`
            : 'Ya nos llegó tu pedido'
          : p.para && p.para > Date.now()
            ? 'Lo preparamos cuando abramos'
            : 'Ya entra a la cocina',
        <Prensado>{`W${p.numero}`}</Prensado>,
      ],
      preparando: [
        'e',
        'En la plancha',
        quedan > 1 ? `Sale en unos ${quedan} minutos` : 'Ya casi sale',
        <Prensado>{quedan > 1 ? `${quedan}` : <GotaS c="late" />}</Prensado>,
      ],
      listo: [
        'v',
        '¡Ya está listo!',
        p.canal === 'domicilio' ? 'Ya sale para tu casa' : p.punto && p.punto !== 4 ? 'Te lo llevamos' : 'Recógelo con tu número',
        <Prensado>{`W${p.numero}`}</Prensado>,
      ],
      enviado: ['v', 'Va en camino', 'Ten el celular cerca', <EnOla />],
      entregado: ['v', '¡Buen provecho!', 'Pide lo mismo en un toque', <Mordido />],
      cancelado: [
        'x',
        'No pudimos hacer tu pedido',
        p.devol
          ? p.devol.estado === 'hecha'
            ? `Te devolvimos ${plata(p.devol.monto)}`
            : `Te devolvemos ${plata(p.devol.monto)} hoy mismo`
          : (p.motivo ?? ''),
        <Prensado quieto>{`W${p.numero}`}</Prensado>,
      ],
    };
    const [c, t, d, arte] = E[p.estado],
      fin = ['entregado', 'cancelado', 'vencido'].includes(p.estado);
    const quitar = () => {
      const x = { ...u, cerrado: p.estado };
      memoria.poner('pz.ultimo', x);
      setU(x);
      vibra(8);
    };
    return (
      <aside class={`viva v-${c}`} aria-live="polite">
        <span class="v-ll" style={{ transform: `translate3d(${(v - 1) * 100}%,0,0)` }} />
        <button type="button" class="v-b" onClick={() => ir(`/seguir/${u.id}`)}>
          {arte}
          <span class="v-t">
            <b>{t}</b>
            <small>{d}</small>
          </span>
        </button>
        {fin && (
          <button type="button" class="v-x" aria-label="Quitar este aviso" onClick={quitar}>
            ×
          </button>
        )}
      </aside>
    );
  }
  if (en.startsWith('/pedido') || en === '/carta' || /^\/[1-6]/.test(en)) return null;
  if (n > 0)
    return (
      <aside class="viva v-d">
        <button type="button" class="v-b" onClick={() => ir('/pedido')}>
          <Prensado quieto>{`${n}`}</Prensado>
          <span class="v-t">
            <b>Tu pedido te está esperando</b>
            <small>{plata(total)}. Toca para seguir</small>
          </span>
        </button>
      </aside>
    );
  if (en !== '/') return null;
  const x = !u || no0(u) ? memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null) : null,
    de = x?.l?.map((l) => m.platos.find((y) => y.id === l.id)?.corto).filter(Boolean) ?? [];
  if (x && de.length && de.length === x.l.length)
    return (
      <aside class="viva v-d">
        <button type="button" class="v-b" onClick={() => repetir(x.l)}>
          <Mordido />
          <span class="v-t">
            <b>¿Lo mismo de la otra vez?</b>
            <small>{de.join(', ')}</small>
          </span>
        </button>
      </aside>
    );
  return null;
}
/** La cinta Prenzao del manual: logo, gota y frase entre rieles de ola. */
export function Cinta({ l }: { l: string[] }) {
  const una = ['Bien prenzao', ...l, 'Sazón al momento', ...l];
  const tira = (k: number) => (
    <span class="ci-t" key={k} aria-hidden={k > 0}>
      {una.map((t, j) => (
        <span key={j}>
          <Logo c="ci-l" />
          {t.toUpperCase()}
          <GotaS c="ci-g" />
        </span>
      ))}
    </span>
  );
  return (
    <aside class="cinta" aria-label={una.slice(0, 2).join('. ')}>
      <div class="ci-r">{[0, 1, 2].map(tira)}</div>
    </aside>
  );
}
const no0 = (u: Ultimo) => u.cerrado === 'entregado' || u.cerrado === 'cancelado' || u.cerrado === 'vencido';
