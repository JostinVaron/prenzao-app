import { Icono } from '../marca/Iconos';
export const rutaFoto = (id: string) => `${import.meta.env.BASE_URL}fotos/${id}.webp`;
export const Foto = ({ id, t = 40 }: { id?: string; t?: number }) => (id ? <img src={rutaFoto(id)} alt="" decoding="async" draggable={false} /> : <span className="sin-foto"><Icono n="vender" t={t} /></span>);
