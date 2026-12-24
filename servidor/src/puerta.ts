import { DurableObject } from 'cloudflare:workers';
import { frenar, sha, type Env } from './base';
import { bogota } from './horas';

/** A cuál negocio llegan los pedidos de prenzao.com. Se fija una sola vez, con el código de activación. */
export class Puerta extends DurableObject<Env> {
  async ver() { return (await this.ctx.storage.get<string>("sala")) ?? null; }
  async abrir(sala: string, codigo: string) {
    const ya = await this.ver();
    if (ya === sala) return { r: 'ok' };
    if (frenar(this.ctx.storage.sql, this.env, 'codigo', 10, 3600_000)) return { r: 'codigo' }; // diez códigos por hora entre todos
    if ((await sha(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ''))) !== this.env.ACTIVACION) { await new Promise((r) => setTimeout(r, 1500)); return { r: 'codigo' }; }
    // quien tiene el código es el dueño: si la página estaba en una instalación anterior, se pasa a esta
    await this.ctx.storage.put('sala', sala);
    return { r: 'ok', antes: ya ?? undefined };
  }
  /** Peticiones, quejas y reclamos: el cliente se lleva número y fecha, y el negocio las lee en la app. */
  async radicar(x: Record<string, string>, ip: string) {
    const ya = Date.now();
    if (frenar(this.ctx.storage.sql, this.env, `q:${ip}`, 5, 3600_000)) return null;
    const n = ((await this.ctx.storage.get<number>('pqr')) ?? 0) + 1;
    const r = { ...x, radicado: `P${bogota(ya).toISOString().slice(2, 10).replace(/-/g, '')}-${n}`, at: ya };
    await this.ctx.storage.put({ pqr: n, [`q:${String(n).padStart(8, '0')}`]: r });
    return r;
  }
  async peticiones() { return [...(await this.ctx.storage.list({ prefix: 'q:', reverse: true, limit: 60 })).values()]; }
  puedeAbrir(ip: string) { return !frenar(this.ctx.storage.sql, this.env, `s:${ip}`, 12, 86400_000); }
  async pasar(vieja: string, nueva: string) { if ((await this.ver()) === vieja) await this.ctx.storage.put('sala', nueva); }
}
