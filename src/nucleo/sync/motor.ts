// Sincronización en vivo entre los equipos, por el servidor propio de Prenzao.
//  · Todo se escribe primero en el equipo: sin internet se trabaja igual.
//  · Cada cambio espera su confirmación. Si no llega, se vuelve a mandar: nada se da por enviado sin prueba.
//  · Si otro equipo cambió lo mismo antes, el servidor devuelve su versión, aquí se fusionan y se reintenta.
//  · Lo que llega se aplica en orden y se recuerda hasta dónde: al volver, solo se trae lo que falta.
//  · El contenido viaja cifrado; el servidor no puede leerlo.
import { cofrePerdido } from '../cofre';
import { db, mem, mutar, onCambioLocal, recibirLote, sinLocal, verAjustes } from '../datos';
import { SERVIDORES as DE_SIEMPRE } from '../ambiente';
import { abrirLlave, cerrarLlave } from '../boveda';
import { menuPublico, pedidoDeWeb, estadoParaWeb, type CrudoWeb } from '../web';
import { TABLAS, type NombreTabla, type Pedido, type Sinc } from '../tipos';
import { b64url, deriveKeys, fromB64url, makePairCode, opaqueId, open, randomSecret, seal, type BizKeys } from './cifrado';
import { ponerEsperan, publicar, type Esperando, verSincro } from './estado';

const SERVIDORES: string[] = import.meta.env.VITE_PRUEBA
  ? [localStorage.getItem('prenzao.servidor') ?? 'http://localhost:8787']
  : import.meta.env.VITE_SERVIDOR
    ? [import.meta.env.VITE_SERVIDOR]
    : DE_SIEMPRE;
interface Config {
  ficha?: string;
  pase?: string;
  secret?: string;
  name?: string;
  seq?: number;
  epoca?: string;
  todo?: 1;
}
type Fila = [d: string, seq: number, c: string, nivel?: number | null];
type Vuelo = { key: string; at: number; d: string; c: string; seq?: number; t0: number };
type Paquete = { t: NombreTabla; r: Sinc & Record<string, unknown> };
const VUELOS = 24; // cambios en camino a la vez

export interface Salud {
  hora: number;
  peso: number;
  registros: number;
  pedidos: number;
  equipos: number;
  modo: string;
  lector: boolean;
  fallas: { de: string; v: string; msg: string; n: number; at: number; desde: number }[];
}
class Motor {
  private llaves: BizKeys | null = null;
  private cfg: Config = {};
  private ws: WebSocket | null = null;
  private abierto = false; // conectado y al día
  private fallos = 0;
  private cual = 0;
  private n = 0;
  private vuelos = new Map<number, Vuelo>();
  private seqs = new Map<string, number>(); // última versión conocida de cada registro en el servidor
  private menuV = '';
  private entrada: Promise<void> = Promise.resolve();
  private limpiezas: (() => void)[] = [];
  private tVolver: ReturnType<typeof setTimeout> | null = null;
  private tEnviar: ReturnType<typeof setTimeout> | null = null;
  private tPong: ReturnType<typeof setTimeout> | null = null;
  private tCfg: ReturnType<typeof setTimeout> | null = null;
  private vivo = false;
  private sondeando = false;
  private enviando = false;
  private otra = false;
  private recibidos = 0;
  private sede = '';

  async config(): Promise<Config> {
    const g = { ...((await db.table('kv').get('sync'))?.value as Config | undefined) };
    if (g.secret?.startsWith('b1:')) g.secret = await abrirLlave(g.secret);
    if (g.ficha?.startsWith('b1:')) g.ficha = await abrirLlave(g.ficha);
    // la credencial de este equipo: se crea una vez y solo vive aquí
    const nueva = !g.ficha;
    g.ficha ??= this.cfg.ficha ?? b64url(randomSecret());
    this.cfg = g;
    if (nueva && g.secret) await this.guardarCfg();
    return g;
  }
  private cerrada: { de: string; v: string } | null = null;
  private fichaC: { de: string; v: string } | null = null;
  /** En Android la llave del negocio se guarda cerrada con el chip del teléfono. En un navegador no existe ese chip. */
  private guardarCfg = async () => {
    const s = this.cfg.secret;
    if (s && this.cerrada?.de !== s) this.cerrada = { de: s, v: await cerrarLlave(s) };
    const f = this.cfg.ficha;
    if (f && this.fichaC?.de !== f) this.fichaC = { de: f, v: await cerrarLlave(f) };
    await db.table('kv').put({ key: 'sync', value: { ...this.cfg, secret: s && this.cerrada!.v, ficha: f && this.fichaC!.v } });
  };
  servidor = () => SERVIDORES[this.cual % SERVIDORES.length];

  async crear(name: string) {
    await this.config();
    this.cfg.secret ??= b64url(randomSecret());
    this.cfg.name = name;
    await this.guardarCfg();
    await this.iniciar();
  }
  async unirse(secret: Uint8Array, name?: string, pase?: string) {
    this.parar();
    this.cfg = { secret: b64url(secret), name, pase, ficha: b64url(randomSecret()) };
    publicar({ sinPase: false });
    this.seqs.clear();
    await this.guardarCfg();
    await this.iniciar();
  }
  /** Código para meter otro equipo. Lleva un pase de un solo uso: a los diez minutos ya no sirve, aunque alguien le haya tomado una foto. */
  async codigo(dueno = false): Promise<string | null> {
    await this.config();
    if (!this.cfg.secret) return null;
    const pase = b64url(randomSecret().slice(0, 16)),
      h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pase)))]
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    return (await this.sala<{ ok: boolean }>('pase', { h, nivel: dueno ? 2 : 1 }))?.ok
      ? makePairCode({ secret: fromB64url(this.cfg.secret), name: this.cfg.name, pase })
      : null;
  }
  private llave = () => `${this.llaves!.clave}.${this.cfg.ficha}`;

  /** Lo que el servidor acaba de mandar y aquí está igual: no hay que devolvérselo. Solo se lleva mientras se pone al día por primera vez. */
  private iguales = new Set<string>();
  /** Pone en la cola lo que el servidor no tiene: servidor nuevo, llave nueva o respaldo recuperado. */
  async republicar() {
    for (const t of TABLAS) {
      if (t === 'devices') continue;
      const ids = (t === 'customers' ? (await db.table(t).toArray()).map((x) => x.id) : await db.table(t).toCollection().primaryKeys()) as string[]; // el celular está cerrado: la marca del disco no sirve
      const ya = new Set((await db.table('outbox').toArray()).map((x) => x.key));
      await db
        .table('outbox')
        .bulkPut(
          ids.filter((id) => !ya.has(`${t}/${id}`) && !this.iguales.has(`${t}/${id}`)).map((id) => ({ key: `${t}/${id}`, table: t, id, at: 1 })),
        );
    }
    this.iguales.clear();
    this.pronto(20);
  }
  /** Se perdió o se robaron un equipo: llave nueva. Los demás quedan por fuera hasta escanear otra vez. */
  async cambiarLlave() {
    const antes = this.llaves;
    await this.config();
    const secret = b64url(randomSecret()),
      nuevas = await deriveKeys(fromB64url(secret));
    if (antes) {
      // primero se muda la página; si no hay señal no se cambia nada, para que los pedidos no sigan llegando al equipo perdido
      const r = await this.puerta({ sala: antes.sala, clave: `${antes.clave}.${this.cfg.ficha}`, nueva: nuevas.sala }).catch(() => null);
      if (!r || r.error) throw new Error(r?.error ?? 'Sin señal no se puede cambiar la llave. Intenta otra vez');
    }
    this.parar();
    this.cfg = { name: this.cfg.name, secret, ficha: this.cfg.ficha };
    this.seqs.clear();
    await this.guardarCfg();
    await this.iniciar();
    await this.republicar();
  }

  // ------------------------------------------------------------------ prenzao.com
  private async puerta(b: object): Promise<{ estado?: string; error?: string; esperan?: number }> {
    const r = await fetch(`${this.servidor()}/api/puerta`, {
      method: 'POST',
      body: JSON.stringify({ eq: verAjustes().deviceId, ...b }),
      signal: AbortSignal.timeout(9000),
    });
    return r.json();
  }
  async peticiones(): Promise<
    {
      radicado: string;
      at: number;
      nombre: string;
      contacto: string;
      tipo: string;
      texto: string;
      sede: string;
      respuesta?: string;
      respAt?: number;
    }[]
  > {
    if (!this.llaves) return [];
    try {
      return ((await this.puerta({ sala: this.llaves.sala, clave: this.llave(), pqr: 1 })) as { l?: never[] }).l ?? [];
    } catch {
      return [];
    }
  }
  async responderPqr(radicado: string, texto: string): Promise<boolean> {
    if (!this.llaves) return false;
    try {
      return !!((await this.puerta({ sala: this.llaves.sala, clave: this.llave(), resp: { radicado, texto } })) as { ok?: boolean }).ok;
    } catch {
      return false;
    }
  }
  async pagina(codigo?: string): Promise<{ estado?: string; error?: string; esperan?: number }> {
    if (!this.llaves) return { error: 'Este equipo aún no está conectado' };
    try {
      return await this.puerta({ sala: this.llaves.sala, clave: this.llave(), codigo });
    } catch {
      return { error: 'No hay internet en este momento' };
    }
  }

  // ------------------------------------------------------------------ conexión
  async iniciar() {
    await this.config();
    if (!this.cfg.secret || this.vivo) return publicar({ vinculado: !!this.cfg.secret });
    this.vivo = true;
    if (cofrePerdido) this.cfg.seq = 0;
    this.llaves = await deriveKeys(fromB64url(this.cfg.secret));
    this.recibidos = 0;
    publicar({ vinculado: true, listo: false, recibidos: 0, conexion: 'sin' });
    const cada = (f: () => void, ms: number) => {
      const i = setInterval(f, ms);
      this.limpiezas.push(() => clearInterval(i));
    };
    const oir = (o: EventTarget, ev: string, f: () => void) => {
      o.addEventListener(ev, f);
      this.limpiezas.push(() => o.removeEventListener(ev, f));
    };
    this.limpiezas.push(onCambioLocal(() => this.pronto(0)));
    oir(window, 'online', () => {
      this.fallos = 0;
      this.volver(0);
    });
    oir(window, 'offline', () => this.caer());
    // al volver a la app se comprueba de una vez: Android pudo dormir la conexión sin avisar
    const despierta = () => {
      if (document.hidden) return;
      if (this.ws?.readyState === 1) this.latir(2500);
      else {
        this.fallos = 0;
        this.volver(0);
      }
    };
    oir(document, 'visibilitychange', despierta);
    oir(window, 'pageshow', despierta);
    oir(window, 'focus', despierta);
    cada(() => {
      if (this.ws?.readyState === 1) this.latir(6000);
    }, 20000);
    cada(() => this.vigilar(), 2000);
    cada(() => void this.presencia(), 10 * 60000);
    setTimeout(() => publicar({ listo: true }), 9000); // sin señal no se bloquea nada
    this.conectar();
    void this.presencia();
  }
  parar() {
    this.vivo = this.abierto = false;
    this.limpiezas.splice(0).forEach((f) => f());
    for (const t of [this.tVolver, this.tEnviar, this.tPong]) if (t) clearTimeout(t);
    this.tVolver = this.tEnviar = this.tPong = null;
    this.vuelos.clear();
    const w = this.ws;
    this.ws = null;
    w?.close();
    publicar({ conexion: 'sin' });
  }
  private presencia() {
    const a = verAjustes();
    return mutar('devices', a.deviceId, (c) => ({
      ...(c ?? {}),
      id: a.deviceId,
      name: a.deviceName,
      platform: navigator.platform || 'web',
      personId: a.personId,
      sede: a.sede,
      puesto: a.puesto,
      lastSeen: Date.now(),
    }));
  }

  private conectar() {
    if (!this.vivo || !this.llaves || this.ws) return;
    const a = verAjustes();
    this.sede = a.sede ?? '';
    this.todo = this.manda();
    const w = new WebSocket(
      `${this.servidor().replace(/^http/, 'ws')}/api/sala/${this.llaves.sala}?eq=${encodeURIComponent(a.deviceId)}&sede=${encodeURIComponent(this.sede)}&todo=${this.todo}&nom=${encodeURIComponent(a.deviceName)}`,
      ['pz', this.llave(), ...(this.cfg.pase ? [this.cfg.pase] : [])],
    );
    this.ws = w;
    const tarda = setTimeout(() => {
      if (w.readyState !== 1) this.caer(w);
    }, 7000);
    w.onopen = () => {
      clearTimeout(tarda);
      w.send(JSON.stringify({ k: 'hola', desde: this.cfg.seq ?? 0, epoca: this.cfg.epoca }));
    };
    w.onmessage = (e) => {
      if (this.ws !== w) return;
      if (this.tPong) {
        clearTimeout(this.tPong);
        this.tPong = null;
      }
      if (e.data === 'P') return;
      const m = JSON.parse(e.data as string);
      // en fila y en orden: lo que llega se guarda antes de mirar lo siguiente
      this.entrada = this.entrada.then(() => (this.ws === w ? this.alLlegar(m) : undefined)).catch((x) => console.error('sync', x));
    };
    w.onerror = () => {
      clearTimeout(tarda);
      this.caer(w);
    };
    w.onclose = (e) => {
      clearTimeout(tarda);
      if (e.code === 4003) return void this.expulsar();
      if (e.code === 4004) return this.sinPase();
      this.caer(w);
    };
  }
  /** El servidor no conoce este equipo: se sigue trabajando aquí, pero hay que escanear un código nuevo para conectarse. */
  private sinPase() {
    this.caer();
    if (this.tVolver) clearTimeout(this.tVolver);
    publicar({ sinPase: true, conexion: 'sin', listo: true });
    this.volver(60_000);
  }
  /** Sacaron este equipo del negocio: suelta la llave y borra lo que tenía. */
  private async expulsar() {
    this.parar();
    this.llaves = null;
    const { montarGuardia } = await import('../cobros');
    await montarGuardia(false);
    try {
      localStorage.clear();
    } catch {
      /* sin almacenamiento */
    }
    db.close();
    await db.delete();
    location.replace(location.pathname);
  }
  private todo = 0;
  /** Dueño y encargados atienden las dos sedes: el servidor lo sabe para no recibir plata donde no hay nadie. */
  private manda() {
    const p = mem.people.m.get(verAjustes().personId ?? '');
    return p && (p.owner || p.rol === 'dueno' || p.rol === 'encargado') ? 1 : 0;
  }
  private latir(ms: number) {
    const w = this.ws;
    if (!w || w.readyState !== 1 || this.tPong) return;
    w.send('p');
    this.tPong = setTimeout(() => {
      this.tPong = null;
      this.caer(w);
    }, ms);
  }
  private caer(w = this.ws) {
    if (!w || this.ws !== w) return;
    this.ws = null;
    this.abierto = false;
    this.vuelos.clear(); // siguen en la cola del equipo: se vuelven a mandar
    if (this.tPong) {
      clearTimeout(this.tPong);
      this.tPong = null;
    }
    w.onclose = w.onerror = w.onmessage = w.onopen = null;
    try {
      w.close();
    } catch {
      /* ya cerrada */
    }
    this.fallos++;
    if (this.fallos % 2 === 0) this.cual++;
    publicar({ conexion: 'sin' });
    this.volver(Math.min(6000, 250 * 2 ** Math.min(5, this.fallos - 1)) * (0.7 + Math.random() * 0.6));
  }
  private volver(ms: number) {
    if (!this.vivo) return;
    if (this.tVolver) clearTimeout(this.tVolver);
    this.tVolver = setTimeout(() => {
      this.tVolver = null;
      this.conectar();
    }, ms);
  }
  /** Por dónde pregunta el servicio que timbra con la app cerrada. */
  timbre() {
    const a = verAjustes();
    return (
      this.llaves && {
        url: `${this.servidor()}/api/sala/${this.llaves.sala}?timbre&eq=${encodeURIComponent(a.deviceId)}&sede=${encodeURIComponent(a.sede ?? '')}&todo=${this.manda()}`,
        clave: this.llave(),
      }
    );
  }
  /** Como `sala`, pero la respuesta va llegando: `va` recibe lo que ya se puede leer. */
  async flujo<T>(que: string, b: object, va: (t: string) => void, ms = 45_000): Promise<T | null> {
    if (!this.llaves) return null;
    try {
      const r = await fetch(`${this.servidor()}/api/sala/${this.llaves.sala}?${que}&eq=${encodeURIComponent(verAjustes().deviceId)}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.llave()}` },
        body: JSON.stringify(b),
        signal: AbortSignal.timeout(ms),
      });
      if (!r.ok || !r.body) return null;
      if (!r.headers.get('content-type')?.includes('ndjson')) return ((await r.json()) as { r: T }).r ?? null;
      const l = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = '';
      for (;;) {
        const { done, value } = await l.read();
        resto += value ?? '';
        const x = resto.split('\n');
        resto = x.pop() ?? '';
        for (const y of x) {
          const j = JSON.parse(y) as { d?: string; fin?: T };
          if (j.fin) return j.fin;
          if (j.d) va(j.d);
        }
        if (done) return null;
      }
    } catch {
      return null;
    }
  }
  async sala<T>(que: string, b?: object, ms = 9000): Promise<T | null> {
    if (!this.llaves) return null;
    try {
      const r = await fetch(`${this.servidor()}/api/sala/${this.llaves.sala}?${que}&eq=${encodeURIComponent(verAjustes().deviceId)}`, {
        method: b ? 'POST' : 'GET',
        headers: { authorization: `Bearer ${this.llave()}` },
        body: b && JSON.stringify(b),
        signal: AbortSignal.timeout(ms),
      });
      return r.ok ? ((await r.json()) as T) : null;
    } catch {
      return null;
    }
  }
  /** Un celular perdido queda por fuera y se borra solo apenas tenga internet. Los demás siguen igual. */
  async sacar(id: string) {
    return !!(await this.sala<{ ok: boolean }>('sacar', { id }))?.ok;
  }
  salud() {
    return this.sala<Salud>('salud');
  }
  /** Los equipos que el servidor deja entrar, y cuáles mandan. */
  equipos() {
    return this.sala<{ nivel: number; l: { id: string; nivel: number; nombre: string; alta: number; por: string }[] }>('equipos');
  }
  async mando(id: string, dueno: boolean) {
    return !!(await this.sala<{ ok: boolean }>('mando', { id, nivel: dueno ? 2 : 1 }))?.ok;
  }
  /** Una persona miró el banco: el pago está, o no está. */
  async resolver(id: string, si: boolean) {
    if (!this.llaves) return false;
    try {
      const r = await fetch(`${this.servidor()}/api/sala/${this.llaves.sala}?resolver&eq=${encodeURIComponent(verAjustes().deviceId)}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.llave()}` },
        body: JSON.stringify({ id, si, by: verAjustes().personId }),
        signal: AbortSignal.timeout(9000),
      });
      return r.ok && !!((await r.json()) as { ok: boolean }).ok;
    } catch {
      return false;
    }
  }
  /** Cada 2 s: confirmaciones que no llegaron, cambio de sede, y el camino de respaldo si lo directo no pasa. */
  private vigilar() {
    if (this.abierto) {
      const viejo = Math.min(...[...this.vuelos.values()].map((v) => v.t0));
      if (Date.now() - viejo > 8000) return this.caer();
      if ((verAjustes().sede ?? '') !== this.sede || this.manda() !== this.todo) {
        this.fallos = 0;
        return this.caer();
      }
      if (!this.vuelos.size) this.pronto(0);
    } else if (this.fallos >= 3 && navigator.onLine !== false) void this.sondear();
  }

  // ------------------------------------------------------------------ recibir
  private async alLlegar(m: any) {
    if (m.k === 'hola') {
      if (m.epoca !== this.cfg.epoca) {
        // servidor nuevo para este equipo: se le entrega todo lo que hay aquí
        this.seqs.clear();
        this.iguales.clear();
        this.cfg = { ...this.cfg, epoca: m.epoca, seq: 0, todo: 1 };
        await this.guardarCfg();
      }
      this.menuV = m.menu;
      if (this.cfg.pase) {
        delete this.cfg.pase;
        await this.guardarCfg();
      }
      publicar({ sinPase: false, nivel: m.nivel });
      publicar({ relojMalo: Math.abs(m.hora - Date.now()) > 240_000 });
    } else if (m.k === 'lote') {
      await this.aplicar(m.f);
      if (m.fin) await this.alDia();
    } else if (m.k === 'menuok') publicar({ menuV: m.v });
    else if (m.k === 'esperan') ponerEsperan(m.l as Esperando[]);
    else if (m.k === 'f') await this.aplicar([m.f]);
    else await this.respuesta(m);
  }
  private async alDia() {
    if (this.cfg.todo) {
      await this.republicar();
      delete this.cfg.todo;
      await this.guardarCfg();
    }
    this.abierto = true;
    this.fallos = 0;
    publicar({ listo: true, conexion: 'enVivo' });
    this.pronto(0);
    void this.menu();
  }
  private async aplicar(filas: Fila[]) {
    if (!filas.length || !this.llaves) return;
    const por = new Map<NombreTabla, Sinc[]>();
    const debil = new Set<Sinc>(); // lo escribió un equipo sin mando
    const llaves: { id: string; llave: string }[] = [];
    const fines: { id: string; at: number }[] = [];
    const cobros: { id: string; tx: string; valor: number; metodo: string; at: number }[] = [];
    await Promise.all(
      filas.map(async ([d, , c, nivel]) => {
        if (d.startsWith('g/')) {
          try {
            const x = JSON.parse(c);
            if (d.endsWith('/dev')) llaves.push(x);
            else if (d.endsWith('/fin')) fines.push(x);
            else cobros.push(x);
          } catch {
            /* dañado */
          }
          return;
        }
        try {
          const p: Paquete = d.startsWith('w/')
            ? { t: 'orders', r: pedidoDeWeb(JSON.parse(c) as CrudoWeb) as never }
            : await open<Paquete>(this.llaves!, c);
          if (!TABLAS.includes(p.t) || !p.r?.id) return;
          if (nivel === 1) debil.add(p.r);
          const l = por.get(p.t);
          l ? l.push(p.r) : por.set(p.t, [p.r]);
        } catch {
          /* dañado o de otra llave */
        }
      }),
    );
    for (const [t, l] of por) this.corregir(t, await recibirLote(t, l, debil, this.cfg.todo ? (id) => this.iguales.add(`${t}/${id}`) : undefined));
    // Solo ahora, con todo ya fusionado y guardado: si se anotara antes, un cambio de aquí saldría «al día» sin llevar lo que acababa de llegar,
    // el servidor lo aceptaría encima y un equipo sin señal se quedaría sin lo del otro.
    for (const [d, seq] of filas) this.seqs.set(d, seq);
    if (llaves.length) void import('../pedidos').then(({ llaveDevolucion }) => llaves.forEach((g) => void llaveDevolucion(`web-${g.id}`, g.llave)));
    if (fines.length)
      void import('../pedidos').then(({ canceladoPorCliente }) => fines.forEach((g) => void canceladoPorCliente(`web-${g.id}`, g.at)));
    if (cobros.length)
      void import('../pedidos').then(({ pagar }) =>
        cobros.forEach(
          (g) => void pagar(`web-${g.id}`, [{ id: `pas-${g.tx}`, metodo: 'transferencia', cuenta: g.metodo, monto: g.valor, at: g.at }]),
        ),
      );
    this.cfg.seq = Math.max(this.cfg.seq ?? 0, filas[filas.length - 1][1]);
    this.tCfg ??= setTimeout(() => {
      this.tCfg = null;
      void this.guardarCfg();
    }, 400);
    this.recibidos += filas.length;
    publicar({ ultimo: Date.now(), recibidos: this.recibidos });
    if (por.has('config') || por.has('products')) void this.menu();
  }

  // ------------------------------------------------------------------ enviar
  private pronto(ms: number) {
    if (this.tEnviar) {
      if (ms) return;
      clearTimeout(this.tEnviar);
    }
    this.tEnviar = setTimeout(() => {
      this.tEnviar = null;
      void this.enviar();
    }, ms);
  }
  private async preparar(cuantos: number): Promise<{ v: Vuelo; m: object }[]> {
    const volando = new Set([...this.vuelos.values()].map((v) => v.key));
    // lo de ahora antes que lo repetido (at 1), y los pedidos primero: la cocina no espera a la contabilidad
    const cola = (await db.table('outbox').orderBy('at').reverse().limit(400).toArray())
      .filter((x) => !volando.has(x.key))
      .sort((a, b) => Number(b.at > 1) - Number(a.at > 1) || Number(b.table === 'orders') - Number(a.table === 'orders') || a.at - b.at)
      .slice(0, cuantos);
    const out: { v: Vuelo; m: object }[] = [];
    for (const it of cola) {
      const d = await opaqueId(this.llaves!, it.key),
        base = this.seqs.get(d) ?? 0; // antes de leer el registro: lo que se manda nunca puede saber menos que su base
      const fila = await db.table(it.table).get(it.id);
      if (!fila) {
        await db.table('outbox').delete(it.key);
        continue;
      }
      const r = sinLocal(fila);
      const c = await seal(this.llaves!, { t: it.table, r });
      const v: Vuelo = { key: it.key, at: it.at, d, c, t0: Date.now() };
      out.push({
        v,
        m: { k: 'poner', n: ++this.n, d, base, c, pub: it.table === 'orders' ? estadoParaWeb(fila as Pedido) : undefined },
      });
    }
    return out;
  }
  private async enviar() {
    if (!this.abierto || !this.ws) return;
    if (this.enviando) return void (this.otra = true);
    this.enviando = true;
    const w = this.ws;
    try {
      const cabe = VUELOS - this.vuelos.size;
      if (cabe > 0)
        for (const { v, m } of await this.preparar(cabe)) {
          if (this.ws !== w || w.readyState !== 1) return;
          v.t0 = Date.now();
          this.vuelos.set((m as { n: number }).n, v);
          w.send(JSON.stringify(m));
        }
      publicar({ pendientes: await db.table('outbox').count() });
    } finally {
      this.enviando = false;
      if (this.otra) {
        this.otra = false;
        this.pronto(0);
      }
    }
  }
  private async respuesta(m: { k: string; n: number; d: string; seq: number; c?: string; nivel?: number | null }) {
    const v = this.vuelos.get(m.n);
    if (!v) return;
    this.vuelos.delete(m.n);
    if (m.k === 'no')
      await this.aplicarUna(m.d, m.seq, m.c!, m.nivel); // otro llegó antes: se fusiona y la cola lo vuelve a mandar
    else {
      if (m.k === 'ok') {
        this.seqs.set(m.d, m.seq);
        publicar({ demora: Date.now() - v.t0 });
      }
      if (/^(config|products)\//.test(v.key)) void this.menu(); // lo que cambio en este mismo equipo también cambia en la página
      // si cambió otra vez mientras viajaba, sigue en la cola
      await db.transaction('rw', db.table('outbox'), async () => {
        const cur = await db.table('outbox').get(v.key);
        if (cur && cur.at === v.at) await db.table('outbox').delete(v.key);
      });
    }
    if (this.vuelos.size < VUELOS / 2) this.pronto(0);
  }
  /** El dueño vuelve a escribir lo bueno encima de lo que un equipo sin mando no podía cambiar. */
  private corregir(t: NombreTabla, ids: string[]) {
    if (verSincro().nivel === 2) for (const id of new Set(ids)) void mutar(t, id, (c) => c);
  }
  private async aplicarUna(d: string, seq: number, c: string, nivel?: number | null) {
    try {
      const p = await open<Paquete>(this.llaves!, c);
      this.corregir(p.t, await recibirLote(p.t, [p.r], nivel === 1 ? new Set([p.r]) : undefined));
    } catch {
      /* ilegible: gana la nuestra */
    }
    this.seqs.set(d, seq);
  }

  /** Respaldo: si la red bloquea conexiones en vivo, se pregunta cada 2 s por HTTP. Mismas reglas. */
  private async sondear() {
    if (this.sondeando || !this.llaves) return;
    this.sondeando = true;
    try {
      const l = await this.preparar(40);
      l.forEach(({ v, m }) => this.vuelos.set((m as { n: number }).n, v));
      const r = await fetch(
        `${this.servidor()}/api/sala/${this.llaves.sala}?eq=${encodeURIComponent(verAjustes().deviceId)}&sede=${encodeURIComponent(this.sede)}&todo=${this.manda()}&nom=${encodeURIComponent(verAjustes().deviceName)}`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${this.llave()}`, ...(this.cfg.pase ? { 'x-pase': this.cfg.pase } : {}) },
          body: JSON.stringify({ desde: this.cfg.seq ?? 0, epoca: this.cfg.epoca, sede: this.sede, poner: l.map((x) => x.m) }),
          signal: AbortSignal.timeout(9000),
        },
      ).then((x) => {
        if (x.status === 403) {
          void this.expulsar();
          throw new Error('fuera');
        }
        if (x.status === 401) {
          this.sinPase();
          throw new Error('pase');
        }
        if (!x.ok) throw new Error(String(x.status));
        return x.json();
      });
      if (this.abierto) return;
      this.entrada = this.entrada.then(async () => {
        if (r.epoca !== this.cfg.epoca) {
          this.seqs.clear();
          this.iguales.clear();
          this.cfg = { ...this.cfg, epoca: r.epoca, seq: 0, todo: 1 };
        }
        for (const x of r.r) await this.respuesta(x);
        await this.aplicar(r.f);
        if (r.esperan) ponerEsperan(r.esperan);
        if (r.fin && this.cfg.todo) {
          await this.republicar();
          delete this.cfg.todo;
        }
        await this.guardarCfg();
      });
      await this.entrada;
      if (!this.abierto) publicar({ listo: true, conexion: 'respaldo', pendientes: await db.table('outbox').count() });
      if (r.f.length || l.length)
        setTimeout(() => {
          if (!this.abierto) void this.sondear();
        }, 300);
    } catch {
      publicar({ conexion: 'sin' });
    } finally {
      this.vuelos.clear();
      this.sondeando = false;
    }
  }

  /** La carta que ve el cliente sale de aquí: precio, agotado o ingrediente que cambie, cambia en la página. */
  private tMenu: ReturnType<typeof setTimeout> | null = null;
  private async menu() {
    if (this.tMenu) clearTimeout(this.tMenu);
    this.tMenu = setTimeout(async () => {
      if (!this.abierto || (await db.table('outbox').where('key').startsWith('products/').count())) return void (this.abierto && this.menu());
      const m = menuPublico();
      if (m.v <= this.menuV) return;
      this.menuV = m.v;
      this.ws?.send(JSON.stringify({ k: 'menu', menu: m }));
    }, 500);
  }
}
export const motor = new Motor();
