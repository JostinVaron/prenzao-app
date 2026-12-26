// La carta en papel, siempre con lo que vale hoy. Se imprime desde el navegador en tamaño carta.
import { useState } from 'preact/hooks';
import { frase, plata, vende, type Menu } from './datos';
import { Boton, Logo, Pan } from './piezas';

export function Imprimir({ m }: { m: Menu }) {
  const [id, setId] = useState(m.sedes[m.sedes.length - 1].id),
    s = m.sedes.find((x) => x.id === id)!;
  const cats = m.cats.map((c) => ({ ...c, l: m.platos.filter((p) => p.cat === c.id && vende(m, p, id)) })).filter((c) => c.l.length);
  return (
    <main class="imp">
      <div class="imp-b no-imp">
        {m.sedes.map((x) => (
          <button type="button" key={x.id} class="btn claro" aria-pressed={x.id === id} onClick={() => setId(x.id)}>
            {x.nombre}
          </button>
        ))}
        <Boton onClick={() => print()}>Imprimir</Boton>
        <p>En la impresora escoge tamaño carta y marca «Gráficos de fondo».</p>
      </div>
      <h1 class="oculto">Carta de Prenzao {s.nombre}</h1>
      <div class="hoja">
        <header>
          <Logo />
          <div>
            <b>{s.nombre}</b>
            <span>{s.direccion}</span>
            <span>Pide en prenzao.com</span>
          </div>
        </header>
        <Pan />
        <div class="imp-c">
          {cats.map((c) => (
            <section key={c.id}>
              <h2>{c.nombre}</h2>
              <ul>
                {c.l.map((p) => (
                  <li key={p.id}>
                    <span>
                      <b>{p.corto}</b>
                      {(p.frase || p.ing) && <small>{p.frase ?? frase(p.ing!)}</small>}
                    </span>
                    <em>{plata(p.precio[id])}</em>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Pan aba />
        <footer>
          Precios en pesos colombianos, vigentes desde el{' '}
          {new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' })}. Si tienes una
          alergia, dinos antes de pedir: usamos la misma plancha para todo.
        </footer>
      </div>
    </main>
  );
}
