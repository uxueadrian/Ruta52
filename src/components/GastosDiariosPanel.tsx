import { useState } from 'react'
import { aMonto, dinero, fechaCorta, plural } from '../domain/formato'
import type { GastoDiario } from '../domain/types'
import type { Rango } from '../domain/negocios'

interface Props {
  gastos: GastoDiario[]
  hoy: string
  gastoPeriodo: number
  rango: Rango
  onAgregar: (datos: Omit<GastoDiario, 'id'>) => void
  onActualizar: (id: string, datos: Omit<GastoDiario, 'id'>) => void
  onQuitar: (id: string) => void
}

type EditId = string | null

export default function GastosDiariosPanel({ gastos, hoy, gastoPeriodo, rango, onAgregar, onActualizar, onQuitar }: Props) {
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [editId, setEditId] = useState<EditId>(null)

  function limpiar(): void {
    setConcepto('')
    setMonto('')
    setFecha(hoy)
    setEditId(null)
  }
  function cancelar(): void {
    limpiar()
  }

  function registrar(): void {
    const m = aMonto(monto)
    if (m <= 0) return
    const datos = { concepto: concepto.trim() === '' ? 'Gasto' : concepto.trim(), monto: m, fecha }
    if (editId) {
      onActualizar(editId, datos)
    } else {
      onAgregar(datos)
    }
    limpiar()
  }

  function iniciarEdicion(g: GastoDiario): void {
    setEditId(g.id)
    setConcepto(g.concepto)
    setMonto(String(g.monto))
    setFecha(g.fecha)
  }

  const lista = [...gastos].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
  const totalHistorico = lista.reduce((s, g) => s + (Number(g.monto) || 0), 0)

  return (
    <section className="panel" aria-labelledby="titulo-gastosdiarios">
      <h2 className="panel__titulo" id="titulo-gastosdiarios">
        Gastos diarios
      </h2>
      <p className="panel__ayuda">Anota tus gastos del día. Se restan a la ganancia neta del panel principal.</p>

      <form
        className="gastos__alta"
        onSubmit={(ev) => {
          ev.preventDefault()
          registrar()
        }}
      >
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gd-concepto">
            Concepto
          </label>
          <input
            id="gd-concepto"
            className="campo__control"
            value={concepto}
            onChange={(ev) => setConcepto(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gd-monto">
            Monto
          </label>
          <input
            id="gd-monto"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="decimal"
            value={monto}
            onChange={(ev) => setMonto(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gd-fecha">
            Fecha
          </label>
          <input
            id="gd-fecha"
            className="campo__control"
            type="date"
            value={fecha}
            onChange={(ev) => setFecha(ev.target.value === '' ? hoy : ev.target.value)}
          />
        </div>
        <button type="submit" className="boton boton--primario">
          {editId ? 'Guardar cambios' : 'Agregar gasto'}
        </button>
        {editId ? (
          <button type="button" className="boton" onClick={cancelar}>
            Cancelar
          </button>
        ) : null}
      </form>

      <div className="gastos__totales">
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total histórico</span>
          <span className="gastos__total-valor">{dinero(totalHistorico)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">
            Total del periodo ({fechaCorta(rango.inicio)} – {fechaCorta(rango.fin)})
          </span>
          <span className="gastos__total-valor">{dinero(gastoPeriodo)}</span>
        </div>
      </div>

      {lista.length === 0 ? (
        <p className="vacio">Sin gastos diarios registrados.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th className="celda-num">Monto</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((g) => (
                <tr key={g.id}>
                  <td>{fechaCorta(g.fecha)}</td>
                  <td>{g.concepto}</td>
                  <td className="celda-num">{dinero(g.monto)}</td>
                  <td>
                    <button type="button" className="boton boton--mini" onClick={() => iniciarEdicion(g)}>
                      Editar
                    </button>
                    <button type="button" className="boton boton--mini" onClick={() => onQuitar(g.id)}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="panel__ayuda">
        {lista.length === 1 ? '1 gasto registrado.' : `${lista.length} ${plural(lista.length, 'gasto registrado', 'gastos registrados')}.`}
      </p>
    </section>
  )
}