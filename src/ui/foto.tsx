/** «mini» para listas (la caja muestra toda la carta a la vez); la grande solo cuando se ve grande. */
export const Foto = ({ id, pronto, mini }: { id?: string; pronto?: boolean; mini?: boolean }) =>
  id ? (
    <img
      src={`${import.meta.env.BASE_URL}fotos/${mini ? 'mini/' : ''}${id}.webp`}
      alt=""
      decoding="async"
      loading={pronto ? 'eager' : 'lazy'}
      draggable={false}
    />
  ) : null;
