// Sincronización directa entre equipos, cifrada de extremo a extremo.
// Cada cambio viaja como evento Nostr (NIP-78) firmado con la llave del negocio por varias rutas a la vez.
// Las rutas solo ven texto cifrado. Compatible con el protocolo de la v0.2.
import { SimplePool } from 'nostr-tools/pool';
import { finalizeEvent, type Event } from 'nostr-tools/pure';
import { db, mutar, onCambioLocal, recibir, verAjustes } from '../datos';
import { TABLAS, type NombreTabla, type Sinc } from '../tipos';
import { b64url, deriveKeys, fromB64url, makePairCode, opaqueId, open, randomSecret, seal, type BizKeys } from './cifrado';
import { publicar, type EstadoSincro } from './estado';

export const RUTAS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.nostr.net', 'wss://nostr-pub.wellorder.net', 'wss://nostrue.com'];
const KIND = 30078;
interface Config { secret?: string; relays: string[]; lastSeen?: number; name?: string }
type Paquete = { t: NombreTabla | 'closes'; r: Sinc & Record<string, unknown> };

class Motor {
  private pool: SimplePool | null = null;
  private llaves: BizKeys | null = null;
  private cfg: Config = { relays: RUTAS };
  private sub: { close: () => void } | null = null;
  private vistos = new Set<string>();
  /** Última hora publicada de cada registro. Dos cambios en el mismo segundo empatan y la ruta bota uno:
   *  por eso cada versión nueva sale siempre al menos un segundo "después" de la anterior. */
  private horas = new Map<string, number>();
  private enviando = false;
  private ultimoOk = 0;
  private otra = false;
  private reloj: ReturnType<typeof setTimeout> | null = null;
  private limpiezas: (() => void)[] = [];
  private oculto = 0;
  private recibidos = 0;
  private alDia = false;

  async config(): Promise<Config> {
    const fila = (await db.table('kv').get('sync'))?.value as Config | undefined;
    let base = RUTAS;
    try {
      const o = localStorage.getItem('prenzao.relays');
      if (o) base = JSON.parse(o);
    } catch { /* sin almacenamiento */ }
    return (this.cfg = { relays: base, ...(fila ?? {}) });
  }
  private guardarCfg = () => db.table('kv').put({ key: 'sync', value: this.cfg });
  rutas = () => this.cfg.relays;

  async crear(name: string) {
    await this.config();
    if (!this.cfg.secret) this.cfg.secret = b64url(randomSecret());
    this.cfg.name = name;
    await this.guardarCfg();
    await this.iniciar();
  }

  async unirse(secret: Uint8Array, relays?: string[], name?: string) {
    this.parar();
    await this.config();
    this.cfg = { ...this.cfg, secret: b64url(secret), relays: relays?.length ? relays : this.cfg.relays, name, lastSeen: undefined };
    await this.guardarCfg();
    await this.iniciar();
  }

  /** Código para conectar otro equipo. Antes vuelve a publicar todo, por si alguna ruta lo olvidó. */
  async codigo(): Promise<string | null> {
    await this.config();
    if (!this.cfg.secret) return null;
    this.republicar();
    const propias = this.cfg.relays.join() !== RUTAS.join() ? this.cfg.relays : undefined;
    return makePairCode({ secret: fromB64url(this.cfg.secret), relays: propias, name: this.cfg.name });
  }

  async republicar(dias = 45) {
    const desde = Date.now() - dias * 86400000;
    for (const t of TABLAS) {
      if (t === 'devices') continue;
      const ids = t === 'orders' || t === 'expenses' ? await db.table(t).where('createdAt').above(desde).primaryKeys() : await db.table(t).toCollection().primaryKeys();
      const ya = new Set(await db.table('outbox').toCollection().primaryKeys());
      await db.table('outbox').bulkPut(ids.filter((id) => !ya.has(`${t}/${id}`)).map((id) => ({ key: `${t}/${id}`, table: t, id, at: Date.now() })));
    }
    this.pronto(50);
  }

  async cambiarRutas(relays: string[]) {
    this.cfg.relays = relays.length ? relays : RUTAS;
    this.cfg.lastSeen = undefined;
    await this.guardarCfg();
    this.parar();
    await this.iniciar();
  }

  async iniciar() {
    await this.config();
    if (!this.cfg.secret || this.pool) return publicar({ vinculado: !!this.cfg.secret });
    this.llaves = await deriveKeys(fromB64url(this.cfg.secret));
    this.pool = new SimplePool({ enableReconnect: true, enablePing: true } as never);
    publicar({ vinculado: true, listo: false, recibidos: 0 });
    this.recibidos = 0;
    if (!this.cfg.lastSeen) this.rellenar();
    this.escuchar();

    const cada = (f: () => void, ms: number) => { const i = setInterval(f, ms); this.limpiezas.push(() => clearInterval(i)); };
    const oir = (o: EventTarget, ev: string, f: () => void) => { o.addEventListener(ev, f); this.limpiezas.push(() => o.removeEventListener(ev, f)); };
    this.limpiezas.push(onCambioLocal(() => this.pronto(30)));
    oir(window, 'online', () => { this.escuchar(); void db.table('outbox').toCollection().modify({ tries: 0 }).then(() => this.pronto(50)); });
    oir(document, 'visibilitychange', () => {
      if (document.hidden) this.oculto = Date.now();
      else if (this.oculto && Date.now() - this.oculto > 15000) { this.escuchar(); this.pronto(50); }
    });
    cada(() => this.estado(), 3000);
    cada(() => this.pronto(), 20000);
    cada(() => this.latido(), 10 * 60000);
    setTimeout(() => this.estado(), 700);
    setTimeout(() => publicar({ listo: true }), 9000); // sin señal, no se bloquea nada
    this.pronto(200);
    this.latido();
  }

  parar() {
    this.limpiezas.splice(0).forEach((f) => f());
    this.sub?.close();
    this.pool?.destroy();
    this.pool = this.sub = null;
  }

  private escuchar() {
    if (!this.pool || !this.llaves) return;
    this.sub?.close();
    const desde = this.cfg.lastSeen ? this.cfg.lastSeen - 600 : undefined;
    this.sub = this.pool.subscribeMany(this.cfg.relays, { kinds: [KIND], authors: [this.llaves.pk], ...(desde ? { since: desde } : {}) }, {
      onevent: (e) => void this.alLlegar(e).catch(() => {}),
      oneose: () => { setTimeout(() => (this.alDia = true), 4000); if (this.cfg.lastSeen) publicar({ listo: true }); },
    });
  }

  /** Un equipo nuevo trae TODA la historia por páginas (las rutas entregan máximo ~500 por consulta). */
  private async rellenar() {
    let hasta: number | undefined;
    for (let i = 0; i < 60 && this.pool && this.llaves; i++) {
      const evs = await this.pool.querySync(this.cfg.relays, { kinds: [KIND], authors: [this.llaves.pk], limit: 400, ...(hasta ? { until: hasta } : {}) }, { maxWait: 7000 }).catch(() => [] as Event[]);
      const nuevos = evs.filter((e) => !this.vistos.has(e.id));
      for (const e of nuevos) await this.alLlegar(e).catch(() => {});
      const min = Math.min(...evs.map((e) => e.created_at));
      if (!evs.length || (hasta !== undefined && min >= hasta && !nuevos.length)) break;
      hasta = min === hasta ? min - 1 : min;
    }
    publicar({ listo: true });
  }

  private latido() {
    const a = verAjustes();
    return mutar('devices', a.deviceId, (c) => ({ ...(c ?? {}), id: a.deviceId, name: a.deviceName, platform: navigator.platform || 'web', personId: a.personId, sede: a.sede, puesto: a.puesto, lastSeen: Date.now() }));
  }

  private async estado() {
    const st = this.pool?.listConnectionStatus();
    publicar({ rutas: this.cfg.relays.map((url) => ({ url, ok: !!(st?.get(url) ?? st?.get(url + '/')) })), pendientes: await db.table('outbox').count() });
  }

  private pronto(ms = 250) {
    if (this.reloj) clearTimeout(this.reloj);
    this.reloj = setTimeout(() => this.enviar(), ms);
  }

  private async alLlegar(e: Event) {
    if (!this.llaves || this.vistos.has(e.id)) return;
    this.recordar(e.id);
    const d = e.tags.find((t) => t[0] === 'd')?.[1];
    if (d) this.horas.set(d, Math.max(e.created_at, this.horas.get(d) ?? 0));
    let p: Paquete;
    try {
      p = await open<Paquete>(this.llaves, e.content);
    } catch {
      return; // no es nuestro
    }
    if (!TABLAS.includes(p.t as NombreTabla) || !p.r?.id) return;
    // un reloj corrido desordena el día y la caja: se avisa comparando con lo que mandan los otros equipos
    if (this.alDia && p.t === 'devices' && p.r.id !== verAjustes().deviceId) publicar({ relojMalo: Math.abs(e.created_at - Date.now() / 1000) > 240 });
    if (await recibir(p.t as NombreTabla, p.r)) this.pronto(1200);
    if (!this.cfg.lastSeen || e.created_at > this.cfg.lastSeen) {
      this.cfg.lastSeen = Math.min(e.created_at, Math.floor(Date.now() / 1000));
      this.guardarPronto();
    }
    publicar({ ultimo: Date.now(), recibidos: ++this.recibidos } as Partial<EstadoSincro>);
  }
  /** Se perdió o se robaron un equipo: llave nueva. Los demás quedan por fuera hasta escanear otra vez. */
  async cambiarLlave() {
    this.parar();
    await this.config();
    this.cfg = { ...this.cfg, secret: b64url(randomSecret()), lastSeen: undefined };
    this.horas.clear();
    await this.guardarCfg();
    await this.iniciar();
    await this.republicar(3650);
  }
  private recordar(id: string) {
    if (this.vistos.size > 8000) this.vistos = new Set([...this.vistos].slice(-3000));
    this.vistos.add(id);
  }
  private tCfg: ReturnType<typeof setTimeout> | null = null;
  private guardarPronto() {
    this.tCfg ??= setTimeout(() => { this.tCfg = null; this.guardarCfg(); }, 1500);
  }

  private async enviar() {
    if (!this.pool || !this.llaves || navigator.onLine === false) return;
    if (this.enviando) return void (this.otra = true);
    this.enviando = true;
    try {
      // los pedidos primero: la cocina no espera a la contabilidad
      // un registro que la ruta rechaza estando viva espera cada vez más (hasta 1 min) y no frena lo nuevo
      const cola = (await db.table('outbox').orderBy('at').limit(300).toArray()).filter((x) => !x.tries || Date.now() - x.ultimo > Math.min(60, 3 * 2 ** x.tries) * 1000).slice(0, 60).sort((a, b) => Number(b.table === 'orders') - Number(a.table === 'orders'));
      const uno = async () => {
        for (let it = cola.shift(); it; it = cola.shift()) {
          const fila = await db.table(it.table).get(it.id);
          if (!fila) { await db.table('outbox').delete(it.key); continue; }
          const ev = await this.evento(it.table, fila);
          this.recordar(ev.id);
          // basta con que UNA ruta confirme; las demás siguen llegando por detrás
          const ok = await Promise.any(this.pool!.publish(this.cfg.relays, ev, { maxWait: 6000 })).then(() => true, () => false);
          const cur = await db.table('outbox').get(it.key);
          if (ok && cur && cur.at === it.at) await db.table('outbox').delete(it.key);
          if (ok) this.ultimoOk = Date.now();
          // sin red no se castiga a nadie: apenas vuelva la señal, todo sale de una vez
          else if (cur && Date.now() - this.ultimoOk < 8000) await db.table('outbox').update(it.key, { tries: (cur.tries ?? 0) + 1, ultimo: Date.now() });
        }
      };
      await Promise.all([uno(), uno(), uno(), uno()]);
      const quedan = await db.table('outbox').count();
      publicar({ pendientes: quedan });
      if (this.otra) this.pronto(20);
      else if (quedan) this.pronto(3000);
    } finally {
      this.enviando = this.otra = false;
    }
  }

  private async evento(t: NombreTabla, fila: Sinc & { photo?: Blob; lastNudgeAt?: number }) {
    const { photo, lastNudgeAt, ...r } = fila;
    void photo; void lastNudgeAt;
    const content = await seal(this.llaves!, { t, r });
    const d = await opaqueId(this.llaves!, `${t}/${fila.id}`);
    const deHlc = fila._hlc ? Math.floor(Number(fila._hlc.slice(0, 13)) / 1000) : 0;
    const created_at = Math.max(Math.floor(Date.now() / 1000), deHlc, (this.horas.get(d) ?? 0) + 1);
    this.horas.set(d, created_at);
    return finalizeEvent({ kind: KIND, created_at, tags: [['d', d]], content }, this.llaves!.sk);
  }
}
export const motor = new Motor();
