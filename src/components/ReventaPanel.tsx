import { useState } from 'react'
import { aMonto, dinero, fechaCorta, plural } from '../domain/formato'
import { gananciaDeReventa, gananciaPorCliente } from '../domain/negocios'
import type { Reventa } from '../domain/types'

interface Props {
  reventas: Reventa[]
  hoy: string
  onAgregar: (datos: Omit<Reventa, 'id'>) => void
  onActualizar: (id: string, datos: Omit<Reventa, 'id'>) => void
  onQuitar: (id: string) => void
}

type EditId = string | null

export default function ReventaPanel({ reventas, hoy, onAgregar, onActualizar, onQuitar }: Props) {
  const [cliente, setCliente] = useState('')
  const [concepto, setConcepto] = useState('')
  const [inversion, setInversion] = useState('')
  const [venta, setVenta] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [editId, setEditId] = useState<EditId>(null)

  function limpiar(): void {
    setCliente('')
    setConcepto('')
    setInversion('')
    setVenta('')
    setFecha(hoy)
    setEditId(null)
  }
  function cancelar(): void {
    limpiar()
  }

  function registrar(): void {
    const inv = aMonto(inversion)
    const v = aMonto(venta)
    if (inv < 0 || v < 0) return
    const datos = {
      cliente: cliente.trim(),
      concepto: concepto.trim(),
      inversion: inv,
      venta: v,
      fecha,
    }
    if (editId) {
      onActualizar(editId, datos)
    } else {
      onAgregar(datos)
    }
    limpiar()
  }

  function iniciarEdicion(r: Reventa): void {
    setEditId(r.id)
    setCliente(r.cliente)
    setConcepto(r.concepto)
    setInversion(String(r.inversion))
    setVenta(String(r.venta))
    setFecha(r.fecha)
  }

  const lista = [...reventas].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
  const totalInvertido = lista.reduce((s, r) => s + (Number(r.inversion) || 0), 0)
  const totalVendido = lista.reduce((s, r) => s + (Number(r.venta) || 0), 0)
  const totalGanancia = lista.reduce((s, r) => s + gananciaDeReventa(r), 0)
  const porCliente = gananciaPorCliente(reventas, null)

  return (
    <section className="panel" aria-labelledby="titulo-reventa">
      <h2 className="panel__titulo" id="titulo-reventa">
        Reventa
      </h2>
      <p className="panel__ayuda">Lleva control de lo que invertiste, lo que vendiste y tu ganancia por operación.</p>

      <form
        className="gastos__alta"
        onSubmit={(ev) => {
          ev.preventDefault()
          registrar()
        }}
      >
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="r-cliente">
            Cliente
          </label>
          <input id="r-cliente" className="campo__control" value={cliente} onChange={(ev) => setCliente(ev.target.value)} />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="r-concepto">
            Concepto
          </label>
          <input id="r-concepto" className="campo__control" value={concepto} onChange={(ev) => setConcepto(ev.target.value)} />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="r-inv">
            Inversión
          </label>
          <input
            id="r-inv"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="decimal"
            value={inversion}
            onChange={(ev) => setInversion(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="r-venta">
            Venta
          </label>
          <input
            id="r-venta"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="decimal"
            value={venta}
            onChange={(ev) => setVenta(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="r-fecha">
            Fecha
          </label>
          <input
            id="r-fecha"
            className="campo__control"
            type="date"
            value={fecha}
            onChange={(ev) => setFecha(ev.target.value === '' ? hoy : ev.target.value)}
          />
        </div>
        <button type="submit" className="boton boton--primario">
          {editId ? 'Guardar cambios' : 'Agregar reventa'}
        </button>
        {editId ? (
          <button type="button" className="boton" onClick={cancelar}>
            Cancelar
          </button>
        ) : null}
      </form>

      <div className="gastos__totales">
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total invertido</span>
          <span className="gastos__total-valor">{dinero(totalInvertido)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total vendido</span>
          <span className="gastos__total-valor">{dinero(totalVendido)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Ganancia total</span>
          <span className="gastos__total-valor">{dinero(totalGanancia)}</span>
        </div>
      </div>

      <h3 className="panel__titulo">Operaciones</h3>
      {lista.length === 0 ? (
        <p className="vacio">Sin reventas registradas todavía.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Concepto</th>
                <th className="celda-num">Inversión</th>
                <th className="celda-num">Venta</th>
                <th className="celda-num">Ganancia</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id}>
                  <td>{fechaCorta(r.fecha)}</td>
                  <td>{r.cliente || 'Sin cliente'}</td>
                  <td>{r.concepto}</td>
                  <td className="celda-num">{dinero(r.inversion)}</td>
                  <td className="celda-num">{dinero(r.venta)}</td>
                  <td className="celda-num">{dinero(gananciaDeReventa(r))}</td>
                  <td>
                    <button type="button" className="boton boton--mini" onClick={() => iniciarEdicion(r)}>
                      Editar
                    </button>
                    <button type="button" className="boton boton--mini" onClick={() => onQuitar(r.id)}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="panel__titulo">Ganancia por cliente</h3>
      {porCliente.length === 0 ? (
        <p className="vacio">Sin datos para mostrar.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Cliente</th>
                <th className="celda-num">Operaciones</th>
                <th className="celda-num">Invertido</th>
                <th className="celda-num">Vendido</th>
                <th className="celda-num">Ganancia</th>
              </tr>
            </thead>
            <tbody>
              {porCliente.map((f) => (
                <tr key={f.cliente}>
                  <td>{f.cliente}</td>
                  <td className="celda-num">{f.operaciones}</td>
                  <td className="celda-num">{dinero(f.inversion)}</td>
                  <td className="celda-num">{dinero(f.venta)}</td>
                  <td className="celda-num">{dinero(f.ganancia)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="panel__ayuda">
        {lista.length === 1 ? '1 reventa registrada.' : `${lista.length} ${plural(lista.length, 'reventa registrada', 'reventas registradas')}.`}
      </p>
    </section>
  )
}