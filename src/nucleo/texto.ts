/** Sin tildes ni mayúsculas, para comparar y buscar. */
export const llano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
