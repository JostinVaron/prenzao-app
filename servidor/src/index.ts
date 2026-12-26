// Servidor de Prenzao. Dos trabajos:
//  1. Sala: todos los equipos del negocio conectados en vivo. Guarda cada registro CIFRADO (no puede leerlo) y
//     no deja que un cambio pise a otro: si alguien escribió antes, devuelve esa versión para fusionar y reintentar.
//  2. Página de pedidos: menú, pedidos de clientes y seguimiento.
import { api } from './api';
import { origen, type Env } from './base';
import { pagina } from './pagina';
import { Puerta } from './puerta';
import { Sala } from './sala';
import { salaPublica } from './sala-publica';
import { tarjeta } from './tarjeta';

export { Puerta, Sala };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return (await tarjeta(req, u, async (h) => (await salaPublica(env)).verRegalo(h))) ?? pagina(req, env, u);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: origen(req, env) });
    const r = await api(req, env, u);
    if (r.status === 101 || r.status === 302) return r;
    const s = new Response(r.body, r);
    for (const [k, v] of Object.entries(origen(req, env))) s.headers.set(k, v);
    return s;
  },
} satisfies ExportedHandler<Env>;
