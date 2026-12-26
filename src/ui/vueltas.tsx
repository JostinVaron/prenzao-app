import { Precio } from './kit';

/** Lo que te dio y lo que devuelves: dos cajas que comparten la curva sin tocarse, como el 1 y el 6 de la letra. */
export function Vueltas({ total, dio }: { total: number; dio: number }) {
  const falta = dio > 0 && dio < total;
  return (
    <div className={`vueltas ${falta ? 'falta' : ''}`} aria-live="polite">
      <svg viewBox="28 6 744 540" preserveAspectRatio="none" aria-hidden="true">
        <path d="M28 60C28 20 50 6 86 10C290 34 510 34 714 10C750 6 772 20 772 60V190C772 226 750 246 712 240C520 208 410 214 300 252C210 283 130 268 86 262C48 256 28 236 28 200Z" />
        <path d="M28 330C28 286 50 268 88 276C150 290 226 304 306 272C414 234 520 228 712 260C752 266 772 284 772 322V490C772 530 750 546 714 540C510 516 290 516 86 540C50 546 28 530 28 490Z" />
      </svg>
      <div>
        <span>Te dio</span>
        <Precio llana v={dio} />
      </div>
      <div>
        <span>{falta ? 'Faltan' : 'Devuelve'}</span>
        <Precio llana v={dio ? Math.abs(dio - total) : 0} />
      </div>
    </div>
  );
}
