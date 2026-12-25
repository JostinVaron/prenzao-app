// La cámara que lee el código de otro equipo. Si no hay cámara o no dan permiso, se pega escrito.
import { useEffect, useRef, useState } from 'react';
import { motor } from '../nucleo/sync/estado';
import { toque } from '../nucleo/plataforma';
import { avisar, Boton, Campo } from './kit';

type Lector = (v: HTMLVideoElement) => Promise<string | null>;
async function lectorQR(): Promise<Lector> {
  const BD = (
    window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }
  ).BarcodeDetector;
  if (BD)
    try {
      const d = new BD({ formats: ['qr_code'] });
      return async (v) => (await d.detect(v))[0]?.rawValue ?? null;
    } catch {
      /* sin soporte real */
    }
  const jsQR = (await import('jsqr')).default;
  const c = document.createElement('canvas');
  return async (v) => {
    c.width = 480;
    c.height = Math.round((480 * v.videoHeight) / v.videoWidth);
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(v, 0, 0, c.width, c.height);
    const i = x.getImageData(0, 0, c.width, c.height);
    return jsQR(i.data, i.width, i.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

export function Escaner({
  probar,
  boton = 'Conectar',
  escrito = 'O pega el código escrito',
  falla = 'Ese código no sirve. Pide uno nuevo',
}: {
  probar: (c: string) => Promise<boolean>;
  boton?: string;
  escrito?: string;
  falla?: string;
}) {
  const video = useRef<HTMLVideoElement>(null),
    [sin, setSin] = useState(false),
    [c, setC] = useState('');
  useEffect(() => {
    let s: MediaStream | null = null,
      fin = false,
      t: ReturnType<typeof setTimeout>;
    void (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (fin || !video.current) return void s.getTracks().forEach((x) => x.stop());
        video.current.srcObject = s;
        await video.current.play();
        const leer = await lectorQR();
        const tic = async () => {
          if (fin || !video.current) return;
          const r = video.current.videoWidth ? await leer(video.current).catch(() => null) : null;
          if (r && (await probar(r))) return;
          t = setTimeout(tic, 160);
        };
        void tic();
      } catch {
        setSin(true);
      }
    })();
    return () => {
      fin = true;
      clearTimeout(t);
      s?.getTracks().forEach((x) => x.stop());
    };
  }, []);
  return (
    <>
      {sin ? (
        <div className="ojo">No se pudo abrir la cámara. Escribe el código.</div>
      ) : (
        <div className="camara">
          <video ref={video} playsInline muted />
        </div>
      )}
      <Campo t={escrito}>
        <input className="entrada" autoComplete="off" value={c} onChange={(e) => setC(e.target.value)} />
      </Campo>
      <Boton
        ancho
        disabled={!c.trim()}
        onClick={async () => {
          if (!(await probar(c))) falla && avisar(falla, 'ojo');
        }}
      >
        {boton}
      </Boton>
    </>
  );
}
/** Un equipo que ya trabajaba y perdió el permiso: con un código nuevo sigue donde iba. */
export function Reconectar({ listo }: { listo: () => void }) {
  return (
    <Escaner
      probar={async (c) => {
        const { parsePairCode } = await import('../nucleo/sync/cifrado'),
          p = parsePairCode(c);
        if (!p) return false;
        await (await motor()).unirse(p.secret, undefined, p.pase);
        toque.success();
        avisar('Conectando otra vez');
        listo();
        return true;
      }}
    />
  );
}
