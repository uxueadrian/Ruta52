import { ocupacionDe } from '../domain/metrics'
import type { Excursion } from '../domain/types'

interface Props {
  excursiones: Excursion[]
}

/** True only when every seat is taken by a real (named) passenger. */
function vendidoPorCompleto(
  ocupacion: ReturnType<typeof ocupacionDe>,
): boolean {
  return ocupacion.configurada && ocupacion.ocupados > 0 && ocupacion.ocupados >= ocupacion.capacidad
}

export default function PanelExcursiones({ excursiones }: Props) {
  if (excursiones.length === 0) {
    return (
      <section className="panel-excursiones" aria-label="Ocupación de las excursiones">
        <p className="panel-excursiones__vacio">Sin excursiones todavía</p>
      </section>
    )
  }

  return (
    <section className="panel-excursiones" aria-label="Ocupación de las excursiones">
      <div className="panel-excursiones__rejilla">
        {excursiones.map((excursion) => {
          const ocupacion = ocupacionDe(excursion)
          // Clamped 0-100; guard against a zero capacity even though the
          // configured branch already filters it out.
          const porcentaje =
            ocupacion.capacidad > 0 ? Math.min(100, Math.max(0, (ocupacion.ocupados / ocupacion.capacidad) * 100)) : 0
          const vendido = vendidoPorCompleto(ocupacion)
          return (
            <article className="panel-excursiones__tarjeta" key={excursion.id}>
              <h3 className="panel-excursiones__nombre">{excursion.nombre}</h3>
              {ocupacion.configurada ? (
                <>
                  <p className="panel-excursiones__conteo">
                    {ocupacion.ocupados} / {ocupacion.capacidad} lugares · Disponibles: {ocupacion.disponibles}
                  </p>
                  <div
                    className="panel-excursiones__barra"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={ocupacion.capacidad}
                    aria-valuenow={ocupacion.ocupados}
                  >
                    <div className="panel-excursiones__barra__relleno" style={{ width: `${porcentaje}%` }} />
                  </div>
                </>
              ) : (
                <p className="panel-excursiones__conteo panel-excursiones__conteo--vacio">Cupo sin configurar</p>
              )}
              {vendido ? (
                <p
                  className="panel-excursiones__sold-out"
                  role="status"
                  aria-label={`${excursion.nombre} vendido por completo`}
                >
                  SOLD OUT
                </p>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
