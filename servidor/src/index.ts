// Servidor de Prenzao. Dos trabajos:
//  1. Sala: todos los equipos del negocio conectados en vivo. Guarda cada registro CIFRADO (no puede leerlo) y
//     no deja que un cambio pise a otro: si alguien escribió antes, devuelve esa versión para fusionar y reintentar.
//  2. Página de pedidos: menú, pedidos de clientes y seguimiento.
import { DurableObject } from 'cloudflare:workers';
import BASE from '../web/base.json';
import { envio, esLugar } from '../../src/nucleo/cerca';
import { entro } from '../../src/nucleo/plata';
import { qrConValor } from '../../src/nucleo/qr';
import { dibuja } from '../web/servir';
import { cuerpo, frenar, json, mal, origen, Roto, sha, type Env } from './base';
import { abreA, diaDe, enHorario } from './horas';
import { pagina } from './pagina';
import { Puerta } from './puerta';
import { ESPERA, olvidar, salaPublica } from './sala-publica';
import { anotarTx, wompi, type Tx } from './wompi';
import { pensar, type Pregunta } from './ia';
import type { EstadoWeb, MenuWeb, PedidoNuevo, Seguimiento } from './tipos';

const CAMINO = 20; // minutos de la cocina a la puerta
type Poner = {
  k: 'poner';
  n: number;
  d: string;
  base: number;
  c: string;
  pub?: {
    id: string;
    estado: EstadoWeb;
    domicilio: number | null;
    total: number;
    min?: number;
    pagado?: boolean;
    motivo?: string;
    visto?: boolean;
    devol?: Seguimiento['devol'];
  };
};
type AvisoBanco = { id: string; texto: string; at: number; app?: string };
type Adj = { t: 'equipo'; id: string; sede: string; todo?: boolean; al?: boolean; nivel: number } | { t: 'cliente'; id: string } | { t: 'carta' };
/** Lo que un equipo puede hacer en el servidor. DUENO: cambiar la carta que ve el público, sacar o meter equipos y conectar la página. */
const EQUIPO = 1,
  DUENO = 2;
const PAGINA = 200;
const PAGAR_MS = 15 * 60_000,
  TARDE_MS = 2 * 3600_000; // plazo para pagar, y hasta cuándo se le reconoce un pago que llegó tarde
const llanoS = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

type Mudan = {
  l: { id: string; at: number; v: string; c: string }[];
  e?: { id: string; at: number; valor: number; ip: string; c: string; v: string }[];
  num: { k: string; v: string }[];
};
export { Puerta };
export class Sala extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  private seq = 0;
  private epoca = '';
  private menu: MenuWeb | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reg(d TEXT PRIMARY KEY, seq INTEGER NOT NULL, c TEXT NOT NULL) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS reg_seq ON reg(seq);
      CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS web(id TEXT PRIMARY KEY, at INTEGER NOT NULL, v TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS espera(id TEXT PRIMARY KEY, at INTEGER NOT NULL, valor INTEGER NOT NULL, ip TEXT NOT NULL, c TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS contado(id TEXT PRIMARY KEY, at INTEGER NOT NULL, ip TEXT NOT NULL, cel TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS fuera(id TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS equipos(id TEXT PRIMARY KEY, ficha TEXT NOT NULL, nivel INTEGER NOT NULL, nombre TEXT NOT NULL, alta INTEGER NOT NULL, por TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS pases(h TEXT PRIMARY KEY, nivel INTEGER NOT NULL, vence INTEGER NOT NULL, por TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS freno(k TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS falla(k TEXT PRIMARY KEY, de TEXT NOT NULL, v TEXT NOT NULL, msg TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, desde INTEGER NOT NULL) WITHOUT ROWID;`);
    if (!this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='reg' AND sql LIKE '%nivel%'").toArray().length)
      this.sql.exec('ALTER TABLE reg ADD COLUMN nivel INTEGER');
    void ctx.blockConcurrencyWhile(async () => {
      if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + 3600_000);
    });
    this.seq = (this.sql.exec('SELECT MAX(seq) m FROM reg').one().m as number) ?? 0;
    this.epoca = this.leer('epoca') ?? '';
    const pu = this.leer('pulsos');
    if (pu) this.pulsos = new Map(JSON.parse(pu));
    const m = this.leer('menu');
    this.menu = m ? JSON.parse(m) : (BASE as unknown as MenuWeb); // sin app conectada todavía, se vende con la carta de siempre
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'P'));
  }
  private leer(k: string): string | undefined {
    return this.sql.exec('SELECT v FROM kv WHERE k=?', k).toArray()[0]?.v as string | undefined;
  }
  private anotar(k: string, v: string) {
    this.sql.exec('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, v);
  }

  /** La primera vez que un negocio se conecta, su clave queda fijada. Después solo entra quien la tenga. */
  private async autorizado(clave: string, ip = ''): Promise<boolean> {
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(clave)) return false;
    const h = await sha(clave);
    const g = this.leer('clave');
    if (g) return g === h;
    if (ip && !(await this.env.PUERTA.getByName('principal').puedeAbrir(ip))) return false; // nadie llena el servidor de negocios falsos
    this.anotar('clave', h);
    this.epoca = crypto.randomUUID();
    this.anotar('epoca', this.epoca);
    return true;
  }
  /**
   * La clave del negocio sola ya no abre: cada equipo tiene además su propia ficha.
   * Un equipo nuevo necesita un pase de un solo uso, que dura diez minutos y lo da un equipo del dueño.
   * Quien se copie el código después no entra, y a quien se saca no le sirve volver a escribirlo.
   */
  private async entra(entrada: string, eq: string, ip: string, pase = '', nombre = ''): Promise<number> {
    const [clave, ficha = ''] = entrada.split('.');
    if (!(await this.autorizado(clave, ip)) || !eq) return 0;
    const f = ficha ? await sha(ficha) : '',
      y = this.sql.exec('SELECT ficha,nivel FROM equipos WHERE id=?', eq).toArray()[0];
    if (y) return y.ficha === f ? (y.nivel as number) : 0;
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(ficha)) return 0;
    if (frenar(this.sql, this.env, `alta:${ip}`, 12, 3600_000)) return 0;
    const ya = Date.now(),
      alta = (nivel: number, por: string) => {
        this.sql.exec(
          'INSERT INTO equipos(id,ficha,nivel,nombre,alta,por) VALUES(?,?,?,?,?,?)',
          eq,
          f,
          nivel,
          nombre.replace(/[<>\u0000-\u001f]/g, ' ').slice(0, 40),
          ya,
          por,
        );
        return nivel;
      };
    if (!this.sql.exec('SELECT 1 FROM equipos LIMIT 1').toArray().length) {
      if (this.seq > 0) this.anotar('mudanza', String(ya + 7 * 86400_000));
      return alta(DUENO, 'primero');
    }
    if (pase) {
      const h = await sha(pase),
        p = this.sql.exec('SELECT nivel,vence,por FROM pases WHERE h=?', h).toArray()[0];
      this.sql.exec('DELETE FROM pases WHERE h=? OR vence<?', h, ya);
      if (p && (p.vence as number) > ya) return alta(p.nivel as number, p.por as string);
    }
    // los equipos que ya estaban conectados antes de que existieran las fichas tienen una semana para sacar la suya
    if (ya < Number(this.leer('mudanza') ?? 0)) return alta(EQUIPO, 'mudanza');
    return 0;
  }
  async nivel(entrada: string, eq: string) {
    return this.entra(entrada, eq, '');
  }
  private cuantosDuenos() {
    return this.sql.exec('SELECT COUNT(*) c FROM equipos WHERE nivel>=?', DUENO).one().c as number;
  }

  async fetch(req: Request): Promise<Response> {
    const u = new URL(req.url);
    const cliente = u.searchParams.get('seguir');
    if (req.headers.get('upgrade') === 'websocket') {
      const par = new WebSocketPair();
      if (u.searchParams.has('carta')) {
        // un celular mirando la carta: se le avisa apenas cambie algo
        if (this.ctx.getWebSockets('carta').length >= 1500) return mal('Lleno', 503);
        this.ctx.acceptWebSocket(par[1], ['carta']);
        par[1].serializeAttachment({ t: 'carta' } satisfies Adj);
        return new Response(null, { status: 101, webSocket: par[0] });
      }
      if (cliente) {
        if (!this.ver(cliente)) return mal('Ese pedido no existe', 404);
        if (this.ctx.getWebSockets(`c:${cliente}`).length > 12) return mal('Demasiadas pantallas abiertas', 429);
        this.ctx.acceptWebSocket(par[1], [`c:${cliente}`]);
        par[1].serializeAttachment({ t: 'cliente', id: cliente } satisfies Adj);
        par[1].send(JSON.stringify(this.verCliente(cliente)));
        return new Response(null, { status: 101, webSocket: par[0] });
      }
      // la clave viaja como subprotocolo: así no queda escrita en ninguna dirección
      const [, clave = '', pase = ''] = (req.headers.get('sec-websocket-protocol') ?? '').split(',').map((x) => x.trim());
      const ip = req.headers.get('cf-connecting-ip') ?? '';
      const id = (u.searchParams.get('eq') ?? '').slice(0, 64),
        sede = (u.searchParams.get('sede') ?? '').slice(0, 24);
      if (!(await this.autorizado(clave.split('.')[0], ip))) return mal('Sin permiso', 401);
      if (this.sacado(id)) {
        par[1].accept();
        par[1].close(4003, 'fuera');
        return new Response(null, { status: 101, webSocket: par[0], headers: { 'sec-websocket-protocol': 'pz' } });
      }
      const nivel = await this.entra(clave, id, ip, pase, u.searchParams.get('nom') ?? '');
      if (!nivel) {
        par[1].accept();
        par[1].close(4004, 'pase');
        return new Response(null, { status: 101, webSocket: par[0], headers: { 'sec-websocket-protocol': 'pz' } });
      }
      this.ctx.acceptWebSocket(par[1], ['equipo', `e:${id}`]);
      par[1].serializeAttachment({ t: 'equipo', nivel, id, sede, todo: u.searchParams.get('todo') === '1' } satisfies Adj);
      // si el mismo equipo dejó una conexión vieja colgada, se suelta
      for (const w of this.ctx.getWebSockets(`e:${id}`))
        if (w !== par[1])
          try {
            w.close(4000, 'otra');
          } catch {
            /* ya cerrada */
          }
      return new Response(null, { status: 101, webSocket: par[0], headers: { 'sec-websocket-protocol': 'pz' } });
    }
    // Camino de respaldo por HTTP, para redes que no dejan pasar conexiones en vivo
    const entrada = (req.headers.get('authorization') ?? '').replace('Bearer ', ''),
      ip = req.headers.get('cf-connecting-ip') ?? '',
      eq = (u.searchParams.get('eq') ?? '').slice(0, 64);
    if (!(await this.autorizado(entrada.split('.')[0], ip))) return mal('Sin permiso', 401);
    if (this.sacado(eq)) return json({ fuera: true }, 403);
    const nivel = await this.entra(entrada, eq, ip, req.headers.get('x-pase') ?? '', u.searchParams.get('nom') ?? '');
    if (!nivel) return json({ pase: true, error: 'Este equipo necesita un código nuevo' }, 401);
    const manda = nivel >= DUENO,
      no = () => mal('Eso solo se hace desde un equipo del dueño', 403);
    if (u.searchParams.has('equipos'))
      return json({ nivel, l: this.sql.exec('SELECT id,nivel,nombre,alta,por FROM equipos ORDER BY alta').toArray() });
    if (u.searchParams.has('pase')) {
      if (!manda) return no();
      const { h, nivel: n } = await cuerpo<{ h: string; nivel: number }>(req, 300);
      if (!/^[a-f0-9]{64}$/.test(h ?? '')) return mal('Inválido');
      this.sql.exec('DELETE FROM pases WHERE vence<?', Date.now());
      this.sql.exec('INSERT OR REPLACE INTO pases(h,nivel,vence,por) VALUES(?,?,?,?)', h, n === DUENO ? DUENO : EQUIPO, Date.now() + 10 * 60_000, eq);
      return json({ ok: true, vence: Date.now() + 10 * 60_000 });
    }
    if (u.searchParams.has('mando')) {
      if (!manda) return no();
      const { id, nivel: n } = await cuerpo<{ id: string; nivel: number }>(req, 300);
      if (n !== DUENO && String(id) !== eq && this.cuantosDuenos() < 2) {
        const s = this.sql.exec('SELECT nivel FROM equipos WHERE id=?', String(id)).toArray()[0];
        if (s?.nivel === DUENO) return mal('Tiene que quedar al menos un equipo del dueño', 409);
      }
      if (String(id) === eq) return mal('Desde este mismo equipo no se puede', 409);
      this.sql.exec('UPDATE equipos SET nivel=? WHERE id=?', n === DUENO ? DUENO : EQUIPO, String(id));
      for (const w of this.ctx.getWebSockets(`e:${String(id)}`)) {
        const a = w.deserializeAttachment() as Extract<Adj, { t: 'equipo' }>;
        w.serializeAttachment({ ...a, nivel: n === DUENO ? DUENO : EQUIPO });
      }
      return json({ ok: true });
    }
    if (u.searchParams.has('ia')) {
      if (frenar(this.sql, this.env, `ia:${eq}`, 40, 3600_000) || frenar(this.sql, this.env, 'ia', 300, 86400_000))
        return mal('Por hoy se acabaron las preguntas a la IA', 429);
      const r = await pensar(this.env, await cuerpo<Pregunta>(req, 16_000));
      return r ? json({ r }) : mal('La IA no contesta ahora', 503);
    }
    if (u.searchParams.has('timbre')) {
      this.latido(u);
      return json({ l: this.porAceptar(), alerta: this.alerta() });
    }
    if (u.searchParams.has('salud')) return json(this.salud());
    if (u.searchParams.has('sacar')) {
      if (!manda) return no();
      const { id } = await cuerpo<{ id: string }>(req, 500);
      this.sacar(String(id ?? '').slice(0, 64));
      return json({ ok: true });
    }
    if (Number(req.headers.get('content-length') ?? 0) > 2_000_000) return mal('Demasiado grande', 413);
    if (u.searchParams.has('aviso')) return json(this.aviso(await cuerpo<AvisoBanco>(req)));
    if (u.searchParams.has('resolver')) return json(this.resolver(await cuerpo<{ id: string; si: boolean; by?: string }>(req)));
    const b = await cuerpo<{ desde: number; epoca?: string; poner?: Poner[]; menu?: MenuWeb; sede?: string }>(req, 2_000_000);
    this.latido(u);
    const r = (b.poner ?? []).slice(0, 100).map((p) => this.poner(p, nivel));
    if (b.menu) this.ponerMenu(b.menu, nivel);
    const desde = b.epoca === this.epoca ? b.desde : 0;
    const f = this.sql
      .exec('SELECT d,seq,c,nivel FROM reg WHERE seq>? ORDER BY seq LIMIT ?', desde, PAGINA)
      .toArray()
      .map((x) => [x.d, x.seq, x.c, x.nivel]);
    return json({ epoca: this.epoca, seq: this.seq, menu: this.menu?.v ?? '', r, f, fin: f.length < PAGINA, esperan: this.esperan() });
  }

  // ------------------------------------------------------------------ equipos y salud
  private sacado(id: string) {
    return !!id && this.sql.exec('SELECT 1 FROM fuera WHERE id=?', id).toArray().length > 0;
  }
  /** Se perdió un celular: apenas se conecte, borra lo que tiene y queda por fuera. Los demás siguen trabajando. */
  private sacar(id: string) {
    if (!id) return;
    this.sql.exec('INSERT OR REPLACE INTO fuera(id,at) VALUES(?,?)', id, Date.now());
    this.sql.exec('DELETE FROM equipos WHERE id=?', id);
    this.pulsos.delete(id);
    this.anotar('pulsos', JSON.stringify([...this.pulsos]));
    for (const w of this.ctx.getWebSockets(`e:${id}`))
      try {
        w.close(4003, 'fuera');
      } catch {
        /* ya cerrada */
      }
  }
  /** Una falla de la app o de la página. Se cuentan juntas las iguales y nunca se guardan datos de nadie. */
  falla(x: { de: string; v: string; msg: string }, ip: string) {
    if (frenar(this.sql, this.env, `f:${ip}`, 20, 3600_000)) return;
    const l = (t: unknown, n: number) =>
        String(t ?? '')
          .replace(/[\u0000-\u001f<>]/g, ' ')
          .replace(/\S+@\S+/g, '·')
          .replace(/\d{5,}/g, '·')
          .slice(0, n),
      msg = l(x.msg, 300),
      de = x.de === 'app' ? 'app' : 'web',
      ya = Date.now();
    if (!msg.trim()) return;
    this.sql.exec(
      'INSERT INTO falla(k,de,v,msg,n,at,desde) VALUES(?,?,?,?,1,?,?) ON CONFLICT(k) DO UPDATE SET n=n+1, at=excluded.at, v=excluded.v',
      `${de}|${msg.slice(0, 160)}`,
      de,
      l(x.v, 24),
      msg,
      ya,
      ya,
    );
    this.sql.exec('DELETE FROM falla WHERE at<? OR k NOT IN (SELECT k FROM falla ORDER BY at DESC LIMIT 60)', ya - 14 * 86400_000);
  }
  private alerta() {
    const f = this.sql.exec('SELECT COUNT(*) c FROM freno WHERE k LIKE ? AND at>?', 'f:%', Date.now() - 600_000).toArray()[0]?.c as
      number | undefined;
    return (f ?? 0) >= 10 ? 'La página está fallando. Revisa Negocio, Salud' : undefined;
  }
  private salud() {
    const ya = Date.now(),
      c = (q: string, ...a: (string | number)[]) => this.sql.exec(q, ...a).one().c as number;
    return {
      hora: ya,
      peso: this.sql.databaseSize,
      registros: c('SELECT COUNT(*) c FROM reg'),
      pedidos: c('SELECT COUNT(*) c FROM web WHERE at>?', ya - 86400_000),
      equipos: this.ctx.getWebSockets('equipo').length,
      modo: this.modo(),
      lector: this.lector(),
      fallas: this.sql.exec('SELECT de,v,msg,n,at,desde FROM falla ORDER BY at DESC LIMIT 30').toArray(),
    };
  }

  webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    const a = ws.deserializeAttachment() as Adj;
    if (a?.t !== 'equipo' || typeof msg !== 'string' || msg.length > 900_000) return;
    let m: any;
    try {
      m = JSON.parse(msg);
    } catch {
      return;
    }
    if (m.k === 'poner') return ws.send(JSON.stringify(this.poner(m, a.nivel, ws)));
    if (m.k === 'menu') {
      this.ponerMenu(m.menu, a.nivel);
      return ws.send(JSON.stringify({ k: 'menuok', v: this.menu?.v ?? '' }));
    }
    if (m.k === 'hola') {
      ws.serializeAttachment({ ...a, al: true });
      const desde = m.epoca === this.epoca ? Number(m.desde) || 0 : 0;
      ws.send(JSON.stringify({ k: 'hola', epoca: this.epoca, seq: this.seq, menu: this.menu?.v ?? '', hora: Date.now(), desde, nivel: a.nivel }));
      for (let s = desde; ;) {
        const f = this.sql.exec('SELECT d,seq,c,nivel FROM reg WHERE seq>? ORDER BY seq LIMIT ?', s, PAGINA).toArray();
        const fin = f.length < PAGINA;
        ws.send(JSON.stringify({ k: 'lote', f: f.map((x) => [x.d, x.seq, x.c, x.nivel]), fin }));
        if (fin) {
          ws.send(JSON.stringify({ k: 'esperan', l: this.esperan() }));
          this.hayCocina();
          return;
        }
        s = f[f.length - 1].seq as number;
      }
    }
  }
  webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1006 ? 1000 : code);
    } catch {
      /* ya cerrada */
    }
  }
  webSocketError() {
    /* el equipo vuelve a conectarse solo */
  }

  /** El servidor no puede leer lo que guarda, pero sí sabe quién lo mandó: con cada registro viaja el mando del equipo que lo escribió. */
  private poner(m: Poner, nivel: number, de?: WebSocket) {
    if (typeof m.d !== 'string' || typeof m.c !== 'string' || m.d.length > 80 || /^[wg]\//.test(m.d)) return { k: 'mal', n: m.n, d: m.d };
    const cur = this.sql.exec('SELECT seq,c,nivel FROM reg WHERE d=?', m.d).toArray()[0];
    if (cur && cur.c === m.c) return { k: 'ok', n: m.n, d: m.d, seq: cur.seq }; // reintento de algo que ya había llegado
    if (cur && cur.seq !== m.base) return { k: 'no', n: m.n, d: m.d, seq: cur.seq, c: cur.c, nivel: cur.nivel };
    const seq = this.escribir(m.d, m.c, de, nivel);
    if (m.pub) this.publicarEstado(m.pub);
    return { k: 'ok', n: m.n, d: m.d, seq };
  }
  private escribir(d: string, c: string, de?: WebSocket, nivel: number | null = null) {
    const seq = ++this.seq;
    this.sql.exec(
      'INSERT INTO reg(d,seq,c,nivel) VALUES(?,?,?,?) ON CONFLICT(d) DO UPDATE SET seq=excluded.seq,c=excluded.c,nivel=excluded.nivel',
      d,
      seq,
      c,
      nivel,
    );
    const t = JSON.stringify({ k: 'f', f: [d, seq, c, nivel] });
    for (const w of this.ctx.getWebSockets('equipo'))
      if (w !== de && (w.deserializeAttachment() as { al?: boolean })?.al)
        try {
          w.send(t);
        } catch {
          /* se pondrá al día al volver */
        }
    return seq;
  }
  /**
   * La carta que ve el público. Precios, nombres e ingredientes solo los cambia un equipo del dueño.
   * Cualquier equipo puede decir que algo se acabó o que ya volvió: eso no espera al dueño.
   */
  private ponerMenu(m: MenuWeb, nivel: number) {
    if (!m || typeof m.v !== 'string' || !Array.isArray(m.platos) || !Array.isArray(m.sedes) || m.platos.length > 400) return;
    if (nivel >= DUENO || !this.leer('menu')) {
      if (this.menu && this.leer('menu') && m.v <= this.menu.v) return;
      this.menu = m;
    } else {
      const ag = new Map(m.platos.map((p) => [p.id, p.ag])),
        y = this.menu!;
      if (y.platos.every((p) => !ag.has(p.id) || JSON.stringify(p.ag ?? {}) === JSON.stringify(ag.get(p.id) ?? {}))) return;
      this.menu = { ...y, platos: y.platos.map((p) => (ag.has(p.id) ? { ...p, ag: ag.get(p.id) } : p)) }; // la versión no sube: la del dueño siempre entra después
    }
    this.anotar('menu', JSON.stringify(this.menu));
    for (const w of this.ctx.getWebSockets('carta'))
      try {
        w.send('carta');
      } catch {
        /* se fue */
      }
  }

  // ------------------------------------------------------------------ página de pedidos
  private modo() {
    return this.env.AMBIENTE === 'pruebas' ? ('pruebas' as const) : this.menu?.oficial ? ('oficial' as const) : ('ensayo' as const);
  }
  /** Un pedido siempre entra: lo único que lo impide es que el dueño ponga la sede en pausa. */
  private hojas = new Map<string, { k: string; h: string }>();
  /** La página ya dibujada con la carta de ahora. Se dibuja una vez y se repite hasta que algo cambie. */
  hoja(ruta: string, pasarela: boolean): { menu: string; html: string } {
    const m = { ...this.verMenu(), pasarela },
      menu = JSON.stringify(m);
    if (!ruta) return { menu, html: '' };
    let x = this.hojas.get(ruta);
    if (x?.k !== menu) {
      let h = '';
      try {
        h = dibuja(ruta, m as never);
      } catch (e) {
        console.error('dibujar', ruta, e);
      }
      x = { k: menu, h };
      if (this.hojas.size > 12) this.hojas.clear();
      this.hojas.set(ruta, x);
    }
    return { menu, html: x!.h };
  }
  /** Minutos que se le prometen a quien pide ahora: lo que tarda la cocina, un margen y lo que ya hay en fila. */
  private demora(sede: string, prep = 10) {
    const cola = (
      this.sql
        .exec('SELECT v FROM web WHERE at>?', Date.now() - 4 * 3600_000)
        .toArray()
        .map((x) => JSON.parse(x.v as string)) as Seguimiento[]
    ).filter((x) => x.sede === sede && x.estado === 'preparando').length;
    return prep + 5 + Math.min(20, cola * 3);
  }
  verMenu() {
    if (!this.menu) return null;
    const modo = this.modo();
    // la llave y el nombre del titular no se publican: solo los ve quien ya hizo un pedido
    return {
      ...this.menu,
      oficial: undefined,
      modo,
      dia: diaDe(this.menu.corte),
      sedes: this.menu.sedes.map((s) => {
        const h = enHorario(s.abre, s.cierra);
        return {
          ...s,
          llave: undefined,
          bre: !!s.llave?.valor,
          demora: this.demora(s.id, s.prep),
          camino: CAMINO,
          abierto: s.web,
          porque: !s.web ? 'pausa' : '',
          para: s.web && !h ? abreA(s.abre!) : undefined,
        };
      }),
    };
  }
  /** Al conectar la app por primera vez, lo que estaba esperando pasa completo a su sala. */
  entregar() {
    const l = this.sql.exec("SELECT w.id,w.at,w.v,r.c FROM web w JOIN reg r ON r.d='w/'||w.id ORDER BY w.at").toArray() as {
      id: string;
      at: number;
      v: string;
      c: string;
    }[];
    const e = this.sql.exec('SELECT e.id,e.at,e.valor,e.ip,e.c,w.v FROM espera e JOIN web w ON w.id=e.id').toArray() as unknown as Mudan['e'];
    return { l, e, num: this.sql.exec("SELECT k,v FROM kv WHERE k LIKE 'num:%'").toArray() as { k: string; v: string }[] };
  }
  recibir(x: Mudan, mudanza = false) {
    for (const p of x.l) {
      if (this.ver(p.id)) continue;
      const s = JSON.parse(p.v) as Seguimiento;
      this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.id, p.at, p.v);
      if (!mudanza || ((s.estado === 'nuevo' || (s.estado === 'preparando' && s.pagado && !s.visto)) && p.at > Date.now() - 86400_000))
        this.escribir(`w/${p.id}`, p.c);
    }
    // los que están pagando siguen su cuenta en la sala nueva: nadie pierde su plata porque el dueño cambie de equipo
    for (const p of x.e ?? []) {
      if (this.ver(p.id)) continue;
      this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.id, p.at, p.v);
      this.sql.exec('INSERT OR IGNORE INTO espera(id,at,valor,ip,c) VALUES(?,?,?,?,?)', p.id, p.at, p.valor, p.ip, p.c);
    }
    if (x.e?.length) {
      void this.ctx.storage.setAlarm(Date.now() + 60_000);
      this.avisarEspera();
    }
    for (const n of x.num) if (!this.leer(n.k)) this.anotar(n.k, n.v);
  }
  soltar() {
    this.sql.exec('DELETE FROM web');
    this.sql.exec("DELETE FROM reg WHERE d LIKE 'w/%'");
    for (const w of this.ctx.getWebSockets())
      try {
        w.close(4001, 'otra sala');
      } catch {
        /* ya cerrada */
      }
  }
  /** Para el timbre del equipo con la app cerrada: solo lo que ya hay que atender. */
  private porAceptar() {
    const ya = Date.now(),
      n = (id: string) => this.menu?.sedes.find((s) => s.id === id)?.nombre ?? '',
      C: Record<string, string> = { aqui: 'para comer aquí', llevar: 'para llevar', domicilio: 'domicilio' };
    return (
      this.sql
        .exec('SELECT v FROM web WHERE at>? ORDER BY at', ya - 86400_000)
        .toArray()
        .map((x) => JSON.parse(x.v as string)) as Seguimiento[]
    )
      .filter(
        (s) =>
          (s.estado === 'nuevo' && !(s.canal === 'aqui' && !s.pagado) && (!s.para || s.para - ya < 600_000)) ||
          (s.pagado && !s.visto && s.estado === 'preparando'),
      )
      .map((s) => ({ t: `${n(s.sede)}, ${C[s.canal] ?? ''}, $${s.total.toLocaleString('es-CO')}${s.pagado ? ', pagado' : ''}` }));
  }
  // ------------------------------------------------------------------ primero se paga, después se cocina
  private leerEspera(id: string) {
    return this.sql.exec('SELECT id,at,valor,ip,c FROM espera WHERE id=?', id).toArray()[0] as
      { id: string; at: number; valor: number; ip: string; c: string } | undefined;
  }
  private guardarWeb(s: Seguimiento) {
    this.sql.exec('UPDATE web SET v=? WHERE id=?', JSON.stringify(s), s.id);
    const n = JSON.stringify(this.verCliente(s.id));
    for (const w of this.ctx.getWebSockets(`c:${s.id}`))
      try {
        w.send(n);
      } catch {
        /* se fue */
      }
  }
  /** Un teléfono con la app cerrada también cuenta: pregunta cada pocos segundos y timbra. */
  private latido(u: URL) {
    const eq = (u.searchParams.get('eq') ?? '').slice(0, 64),
      ya = Date.now();
    if (!eq) return;
    const lector = u.searchParams.get('lector') === '1',
      x = this.pulsos.get(eq);
    this.pulsos.set(eq, { at: ya, sede: (u.searchParams.get('sede') ?? '').slice(0, 24), todo: u.searchParams.get('todo') === '1', lector });
    if (!x || ya - x.guardado! > 60_000 || x.lector !== lector) {
      this.pulsos.get(eq)!.guardado = ya;
      this.anotar('pulsos', JSON.stringify([...this.pulsos]));
    } else this.pulsos.get(eq)!.guardado = x.guardado;
    this.hayCocina();
  }
  private pulsos = new Map<string, { at: number; sede: string; todo: boolean; lector: boolean; guardado?: number }>();
  private vivos() {
    const ya = Date.now();
    return [...this.pulsos.values()].filter((p) => ya - p.at < 150_000);
  }
  /** ¿Hay alguien del negocio pendiente de esta sede ahora mismo? Sin eso no se le recibe plata a nadie. */
  private atiende(sede: string) {
    const ya = Date.now(),
      cubre = (x: { sede: string; todo?: boolean }) => x.sede === sede || !!x.todo;
    if (this.vivos().some(cubre)) return true;
    return this.ctx.getWebSockets('equipo').some((w) => {
      const a = w.deserializeAttachment() as Extract<Adj, { t: 'equipo' }>;
      if (!a?.al || !cubre(a)) return false;
      const p = this.ctx.getWebSocketAutoResponseTimestamp(w);
      return !p || ya - p.getTime() < 90_000;
    });
  }
  private lector() {
    return this.vivos().some((p) => p.lector);
  }
  /** A quien estaba esperando a la cocina se le abre el pago, y desde ahí corre su tiempo. */
  private hayCocina() {
    for (const e of this.sql.exec('SELECT id FROM espera').toArray()) {
      const s = this.ver(e.id as string);
      if (s?.estado === 'porpagar' && !s.vence && this.atiende(s.sede)) {
        s.vence = Date.now() + PAGAR_MS;
        this.guardarWeb(s);
        void this.despertar(s.vence);
        this.avisarEspera();
      }
    }
    for (const x of this.sql.exec('SELECT v FROM web WHERE at>?', Date.now() - 86400_000).toArray()) {
      const s = JSON.parse(x.v as string) as Seguimiento;
      if (s.estado === 'nuevo' && s.pagado && !(s.para && s.para > Date.now()) && this.atiende(s.sede))
        this.guardarWeb({ ...s, estado: 'preparando', desde: s.desde ?? Date.now() });
    }
  }
  private async despertar(en: number) {
    const a = await this.ctx.storage.getAlarm();
    if (!a || a > en) await this.ctx.storage.setAlarm(en + 500);
  }
  async alarm() {
    const ya = Date.now();
    let prox = Infinity;
    for (const e of this.sql.exec('SELECT id,at FROM espera').toArray()) {
      const s = this.ver(e.id as string);
      if (!s || !['porpagar', 'vencido'].includes(s.estado)) {
        this.sql.exec('DELETE FROM espera WHERE id=?', e.id as string);
        continue;
      }
      const fin = s.vence ?? (e.at as number) + 3600_000;
      if (s.estado === 'porpagar' && fin <= ya) {
        s.estado = 'vencido';
        s.vence = fin;
        this.guardarWeb(s);
      }
      if (s.estado === 'vencido' && fin + TARDE_MS <= ya) {
        this.sql.exec('DELETE FROM espera WHERE id=?', s.id);
        continue;
      } // los datos de quien no pagó no se guardan
      prox = Math.min(prox, s.estado === 'porpagar' ? fin : fin + TARDE_MS);
    }
    this.avisarEspera();
    this.limpiar();
    await this.ctx.storage.setAlarm(Math.min(prox, ya + 6 * 3600_000) + 500);
  }
  /** Los datos del cliente no se quedan para siempre: la app ya tiene el pedido cifrado, aquí sobra. */
  private limpiar() {
    const ya = Date.now(),
      dia = 86400_000;
    this.sql.exec('DELETE FROM contado WHERE at<?', ya - 4 * 3600_000);
    for (const w of this.sql.exec('SELECT id,at FROM web WHERE at<?', ya - 7 * dia).toArray()) {
      this.sql.exec('DELETE FROM reg WHERE d IN (?,?)', `w/${w.id}`, `g/${w.id}/dev`);
      this.sql.exec('DELETE FROM reg WHERE d=?', `g/${w.id}/fin`);
      if ((w.at as number) < ya - 400 * dia) this.sql.exec('DELETE FROM web WHERE id=?', w.id as string);
    }
  }
  /** Lo que el equipo ve de quienes están pagando: aún no son pedidos. */
  esperan() {
    return (this.sql.exec('SELECT id,at,valor,c FROM espera ORDER BY at').toArray() as { id: string; at: number; valor: number; c: string }[])
      .map((e) => {
        const s = this.ver(e.id)!,
          c = JSON.parse(e.c) as { nombre: string; celular?: string };
        return {
          id: e.id,
          sede: s.sede,
          numero: s.numero,
          nombre: c.nombre,
          celular: c.celular,
          valor: e.valor,
          at: e.at,
          estado: s.estado,
          aviso: s.aviso,
          quien: s.quien,
          lector: this.lector(),
        };
      })
      .filter((e) => e.estado === 'porpagar' || e.aviso);
  }
  private avisarEspera() {
    const t = JSON.stringify({ k: 'esperan', l: this.esperan() });
    for (const w of this.ctx.getWebSockets('equipo'))
      if ((w.deserializeAttachment() as { al?: boolean })?.al)
        try {
          w.send(t);
        } catch {
          /* se pone al día al volver */
        }
  }

  /** Llegó el aviso del banco desde el teléfono del negocio. El valor es único, así que dice de quién es. Repetirlo no paga dos veces. */
  aviso(a: AvisoBanco): { usado: boolean; pedido?: string } {
    const id = String(a?.id ?? '').slice(0, 80),
      k = `av:${id}`,
      at = Number(a?.at) || Date.now(),
      texto = String(a?.texto ?? '').slice(0, 700);
    if (!id) return { usado: false };
    const ya = this.leer(k);
    if (ya) return { usado: true, pedido: ya };
    const v = entro(texto);
    if (!v || Date.now() - at > TARDE_MS) return { usado: false };
    const l = (this.sql.exec('SELECT id,at,valor,c FROM espera').toArray() as { id: string; at: number; valor: number; c: string }[]).filter(
      (e) => e.at < at + 60_000 && ['porpagar', 'vencido'].includes(this.ver(e.id)?.estado ?? ''),
    );
    let x = l.filter((e) => e.valor === v);
    if (!x.length) {
      // pagó el valor redondo en vez del exacto: solo si no hay duda de quién es
      const t = ` ${llanoS(texto).replace(/[^a-z ]/g, ' ')} `;
      const r = l.filter((e) => {
        const s = this.ver(e.id)!;
        return e.valor + (s.ajuste ?? 0) === v;
      });
      x = r.filter((e) => {
        const s = this.ver(e.id)!,
          n = llanoS(s.quien || (JSON.parse(e.c) as { nombre: string }).nombre).split(/\s+/)[0];
        return n.length > 2 && t.includes(` ${n} `);
      });
    }
    // el mismo pago avisado dos veces (la app del banco y su mensaje) no se le ofrece a nadie más
    const huella = `${v}|${llanoS(texto)
      .replace(/[^a-z]/g, '')
      .slice(0, 60)}`;
    if (!x.length && this.vistos.get(huella) && Date.now() - this.vistos.get(huella)! < 10 * 60_000) return { usado: true };
    if (x.length !== 1) return { usado: false };
    this.vistos.set(huella, Date.now());
    this.anotar(k, x[0].id);
    this.confirmar(x[0].id, { id: `av-${id}`, monto: v, cuenta: 'Llave Bre-B', at });
    return { usado: true, pedido: x[0].id };
  }
  private vistos = new Map<string, number>();
  /** Una persona miró su banco y dijo sí o no. */
  resolver(x: { id: string; si: boolean; by?: string }) {
    const e = this.leerEspera(String(x.id)),
      s = this.ver(String(x.id));
    if (!e || !s || !['porpagar', 'vencido'].includes(s.estado)) return { ok: false };
    if (x.si)
      this.confirmar(e.id, {
        id: `mano-${e.id}`,
        monto: e.valor,
        cuenta: 'Llave Bre-B',
        at: Date.now(),
        by: String(x.by ?? '').slice(0, 64) || undefined,
      });
    else {
      this.guardarWeb({ ...s, aviso: undefined, noVemos: Date.now(), vence: Math.max(s.vence ?? 0, Date.now() + 10 * 60_000), estado: 'porpagar' });
      this.avisarEspera();
    }
    return { ok: true };
  }
  /** Pagado: ahora sí es un pedido. Entra a todos los equipos listo para la plancha. */
  private confirmar(id: string, p: { id: string; monto: number; cuenta: string; at: number; by?: string }) {
    const e = this.leerEspera(id),
      s = this.ver(id);
    if (!e || !s) return false;
    const m = this.menu?.sedes.find((x) => x.id === s.sede),
      ya = Date.now(),
      espera = !!s.para && s.para > ya;
    const min = this.demora(s.sede, m?.prep) + (s.canal === 'domicilio' ? CAMINO : 0);
    this.escribir(`w/${id}`, JSON.stringify({ ...JSON.parse(e.c), pagadoAt: ya, min: espera ? undefined : min, pagos: [p] }));
    this.sql.exec('DELETE FROM espera WHERE id=?', id);
    this.guardarWeb({
      ...s,
      pagado: true,
      pagadoAt: ya,
      min: espera ? undefined : min,
      desde: ya,
      vence: undefined,
      aviso: undefined,
      quien: undefined,
      noVemos: undefined,
      estado: !espera && this.atiende(s.sede) ? 'preparando' : 'nuevo',
    });
    this.avisarEspera();
    return true;
  }
  /** Un pago aprobado por la pasarela. */
  cobro(id: string, tx: string, valor: number, metodo: string) {
    const s = this.ver(id);
    if (!s || valor < s.total) return false;
    return s.pagado ? true : this.confirmar(id, { id: `pas-${tx}`, monto: valor, cuenta: metodo, at: Date.now() });
  }
  /** El cliente dice que ya envió la plata. No paga nada: solo le avisa a la caja que mire su banco. */
  avise(id: string, quien: string) {
    const s = this.ver(id);
    if (!s || !this.leerEspera(id) || (s.estado === 'porpagar' && !s.vence) || frenar(this.sql, this.env, `a:${id}`, 6, 600_000))
      return s && this.verCliente(id);
    this.guardarWeb({
      ...s,
      aviso: s.aviso ?? Date.now(),
      quien: quien || s.quien,
      vence: Math.max(s.vence ?? 0, Date.now() + 10 * 60_000),
      estado: 'porpagar',
      noVemos: undefined,
    });
    this.avisarEspera();
    void this.despertar(Date.now() + 10 * 60_000);
    return this.verCliente(id);
  }
  /** Se equivocó y quiere cambiarlo: este se cierra. Si de todas formas llega la plata, todavía se reconoce. */
  suelta(id: string) {
    const s = this.ver(id);
    if (s && s.estado === 'porpagar' && !s.aviso) {
      this.guardarWeb({ ...s, estado: 'vencido', vence: Date.now() });
      this.avisarEspera();
    }
    return s && this.verCliente(id);
  }
  /** En efectivo nadie ha pagado: mientras la sede no lo acepte, el cliente lo cancela solo. */
  cancela(id: string) {
    const s = this.ver(id);
    if (s && s.pago === 'efectivo' && s.estado === 'nuevo' && !s.pagado) {
      const at = Date.now();
      this.guardarWeb({ ...s, estado: 'cancelado', motivo: 'Lo cancelaste', finAt: at });
      this.escribir(`g/${id}/fin`, JSON.stringify({ id, at }));
    }
    return s && this.verCliente(id);
  }
  /** A dónde le devolvemos la plata a un cliente. Se escribe una sola vez: nadie que tenga el enlace puede cambiarla después. */
  devolverA(id: string, llave: string) {
    const s = this.ver(id);
    if (!s || !s.devol || s.devol.estado === 'hecha' || s.devol.llave || llave.length < 5) return s && this.verCliente(id);
    this.guardarWeb({ ...s, devol: { ...s.devol, llave } });
    this.escribir(`g/${id}/dev`, JSON.stringify({ id, llave, at: Date.now() }));
    return this.verCliente(id);
  }
  /** Con lo que solo sirve mientras se paga: la llave, el QR y si hay quien confirme. Sale del menú de ahora, no del celular del cliente. */
  verCliente(id: string): Seguimiento | null {
    const s = this.ver(id);
    if (!s || s.estado !== 'porpagar') return s;
    const l = this.menu?.sedes.find((x) => x.id === s.sede)?.llave;
    return {
      ...s,
      ahora: Date.now(),
      cocina: !!s.vence,
      solo: this.lector(),
      pagar:
        s.vence && l
          ? { llave: l.valor, nombre: l.nombre, banco: l.banco, qr: l.qr ? (qrConValor(l.qr, s.total) ?? undefined) : undefined }
          : undefined,
    };
  }

  pedir(p: PedidoNuevo, ip: string): { error: string; status?: number } | Seguimiento {
    const m = this.menu;
    if (!m) return { error: 'Aún no recibimos pedidos por aquí', status: 503 };
    if (!/^[A-Za-z0-9-]{16,40}$/.test(p.idem ?? '')) return { error: 'Pedido inválido' };
    if (this.modo() === 'ensayo') return { error: 'Todavía no abrimos los pedidos en línea. Muy pronto', status: 409 };
    const ya = this.ver(p.idem);
    if (ya) return this.verCliente(p.idem)!; // el mismo envío repetido no crea dos pedidos
    const s = m.sedes.find((x) => x.id === p.sede);
    if (!s) return { error: 'Elige una sede' };
    if (!s.web) return { error: 'Esta sede no está recibiendo pedidos en este momento', status: 409 };
    const para = enHorario(s.abre, s.cierra) ? undefined : abreA(s.abre!);
    if (para && p.canal === 'aqui')
      return { error: 'El local está cerrado. Puedes pedir para llevar o a domicilio, para cuando abramos', status: 409 };
    if (frenar(this.sql, this.env, `p:${ip}`, 20, 600_000)) return { error: 'Son muchos pedidos seguidos. Espera unos minutos', status: 429 };
    const t = (x: unknown, n: number) =>
      String(x ?? '')
        .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
        .trim()
        .slice(0, n);
    const nombre = t(p.nombre, 40),
      celular = String(p.celular ?? '')
        .replace(/\D/g, '')
        .slice(-10),
      direccion = t(p.direccion, 160);
    if (!nombre) return { error: 'Falta tu nombre' };
    if (!s.canales.includes(p.canal)) return { error: 'Esa forma de entrega no está disponible' };
    if (p.canal !== 'aqui' && !/^3\d{9}$/.test(celular)) return { error: 'Revisa tu celular: son 10 números' };
    if (p.canal === 'domicilio' && direccion.length < 8) return { error: 'Falta la dirección completa' };
    const efectivo = p.pago === 'efectivo',
      deja = { aqui: s.pagos?.caja, llevar: s.pagos?.recoger, domicilio: s.pagos?.entrega }[p.canal] !== false;
    if (efectivo && !deja) return { error: 'En esta sede no se recibe efectivo así. Elige otra forma de pago', status: 409 };
    if (!efectivo && !s.llave?.valor && !this.env.WOMPI_PUB)
      return { error: `En ${s.nombre} todavía no podemos recibir pagos por la página. Llámanos y te atendemos`, status: 409 };
    if (!['llave', 'pasarela', 'efectivo'].includes(p.pago)) return { error: 'La página se actualizó. Recárgala para seguir', status: 409 };
    if ((p.pago === 'llave' && !s.llave?.valor) || (p.pago === 'pasarela' && !this.env.WOMPI_PUB)) return { error: 'Elige cómo pagas' };
    const abiertos = (this.sql.exec('SELECT id,ip,c FROM espera').toArray() as { id: string; ip: string; c: string }[]).filter(
      (e) => this.ver(e.id)?.estado === 'porpagar',
    );
    if (
      this.env.SIN_LIMITE !== '1' &&
      (abiertos.filter((e) => e.ip === ip).length >= 8 ||
        (celular && abiertos.filter((e) => (JSON.parse(e.c) as { celular?: string }).celular === celular).length >= 2))
    )
      return { error: 'Ya tienes pedidos sin pagar. Paga o espera a que se venzan', status: 429 };
    // en efectivo nadie ha pagado todavía: uno a la vez por celular, y la sede lo confirma antes de cocinar
    if (efectivo && p.canal !== 'aqui' && this.env.SIN_LIMITE !== '1') {
      const l = (
        this.sql.exec('SELECT id,ip,cel FROM contado WHERE at>?', Date.now() - 4 * 3600_000).toArray() as { id: string; ip: string; cel: string }[]
      ).filter((c) => this.ver(c.id)?.estado === 'nuevo');
      if (l.some((c) => c.cel === celular) || l.filter((c) => c.ip === ip).length >= 4)
        return { error: 'Ya tienes un pedido en efectivo por confirmar. Espera a que la sede te responda', status: 429 };
    }
    if (abiertos.length >= 300) return { error: 'Hay muchos pedidos en este momento. Intenta en unos minutos', status: 429 };
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > 30) return { error: 'Tu pedido está vacío' };
    const dia = diaDe(m.corte, para);
    const items: any[] = [];
    // los precios salen del menú, nunca de lo que mande el celular del cliente
    for (const i of p.items) {
      const buscar = (id: string) => {
        const x = m.platos.find((y) => y.id === id);
        const ag = x?.ag?.[s.id];
        return x && x.precio[s.id] > 0 && ag !== 'siempre' && ag !== dia ? x : null;
      };
      const x = buscar(i.id),
        qty = Math.floor(Number(i.qty));
      if (!x) return { error: `${m.platos.find((y) => y.id === i.id)?.nombre ?? 'Un producto'} se acabó. Quítalo para seguir`, status: 409 };
      if (!(qty >= 1 && qty <= 20)) return { error: 'Revisa las cantidades' };
      const extras = [];
      for (const e of (i.extras ?? []).slice(0, 6)) {
        const y = buscar(e);
        if (!y) return { error: 'Un adicional se acabó. Quítalo para seguir', status: 409 };
        extras.push({ productId: y.id, name: y.nombre, price: y.precio[s.id] });
      }
      const sin = (i.sin ?? []).filter((q) => x.ing?.includes(q)).slice(0, 12);
      const note = [...sin.map((q) => `Sin ${(x.ingc?.[x.ing!.indexOf(q)] ?? q).toLowerCase()}`), t(i.nota, 80)].filter(Boolean).join(', ');
      items.push({
        id: `r${items.length}`,
        productId: x.id,
        name: x.nombre,
        price: x.precio[s.id],
        qty,
        note: note || undefined,
        extras: extras.length ? extras : undefined,
      });
    }
    const valor = (r: any) => (r.price + (r.extras ?? []).reduce((a: number, e: any) => a + e.price, 0)) * r.qty;
    const subtotal = items.reduce((a, r) => a + valor(r), 0);
    if (p.canal === 'domicilio' && s.minimo && subtotal < s.minimo) return { error: `El domicilio es desde $${s.minimo.toLocaleString('es-CO')}` };
    const va = p.canal === 'domicilio' ? envio(s, p) : { valor: 0 },
      domicilio = va.valor;
    if ('lejos' in va && va.lejos) return { error: `Por ahora ${s.nombre} no alcanza a llegar hasta allá. Puedes pasar por él`, status: 409 };
    const k = `num:${s.id}`;
    const [d0, n0] = (this.leer(k) ?? '|0').split('|');
    const numero = d0 === dia ? Number(n0) + 1 : 1;
    this.anotar(k, `${dia}|${numero}`);
    const at = Date.now(),
      punto = p.canal === 'aqui' && p.punto && p.punto >= 1 && p.punto <= 6 ? p.punto : undefined;
    // cada pedido por pagar tiene un valor que nadie más tiene: así el aviso del banco dice solo de quién es. Siempre es unos pesos menos, nunca más.
    // Se quita lo mínimo: el primer peso libre. Un precio cerrado ($17.000) se confunde con cualquier transferencia; $16.999 no.
    // Tampoco se repite el valor de lo que se pagó hace poco: el banco a veces avisa dos veces de la misma plata.
    let ajuste = 0;
    if (p.pago === 'llave') {
      const usados = new Set(
          this.sql
            .exec('SELECT valor FROM espera')
            .toArray()
            .map((e) => e.valor as number),
        ),
        bruto = subtotal + domicilio;
      for (const x of this.sql.exec('SELECT v FROM web WHERE at>?', Date.now() - 6 * 3600_000).toArray()) {
        const w = JSON.parse(x.v as string) as Seguimiento;
        if (w.pagadoAt && w.pagadoAt > Date.now() - TARDE_MS) usados.add(w.total);
      }
      for (let d = 1; d <= 297 && !ajuste; d++) if (!usados.has(bruto - d) && (bruto - d) % 50 !== 0) ajuste = d;
      if (!ajuste) return { error: 'Hay muchos pedidos en este momento. Intenta en unos minutos', status: 429 };
    }
    const total = subtotal + domicilio - ajuste,
      vence = !efectivo && this.atiende(s.id) ? at + PAGAR_MS : undefined,
      lugar =
        p.canal === 'domicilio' && esLugar(p.lugar)
          ? { lat: Math.round(p.lugar.lat * 1e5) / 1e5, lng: Math.round(p.lugar.lng * 1e5) / 1e5 }
          : undefined;
    const seg: Seguimiento = {
      id: p.idem,
      numero,
      sede: s.id,
      canal: p.canal,
      punto,
      estado: efectivo ? 'nuevo' : 'porpagar',
      at,
      subtotal,
      domicilio,
      ajuste: ajuste || undefined,
      total,
      pago: p.pago,
      para,
      vence,
      items: items.map((r) => ({
        nombre: r.name,
        qty: r.qty,
        valor: valor(r),
        detalle: [r.note, ...(r.extras ?? []).map((e: any) => `con ${e.name.toLowerCase()}`)].filter(Boolean).join(', ') || undefined,
      })),
    };
    this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.idem, at, JSON.stringify(seg));
    const billete = efectivo && Number(p.billete) >= total && Number(p.billete) <= 500_000 ? Math.round(Number(p.billete)) : undefined;
    const crudo = JSON.stringify({
      id: p.idem,
      sede: s.id,
      numero,
      dia,
      at,
      para,
      canal: p.canal,
      punto,
      items,
      subtotal,
      domicilio,
      ajuste: ajuste || undefined,
      nombre,
      celular: celular || undefined,
      direccion: direccion || undefined,
      nota: t(p.nota, 140) || undefined,
      pago: p.pago,
      billete,
      lugar,
      aPie: 'min' in va ? va.min : undefined,
      cerca: p.canal === 'domicilio' && !lugar && p.cerca ? true : undefined,
    });
    if (efectivo) {
      this.sql.exec('INSERT INTO contado(id,at,ip,cel) VALUES(?,?,?,?)', p.idem, at, ip, celular);
      this.escribir(`w/${p.idem}`, crudo);
      return this.verCliente(p.idem)!;
    }
    this.sql.exec('INSERT INTO espera(id,at,valor,ip,c) VALUES(?,?,?,?,?)', p.idem, at, total, ip, crudo);
    void this.despertar(vence ?? at + 3600_000);
    this.avisarEspera();
    return this.verCliente(p.idem)!;
  }
  ver(id: string): Seguimiento | null {
    const f = this.sql.exec('SELECT v FROM web WHERE id=?', id).toArray()[0];
    return f ? JSON.parse(f.v as string) : null;
  }
  private publicarEstado(p: NonNullable<Poner['pub']>) {
    const s = this.ver(p.id);
    if (!s) return;
    if (['porpagar', 'vencido'].includes(s.estado)) return; // sin pago no hay pedido que mover
    this.guardarWeb({
      ...s,
      estado: p.estado,
      domicilio: p.domicilio ?? s.domicilio,
      total: p.total,
      min: p.min ?? s.min,
      desde: p.estado === 'preparando' ? (s.desde ?? Date.now()) : s.desde,
      pagado: p.pagado || s.pagado,
      visto: p.visto || s.visto || ['listo', 'enviado', 'entregado'].includes(p.estado),
      motivo: p.motivo?.slice(0, 80),
      devol: p.devol ? { ...p.devol, llave: s.devol?.llave ?? p.devol.llave } : s.devol,
      listoAt: p.estado === 'listo' ? (s.listoAt ?? Date.now()) : s.listoAt,
      finAt: ['entregado', 'cancelado'].includes(p.estado) ? (s.finAt ?? Date.now()) : undefined,
    });
  }
}

const SALA = /^\/api\/sala\/([a-f0-9]{32})$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return pagina(req, env, u);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: origen(req, env) });
    const r = await api(req, env, u);
    if (r.status === 101 || r.status === 302) return r;
    const s = new Response(r.body, r);
    for (const [k, v] of Object.entries(origen(req, env))) s.headers.set(k, v);
    return s;
  },
} satisfies ExportedHandler<Env>;

async function api(req: Request, env: Env, u: URL): Promise<Response> {
  try {
    const m = u.pathname.match(SALA);
    if (m) return await env.SALA.getByName(m[1]).fetch(req);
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
