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
import type { EstadoWeb, MenuWeb, PedidoNuevo, Seguimiento } from './tipos';

interface Env { SALA: DurableObjectNamespace<Sala>; PUERTA: DurableObjectNamespace<Puerta>; ASSETS: Fetcher; WOMPI_PUB?: string; WOMPI_INT?: string; WOMPI_EVT?: string; ACTIVACION: string; AMBIENTE?: string; SIN_LIMITE?: string }
const enc = new TextEncoder();
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const CORS = { 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-max-age': '86400' };
const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { ...CORS, 'cache-control': 'no-store' } });
const mal = (m: string, status = 400) => json({ error: m }, status);

// Bogotá no cambia de hora: siempre UTC−5
const bogota = (t = Date.now()) => new Date(t - 5 * 3600000);
const diaDe = (corte: number, t = Date.now()) => bogota(t - corte * 3600000).toISOString().slice(0, 10);
export function enHorario(abre?: string, cierra?: string, t = Date.now()) {
  if (!abre || !cierra) return true;
  const d = bogota(t), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  const n = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const a = n(abre), c = n(cierra);
  return a <= c ? m >= a && m < c : m >= a || m < c;
}

/** Cuándo vuelve a abrir: para dejar listo un pedido hecho fuera de horario. */
export function abreA(abre: string, t = Date.now()) {
  const d = bogota(t), m = Number(abre.slice(0, 2)) * 60 + Number(abre.slice(3, 5)), hoy = d.getUTCHours() * 60 + d.getUTCMinutes();
  return t - (hoy * 60_000 + d.getUTCSeconds() * 1000 + d.getUTCMilliseconds()) + m * 60_000 + (hoy < m ? 0 : 86400_000);
}
/** Sala donde esperan los pedidos mientras el negocio conecta la app. Nadie puede entrar a leerla desde afuera. */
const ESPERA = 'espera';

type Poner = { k: 'poner'; n: number; d: string; base: number; c: string; pub?: { id: string; estado: EstadoWeb; domicilio: number | null; total: number; min?: number; pagado?: boolean; motivo?: string; visto?: boolean; devol?: Seguimiento['devol'] } };
type AvisoBanco = { id: string; texto: string; at: number; app?: string };
type Adj = { t: 'equipo'; id: string; sede: string; todo?: boolean; al?: boolean } | { t: 'cliente'; id: string };
const PAGINA = 200;
const PAGAR_MS = 15 * 60_000, TARDE_MS = 2 * 3600_000; // plazo para pagar, y hasta cuándo se le reconoce un pago que llegó tarde
const llanoS = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Mudan = { l: { id: string; at: number; v: string; c: string }[]; e?: { id: string; at: number; valor: number; ip: string; c: string; v: string }[]; num: { k: string; v: string }[] };
export class Sala extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  private seq = 0;
  private epoca = '';
  private menu: MenuWeb | null = null;
  private golpes = new Map<string, number[]>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reg(d TEXT PRIMARY KEY, seq INTEGER NOT NULL, c TEXT NOT NULL) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS reg_seq ON reg(seq);
      CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS web(id TEXT PRIMARY KEY, at INTEGER NOT NULL, v TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS espera(id TEXT PRIMARY KEY, at INTEGER NOT NULL, valor INTEGER NOT NULL, ip TEXT NOT NULL, c TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS contado(id TEXT PRIMARY KEY, at INTEGER NOT NULL, ip TEXT NOT NULL, cel TEXT NOT NULL) WITHOUT ROWID;`);
    void ctx.blockConcurrencyWhile(async () => { if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + 3600_000); });
    this.seq = (this.sql.exec('SELECT MAX(seq) m FROM reg').one().m as number) ?? 0;
    this.epoca = this.leer('epoca') ?? '';
    const pu = this.leer('pulsos');
    if (pu) this.pulsos = new Map(JSON.parse(pu));
    const m = this.leer('menu');
    this.menu = m ? JSON.parse(m) : (BASE as unknown as MenuWeb); // sin app conectada todavía, se vende con la carta de siempre
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'P'));
  }
  private leer(k: string): string | undefined { return this.sql.exec('SELECT v FROM kv WHERE k=?', k).toArray()[0]?.v as string | undefined; }
  private anotar(k: string, v: string) { this.sql.exec('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, v); }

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
  esMia(clave: string) { return this.autorizado(clave); }

  async fetch(req: Request): Promise<Response> {
    const u = new URL(req.url);
    const cliente = u.searchParams.get('seguir');
    if (req.headers.get('upgrade') === 'websocket') {
      const par = new WebSocketPair();
      if (cliente) {
        if (!this.ver(cliente)) return mal('Ese pedido no existe', 404);
        if (this.ctx.getWebSockets(`c:${cliente}`).length > 12) return mal('Demasiadas pantallas abiertas', 429);
        this.ctx.acceptWebSocket(par[1], [`c:${cliente}`]);
        par[1].serializeAttachment({ t: 'cliente', id: cliente } satisfies Adj);
        par[1].send(JSON.stringify(this.verCliente(cliente)));
        return new Response(null, { status: 101, webSocket: par[0] });
      }
      // la clave viaja como subprotocolo: así no queda escrita en ninguna dirección
      const clave = (req.headers.get('sec-websocket-protocol') ?? '').split(',').map((x) => x.trim())[1] ?? '';
      const ip = req.headers.get('cf-connecting-ip') ?? '';
      if (!(await this.autorizado(clave, ip))) return mal('Sin permiso', 401);
      const id = (u.searchParams.get('eq') ?? '').slice(0, 64), sede = (u.searchParams.get('sede') ?? '').slice(0, 24);
      this.ctx.acceptWebSocket(par[1], ['equipo', `e:${id}`]);
      par[1].serializeAttachment({ t: 'equipo', id, sede, todo: u.searchParams.get('todo') === '1' } satisfies Adj);
      // si el mismo equipo dejó una conexión vieja colgada, se suelta
      for (const w of this.ctx.getWebSockets(`e:${id}`)) if (w !== par[1]) try { w.close(4000, 'otra'); } catch { /* ya cerrada */ }
      return new Response(null, { status: 101, webSocket: par[0], headers: { 'sec-websocket-protocol': 'pz' } });
    }
    // Camino de respaldo por HTTP, para redes que no dejan pasar conexiones en vivo
    if (!(await this.autorizado((req.headers.get('authorization') ?? '').replace('Bearer ', ''), req.headers.get('cf-connecting-ip') ?? ''))) return mal('Sin permiso', 401);
    if (u.searchParams.has('timbre')) { this.latido(u); return json({ l: this.porAceptar() }); }
    if (Number(req.headers.get('content-length') ?? 0) > 2_000_000) return mal('Demasiado grande', 413);
    if (u.searchParams.has('aviso')) return json(this.aviso((await req.json()) as AvisoBanco));
    if (u.searchParams.has('resolver')) return json(this.resolver((await req.json()) as { id: string; si: boolean; by?: string }));
    const b = (await req.json()) as { desde: number; epoca?: string; poner?: Poner[]; menu?: MenuWeb; sede?: string };
    this.latido(u);
    const r = (b.poner ?? []).slice(0, 100).map((p) => this.poner(p));
    if (b.menu) this.ponerMenu(b.menu);
    const desde = b.epoca === this.epoca ? b.desde : 0;
    const f = this.sql.exec('SELECT d,seq,c FROM reg WHERE seq>? ORDER BY seq LIMIT ?', desde, PAGINA).toArray().map((x) => [x.d, x.seq, x.c]);
    return json({ epoca: this.epoca, seq: this.seq, menu: this.menu?.v ?? '', r, f, fin: f.length < PAGINA, esperan: this.esperan() });
  }

  webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    const a = ws.deserializeAttachment() as Adj;
    if (a?.t !== 'equipo' || typeof msg !== 'string' || msg.length > 900_000) return;
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (m.k === 'poner') return ws.send(JSON.stringify(this.poner(m, ws)));
    if (m.k === 'menu') return this.ponerMenu(m.menu);
    if (m.k === 'hola') {
      ws.serializeAttachment({ ...a, al: true });
      const desde = m.epoca === this.epoca ? Number(m.desde) || 0 : 0;
      ws.send(JSON.stringify({ k: 'hola', epoca: this.epoca, seq: this.seq, menu: this.menu?.v ?? '', hora: Date.now(), desde }));
      for (let s = desde; ;) {
        const f = this.sql.exec('SELECT d,seq,c FROM reg WHERE seq>? ORDER BY seq LIMIT ?', s, PAGINA).toArray();
        const fin = f.length < PAGINA;
        ws.send(JSON.stringify({ k: 'lote', f: f.map((x) => [x.d, x.seq, x.c]), fin }));
        if (fin) { ws.send(JSON.stringify({ k: 'esperan', l: this.esperan() })); this.hayCocina(); return; }
        s = f[f.length - 1].seq as number;
      }
    }
  }
  webSocketClose(ws: WebSocket, code: number) { try { ws.close(code === 1006 ? 1000 : code); } catch { /* ya cerrada */ } }
  webSocketError() { /* el equipo vuelve a conectarse solo */ }

  private poner(m: Poner, de?: WebSocket) {
    if (typeof m.d !== 'string' || typeof m.c !== 'string' || m.d.length > 80 || /^[wg]\//.test(m.d)) return { k: 'mal', n: m.n, d: m.d };
    const cur = this.sql.exec('SELECT seq,c FROM reg WHERE d=?', m.d).toArray()[0];
    if (cur && cur.c === m.c) return { k: 'ok', n: m.n, d: m.d, seq: cur.seq }; // reintento de algo que ya había llegado
    if (cur && cur.seq !== m.base) return { k: 'no', n: m.n, d: m.d, seq: cur.seq, c: cur.c };
    const seq = this.escribir(m.d, m.c, de);
    if (m.pub) this.publicarEstado(m.pub);
    return { k: 'ok', n: m.n, d: m.d, seq };
  }
  private escribir(d: string, c: string, de?: WebSocket) {
    const seq = ++this.seq;
    this.sql.exec('INSERT INTO reg(d,seq,c) VALUES(?,?,?) ON CONFLICT(d) DO UPDATE SET seq=excluded.seq,c=excluded.c', d, seq, c);
    const t = JSON.stringify({ k: 'f', f: [d, seq, c] });
    for (const w of this.ctx.getWebSockets('equipo')) if (w !== de && (w.deserializeAttachment() as { al?: boolean })?.al) try { w.send(t); } catch { /* se pondrá al día al volver */ }
    return seq;
  }
  private ponerMenu(m: MenuWeb) {
    if (!m || typeof m.v !== 'string' || !Array.isArray(m.platos) || m.platos.length > 400 || (this.menu && m.v <= this.menu.v)) return;
    this.menu = m;
    this.anotar('menu', JSON.stringify(m));
  }

  // ------------------------------------------------------------------ página de pedidos
  private modo() { return this.env.AMBIENTE === 'pruebas' ? ('pruebas' as const) : this.menu?.oficial ? ('oficial' as const) : ('ensayo' as const); }
  /** Un pedido siempre entra: lo único que lo impide es que el dueño ponga la sede en pausa. */
  private hojas = new Map<string, { k: string; h: string }>();
  /** La página ya dibujada con la carta de ahora. Se dibuja una vez y se repite hasta que algo cambie. */
  hoja(ruta: string, pasarela: boolean): { menu: string; html: string } {
    const m = { ...this.verMenu(), pasarela }, menu = JSON.stringify(m);
    if (!ruta) return { menu, html: '' };
    let x = this.hojas.get(ruta);
    if (x?.k !== menu) { let h = ''; try { h = dibuja(ruta, m as never); } catch (e) { console.error('dibujar', ruta, e); } x = { k: menu, h }; if (this.hojas.size > 12) this.hojas.clear(); this.hojas.set(ruta, x); }
    return { menu, html: x!.h };
  }
  verMenu() {
    if (!this.menu) return null;
    const modo = this.modo();
    // la llave y el nombre del titular no se publican: solo los ve quien ya hizo un pedido
    return { ...this.menu, oficial: undefined, modo, dia: diaDe(this.menu.corte), sedes: this.menu.sedes.map((s) => { const h = enHorario(s.abre, s.cierra); return { ...s, llave: undefined, bre: !!s.llave?.valor, abierto: s.web, porque: !s.web ? 'pausa' : '', para: s.web && !h ? abreA(s.abre!) : undefined }; }) };
  }
  /** Al conectar la app por primera vez, lo que estaba esperando pasa completo a su sala. */
  entregar() {
    const l = this.sql.exec("SELECT w.id,w.at,w.v,r.c FROM web w JOIN reg r ON r.d='w/'||w.id ORDER BY w.at").toArray() as { id: string; at: number; v: string; c: string }[];
    const e = this.sql.exec('SELECT e.id,e.at,e.valor,e.ip,e.c,w.v FROM espera e JOIN web w ON w.id=e.id').toArray() as unknown as Mudan['e'];
    return { l, e, num: this.sql.exec("SELECT k,v FROM kv WHERE k LIKE 'num:%'").toArray() as { k: string; v: string }[] };
  }
  recibir(x: Mudan, mudanza = false) {
    for (const p of x.l) { if (this.ver(p.id)) continue; const s = JSON.parse(p.v) as Seguimiento; this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.id, p.at, p.v); if (!mudanza || ((s.estado === 'nuevo' || (s.estado === 'preparando' && s.pagado && !s.visto)) && p.at > Date.now() - 86400_000)) this.escribir(`w/${p.id}`, p.c); }
    // los que están pagando siguen su cuenta en la sala nueva: nadie pierde su plata porque el dueño cambie de equipo
    for (const p of x.e ?? []) { if (this.ver(p.id)) continue; this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.id, p.at, p.v); this.sql.exec('INSERT OR IGNORE INTO espera(id,at,valor,ip,c) VALUES(?,?,?,?,?)', p.id, p.at, p.valor, p.ip, p.c); }
    if (x.e?.length) { void this.ctx.storage.setAlarm(Date.now() + 60_000); this.avisarEspera(); }
    for (const n of x.num) if (!this.leer(n.k)) this.anotar(n.k, n.v);
  }
  soltar() { this.sql.exec('DELETE FROM web'); this.sql.exec("DELETE FROM reg WHERE d LIKE 'w/%'"); for (const w of this.ctx.getWebSockets()) try { w.close(4001, 'otra sala'); } catch { /* ya cerrada */ } }
  /** Para el timbre del equipo con la app cerrada: solo lo que ya hay que atender. */
  private porAceptar() {
    const ya = Date.now(), n = (id: string) => this.menu?.sedes.find((s) => s.id === id)?.nombre ?? '', C: Record<string, string> = { aqui: 'para comer aquí', llevar: 'para llevar', domicilio: 'domicilio' };
    return (this.sql.exec('SELECT v FROM web WHERE at>? ORDER BY at', ya - 86400_000).toArray().map((x) => JSON.parse(x.v as string)) as Seguimiento[]).filter((s) => (s.estado === 'nuevo' && !(s.canal === 'aqui' && !s.pagado) && (!s.para || s.para - ya < 600_000)) || (s.pagado && !s.visto && s.estado === 'preparando')).map((s) => ({ t: `${n(s.sede)}, ${C[s.canal] ?? ''}, $${s.total.toLocaleString('es-CO')}${s.pagado ? ', pagado' : ''}` }));
  }
  // ------------------------------------------------------------------ primero se paga, después se cocina
  private leerEspera(id: string) { return this.sql.exec('SELECT id,at,valor,ip,c FROM espera WHERE id=?', id).toArray()[0] as { id: string; at: number; valor: number; ip: string; c: string } | undefined; }
  private guardarWeb(s: Seguimiento) {
    this.sql.exec('UPDATE web SET v=? WHERE id=?', JSON.stringify(s), s.id);
    const n = JSON.stringify(this.verCliente(s.id));
    for (const w of this.ctx.getWebSockets(`c:${s.id}`)) try { w.send(n); } catch { /* se fue */ }
  }
  /** Un teléfono con la app cerrada también cuenta: pregunta cada pocos segundos y timbra. */
  private latido(u: URL) {
    const eq = (u.searchParams.get('eq') ?? '').slice(0, 64), ya = Date.now();
    if (!eq) return;
    const lector = u.searchParams.get('lector') === '1', x = this.pulsos.get(eq);
    this.pulsos.set(eq, { at: ya, sede: (u.searchParams.get('sede') ?? '').slice(0, 24), todo: u.searchParams.get('todo') === '1', lector });
    if (!x || ya - x.guardado! > 60_000 || x.lector !== lector) { this.pulsos.get(eq)!.guardado = ya; this.anotar('pulsos', JSON.stringify([...this.pulsos])); } else this.pulsos.get(eq)!.guardado = x.guardado;
    this.hayCocina();
  }
  private pulsos = new Map<string, { at: number; sede: string; todo: boolean; lector: boolean; guardado?: number }>();
  private vivos() { const ya = Date.now(); return [...this.pulsos.values()].filter((p) => ya - p.at < 150_000); }
  /** ¿Hay alguien del negocio pendiente de esta sede ahora mismo? Sin eso no se le recibe plata a nadie. */
  private atiende(sede: string) {
    const ya = Date.now(), cubre = (x: { sede: string; todo?: boolean }) => x.sede === sede || !!x.todo;
    if (this.vivos().some(cubre)) return true;
    return this.ctx.getWebSockets('equipo').some((w) => { const a = w.deserializeAttachment() as Extract<Adj, { t: 'equipo' }>; if (!a?.al || !cubre(a)) return false; const p = this.ctx.getWebSocketAutoResponseTimestamp(w); return !p || ya - p.getTime() < 90_000; });
  }
  private lector() { return this.vivos().some((p) => p.lector); }
  /** A quien estaba esperando a la cocina se le abre el pago, y desde ahí corre su tiempo. */
  private hayCocina() {
    for (const e of this.sql.exec('SELECT id FROM espera').toArray()) {
      const s = this.ver(e.id as string);
      if (s?.estado === 'porpagar' && !s.vence && this.atiende(s.sede)) { s.vence = Date.now() + PAGAR_MS; this.guardarWeb(s); void this.despertar(s.vence); this.avisarEspera(); }
    }
    for (const x of this.sql.exec('SELECT v FROM web WHERE at>?', Date.now() - 86400_000).toArray()) {
      const s = JSON.parse(x.v as string) as Seguimiento;
      if (s.estado === 'nuevo' && s.pagado && !(s.para && s.para > Date.now()) && this.atiende(s.sede)) this.guardarWeb({ ...s, estado: 'preparando', desde: s.desde ?? Date.now() });
    }
  }
  private async despertar(en: number) { const a = await this.ctx.storage.getAlarm(); if (!a || a > en) await this.ctx.storage.setAlarm(en + 500); }
  async alarm() {
    const ya = Date.now(); let prox = Infinity;
    for (const e of this.sql.exec('SELECT id,at FROM espera').toArray()) {
      const s = this.ver(e.id as string);
      if (!s || !['porpagar', 'vencido'].includes(s.estado)) { this.sql.exec('DELETE FROM espera WHERE id=?', e.id as string); continue; }
      const fin = s.vence ?? (e.at as number) + 3600_000;
      if (s.estado === 'porpagar' && fin <= ya) { s.estado = 'vencido'; s.vence = fin; this.guardarWeb(s); }
      if (s.estado === 'vencido' && fin + TARDE_MS <= ya) { this.sql.exec('DELETE FROM espera WHERE id=?', s.id); continue; } // los datos de quien no pagó no se guardan
      prox = Math.min(prox, s.estado === 'porpagar' ? fin : fin + TARDE_MS);
    }
    this.avisarEspera(); this.limpiar();
    await this.ctx.storage.setAlarm(Math.min(prox, ya + 6 * 3600_000) + 500);
  }
  /** Los datos del cliente no se quedan para siempre: la app ya tiene el pedido cifrado, aquí sobra. */
  private limpiar() {
    const ya = Date.now(), dia = 86400_000;
    this.sql.exec('DELETE FROM contado WHERE at<?', ya - 4 * 3600_000);
    for (const w of this.sql.exec('SELECT id,at FROM web WHERE at<?', ya - 7 * dia).toArray()) { this.sql.exec("DELETE FROM reg WHERE d IN (?,?)", `w/${w.id}`, `g/${w.id}/dev`); if ((w.at as number) < ya - 400 * dia) this.sql.exec('DELETE FROM web WHERE id=?', w.id as string); }
  }
  /** Lo que el equipo ve de quienes están pagando: aún no son pedidos. */
  esperan() {
    return (this.sql.exec('SELECT id,at,valor,c FROM espera ORDER BY at').toArray() as { id: string; at: number; valor: number; c: string }[]).map((e) => {
      const s = this.ver(e.id)!, c = JSON.parse(e.c) as { nombre: string; celular?: string };
      return { id: e.id, sede: s.sede, numero: s.numero, nombre: c.nombre, celular: c.celular, valor: e.valor, at: e.at, estado: s.estado, aviso: s.aviso, quien: s.quien, lector: this.lector() };
    }).filter((e) => e.estado === 'porpagar' || e.aviso);
  }
  private avisarEspera() { const t = JSON.stringify({ k: 'esperan', l: this.esperan() }); for (const w of this.ctx.getWebSockets('equipo')) if ((w.deserializeAttachment() as { al?: boolean })?.al) try { w.send(t); } catch { /* se pone al día al volver */ } }

  /** Llegó el aviso del banco desde el teléfono del negocio. El valor es único, así que dice de quién es. Repetirlo no paga dos veces. */
  aviso(a: AvisoBanco): { usado: boolean; pedido?: string } {
    const id = String(a?.id ?? '').slice(0, 80), k = `av:${id}`, at = Number(a?.at) || Date.now(), texto = String(a?.texto ?? '').slice(0, 700);
    if (!id) return { usado: false };
    const ya = this.leer(k);
    if (ya) return { usado: true, pedido: ya };
    const v = entro(texto);
    if (!v || Date.now() - at > TARDE_MS) return { usado: false };
    const l = (this.sql.exec('SELECT id,at,valor,c FROM espera').toArray() as { id: string; at: number; valor: number; c: string }[]).filter((e) => e.at < at + 60_000 && ['porpagar', 'vencido'].includes(this.ver(e.id)?.estado ?? ''));
    let x = l.filter((e) => e.valor === v);
    if (!x.length) { // pagó el valor redondo en vez del exacto: solo si no hay duda de quién es
      const t = ` ${llanoS(texto).replace(/[^a-z ]/g, ' ')} `;
      const r = l.filter((e) => { const s = this.ver(e.id)!; return e.valor + (s.ajuste ?? 0) === v; });
      x = r.filter((e) => { const s = this.ver(e.id)!, n = llanoS(s.quien || (JSON.parse(e.c) as { nombre: string }).nombre).split(/\s+/)[0]; return n.length > 2 && t.includes(` ${n} `); });
    }
    // el mismo pago avisado dos veces (la app del banco y su mensaje) no se le ofrece a nadie más
    const huella = `${v}|${llanoS(texto).replace(/[^a-z]/g, '').slice(0, 60)}`;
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
    const e = this.leerEspera(String(x.id)), s = this.ver(String(x.id));
    if (!e || !s || !['porpagar', 'vencido'].includes(s.estado)) return { ok: false };
    if (x.si) this.confirmar(e.id, { id: `mano-${e.id}`, monto: e.valor, cuenta: 'Llave Bre-B', at: Date.now(), by: String(x.by ?? '').slice(0, 64) || undefined });
    else { this.guardarWeb({ ...s, aviso: undefined, noVemos: Date.now(), vence: Math.max(s.vence ?? 0, Date.now() + 10 * 60_000), estado: 'porpagar' }); this.avisarEspera(); }
    return { ok: true };
  }
  /** Pagado: ahora sí es un pedido. Entra a todos los equipos listo para la plancha. */
  private confirmar(id: string, p: { id: string; monto: number; cuenta: string; at: number; by?: string }) {
    const e = this.leerEspera(id), s = this.ver(id);
    if (!e || !s) return false;
    const m = this.menu?.sedes.find((x) => x.id === s.sede), ya = Date.now(), espera = !!s.para && s.para > ya;
    const cola = (this.sql.exec('SELECT v FROM web WHERE at>?', ya - 4 * 3600_000).toArray().map((x) => JSON.parse(x.v as string)) as Seguimiento[]).filter((x) => x.sede === s.sede && x.estado === 'preparando').length;
    const min = (m?.prep ?? 10) + 5 + Math.min(20, cola * 3) + (s.canal === 'domicilio' ? 20 : 0);
    this.escribir(`w/${id}`, JSON.stringify({ ...JSON.parse(e.c), pagadoAt: ya, min: espera ? undefined : min, pagos: [p] }));
    this.sql.exec('DELETE FROM espera WHERE id=?', id);
    this.guardarWeb({ ...s, pagado: true, pagadoAt: ya, min: espera ? undefined : min, desde: ya, vence: undefined, aviso: undefined, quien: undefined, noVemos: undefined, estado: !espera && this.atiende(s.sede) ? 'preparando' : 'nuevo' });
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
    if (!s || !this.leerEspera(id) || (s.estado === 'porpagar' && !s.vence) || this.frenar(`a:${id}`, 6, 600_000)) return s && this.verCliente(id);
    this.guardarWeb({ ...s, aviso: s.aviso ?? Date.now(), quien: quien || s.quien, vence: Math.max(s.vence ?? 0, Date.now() + 10 * 60_000), estado: 'porpagar', noVemos: undefined });
    this.avisarEspera(); void this.despertar(Date.now() + 10 * 60_000);
    return this.verCliente(id);
  }
  /** Se equivocó y quiere cambiarlo: este se cierra. Si de todas formas llega la plata, todavía se reconoce. */
  suelta(id: string) {
    const s = this.ver(id);
    if (s && s.estado === 'porpagar' && !s.aviso) { this.guardarWeb({ ...s, estado: 'vencido', vence: Date.now() }); this.avisarEspera(); }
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
    return { ...s, ahora: Date.now(), cocina: !!s.vence, solo: this.lector(), pagar: s.vence && l ? { llave: l.valor, nombre: l.nombre, banco: l.banco, qr: l.qr ? qrConValor(l.qr, s.total) ?? undefined : undefined } : undefined };
  }
  private frenar(ip: string, n: number, ms: number) {
    if (this.env.SIN_LIMITE === '1') return false;
    const ya = Date.now(), l = (this.golpes.get(ip) ?? []).filter((t) => ya - t < ms);
    l.push(ya);
    this.golpes.set(ip, l);
    if (this.golpes.size > 5000) this.golpes.clear();
    return l.length > n;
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
    if (para && p.canal === 'aqui') return { error: 'El local está cerrado. Puedes pedir para llevar o a domicilio, para cuando abramos', status: 409 };
    if (this.frenar(ip, 20, 600_000)) return { error: 'Son muchos pedidos seguidos. Espera unos minutos', status: 429 };
    const t = (x: unknown, n: number) => String(x ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, n);
    const nombre = t(p.nombre, 40), celular = String(p.celular ?? '').replace(/\D/g, '').slice(-10), direccion = t(p.direccion, 160);
    if (!nombre) return { error: 'Falta tu nombre' };
    if (!s.canales.includes(p.canal)) return { error: 'Esa forma de entrega no está disponible' };
    if (p.canal !== 'aqui' && !/^3\d{9}$/.test(celular)) return { error: 'Revisa tu celular: son 10 números' };
    if (p.canal === 'domicilio' && direccion.length < 8) return { error: 'Falta la dirección completa' };
    const efectivo = p.pago === 'efectivo', deja = { aqui: s.pagos?.caja, llevar: s.pagos?.recoger, domicilio: s.pagos?.entrega }[p.canal] !== false;
    if (efectivo && !deja) return { error: 'En esta sede no se recibe efectivo así. Elige otra forma de pago', status: 409 };
    if (!efectivo && !s.llave?.valor && !this.env.WOMPI_PUB) return { error: `En ${s.nombre} todavía no podemos recibir pagos por la página. Llámanos y te atendemos`, status: 409 };
    if (!['llave', 'pasarela', 'efectivo'].includes(p.pago)) return { error: 'La página se actualizó. Recárgala para seguir', status: 409 };
    if ((p.pago === 'llave' && !s.llave?.valor) || (p.pago === 'pasarela' && !this.env.WOMPI_PUB)) return { error: 'Elige cómo pagas' };
    const abiertos = (this.sql.exec('SELECT id,ip,c FROM espera').toArray() as { id: string; ip: string; c: string }[]).filter((e) => this.ver(e.id)?.estado === 'porpagar');
    if (this.env.SIN_LIMITE !== '1' && (abiertos.filter((e) => e.ip === ip).length >= 8 || (celular && abiertos.filter((e) => (JSON.parse(e.c) as { celular?: string }).celular === celular).length >= 2))) return { error: 'Ya tienes pedidos sin pagar. Paga o espera a que se venzan', status: 429 };
    // en efectivo nadie ha pagado todavía: uno a la vez por celular, y la sede lo confirma antes de cocinar
    if (efectivo && p.canal !== 'aqui' && this.env.SIN_LIMITE !== '1') { const l = (this.sql.exec('SELECT id,ip,cel FROM contado WHERE at>?', Date.now() - 4 * 3600_000).toArray() as { id: string; ip: string; cel: string }[]).filter((c) => this.ver(c.id)?.estado === 'nuevo'); if (l.some((c) => c.cel === celular) || l.filter((c) => c.ip === ip).length >= 4) return { error: 'Ya tienes un pedido en efectivo por confirmar. Espera a que la sede te responda', status: 429 }; }
    if (abiertos.length >= 300) return { error: 'Hay muchos pedidos en este momento. Intenta en unos minutos', status: 429 };
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > 30) return { error: 'Tu pedido está vacío' };
    const dia = diaDe(m.corte, para);
    const items: any[] = [];
    // los precios salen del menú, nunca de lo que mande el celular del cliente
    for (const i of p.items) {
      const buscar = (id: string) => { const x = m.platos.find((y) => y.id === id); const ag = x?.ag?.[s.id]; return x && x.precio[s.id] > 0 && ag !== 'siempre' && ag !== dia ? x : null; };
      const x = buscar(i.id), qty = Math.floor(Number(i.qty));
      if (!x) return { error: `${m.platos.find((y) => y.id === i.id)?.nombre ?? 'Un producto'} se acabó. Quítalo para seguir`, status: 409 };
      if (!(qty >= 1 && qty <= 20)) return { error: 'Revisa las cantidades' };
      const extras = [];
      for (const e of (i.extras ?? []).slice(0, 6)) { const y = buscar(e); if (!y) return { error: 'Un adicional se acabó. Quítalo para seguir', status: 409 }; extras.push({ productId: y.id, name: y.nombre, price: y.precio[s.id] }); }
      const sin = (i.sin ?? []).filter((q) => x.ing?.includes(q)).slice(0, 12);
      const note = [...sin.map((q) => `Sin ${q.toLowerCase()}`), t(i.nota, 80)].filter(Boolean).join(', ');
      items.push({ id: `r${items.length}`, productId: x.id, name: x.nombre, price: x.precio[s.id], qty, note: note || undefined, extras: extras.length ? extras : undefined });
    }
    const valor = (r: any) => (r.price + (r.extras ?? []).reduce((a: number, e: any) => a + e.price, 0)) * r.qty;
    const subtotal = items.reduce((a, r) => a + valor(r), 0);
    if (p.canal === 'domicilio' && s.minimo && subtotal < s.minimo) return { error: `El domicilio es desde $${s.minimo.toLocaleString('es-CO')}` };
    const va = p.canal === 'domicilio' ? envio(s, p) : { valor: 0 }, domicilio = va.valor;
    if ('lejos' in va && va.lejos) return { error: `Por ahora ${s.nombre} no alcanza a llegar hasta allá. Puedes pasar por él`, status: 409 };
    const k = `num:${s.id}`;
    const [d0, n0] = (this.leer(k) ?? '|0').split('|');
    const numero = d0 === dia ? Number(n0) + 1 : 1;
    this.anotar(k, `${dia}|${numero}`);
    const at = Date.now(), punto = p.canal === 'aqui' && p.punto && p.punto >= 1 && p.punto <= 6 ? p.punto : undefined;
    // cada pedido por pagar tiene un valor que nadie más tiene: así el aviso del banco dice solo de quién es. Siempre es unos pesos menos, nunca más.
    // Se quita lo mínimo: el primer peso libre. Un precio cerrado ($17.000) se confunde con cualquier transferencia; $16.999 no.
    // Tampoco se repite el valor de lo que se pagó hace poco: el banco a veces avisa dos veces de la misma plata.
    let ajuste = 0;
    if (p.pago === 'llave') {
      const usados = new Set(this.sql.exec('SELECT valor FROM espera').toArray().map((e) => e.valor as number)), bruto = subtotal + domicilio;
      for (const x of this.sql.exec('SELECT v FROM web WHERE at>?', Date.now() - 6 * 3600_000).toArray()) { const w = JSON.parse(x.v as string) as Seguimiento; if (w.pagadoAt && w.pagadoAt > Date.now() - TARDE_MS) usados.add(w.total); }
      for (let d = 1; d <= 297 && !ajuste; d++) if (!usados.has(bruto - d) && (bruto - d) % 50 !== 0) ajuste = d;
      if (!ajuste) return { error: 'Hay muchos pedidos en este momento. Intenta en unos minutos', status: 429 };
    }
    const total = subtotal + domicilio - ajuste, vence = !efectivo && this.atiende(s.id) ? at + PAGAR_MS : undefined, lugar = p.canal === 'domicilio' && esLugar(p.lugar) ? { lat: Math.round(p.lugar.lat * 1e5) / 1e5, lng: Math.round(p.lugar.lng * 1e5) / 1e5 } : undefined;
    const seg: Seguimiento = {
      id: p.idem, numero, sede: s.id, canal: p.canal, punto, estado: efectivo ? 'nuevo' : 'porpagar', at, subtotal, domicilio, ajuste: ajuste || undefined, total, pago: p.pago, para, vence,
      items: items.map((r) => ({ nombre: r.name, qty: r.qty, valor: valor(r), detalle: [r.note, ...(r.extras ?? []).map((e: any) => `con ${e.name.toLowerCase()}`)].filter(Boolean).join(', ') || undefined })),
    };
    this.sql.exec('INSERT INTO web(id,at,v) VALUES(?,?,?)', p.idem, at, JSON.stringify(seg));
    const billete = efectivo && Number(p.billete) >= total && Number(p.billete) <= 500_000 ? Math.round(Number(p.billete)) : undefined;
    const crudo = JSON.stringify({ id: p.idem, sede: s.id, numero, dia, at, para, canal: p.canal, punto, items, subtotal, domicilio, ajuste: ajuste || undefined, nombre, celular: celular || undefined, direccion: direccion || undefined, nota: t(p.nota, 140) || undefined, pago: p.pago, billete, lugar, aPie: 'min' in va ? va.min : undefined, cerca: p.canal === 'domicilio' && !lugar && p.cerca ? true : undefined });
    if (efectivo) { this.sql.exec('INSERT INTO contado(id,at,ip,cel) VALUES(?,?,?,?)', p.idem, at, ip, celular); this.escribir(`w/${p.idem}`, crudo); return this.verCliente(p.idem)!; }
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
    this.guardarWeb({ ...s, estado: p.estado, domicilio: p.domicilio ?? s.domicilio, total: p.total, min: p.min ?? s.min, desde: p.estado === 'preparando' ? s.desde ?? Date.now() : s.desde, pagado: p.pagado || s.pagado, visto: p.visto || s.visto || ['listo', 'enviado', 'entregado'].includes(p.estado), motivo: p.motivo?.slice(0, 80), devol: p.devol ? { ...p.devol, llave: s.devol?.llave ?? p.devol.llave } : s.devol, listoAt: p.estado === 'listo' ? s.listoAt ?? Date.now() : s.listoAt, finAt: ['entregado', 'cancelado'].includes(p.estado) ? s.finAt ?? Date.now() : undefined });
  }
}

/** A cuál negocio llegan los pedidos de prenzao.com. Se fija una sola vez, con el código de activación. */
export class Puerta extends DurableObject<Env> {
  async ver() { return (await this.ctx.storage.get<string>("sala")) ?? null; }
  async abrir(sala: string, codigo: string) {
    const ya = await this.ver();
    if (ya === sala) return { r: 'ok' };
    if ((await sha(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ''))) !== this.env.ACTIVACION) { await new Promise((r) => setTimeout(r, 1500)); return { r: 'codigo' }; }
    // quien tiene el código es el dueño: si la página estaba en una instalación anterior, se pasa a esta
    await this.ctx.storage.put('sala', sala);
    return { r: 'ok', antes: ya ?? undefined };
  }
  /** Peticiones, quejas y reclamos: el cliente se lleva número y fecha, y el negocio las lee en la app. */
  async radicar(x: Record<string, string>, ip: string) {
    const ya = Date.now(), l = (this.golpes.get(ip) ?? []).filter((t) => ya - t < 3600_000);
    if (l.length >= 5 && this.env.SIN_LIMITE !== '1') return null;
    this.golpes.set(ip, [...l, ya]);
    const n = ((await this.ctx.storage.get<number>('pqr')) ?? 0) + 1;
    const r = { ...x, radicado: `P${bogota(ya).toISOString().slice(2, 10).replace(/-/g, '')}-${n}`, at: ya };
    await this.ctx.storage.put({ pqr: n, [`q:${String(n).padStart(8, '0')}`]: r });
    return r;
  }
  async peticiones() { return [...(await this.ctx.storage.list({ prefix: 'q:', reverse: true, limit: 60 })).values()]; }
  puedeAbrir(ip: string) {
    if (this.env.SIN_LIMITE === '1') return true;
    const ya = Date.now(), k = `s:${ip}`, l = (this.golpes.get(k) ?? []).filter((t) => ya - t < 86400_000);
    this.golpes.set(k, [...l, ya]);
    return l.length < 12;
  }
  private golpes = new Map<string, number[]>();
  async pasar(vieja: string, nueva: string) { if ((await this.ver()) === vieja) await this.ctx.storage.put('sala', nueva); }
}

let abierta: { sala: string; at: number } | null = null; // memoria corta: evita preguntar en cada visita
async function salaPublica(env: Env): Promise<DurableObjectStub<Sala>> {
  if (!abierta || Date.now() - abierta.at > 60_000) {
    const s = await env.PUERTA.getByName('principal').ver();
    if (!s) return env.SALA.getByName(ESPERA);
    abierta = { sala: s, at: Date.now() };
  }
  return env.SALA.getByName(abierta.sala);
}
/** Wompi: PSE, Nequi, Bancolombia y tarjetas. Se enciende solo cuando existen sus tres llaves en el servidor. */
const wompi = (env: Env) => (env.WOMPI_PUB && env.WOMPI_INT && env.WOMPI_EVT ? { pub: env.WOMPI_PUB, api: env.WOMPI_PUB.startsWith('pub_test_') ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1' } : null);
interface Tx { id: string; status: string; reference: string; amount_in_cents: number; currency: string; payment_method_type?: string }
async function anotarTx(env: Env, t: Tx) {
  const id = String(t.reference ?? '').split('.')[0];
  if (t.status !== 'APPROVED' || t.currency !== 'COP' || !/^[A-Za-z0-9-]{16,40}$/.test(id)) return false;
  return (await salaPublica(env)).cobro(id, String(t.id).slice(0, 60), Math.round(t.amount_in_cents / 100), { PSE: 'PSE', NEQUI: 'Nequi', CARD: 'Tarjeta' }[t.payment_method_type ?? ''] ?? 'Pago en línea');
}
const DIBUJA = /^\/(carta|ayuda|terminos|datos)?$/, MESA = /^\/[1-6]\/?$/, SOLA = /^\/(pedido(\/[1-4])?|(seguir|recibo)\/[A-Za-z0-9-]{16,40})\/?$/;
let cascara = '';
/** Toda página sale completa del servidor. Si algo falla, sale la de siempre y el celular la termina. */
async function pagina(req: Request, env: Env, u: URL): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const r = u.pathname.length > 1 ? u.pathname.replace(/\/$/, '') : '/', va = DIBUJA.test(r) ? r : MESA.test(r) ? '/carta' : '';
  const base = await env.ASSETS.fetch(new Request(new URL('/', u), { headers: { accept: 'text/html' } }));
  cascara ||= await base.clone().text();
  const h = new Headers(base.headers);
  h.set('content-type', 'text/html; charset=utf-8'); h.set('cache-control', 'no-cache'); h.delete('etag'); h.delete('content-length');
  if (env.AMBIENTE !== 'oficial') h.set('x-robots-tag', 'noindex, nofollow');
  let t = cascara;
  try {
    const x = await (await salaPublica(env)).hoja(va, !!wompi(env));
    t = t.replace('<!--raiz-->', () => x.html).replace('<!--menu-->', () => `<script type="application/json" id="menu" data-at="${Date.now()}">${x.menu.replace(/</g, '\\u003c')}</script>`);
  } catch (e) { console.error('pagina', e); }
  return new Response(t, { status: va || SOLA.test(r) ? 200 : 404, headers: h });
}
const SALA = /^\/api\/sala\/([a-f0-9]{32})$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return pagina(req, env, u);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    try {
      const m = u.pathname.match(SALA);
      if (m) return await env.SALA.getByName(m[1]).fetch(req);
      if (u.pathname === '/api/vivo') return json({ ok: true, hora: Date.now() });
      if (u.pathname === '/api/puerta' && req.method === 'POST') {
        const b = (await req.json()) as { sala: string; clave: string; codigo?: string; nueva?: string; pqr?: 1 };
        if (!/^[a-f0-9]{32}$/.test(b.sala ?? '') || !(await env.SALA.getByName(b.sala).esMia(b.clave ?? ''))) return mal('Sin permiso', 401);
        const p = env.PUERTA.getByName('principal');
        if (b.pqr) return json({ l: (await p.ver()) === b.sala ? await p.peticiones() : [] });
        if (b.nueva) { if (!/^[a-f0-9]{32}$/.test(b.nueva)) return mal('Inválido'); await p.pasar(b.sala, b.nueva); abierta = null; return json({ ok: true }); }
        if (b.codigo === undefined) { const s = await p.ver(); return json({ estado: !s ? 'libre' : s === b.sala ? 'mia' : 'ocupada', esperan: s ? undefined : (await env.SALA.getByName(ESPERA).entregar()).l.length }); }
        const { r, antes } = await p.abrir(b.sala, b.codigo);
        abierta = null;
        if (r === 'ok') { const e = env.SALA.getByName(ESPERA), x = await e.entregar(); if (x.l.length) { await env.SALA.getByName(b.sala).recibir(x); await e.soltar(); } if (antes) await env.SALA.getByName(b.sala).recibir(await env.SALA.getByName(antes).entregar(), true); }
        return r === 'ok' ? json({ estado: 'mia' }) : mal('Ese código no es', 403);
      }
      if (u.pathname === '/api/pqr' && req.method === 'POST') {
        const b = JSON.parse((await req.text()).slice(0, 6000)) as Record<string, unknown>, t = (k: string, n: number) => String(b[k] ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
        const x = { nombre: t('nombre', 60), contacto: t('contacto', 80), tipo: t('tipo', 20), texto: t('texto', 1500), sede: t('sede', 24) };
        if (!x.nombre || x.contacto.length < 7 || x.texto.length < 10) return mal('Faltan datos');
        const r = await env.PUERTA.getByName('principal').radicar(x, req.headers.get('cf-connecting-ip') ?? 'x');
        return r ? json({ radicado: r.radicado, at: r.at }, 201) : mal('Ya recibimos varias. Intenta más tarde', 429);
      }
      const s = await salaPublica(env);
      if (u.pathname === '/api/menu') { const v = await s.verMenu(); return v ? json({ ...v, pasarela: !!wompi(env) }) : mal('Aún no recibimos pedidos por aquí', 503); }
      if (u.pathname === '/api/pedido' && req.method === 'POST') {
        const t = await req.text();
        if (t.length > 20_000) return mal('Pedido demasiado grande', 413);
        const r = await s.pedir(JSON.parse(t), req.headers.get('cf-connecting-ip') ?? 'x');
        return 'error' in r ? mal(r.error, r.status) : json(r, 201);
      }
      const ac = u.pathname.match(/^\/api\/pedido\/([A-Za-z0-9-]{16,40})\/(avise|devolver|suelta)$/);
      if (ac && req.method === 'POST') {
        const b = JSON.parse((await req.text()).slice(0, 500) || '{}') as { quien?: string; llave?: string }, t = (x: unknown, n: number) => String(x ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, n);
        const v = ac[2] === 'suelta' ? await s.suelta(ac[1]) : ac[2] === 'avise' ? await s.avise(ac[1], t(b.quien, 40)) : await s.devolverA(ac[1], t(b.llave, 60));
        return v ? json(v) : mal('Ese pedido no existe', 404);
      }
      const pg = u.pathname.match(/^\/api\/pago\/([A-Za-z0-9-]{16,40})$/), W = wompi(env);
      if (pg) {
        const v = await s.ver(pg[1]), vuelta = `${u.origin}/seguir/${pg[1]}`;
        if (!v) return mal('Ese pedido no existe', 404);
        if (!W) return mal('El pago en línea aún no está activo', 503);
        const tx = u.searchParams.get('tx');
        if (tx) { // el cliente volvió de pagar: se le pregunta a Wompi, no al navegador
          if (/^[\w-]{6,60}$/.test(tx)) { const r = await fetch(`${W.api}/transactions/${tx}`); if (r.ok) { const t = ((await r.json()) as { data: Tx }).data; if (t.reference?.split('.')[0] === pg[1]) await anotarTx(env, t); } }
          return json(await s.verCliente(pg[1]));
        }
        if (v.estado !== 'porpagar' || !v.vence) return Response.redirect(vuelta, 302);
        const ref = `${pg[1]}.${Date.now().toString(36)}`, cent = String(v.total * 100), d = new URL('https://checkout.wompi.co/p/');
        for (const [k, x] of [['public-key', W.pub], ['currency', 'COP'], ['amount-in-cents', cent], ['reference', ref], ['signature:integrity', await sha(`${ref}${cent}COP${env.WOMPI_INT}`)], ['redirect-url', vuelta]]) d.searchParams.set(k, x);
        return Response.redirect(d.toString(), 302);
      }
      if (u.pathname === '/api/wompi' && req.method === 'POST') {
        if (!W) return mal('Inactivo', 503);
        const e = JSON.parse((await req.text()).slice(0, 60_000)) as { event: string; data: Record<string, any>; timestamp: number; signature: { properties: string[]; checksum: string } };
        const hoja = (r: string) => r.split('.').reduce((o: any, k) => o?.[k], e.data);
        const suma = await sha(`${(e.signature?.properties ?? []).map(hoja).join('')}${e.timestamp}${env.WOMPI_EVT}`);
        // la referencia no siempre viene firmada: por eso se confirma la transacción directo con Wompi
        if (!e.signature?.properties?.length || suma !== String(e.signature.checksum).toLowerCase()) return mal('Firma inválida', 401);
        if (e.event === 'transaction.updated' && e.data.transaction) await anotarTx(env, e.data.transaction as Tx);
        return json({ ok: true });
      }
      const q = u.pathname.match(/^\/api\/pedido\/([A-Za-z0-9-]{16,40})$/);
      if (q) {
        if (req.headers.get('upgrade') === 'websocket') { u.searchParams.set('seguir', q[1]); return await s.fetch(new Request(u, req)); }
        const v = await s.verCliente(q[1]);
        return v ? json(v) : mal('Ese pedido no existe', 404);
      }
      return mal('No existe', 404);
    } catch (e) {
      console.error(e);
      return mal('Algo falló de nuestro lado. Intenta otra vez', 500);
    }
  },
} satisfies ExportedHandler<Env>;
