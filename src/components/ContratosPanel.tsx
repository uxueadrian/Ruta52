import { useState } from 'react'
import { aMonto, dinero, fechaCorta, plural } from '../domain/formato'
import { totalesDeContratos, totalDeContrato } from '../domain/negocios'
import type { Abono, Contrato } from '../domain/types'

interface Props {
  titulo: string
  descripcion: string
  etiquetaServicio: string
  /** Software passes TIPOS_SOFTWARE (renders a <select>); marketing passes undefined (renders a text input). */
  tipos?: readonly string[]
  contratos: Contrato[]
  hoy: string
  onAgregar: (datos: Omit<Contrato, 'id' | 'pagos'>) => void
  onActualizar: (id: string, datos: Omit<Contrato, 'id' | 'pagos'>) => void
  onQuitar: (id: string) => void
  onRegistrarPago: (contratoId: string, monto: number, fecha: string) => void
  onQuitarPago: (contratoId: string, pagoId: string) => void
}

type EditId = string | null
type PagoForm = { monto: string; fecha: string }

export default function ContratosPanel({
  titulo,
  descripcion,
  etiquetaServicio,
  tipos,
  contratos,
  hoy,
  onAgregar,
  onActualizar,
  onQuitar,
  onRegistrarPago,
  onQuitarPago,
}: Props) {
  const [cliente, setCliente] = useState('')
  const [servicio, setServicio] = useState(tipos && tipos.length > 0 ? tipos[0] : '')
  const [total, setTotal] = useState('')
  const [numPagos, setNumPagos] = useState('1')
  const [fecha, setFecha] = useState(hoy)
  const [editId, setEditId] = useState<EditId>(null)
  const [abierto, setAbierto] = useState<EditId>(null)
  const [pagoForm, setPagoForm] = useState<PagoForm>({ monto: '', fecha: hoy })

  function limpiar(): void {
    setCliente('')
    setServicio(tipos && tipos.length > 0 ? tipos[0] : '')
    setTotal('')
    setNumPagos('1')
    setFecha(hoy)
    setEditId(null)
  }

  function cancelar(): void {
    limpiar()
  }

  function registrar(): void {
    const t = aMonto(total)
    const np = Math.max(0, Math.floor(Number(numPagos) || 0))
    if (t < 0) {
      return
    }
    const datos = {
      cliente: cliente.trim(),
      servicio: servicio.trim(),
      total: t,
      numeroPagos: np,
      fecha,
    }
    if (editId) {
      onActualizar(editId, datos)
    } else {
      onAgregar(datos)
    }
    limpiar()
  }

  function iniciarEdicion(c: Contrato): void {
    setEditId(c.id)
    setCliente(c.cliente)
    setServicio(c.servicio)
    setTotal(String(c.total))
    setNumPagos(String(c.numeroPagos))
    setFecha(c.fecha)
  }

  function abrirPagos(id: EditId): void {
    setAbierto(id)
    setPagoForm({ monto: '', fecha: hoy })
  }

  function registrarPago(cId: string): void {
    const m = aMonto(pagoForm.monto)
    if (m <= 0) return
    onRegistrarPago(cId, m, pagoForm.fecha === '' ? hoy : pagoForm.fecha)
    setPagoForm({ monto: '', fecha: pagoForm.fecha === '' ? hoy : pagoForm.fecha })
  }

  const lista = [...contratos].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
  const totales = totalesDeContratos(contratos)

  return (
    <section className="panel" aria-labelledby="titulo-contratos">
      <h2 className="panel__titulo" id="titulo-contratos">
        {titulo}
      </h2>
      <p className="panel__ayuda">{descripcion}</p>

      <form
        className="gastos__alta"
        onSubmit={(ev) => {
          ev.preventDefault()
          registrar()
        }}
      >
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="c-cliente">
            Cliente
          </label>
          <input
            id="c-cliente"
            className="campo__control"
            value={cliente}
            onChange={(ev) => setCliente(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="c-servicio">
            {etiquetaServicio}
          </label>
          {tipos && tipos.length > 0 ? (
            <select
              id="c-servicio"
              className="campo__control"
              value={servicio}
              onChange={(ev) => setServicio(ev.target.value)}
            >
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="c-servicio"
              className="campo__control"
              value={servicio}
              onChange={(ev) => setServicio(ev.target.value)}
            />
          )}
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="c-total">
            Total
          </label>
          <input
            id="c-total"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={total}
            placeholder="0.00"
            onChange={(ev) => setTotal(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="c-num">
            Número de pagos
          </label>
          <input
            id="c-num"
            className="campo__control"
            type="number"
            min={0}
            value={numPagos}
            onChange={(ev) => setNumPagos(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="c-fecha">
            Fecha
          </label>
          <input
            id="c-fecha"
            className="campo__control"
            type="date"
            value={fecha}
            onChange={(ev) => setFecha(ev.target.value === '' ? hoy : ev.target.value)}
          />
        </div>
        <button type="submit" className="boton boton--primario gastos__agregar">
          {editId ? 'Guardar cambios' : 'Agregar contrato'}
        </button>
        {editId ? (
          <button type="button" className="boton" onClick={cancelar}>
            Cancelar
          </button>
        ) : null}
      </form>

      <div className="gastos__totales">
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total contratado</span>
          <span className="gastos__total-valor">{dinero(totales.total)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total cobrado</span>
          <span className="gastos__total-valor">{dinero(totales.pagado)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Pendiente por cobrar</span>
          <span className="gastos__total-valor">{dinero(totales.pendiente)}</span>
        </div>
      </div>

      {lista.length === 0 ? (
        <p className="vacio">Sin contratos registrados todavía.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Servicio</th>
                <th className="celda-num">Total</th>
                <th className="celda-num">Cobrado</th>
                <th className="celda-num">Pendiente</th>
                <th>Pagos</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const t = totalDeContrato(c)
                const chipClass =
                  t.pendiente === 0
                    ? 'chip chip--liquidado'
                    : t.pagado > 0
                      ? 'chip chip--anticipo'
                      : 'chip chip--pendiente'
                return (
                  <>
                    <tr key={c.id}>
                      <td>{c.cliente || 'Sin cliente'}</td>
                      <td>{c.servicio || ''}</td>
                      <td className="celda-num">{dinero(t.total)}</td>
                      <td className="celda-num">{dinero(t.pagado)}</td>
                      <td className="celda-num">
                        <span className={chipClass}>{dinero(t.pendiente)}</span>
                      </td>
                      <td>
                        {t.pagosHechos} / {t.pagosPactados}
                      </td>
                      <td>
                        <button type="button" className="boton boton--mini" onClick={() => iniciarEdicion(c)}>
                          Editar
                        </button>
                        <button type="button" className="boton boton--mini" onClick={() => onQuitar(c.id)}>
                          Quitar
                        </button>
                        <button type="button" className="boton boton--mini" onClick={() => abrirPagos(c.id)}>
                          Pagos
                        </button>
                      </td>
                    </tr>
                    {abierto === c.id ? (
                      <tr key={`${c.id}-pagos`}>
                        <td colSpan={7}>
                          <div className="gastos__alta">
                            <div className="campo">
                              <label className="campo__etiqueta" htmlFor={`p-monto-${c.id}`}>
                                Monto
                              </label>
                              <input
                                id={`p-monto-${c.id}`}
                                className="campo__control campo__control--monto"
                                type="text"
                                inputMode="decimal"
                                value={pagoForm.monto}
                                onChange={(ev) => setPagoForm({ ...pagoForm, monto: ev.target.value })}
                              />
                            </div>
                            <div className="campo">
                              <label className="campo__etiqueta" htmlFor={`p-fecha-${c.id}`}>
                                Fecha
                              </label>
                              <input
                                id={`p-fecha-${c.id}`}
                                className="campo__control"
                                type="date"
                                value={pagoForm.fecha}
                                onChange={(ev) =>
                                  setPagoForm({ ...pagoForm, fecha: ev.target.value === '' ? hoy : ev.target.value })
                                }
                              />
                            </div>
                            <button
                              type="button"
                              className="boton boton--primario"
                              onClick={() => registrarPago(c.id)}
                            >
                              Registrar pago
                            </button>
                            <button type="button" className="boton" onClick={() => setAbierto(null)}>
                              Cerrar
                            </button>
                          </div>
                          <ul className="gastos__lista">
                            {c.pagos.map((a: Abono) => (
                              <li key={a.id} className="gastos__item">
                                <span className="gastos__concepto">{fechaCorta(a.fecha)}</span>
                                <span className="gastos__monto">{dinero(a.monto)}</span>
                                <button
                                  type="button"
                                  className="boton boton--mini"
                                  onClick={() => onQuitarPago(c.id, a.id)}
                                >
                                  Quitar
                                </button>
                              </li>
                            ))}
                            {c.pagos.length === 0 ? (
                              <li className="vacio">Sin pagos registrados.</li>
                            ) : null}
                          </ul>
                        </td>
                      </tr>
                    ) : null}
                  </>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="panel__ayuda">
        {lista.length === 1
          ? '1 contrato registrado.'
          : `${lista.length} ${plural(lista.length, 'contrato registrado', 'contratos registrados')}.`}
      </p>
    </section>
  )
}