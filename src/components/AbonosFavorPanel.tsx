import { Fragment, useState } from 'react'
import { dinero, fechaCorta, plural } from '../domain/formato'
import type { AbonoFuturo } from '../domain/types'

interface Props {
  abonos: AbonoFuturo[]
  onQuitar(id: string): void
}

/**
 * Registry of advances received from people who could not attend the excursion
 * they originally paid for. No refunds: the money is kept as a credit toward a
 * future trip. The owner removes an entry once she has applied it (or decided
 * otherwise), so this list only holds credits still "in the air".
 */
export default function AbonosFavorPanel({ abonos, onQuitar }: Props) {
  const [porQuitarId, setPorQuitarId] = useState<string | null>(null)
  const total = abonos.reduce((suma, a) => suma + a.monto, 0)

  return (
    <section className="panel" aria-labelledby="titulo-abonos-favor">
      <h2 className="panel__titulo" id="titulo-abonos-favor">
        Abonos a favor
      </h2>
      <p className="panel__ayuda">
        Personas que ya te entregaron dinero pero no podrán viajar en la excursión original. No hay devoluciones:
        este monto queda a favor para la próxima excursión. Al mover a alguien desde su excursión, su restante deja
        de figurar como pendiente y lo que ya pagó queda registrado acá.
      </p>

      {abonos.length === 0 ? (
        <p className="celda-mensaje">Todavía no hay abonos a favor registrados.</p>
      ) : (
        <>
          <p className="panel__ayuda">
            {abonos.length} {plural(abonos.length, 'abono', 'abonos')} a favor · Total a favor: {dinero(total)}
          </p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Abonos a favor para próximas excursiones</caption>
              <thead>
                <tr>
                  <th scope="col" className="celda-num">
                    #
                  </th>
                  <th scope="col">Nombre completo</th>
                  <th scope="col">Teléfono / WhatsApp</th>
                  <th scope="col" className="celda-num">
                    Monto a favor
                  </th>
                  <th scope="col">Fecha</th>
                  <th scope="col">Excursión de origen</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {abonos.map((abono, indice) => (
                  <Fragment key={abono.id}>
                    <tr className="fila">
                      <td className="celda-num celda-indice">{indice + 1}</td>
                      <td>{abono.nombre}</td>
                      <td>{abono.telefono.trim() === '' ? '—' : abono.telefono}</td>
                      <td className="celda-num dato-calculado">{dinero(abono.monto)}</td>
                      <td>
                        <time dateTime={abono.fecha} title={abono.fecha}>
                          {fechaCorta(abono.fecha)}
                        </time>
                      </td>
                      <td>{abono.excursionOrigenNombre.trim() === '' ? '—' : abono.excursionOrigenNombre}</td>
                      <td>
                        <button
                          type="button"
                          className="boton boton--mini boton--peligro"
                          onClick={() => setPorQuitarId(abono.id)}
                        >
                          Quitar
                        </button>
                      </td>
                    </tr>

                    {porQuitarId === abono.id ? (
                      <tr className="fila-editor">
                        <td colSpan={7}>
                          <div className="confirmacion" role="alert" aria-label="Confirmar quitar abono a favor">
                            <p className="confirmacion__texto">
                              ¿Quitar el abono a favor de &laquo;{abono.nombre}&raquo; por {dinero(abono.monto)}?
                              Hacelo solo si ya lo aplicaste a otra excursión o lo resolviste por fuera.
                            </p>
                            <div className="confirmacion__acciones">
                              <button
                                type="button"
                                className="boton boton--peligro"
                                onClick={() => {
                                  onQuitar(abono.id)
                                  setPorQuitarId(null)
                                }}
                              >
                                Sí, quitar
                              </button>
                              <button type="button" className="boton" onClick={() => setPorQuitarId(null)}>
                                Cancelar
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
