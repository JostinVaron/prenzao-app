// La barra viva: dice en una frase qué sigue. Mira el estado real del pedido, no hace cuánto se pidió.
import { useEffect, useState } from 'preact/hooks';
import type { Seguimiento } from '../src/tipos';
import { h12, memoria, plata, useSeguir, type Linea, type Menu, type Sede } from './datos';
import { desfase, Gota, reloj, useTic } from './Pago';
import { Pan, vibra } from './piezas';

export interface Ultimo { id: string; at: number; sede: string; l: Linea[]; cerrado?: string }
export const ultimo = () => { const u = memoria.leer<Ultimo | null>('pz.ultimo', null); return u && u.id && Date.now() - u.at < 24 * 3600_000 ? { ...u, l: u.l ?? [] } : null; };
const RATO = 25 * 60_000; // lo que se queda un pedido ya entregado
/** Lo que ya no le sirve a nadie deja de salir. */
export const vigente = (s: Seguimiento | null, u: Ultimo | null) => !!s && !!u && u.cerrado !== s.estado && (['entregado'].includes(s.estado) ? Date.now() - (s.finAt ?? s.at) < RATO : s.estado === 'cancelado' ? s.devol?.estado === 'pendiente' || Date.now() - (s.finAt ?? s.at) < RATO * 3 : s.estado === 'vencido' ? Date.now() - s.at < 3 * 3600_000 : true);

const Prensita = () => <span class="b-pre" aria-hidden="true"><Pan /><i /><Pan aba /></span>;
const Ruta = () => <svg class="b-ruta" viewBox="0 0 90 44" aria-hidden="true"><path d="M6 36C30 40 26 12 48 16S62 38 82 30" /><circle r="6"><animateMotion {...({ dur: '2.6s', repeatCount: 'indefinite', path: 'M6 36C30 40 26 12 48 16S62 38 82 30' } as object)} /></circle></svg>;

export function Barra({ m, s, n, total, ir, repetir, en }: { m: Menu; s: Sede; n: number; total: number; ir: (r: string) => void; repetir: (l: Linea[]) => void; en: string }) {
  const [u, setU] = useState(ultimo);
  useEffect(() => { setU(ultimo()); }, [en]);
  const { s: p, no } = useSeguir(u && !no0(u) ? u.id : null);
  useEffect(() => { if (no && u) { memoria.poner('pz.ultimo', null); setU(null); } }, [no]); // ya no existe: no se vuelve a preguntar
  useTic(p ? 1000 : 30000);
  const quitar = () => { if (!u || !p) return; const x = { ...u, cerrado: p.estado }; memoria.poner('pz.ultimo', x); setU(x); vibra(8); };
  const ver = () => ir(`/seguir/${u!.id}`);
  if (en.startsWith('/seguir') || en.startsWith('/recibo')) return null;
  if (p && !no && vigente(p, u)) {
    const pasa = p.desde && p.min ? (Date.now() + desfase(p) - p.desde) / (p.min * 60000) : 0, quedan = p.min && p.desde ? Math.ceil(p.min - (Date.now() + desfase(p) - p.desde) / 60000) : 0;
    const E: Record<string, [string, string, string, preact.JSX.Element, number?]> = {
      porpagar: p.aviso ? ['pag', 'Buscando tu pago', 'Te avisamos apenas llegue', <Gota vivo />] : p.cocina ? ['pag', `Falta tu pago: ${plata(p.total)}`, p.vence ? `Te lo guardamos ${reloj(p.vence - Date.now() - desfase(p))}` : '', <Gota vivo />] : ['pag', 'Avisando a la cocina', 'En un momento te abrimos el pago', <Prensita />],
      vencido: ['nada', 'Se venció el tiempo para pagar', 'Si ya enviaste la plata, entra y avísanos', <Gota p={0} />],
      nuevo: ['coc', p.pagado ? 'Pago recibido' : 'Pedido recibido', p.para && p.para > Date.now() ? 'Lo preparamos cuando abramos' : 'Ya entra a la cocina', <Gota p={1} />],
      preparando: ['coc', 'En la plancha', quedan > 1 ? `Sale en unos ${quedan} minutos` : 'Ya casi sale', <Prensita />, Math.min(.96, Math.max(.06, pasa))],
      listo: ['ver', '¡Ya está listo!', p.canal === 'domicilio' ? 'Ya sale para tu casa' : 'Recógelo con tu número', <Gota p={1} />, 1],
      enviado: ['ver', 'Va en camino', 'Ten el celular cerca', <Ruta />],
      entregado: ['fin', '¡Buen provecho!', 'Cuando quieras, pide lo mismo en un toque', <Gota p={1} />],
      cancelado: ['nada', 'No pudimos hacer tu pedido', p.devol ? (p.devol.estado === 'hecha' ? `Te devolvimos ${plata(p.devol.monto)}` : `Te devolvemos ${plata(p.devol.monto)} hoy mismo`) : p.motivo ?? '', <Gota p={0} />],
    };
    const [c, t, d, arte, av] = E[p.estado];
    const fin = ['entregado', 'cancelado', 'vencido'].includes(p.estado);
    return <aside class={`barra b-${c}`} aria-live="polite"><button type="button" class="b-v" onClick={ver}>{arte}<span><b>{t}</b><small>{d}</small></span><em>{p.estado === 'porpagar' && p.cocina && !p.aviso ? 'Pagar' : 'Ver'}</em></button>{fin && <button type="button" class="b-x" aria-label="Quitar este aviso" onClick={quitar}>×</button>}{av !== undefined && <i class="b-a" style={{ transform: `scaleX(${av})` }} />}</aside>;
  }
  if (en.startsWith('/pedido') || en === '/carta' || /^\/[1-6]/.test(en)) return null;
  if (n > 0) return <aside class="barra b-pag"><button type="button" class="b-v" onClick={() => ir('/pedido')}><span class="b-n">{n}</span><span><b>Dejaste tu pedido a medias</b><small>{plata(total)}. Aquí te está esperando</small></span><em>Seguir</em></button></aside>;
  if (en !== '/') return null;
  const x = memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null), de = x?.l?.map((l) => m.platos.find((y) => y.id === l.id)?.corto).filter(Boolean) ?? [];
  if (x && de.length && de.length === x.l.length) return <aside class="barra b-inv"><button type="button" class="b-v" onClick={() => repetir(x.l)}><Prensita /><span><b>¿Lo mismo de la otra vez?</b><small>{de.join(', ')}</small></span><em>Pedir</em></button></aside>;
  if (!s.llave && !m.pasarela) return <aside class="barra b-inv"><button type="button" class="b-v" onClick={() => ir('/carta')}><Prensita /><span><b>Mira la carta de {s.nombre}</b><small>Por ahora se pide por teléfono</small></span><em>Ver</em></button></aside>;
  return <aside class="barra b-inv"><button type="button" class="b-v" onClick={() => ir('/carta')}><Prensita /><span><b>{s.abierto && !s.para ? 'La plancha está caliente' : s.para ? `Abrimos a las ${h12(s.abre)}` : 'Mira la carta'}</b><small>{s.abierto && !s.para ? 'Pide y lo hacemos al momento' : s.para ? 'Déjalo pedido y lo hacemos de primero' : 'Ahora no estamos recibiendo pedidos'}</small></span><em>Pedir</em></button></aside>;
}
const no0 = (u: Ultimo) => u.cerrado === 'entregado' || u.cerrado === 'cancelado' || u.cerrado === 'vencido';
