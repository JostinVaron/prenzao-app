import { DurableObject } from 'cloudflare:workers';
import { frenar, sha, type Env } from './base';
import { bogota } from './horas';

/** A cuál negocio llegan los pedidos de prenzao.com. Se fija una sola vez, con el código de activación. */
export class Puerta extends DurableObject<Env> {
  async ver() {
    return (await this.ctx.storage.get<string>('sala')) ?? null;
  }
  async abrir(sala: string, codigo: string, ip = '') {
    const ya = await this.ver();
    if (ya === sala) return { r: 'ok' };
    // cinco por hora para cada quien y treinta entre todos: un extraño no puede dejar al dueño sin intentos
    if (frenar(this.ctx.storage.sql, this.env, `codigo:${ip}`, 5, 3600_000) || frenar(this.ctx.storage.sql, this.env, 'codigo', 30, 3600_000))
      return { r: 'codigo' };
    if ((await sha(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ''))) !== this.env.ACTIVACION) {
      await new Promise((r) => setTimeout(r, 1500));
      return { r: 'codigo' };
    }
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
  async peticiones() {
    // primero las que nadie ha contestado: un montón de falsas no puede esconder una de verdad
    const l = [...(await this.ctx.storage.list<Record<string, unknown>>({ prefix: 'q:', reverse: true, limit: 500 })).values()];
    return [...l.filter((x) => !x.respuesta), ...l.filter((x) => x.respuesta)].slice(0, 200);
  }
  /** El cliente mira en qué va la suya con el número y el mismo contacto que dejó. Lo pide el artículo 50 de la Ley 1480. */
  async seguirla(radicado: string, contacto: string, ip: string) {
    if (frenar(this.ctx.storage.sql, this.env, `qv:${ip}`, 15, 3600_000)) return 'mucho' as const;
    const n = Number(radicado.match(/^P\d{6}-(\d{1,8})$/i)?.[1]),
      r = n ? await this.ctx.storage.get<Record<string, string | number>>(`q:${String(n).padStart(8, '0')}`) : undefined,
      y = (s: unknown) => {
        const t = String(s ?? '').toLowerCase();
        return t.includes('@') ? t.trim() : t.replace(/\D/g, '').slice(-10);
      };
    if (!r || String(r.radicado).toUpperCase() !== radicado.toUpperCase() || y(r.contacto).length < 7 || y(r.contacto) !== y(contacto)) return null;
    return {
      radicado: r.radicado as string,
      at: r.at as number,
      tipo: r.tipo as string,
      respuesta: r.respuesta as string | undefined,
      respAt: r.respAt as number | undefined,
    };
  }
  async responder(radicado: string, respuesta: string) {
    const k = `q:${(radicado.split('-')[1] ?? '').padStart(8, '0')}`,
      r = await this.ctx.storage.get<Record<string, unknown>>(k);
    if (!r || r.radicado !== radicado) return false;
    await this.ctx.storage.put(k, { ...r, respuesta, respAt: Date.now() });
    return true;
  }
  puedeAbrir(ip: string) {
    return !frenar(this.ctx.storage.sql, this.env, `s:${ip}`, 12, 86400_000);
  }
  async pasar(vieja: string, nueva: string) {
    if ((await this.ver()) === vieja) await this.ctx.storage.put('sala', nueva);
  }
}
