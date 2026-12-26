// Entrar con lo que el equipo ya usa para desbloquearse: huella en Android, Face ID o Touch ID en iPhone.
// La huella nunca sale del equipo ni la ve Prenzao: el sistema solo responde «sí es» o «no es».
import { registerPlugin } from '@capacitor/core';
import { ajustar, verAjustes } from '../nucleo/datos';
import { platform } from '../nucleo/plataforma';
import type { Persona } from '../nucleo/tipos';

const Nativa = registerPlugin<{ disponible(): Promise<{ ok: boolean }>; pedir(o: { titulo: string }): Promise<void> }>('Huella');
const iOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const COMO = iOS ? 'Face ID' : 'tu huella';
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const azar = () => crypto.getRandomValues(new Uint8Array(32));

let puede: Promise<boolean> | null = null;
export const hayHuella = () =>
  (puede ??= (async () => {
    try {
      if (platform === 'android') return (await Nativa.disponible()).ok;
      return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch {
      return false;
    }
  })());
// va amarrada al PIN: si el dueño borra o cambia el PIN de alguien, su huella deja de servir
const sello = (p: Persona) => (p.pinHash ?? '').slice(-16);
export const tieneHuella = (p?: Persona) => !!p?.pinHash && !!verAjustes().huella?.[p.id]?.endsWith(`|${sello(p)}`);

export async function ponerHuella(p: Persona): Promise<boolean> {
  try {
    let id = 'nativa';
    if (platform === 'android') await Nativa.pedir({ titulo: `Entrar como ${p.name}` });
    else {
      const c = (await navigator.credentials.create({
        publicKey: {
          challenge: azar(),
          rp: { name: 'Prenzao' },
          user: { id: new TextEncoder().encode(p.id), name: p.name, displayName: p.name },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;
      if (!c) return false;
      id = b64(c.rawId);
    }
    await ajustar({ huella: { ...verAjustes().huella, [p.id]: `${id}|${sello(p)}` } });
    return true;
  } catch {
    return false;
  }
}
export async function quitarHuella(p: Persona) {
  const { [p.id]: _, ...resto } = verAjustes().huella ?? {};
  void _;
  await ajustar({ huella: resto });
}
export async function conHuella(p: Persona): Promise<boolean> {
  if (!tieneHuella(p)) return false;
  try {
    if (platform === 'android') {
      await Nativa.pedir({ titulo: `Entrar como ${p.name}` });
      return true;
    }
    const id = verAjustes().huella![p.id].split('|')[0];
    const r = (await navigator.credentials.get({
      publicKey: { challenge: azar(), allowCredentials: [{ type: 'public-key', id: un64(id) }], userVerification: 'required', timeout: 60000 },
    })) as PublicKeyCredential | null;
    // bit 2 de las banderas: el equipo comprobó quién es, no solo que alguien tocó
    return !!r && !!(new Uint8Array((r.response as AuthenticatorAssertionResponse).authenticatorData)[32] & 4);
  } catch {
    return false;
  }
}
