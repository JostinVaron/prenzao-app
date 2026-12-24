import type { Env } from './base';
import type { Sala } from './index';

/** Sala donde esperan los pedidos mientras el negocio conecta la app. Nadie puede entrar a leerla desde afuera. */
export const ESPERA = 'espera';
let abierta: { sala: string; at: number } | null = null; // memoria corta: evita preguntar en cada visita
export async function salaPublica(env: Env): Promise<DurableObjectStub<Sala>> {
  if (!abierta || Date.now() - abierta.at > 60_000) {
    const s = await env.PUERTA.getByName('principal').ver();
    if (!s) return env.SALA.getByName(ESPERA);
    abierta = { sala: s, at: Date.now() };
  }
  return env.SALA.getByName(abierta.sala);
}
export const olvidar = () => {
  abierta = null;
};
