export const rutaFoto = (id: string) => `${import.meta.env.BASE_URL}fotos/${id}.webp`;
export const Foto = ({ id, pronto }: { id?: string; pronto?: boolean }) => (id ? <img src={rutaFoto(id)} alt="" decoding="async" loading={pronto ? 'eager' : 'lazy'} draggable={false} /> : null);
