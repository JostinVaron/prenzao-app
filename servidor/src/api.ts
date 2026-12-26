// Las direcciones que atiende el servidor. Aquí se revisa lo que llega; lo demás lo hace cada sala.
import { cuerpo, json, mal, Roto, sha, type Env } from './base';
import { ESPERA, olvidar, salaPublica } from './sala-publica';
import type { PedidoNuevo } from './tipos';
import { anotarTx, wompi, type Tx } from './wompi';

const SALA = /^\/api\/sala\/([a-f0-9]{32})$/;
export async function api(req: Request, env: Env, u: URL): Promise<Response> {
  try {
    const m = u.pathname.match(SALA);
    if (m) {
      // la IA gasta un cupo del negocio: solo contesta en la sala que tiene la página
      if (u.searchParams.has('ia')) {
        const v = await env.PUERTA.getByName('principal').ver();
        if (v && v !== m[1]) return mal('La IA solo contesta en el negocio conectado', 403);
      }
      return await env.SALA.getByName(m[1]).fetch(req);
    }
    if (u.pathname === '/api/vivo') return json({ ok: true, hora: Date.now() });
    if (u.pathname === '/api/puerta' && req.method === 'POST') {
      const b = await cuerpo<{
        sala: string;
        clave: string;
        eq: string;
        codigo?: string;
        nueva?: string;
        pqr?: 1;
        resp?: { radicado: string; texto: string };
      }>(req, 9000);
      const nivel = /^[a-f0-9]{32}$/.test(b.sala ?? '')
        ? await env.SALA.getByName(b.sala).nivel(String(b.clave ?? ''), String(b.eq ?? '').slice(0, 64))
        : 0;
      if (!nivel) return mal('Sin permiso', 401);
      if (nivel < 2 && (b.pqr || b.resp || b.nueva || b.codigo !== undefined)) return mal('Eso solo se hace desde un equipo del dueño', 403);
      const p = env.PUERTA.getByName('principal');
      if (b.resp) {
        const t = String(b.resp.texto ?? '')
          .replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ')
          .trim()
          .slice(0, 3000);
        return t.length > 4 && (await p.ver()) === b.sala && (await p.responder(String(b.resp.radicado), t))
          ? json({ ok: true })
          : mal('No se pudo guardar');
      }
      if (b.pqr) return json({ l: (await p.ver()) === b.sala ? await p.peticiones() : [] });
      if (b.nueva) {
        if (!/^[a-f0-9]{32}$/.test(b.nueva)) return mal('Inválido');
        if ((await p.ver()) === b.sala) await env.SALA.getByName(b.nueva).ponerUsados(await env.SALA.getByName(b.sala).usados());
        await p.pasar(b.sala, b.nueva);
        olvidar();
        return json({ ok: true });
      }
      if (b.codigo === undefined) {
        const s = await p.ver();
        return json({
          estado: !s ? 'libre' : s === b.sala ? 'mia' : 'ocupada',
          esperan: s ? undefined : (await env.SALA.getByName(ESPERA).entregar()).l.length,
        });
      }
      const { r, antes } = await p.abrir(b.sala, b.codigo);
      olvidar();
      if (r === 'ok') {
        const e = env.SALA.getByName(ESPERA),
          x = await e.entregar();
        if (x.l.length) {
          await env.SALA.getByName(b.sala).recibir(x);
          await e.soltar();
        }
        if (antes) await env.SALA.getByName(b.sala).recibir(await env.SALA.getByName(antes).entregar(), true);
      }
      return r === 'ok' ? json({ estado: 'mia' }) : mal('Ese código no es', 403);
    }
    if (u.pathname === '/api/pqr' && req.method === 'POST') {
      const b = await cuerpo(req, 9000),
        t = (k: string, n: number) =>
          String(b[k] ?? '')
            .replace(/[\u0000-\u001f<>]/g, ' ')
            .trim()
            .slice(0, n);
      if (b.consulta) {
        const v = await env.PUERTA.getByName('principal').seguirla(t('consulta', 24), t('contacto', 80), req.headers.get('cf-connecting-ip') ?? 'x');
        return v === 'mucho'
          ? mal('Has consultado muchas veces. Intenta más tarde', 429)
          : v
            ? json(v)
            : mal('No encontramos ese número con ese celular o correo', 404);
      }
      const x = { nombre: t('nombre', 60), contacto: t('contacto', 80), tipo: t('tipo', 20), texto: t('texto', 1500), sede: t('sede', 24) };
      if (!x.nombre || x.contacto.length < 7 || x.texto.length < 10) return mal('Faltan datos');
      const r = await env.PUERTA.getByName('principal').radicar(x, req.headers.get('cf-connecting-ip') ?? 'x');
      return r ? json({ radicado: r.radicado, at: r.at }, 201) : mal('Ya recibimos varias. Intenta más tarde', 429);
    }
    const s = await salaPublica(env);
    if (u.pathname === '/api/falla' && req.method === 'POST') {
      const b = await cuerpo<{ de: string; v: string; msg: string }>(req, 2000);
      await s.falla({ de: String(b.de), v: String(b.v), msg: String(b.msg) }, req.headers.get('cf-connecting-ip') ?? 'x');
      return json({ ok: true });
    }
    if (u.pathname === '/api/carta' && req.headers.get('upgrade') === 'websocket') {
      u.searchParams.set('carta', '1');
      return await s.fetch(new Request(u, req));
    }
    if (u.pathname === '/api/menu') {
      const v = await s.verMenu();
      return v ? json({ ...v, pasarela: !!wompi(env) }) : mal('Aún no recibimos pedidos por aquí', 503);
    }
    if (u.pathname === '/api/pedido' && req.method === 'POST') {
      const r = await s.pedir(await cuerpo<PedidoNuevo>(req), req.headers.get('cf-connecting-ip') ?? 'x');
      return 'error' in r ? mal(r.error, r.status) : json(r, 201);
    }
    const ac = u.pathname.match(/^\/api\/pedido\/([A-Za-z0-9-]{16,40})\/(avise|devolver|suelta|cancelar)$/);
    if (ac && req.method === 'POST') {
      const b = await cuerpo<{ quien?: string; llave?: string }>(req, 600),
        t = (x: unknown, n: number) =>
          String(x ?? '')
            .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
            .trim()
            .slice(0, n);
      const v =
        ac[2] === 'cancelar'
          ? await s.cancela(ac[1])
          : ac[2] === 'suelta'
            ? await s.suelta(ac[1])
            : ac[2] === 'avise'
              ? await s.avise(ac[1], t(b.quien, 40))
              : await s.devolverA(ac[1], t(b.llave, 60));
      return v ? json(v) : mal('Ese pedido no existe', 404);
    }
    const pg = u.pathname.match(/^\/api\/pago\/([A-Za-z0-9-]{16,40})$/),
      W = wompi(env);
    if (pg) {
      const v = await s.ver(pg[1]),
        vuelta = `${u.origin}/seguir/${pg[1]}`;
      if (!v) return mal('Ese pedido no existe', 404);
      if (!W) return mal('El pago en línea aún no está activo', 503);
      const tx = u.searchParams.get('tx');
      if (tx) {
        // el cliente volvió de pagar: se le pregunta a Wompi, no al navegador
        if (/^[\w-]{6,60}$/.test(tx)) {
          const r = await fetch(`${W.api}/transactions/${tx}`);
          if (r.ok) {
            const t = ((await r.json()) as { data: Tx }).data;
            if (t.reference?.split('.')[0] === pg[1]) await anotarTx(env, t);
          }
        }
        return json(await s.verCliente(pg[1]));
      }
      if (v.estado !== 'porpagar' || !v.vence) return Response.redirect(vuelta, 302);
      const ref = `${pg[1]}.${Date.now().toString(36)}`,
        cent = String(v.total * 100),
        d = new URL('https://checkout.wompi.co/p/');
      for (const [k, x] of [
        ['public-key', W.pub],
        ['currency', 'COP'],
        ['amount-in-cents', cent],
        ['reference', ref],
        ['signature:integrity', await sha(`${ref}${cent}COP${env.WOMPI_INT}`)],
        ['redirect-url', vuelta],
      ])
        d.searchParams.set(k, x);
      return Response.redirect(d.toString(), 302);
    }
    if (u.pathname === '/api/wompi' && req.method === 'POST') {
      if (!W) return mal('Inactivo', 503);
      const e = await cuerpo<{ event: string; data: Record<string, any>; timestamp: number; signature: { properties: string[]; checksum: string } }>(
        req,
        60_000,
      );
      const hoja = (r: string) => r.split('.').reduce((o: any, k) => o?.[k], e.data);
      const suma = await sha(`${(e.signature?.properties ?? []).map(hoja).join('')}${e.timestamp}${env.WOMPI_EVT}`);
      // la referencia no siempre viene firmada: por eso se confirma la transacción directo con Wompi
      if (!e.signature?.properties?.length || suma !== String(e.signature.checksum).toLowerCase()) return mal('Firma inválida', 401);
      if (e.event === 'transaction.updated' && e.data.transaction) await anotarTx(env, e.data.transaction as Tx);
      return json({ ok: true });
    }
    const q = u.pathname.match(/^\/api\/pedido\/([A-Za-z0-9-]{16,40})$/);
    if (q) {
      if (req.headers.get('upgrade') === 'websocket') {
        u.searchParams.set('seguir', q[1]);
        return await s.fetch(new Request(u, req));
      }
      const v = await s.verCliente(q[1]);
      return v ? json(v) : mal('Ese pedido no existe', 404);
    }
    return mal('No existe', 404);
  } catch (e) {
    if (e instanceof Roto || /^Error: Roto|No se entiende lo que llegó|Demasiado grande/.test(String((e as Error)?.message)))
      return mal((e as Error).message, (e as Error).message === 'Demasiado grande' ? 413 : 400);
    console.error(e);
    return mal('Algo falló de nuestro lado. Intenta otra vez', 500);
  }
}
