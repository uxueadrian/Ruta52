import { Fragment, useMemo, useState } from 'react'
import { dinero, fechaCorta, plural } from '../domain/formato'
import { idCampoNombre } from '../domain/id'
import { estatusDe, pagadoDe, restanteDe, redondear2 } from '../domain/metrics'
import type { EstatusPago } from '../domain/metrics'
import type { Excursion, Pasajero } from '../domain/types'

interface Props {
  excursion: Excursion
  hoy: string
  onEditar(
    id: string,
    parte: Partial<
      Pick<Pasajero, 'nombre' | 'telefono' | 'lugarAbordaje' | 'montoTotal' | 'anticipoPersonal' | 'fechaAnticipoEstimada'>
    >,
  ): void
  onEliminar(id: string): void
  onAbono(pasajeroId: string, monto: number, fecha: string): void
  onQuitarAbono(pasajeroId: string, abonoId: string): void
  onAbonarAProxima(id: string, monto?: number): void
}

const CLASE_ESTATUS: Record<EstatusPago, string> = {
  Liquidado: 'chip--liquidado',
  'Anticipo Pagado': 'chip--anticipo',
  Pendiente: 'chip--pendiente',
  '': 'chip--vacio',
}

function aMonto(texto: string): number {
  const limpio = texto.replace(/[^0-9.-]/g, '')
  if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
    return 0
  }
  const valor = Number(limpio)
  if (!Number.isFinite(valor)) {
    return 0
  }
  return redondear2(Math.max(0, valor))
}

/** Empty/unparseable input means "back to the excursion list price" (null). */
function aTotal(texto: string): number | null {
  const limpio = texto.replace(/[^0-9.-]/g, '')
  if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
    return null
  }
  const valor = Number(limpio)
  if (!Number.isFinite(valor)) {
    return null
  }
  return redondear2(Math.max(0, valor))
}

export default function PasajerosTable({
  excursion,
  hoy,
  onEditar,
  onEliminar,
  onAbono,
  onQuitarAbono,
  onAbonarAProxima,
}: Props) {
  const [editorDeId, setEditorDeId] = useState<string | null>(null)
  const [montoBorrador, setMontoBorrador] = useState('')
  const [fechaBorrador, setFechaBorrador] = useState(hoy)
  const [porEliminarId, setPorEliminarId] = useState<string | null>(null)
  const [porAbonarId, setPorAbonarId] = useState<string | null>(null)
  const [montoAbonarBorrador, setMontoAbonarBorrador] = useState('')

  const precio = excursion.precioPorPersona
  const montoEditor = aMonto(montoBorrador)

  const numeros = useMemo(() => {
    const mapa = new Map<string, number>()
    let contador = 0
    for (const p of excursion.pasajeros) {
      if (p.nombre.trim() !== '') {
        contador += 1
        mapa.set(p.id, contador)
      }
    }
    return mapa
  }, [excursion.pasajeros])

  function abrirEditor(p: Pasajero) {
    setEditorDeId(p.id)
    // Prefill with what THIS passenger still owes, so the owner does not have to
    // retype the amount. The remaining amount already accounts for any personal
    // total and every abono recorded. When nothing is left (or the passenger is
    // free) the field starts empty instead of offering a bogus figure.
    const restante = restanteDe(p, excursion.precioPorPersona)
    setMontoBorrador(restante !== null && restante > 0 ? String(restante) : '')
    setFechaBorrador(hoy)
  }

  function guardarAbono() {
    if (!editorDeId || montoEditor <= 0) {
      return
    }
    onAbono(editorDeId, montoEditor, fechaBorrador.trim() === '' ? hoy : fechaBorrador)
    setEditorDeId(null)
    setMontoBorrador('')
  }

  function abrirConfirmacionAbonar(p: Pasajero) {
    // Prefill with what THIS passenger paid, so confirming the full amount is a
    // single click and the owner only edits the figure for a partial credit.
    setPorAbonarId(p.id)
    setMontoAbonarBorrador(String(redondear2(pagadoDe(p))))
  }

  function cerrarConfirmacionAbonar() {
    setPorAbonarId(null)
    setMontoAbonarBorrador('')
  }

  return (
    <div className="tabla-contenedor">
      <table className="tabla">
        <caption className="solo-lectores">Registro de pasajeros y abonos de la excursión</caption>
        <thead>
          <tr>
            <th scope="col" className="celda-num">
              #
            </th>
            <th scope="col">Nombre completo</th>
            <th scope="col">Teléfono / WhatsApp</th>
            <th scope="col">Lugar de abordaje</th>
            <th scope="col">Anticipo estimado</th>
            <th scope="col" className="celda-num">
              Total a pagar
            </th>
            <th scope="col" className="celda-num">
              Anticipo
            </th>
            <th scope="col" className="celda-num">
              Monto pagado
            </th>
            <th scope="col" className="celda-num">
              Restante
            </th>
            <th scope="col" className="celda-centro">
              Estatus de pago
            </th>
            <th scope="col">Abonos</th>
          </tr>
        </thead>
        <tbody>
          {excursion.pasajeros.map((p, indice) => {
            const pagado = pagadoDe(p)
            const restante = restanteDe(p, precio)
            const estatus = estatusDe(p, precio)
            const montoAbonar = aMonto(montoAbonarBorrador)
            const montoAbonarValido = montoAbonar > 0 && montoAbonar <= pagado
            const vacia = p.nombre.trim() === ''
            const numero = numeros.get(p.id) ?? indice + 1
            return (
              <Fragment key={p.id}>
                <tr className={`fila${vacia ? ' fila--nueva' : ''}`}>
                  <td className="celda-num celda-indice">{vacia ? '' : numero}</td>
                  <td>
                    <input
                      id={idCampoNombre(p.id)}
                      className="campo__control"
                      value={p.nombre}
                      placeholder={vacia ? 'Nombre del siguiente pasajero' : undefined}
                      aria-label={`Nombre del pasajero ${numero}`}
                      onChange={(ev) => onEditar(p.id, { nombre: ev.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="campo__control"
                      value={p.telefono}
                      inputMode="tel"
                      placeholder={vacia ? 'Teléfono' : undefined}
                      aria-label={`Teléfono del pasajero ${numero}`}
                      onChange={(ev) => onEditar(p.id, { telefono: ev.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="campo__control"
                      value={p.lugarAbordaje}
                      placeholder={vacia ? 'Lugar de abordaje' : undefined}
                      aria-label={`Lugar de abordaje del pasajero ${numero}`}
                      onChange={(ev) => onEditar(p.id, { lugarAbordaje: ev.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="campo__control"
                      type="date"
                      value={p.fechaAnticipoEstimada ?? ''}
                      aria-label={`Fecha estimada de anticipo del pasajero ${numero}`}
                      onChange={(ev) =>
                        onEditar(p.id, { fechaAnticipoEstimada: ev.target.value === '' ? undefined : ev.target.value })
                      }
                    />
                  </td>
                  <td className="celda-num">
                    <input
                      className="campo__control campo__control--monto"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={p.montoTotal === null ? '' : String(p.montoTotal)}
                      placeholder={String(precio)}
                      aria-label={`Total a pagar del pasajero ${numero}`}
                      onChange={(ev) => onEditar(p.id, { montoTotal: aTotal(ev.target.value) })}
                    />
                  </td>
                  <td className="celda-num">
                    <input
                      className="campo__control campo__control--monto"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={p.anticipoPersonal === null ? '' : String(p.anticipoPersonal)}
                      placeholder={String(excursion.anticipoRequerido)}
                      aria-label={`Anticipo del pasajero ${numero}`}
                      onChange={(ev) => onEditar(p.id, { anticipoPersonal: aTotal(ev.target.value) })}
                    />
                  </td>
                  <td className="celda-num dato-calculado">{vacia ? '' : dinero(pagado)}</td>
                  <td className="celda-num dato-calculado">{vacia ? '' : dinero(restante ?? 0)}</td>
                  <td className="celda-centro">
                    {estatus === '' ? null : <span className={`chip ${CLASE_ESTATUS[estatus]}`}>{estatus}</span>}
                  </td>
                  <td className="celda-abonos">
                    {vacia ? (
                      <p className="celda-mensaje">Escriba el nombre para registrar al pasajero.</p>
                    ) : (
                      <>
                        <div className="abonos__acciones">
                          <button type="button" className="boton boton--mini" onClick={() => abrirEditor(p)}>
                            + Abono
                          </button>
                          {pagado > 0 ? (
                            <button
                              type="button"
                              className="boton boton--mini"
                              title="No viaja: pasar lo que ya pagó como abono a favor para la próxima excursión"
                              onClick={() => abrirConfirmacionAbonar(p)}
                            >
                              Abonar a próxima
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="boton boton--mini boton--peligro"
                            onClick={() => setPorEliminarId(p.id)}
                          >
                            Eliminar
                          </button>
                        </div>
                        {p.abonos.length > 0 ? (
                          <p className="abonos__resumen">
                            {p.abonos.length} {plural(p.abonos.length, 'abono', 'abonos')} · {dinero(pagado)}
                          </p>
                        ) : null}
                        {p.abonos.length > 0 ? (
                          <ul className="abonos__lista">
                            {p.abonos.map((abono) => (
                              <li key={abono.id} className="abono">
                                <time className="abono__fecha" dateTime={abono.fecha} title={abono.fecha}>
                                  {fechaCorta(abono.fecha)}
                                </time>
                                <span className="abono__monto">{dinero(abono.monto)}</span>
                                <button
                                  type="button"
                                  className="abono__quitar"
                                  aria-label={`Quitar abono de ${dinero(abono.monto)} del ${fechaCorta(abono.fecha)}`}
                                  title="Quitar este abono"
                                  onClick={() => onQuitarAbono(p.id, abono.id)}
                                >
                                  ×
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    )}
                  </td>
                </tr>

                {editorDeId === p.id ? (
                  <tr className="fila-editor">
                    <td colSpan={11}>
                      <div className="editor-abono">
                        <div className="campo">
                          <label className="campo__etiqueta" htmlFor={`monto-abono-${p.id}`}>
                            Monto del abono
                          </label>
                          <input
                            id={`monto-abono-${p.id}`}
                            className="campo__control campo__control--monto"
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            autoFocus
                            value={montoBorrador}
                            onChange={(ev) => setMontoBorrador(ev.target.value)}
                            onKeyDown={(ev) => {
                              if (ev.key === 'Enter') {
                                guardarAbono()
                              }
                              if (ev.key === 'Escape') {
                                setEditorDeId(null)
                              }
                            }}
                          />
                        </div>
                        <div className="campo">
                          <label className="campo__etiqueta" htmlFor={`fecha-abono-${p.id}`}>
                            Fecha del abono
                          </label>
                          <input
                            id={`fecha-abono-${p.id}`}
                            className="campo__control"
                            type="date"
                            value={fechaBorrador}
                            onChange={(ev) => setFechaBorrador(ev.target.value)}
                          />
                        </div>
                        <div className="editor-abono__acciones">
                          <button
                            type="button"
                            className="boton boton--primario"
                            disabled={montoEditor <= 0}
                            onClick={guardarAbono}
                          >
                            Guardar abono
                          </button>
                          <button type="button" className="boton" onClick={() => setEditorDeId(null)}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}

                {porEliminarId === p.id ? (
                  <tr className="fila-editor">
                    <td colSpan={11}>
                      <div className="confirmacion" role="alert" aria-label="Confirmar eliminación de pasajero">
                        <p className="confirmacion__texto">
                          ¿Eliminar a &laquo;{p.nombre}&raquo; y {plural(p.abonos.length, 'su abono', 'sus abonos')}?
                        </p>
                        <div className="confirmacion__acciones">
                          <button
                            type="button"
                            className="boton boton--peligro"
                            onClick={() => {
                              onEliminar(p.id)
                              setPorEliminarId(null)
                            }}
                          >
                            Sí, eliminar
                          </button>
                          <button type="button" className="boton" onClick={() => setPorEliminarId(null)}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
                {porAbonarId === p.id ? (
                  <tr className="fila-editor">
                    <td colSpan={11}>
                      <div className="confirmacion" role="alert" aria-label="Confirmar abono a próxima excursión">
                        <div className="confirmacion__contenido">
                          <p className="confirmacion__texto">
                            ¿Mover a &laquo;{p.nombre}&raquo; a <strong>Abonos a favor</strong> con{' '}
                            {dinero(montoAbonar)}? Dejará de figurar en esta excursión: ese monto queda a favor para
                            la próxima, y su restante ({dinero(restante ?? 0)}) ya no se cobrará ni contará como
                            pendiente.
                          </p>
                          <div className="campo">
                            <label className="campo__etiqueta" htmlFor={`monto-abonar-${p.id}`}>
                              Monto a abonar
                            </label>
                            <input
                              id={`monto-abonar-${p.id}`}
                              className="campo__control campo__control--monto"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              autoFocus
                              value={montoAbonarBorrador}
                              onChange={(ev) => setMontoAbonarBorrador(ev.target.value)}
                              onKeyDown={(ev) => {
                                if (ev.key === 'Enter' && montoAbonarValido) {
                                  onAbonarAProxima(p.id, montoAbonar)
                                  cerrarConfirmacionAbonar()
                                }
                                if (ev.key === 'Escape') {
                                  cerrarConfirmacionAbonar()
                                }
                              }}
                            />
                          </div>
                          {montoAbonarValido ? null : (
                            <p className="confirmacion__ayuda">
                              Debe ser mayor a 0 y no exceder lo pagado ({dinero(pagado)}).
                            </p>
                          )}
                        </div>
                        <div className="confirmacion__acciones">
                          <button
                            type="button"
                            className="boton boton--primario"
                            disabled={!montoAbonarValido}
                            onClick={() => {
                              onAbonarAProxima(p.id, montoAbonar)
                              cerrarConfirmacionAbonar()
                            }}
                          >
                            Sí, mover a abono a favor
                          </button>
                          <button type="button" className="boton" onClick={cerrarConfirmacionAbonar}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}