import { daIgual } from './calma';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'android' | 'ios' | 'web'

export const toque = {
  tap() {
    if (isNative) Haptics.impact({ style: ImpactStyle.Light }).catch(daIgual);
    else navigator.vibrate?.(8);
  },
  medium() {
    if (isNative) Haptics.impact({ style: ImpactStyle.Medium }).catch(daIgual);
    else navigator.vibrate?.(15);
  },
  success() {
    if (isNative) Haptics.notification({ type: NotificationType.Success }).catch(daIgual);
    else navigator.vibrate?.([10, 40, 10]);
  },
  warn() {
    if (isNative) Haptics.notification({ type: NotificationType.Warning }).catch(daIgual);
    else navigator.vibrate?.([30, 60, 30]);
  },
};

// ---------------- Notificaciones con sonido y burbuja ----------------
// Android solo muestra burbuja (heads-up) y suena si el canal es de importancia ALTA.
// Los canales no se pueden modificar después de creados → id versionado.
const CH_COBROS = 'cobros_v3';
const CH_PEDIDOS = 'pedidos_v3';

export async function prepararAvisos(): Promise<boolean> {
  if (!isNative) return false;
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    if (platform === 'android') {
      await LocalNotifications.createChannel({
        id: CH_COBROS,
        name: 'Cobros pendientes',
        description: 'Insiste hasta que se confirme el pago',
        importance: 5,
        visibility: 1,
        sound: 'cobro_pendiente.wav',
        vibration: true,
        lights: true,
        lightColor: '#E65404',
      });
      await LocalNotifications.createChannel({
        id: CH_PEDIDOS,
        name: 'Pedidos',
        description: 'Pedidos nuevos y listos',
        importance: 5,
        visibility: 1,
        sound: 'pedido_nuevo.wav',
        vibration: true,
      });
    }
    return p.display === 'granted';
  } catch {
    return false;
  }
}

function baseId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2_000_000) * 100;
}

export async function avisoCobro(orderId: string, title: string, body: string, everyMin: number, count = 12) {
  if (!isNative) return;
  try {
    const id0 = baseId(orderId);
    const now = Date.now();
    await LocalNotifications.schedule({
      notifications: Array.from({ length: count }, (_, i) => ({
        id: id0 + i,
        title,
        body,
        channelId: CH_COBROS,
        smallIcon: 'ic_stat_prenzao',
        sound: 'cobro_pendiente.wav',
        schedule: { at: new Date(now + everyMin * 60000 * (i + 1)), allowWhileIdle: true },
        extra: { orderId },
      })),
    });
  } catch {
    /* sin permiso: queda el recordatorio dentro de la app */
  }
}

export async function quitarAvisoCobro(orderId: string, count = 12) {
  if (!isNative) return;
  try {
    const id0 = baseId(orderId);
    await LocalNotifications.cancel({ notifications: Array.from({ length: count }, (_, i) => ({ id: id0 + i })) });
  } catch {
    /* noop */
  }
}

/** Aviso inmediato (pedido nuevo que llegó de otro teléfono con la app en segundo plano). */
export async function avisarYa(title: string, body: string, key: string) {
  if (!isNative || !document.hidden) return;
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: baseId(key) + 99,
          title,
          body,
          channelId: CH_PEDIDOS,
          smallIcon: 'ic_stat_prenzao',
          sound: 'pedido_nuevo.wav',
          schedule: { at: new Date(Date.now() + 300) },
        },
      ],
    });
  } catch {
    /* noop */
  }
}

// ---------------- Compartir hacia Prenzao (WhatsApp → Compartir → Prenzao) ----------------
interface ShareIntakePlugin {
  getPending(): Promise<{ text?: string }>;
  addListener(ev: 'shared', fn: (d: { text: string }) => void): Promise<PluginListenerHandle>;
}
const ShareIntake = registerPlugin<ShareIntakePlugin>('ShareIntake');

export function alCompartir(fn: (text: string) => void): () => void {
  if (platform !== 'android') return () => {};
  let handle: PluginListenerHandle | null = null;
  ShareIntake.getPending()
    .then((r) => r.text && fn(r.text))
    .catch(daIgual);
  ShareIntake.addListener('shared', (d) => d.text && fn(d.text))
    .then((h) => (handle = h))
    .catch(daIgual);
  return () => handle?.remove();
}

/** Abre el menú de compartir del sistema (para responder en el chat de WhatsApp sin tener el número). */
export async function compartir(text: string) {
  try {
    if (isNative) await Share.share({ text });
    else if (navigator.share) await navigator.share({ text });
    else await navigator.clipboard.writeText(text);
  } catch {
    /* cancelado */
  }
}

export function abrirWhatsApp(phone: string | undefined, text: string) {
  let digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 10) digits = '57' + digits;
  if (!digits) return compartir(text);
  window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank');
}

export function abrirMapa(address: string, p?: { lat: number; lng: number }) {
  const q = p ? `${p.lat},${p.lng}` : encodeURIComponent(`${address}, Bogotá, Colombia`);
  window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank');
}

/** Varias paradas en un solo recorrido. */
export function abrirRuta(ds: string[]) {
  const l = ds.map((d) => encodeURIComponent(`${d}, Bogotá, Colombia`));
  const fin = l.pop();
  window.open(
    `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${fin}${l.length ? `&waypoints=${l.join('%7C')}` : ''}`,
    '_blank',
  );
}

export function llamar(phone: string) {
  window.open(`tel:${phone.replace(/\D/g, '')}`, '_self');
}

// ---------------- Archivos ----------------
export async function guardarArchivo(filename: string, content: string, mime: string) {
  if (isNative) {
    const res = await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: filename, url: res.uri, dialogTitle: 'Guardar o enviar' });
    return;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------------- Pantalla siempre encendida ----------------
interface PantallaPlugin {
  encendida(o: { on: boolean }): Promise<void>;
}
const Pantalla = registerPlugin<PantallaPlugin>('Pantalla');
let candado: { release: () => Promise<void> } | null = null;
let quiere = false;
async function pedirCandado() {
  try {
    const w = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (quiere && !document.hidden && w) candado = await w.request('screen');
  } catch {
    /* el sistema no lo permite */
  }
}
// el sistema suelta el candado al cambiar de app: hay que volverlo a pedir
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => void pedirCandado());
export async function pantallaEncendida(on: boolean) {
  quiere = on;
  if (platform === 'android') return void Pantalla.encendida({ on }).catch(daIgual);
  if (on) return pedirCandado();
  await candado?.release().catch(daIgual);
  candado = null;
}

/** Pide al navegador que no borre los datos si falta espacio. */
export const cuidarDatos = () => void navigator.storage?.persist?.().catch(daIgual);

export async function leerPortapapeles(): Promise<string | null> {
  try {
    return (await navigator.clipboard.readText())?.trim() || null;
  } catch {
    return null;
  }
}
