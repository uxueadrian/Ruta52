import { useState } from 'react'
import { aMonto, dinero, fechaCorta, plural } from '../domain/formato'
import type { Resumen } from '../domain/metrics'
import type { CategoriaEgreso, Egreso, Excursion } from '../domain/types'

interface Props {
  excursion: Excursion
  resumen: Resumen
  hoy: string
  onAgregar(concepto: string, categoria: CategoriaEgreso, monto: number, fecha: string): void
  onQuitar(id: string): void
}

const CATEGORIAS: { valor: CategoriaEgreso; etiqueta: string }[] = [
  { valor: 'transporte', etiqueta: 'Transporte' },
  { valor: 'otros', etiqueta: 'Otros' },
]

export default function EgresosPanel({ excursion, resumen, hoy, onAgregar, onQuitar }: Props) {
  const [concepto, setConcepto] = useState('')
  const [categoria, setCategoria] = useState<CategoriaEgreso>('transporte')
  const [monto, setMonto] = useState('')
  const [fecha, setFecha] = useState(hoy)

  function registrar(): void {
    const valor = aMonto(monto)
    if (valor <= 0) {
      return
    }
    onAgregar(concepto.trim() === '' ? 'Gasto sin concepto' : concepto.trim(), categoria, valor, fecha)
    setConcepto('')
    setMonto('')
  }

  const egresos: Egreso[] = [...excursion.egresos].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
  const sobrePresupuesto = resumen.variacionOtros > 0

  return (
    <section className="panel" aria-labelledby="titulo-gastos">
      <h2 className="panel__titulo" id="titulo-gastos">
        Gastos reales
      </h2>
      <p className="panel__ayuda">
        Aquí registra el dinero que ya salió de su bolsillo, separado de las estimaciones de arriba. Sirve para saber
        cuánto le queda en caja y cuánto de la van sigue pendiente.
      </p>

      <div className="gastos__totales">
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Total gastado</span>
          <span className="gastos__total-valor">{dinero(resumen.totalEgresos)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Transporte</span>
          <span className="gastos__total-valor">{dinero(resumen.egresosTransporte)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Otros</span>
          <span className="gastos__total-valor">{dinero(resumen.egresosOtros)}</span>
        </div>
        <div className="gastos__total">
          <span className="gastos__total-etiqueta">Hoy</span>
          <span className="gastos__total-valor">{dinero(resumen.totalEgresosHoy)}</span>
        </div>
        {resumen.otrosGastos > 0 ? (
          <div className={`gastos__total${sobrePresupuesto ? ' gastos__total--alerta' : ''}`}>
            <span className="gastos__total-etiqueta">
              {sobrePresupuesto ? 'Se pasó del presupuesto en' : 'Ahorró contra el presupuesto'}
            </span>
            <span className="gastos__total-valor">{dinero(Math.abs(resumen.variacionOtros))}</span>
          </div>
        ) : null}
      </div>

      <form
        className="gastos__alta"
        onSubmit={(ev) => {
          ev.preventDefault()
          registrar()
        }}
      >
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gasto-concepto">
            Concepto
          </label>
          <input
            id="gasto-concepto"
            className="campo__control"
            value={concepto}
            placeholder="Anticipo a la van"
            onChange={(ev) => setConcepto(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gasto-categoria">
            Destino
          </label>
          <select
            id="gasto-categoria"
            className="campo__control"
            value={categoria}
            onChange={(ev) => {
              const siguiente = ev.target.value as CategoriaEgreso
              setCategoria(siguiente)
              if (monto === '' && siguiente === 'transporte' && excursion.anticipoRequerido > 0) {
                setMonto(String(excursion.anticipoRequerido))
              }
            }}
          >
            {CATEGORIAS.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gasto-monto">
            Monto
          </label>
          <input
            id="gasto-monto"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={monto}
            placeholder="0.00"
            onChange={(ev) => setMonto(ev.target.value)}
          />
        </div>
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="gasto-fecha">
            Fecha
          </label>
          <input
            id="gasto-fecha"
            className="campo__control"
            type="date"
            value={fecha}
            onChange={(ev) => setFecha(ev.target.value === '' ? hoy : ev.target.value)}
          />
        </div>
        <button type="submit" className="boton boton--primario gastos__agregar">
          + Gasto
        </button>
      </form>

      {egresos.length === 0 ? (
        <p className="vacio">Todavía no hay gastos registrados en esta excursión.</p>
      ) : (
        <ul className="gastos__lista">
          {egresos.map((gasto) => (
            <li className="gastos__item" key={gasto.id}>
              <span className={`gastos__categoria gastos__categoria--${gasto.categoria}`}>
                {gasto.categoria === 'transporte' ? 'Transporte' : 'Otros'}
              </span>
              <span className="gastos__concepto">{gasto.concepto}</span>
              <span className="gastos__fecha">{fechaCorta(gasto.fecha)}</span>
              <span className="gastos__monto">{dinero(gasto.monto)}</span>
              <button
                type="button"
                className="boton boton--mini"
                onClick={() => onQuitar(gasto.id)}
                aria-label={`Quitar el gasto ${gasto.concepto}`}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="panel__ayuda">
        {egresos.length === 1
          ? '1 gasto registrado.'
          : `${egresos.length} ${plural(egresos.length, 'gasto registrado', 'gastos registrados')}.`}{' '}
        {resumen.saldoTransporte === 0
          ? 'La van ya está liquidada.'
          : `Todavía debe ${dinero(resumen.saldoTransporte)} de la van.`}
      </p>
    </section>
  )
}
