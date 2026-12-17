import { type ChangeEvent } from 'react'
import { ocupacionDe } from '../domain/metrics'
import { reducirImagen } from '../domain/imagen'
import { CTA_HISTORIA, descargarHistoria } from '../domain/historia'
import type { Excursion } from '../domain/types'

interface Props {
  excursiones: Excursion[]
  onImagenFondo: (id: string, imagen: string | null) => void
  /** Optional error sink: called with the Spanish message when a photo fails. */
  onError?: (mensaje: string) => void
}

/** True only when every seat is taken by a real (named) passenger. */
function vendidoPorCompleto(
  ocupacion: ReturnType<typeof ocupacionDe>,
): boolean {
  return ocupacion.configurada && ocupacion.ocupados > 0 && ocupacion.ocupados >= ocupacion.capacidad
}

export default function PanelExcursiones({ excursiones, onImagenFondo, onError }: Props) {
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
          const foto = excursion.imagenFondo
          const conFoto = typeof foto === 'string' && foto !== ''
          const estilo = conFoto
            ? {
                backgroundImage: `url("${foto}")`,
                backgroundPosition: 'center',
                backgroundSize: 'cover',
                backgroundRepeat: 'no-repeat',
              }
            : undefined
          return (
            <article
              className={`panel-excursiones__tarjeta${conFoto ? ' panel-excursiones__tarjeta--con-foto' : ''}`}
              style={estilo}
              key={excursion.id}
            >
              {conFoto ? <div className="panel-excursiones__velo" aria-hidden="true" /> : null}
              <div className="panel-excursiones__contenido">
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
                <p className="panel-excursiones__cta">{CTA_HISTORIA}</p>
                <div className="panel-excursiones__acciones">
                  <label className="panel-excursiones__accion panel-excursiones__accion--mini">
                    {conFoto ? 'Cambiar foto' : 'Cargar foto'}
                    <input
                      className="panel-excursiones__accion-archivo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(evento: ChangeEvent<HTMLInputElement>) => {
                        const entrada = evento.currentTarget
                        const archivo = entrada.files && entrada.files.length > 0 ? entrada.files[0] : null
                        // Reset first so picking the same file again re-fires change.
                        entrada.value = ''
                        if (!archivo) {
                          return
                        }
                        reducirImagen(archivo)
                          .then((dataUrl) => onImagenFondo(excursion.id, dataUrl))
                          .catch((error: unknown) => {
                            onError?.(error instanceof Error ? error.message : String(error))
                          })
                      }}
                    />
                  </label>
                  {conFoto ? (
                    <button type="button" className="panel-excursiones__accion panel-excursiones__accion--mini" onClick={() => onImagenFondo(excursion.id, null)}>
                      Quitar foto
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="panel-excursiones__accion panel-excursiones__accion--mini"
                    onClick={() => {
                      descargarHistoria(excursion).catch((error: unknown) => {
                        onError?.(error instanceof Error ? error.message : String(error))
                      })
                    }}
                  >
                    Descargar historia
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
