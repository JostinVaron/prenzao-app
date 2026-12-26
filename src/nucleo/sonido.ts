// Sonidos de trabajo: cada uno avisa UNA cosa (ver herramientas/sonidos.py). Nada suena por tocar la pantalla.
import { reportar } from './fallas';
import { daIgual } from './calma';
import { useSyncExternalStore } from 'react';

export type Sonido = 'nuevo' | 'listo' | 'domicilio' | 'cobrado' | 'pendiente' | 'no';
const TODOS: Sonido[] = ['nuevo', 'listo', 'domicilio', 'cobrado', 'pendiente', 'no'];
let ctx: AudioContext | null = null;
let salida: GainNode | null = null;
let activo = true;
let fuerte = false;
const piezas = new Map<Sonido, AudioBuffer>();
let libre = 0; // hasta cuándo está ocupado el parlante: dos avisos no se montan, hacen fila
const oy = new Set<() => void>();

function preparar() {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  const c = ctx.createDynamicsCompressor(); // para que «fuerte» suba sin reventar el parlante de la tablet
  c.threshold.value = -14;
  c.ratio.value = 6;
  salida = ctx.createGain();
  salida.gain.value = fuerte ? 2.4 : 1;
  salida.connect(c).connect(ctx.destination);
  ctx.onstatechange = () => oy.forEach((o) => o());
  for (const s of TODOS)
    void fetch(`${import.meta.env.BASE_URL}sonidos/${s}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx!.decodeAudioData(b))
      .then((b) => piezas.set(s, b))
      .catch((e) => reportar(e, 'sonido'));
  return ctx;
}
export function ajustarSonido(on: boolean, alto: boolean) {
  activo = on;
  fuerte = alto;
  if (salida) salida.gain.value = alto ? 2.4 : 1;
}
/** El navegador solo deja sonar después de un toque. */
export function despertarAudio() {
  const c = preparar();
  if (c && c.state !== 'running')
    void c
      .resume()
      .then(() => oy.forEach((o) => o()))
      .catch(daIgual);
}
/** true si el timbre está bloqueado: la cocina debe tocar la pantalla una vez. */
export const useTimbreBloqueado = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => activo && ctx?.state !== 'running',
  );

export function sonar(s: Sonido) {
  const c = preparar();
  const b = piezas.get(s);
  if (!activo || !c || !b || !salida || c.state !== 'running') return;
  const n = c.createBufferSource();
  n.buffer = b;
  n.connect(salida);
  const t = Math.max(c.currentTime, libre);
  if (t - c.currentTime > 2.5) return; // si ya hay fila, no se acumula ruido
  n.start(t);
  libre = t + Math.min(b.duration, 0.9);
}
