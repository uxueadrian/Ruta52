import { dinero, fechaCorta } from '../domain/formato'
import type { Panel, Rango } from '../domain/negocios'

interface Props {
  panel: Panel
  panelPeriodo: Panel
  rango: Rango
  hoy: string
}

export default function PanelPrincipal({ panel, panelPeriodo, rango }: Props) {
  return (
    <section className="panel" aria-labelledby="titulo-panel">
      <h2 className="panel__titulo" id="titulo-panel">
        Panel principal
      </h2>

      <div className="resumen">
        <h3 className="panel__titulo">Acumulado de todos los negocios</h3>
        <div className="resumen__rejilla">
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Ganancia total</span>
            <span className="tarjeta__valor">{dinero(panel.totalGanancias)}</span>
          </article>
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Gastos diarios</span>
            <span className="tarjeta__valor">{dinero(panel.gastosDiarios)}</span>
          </article>
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Ganancia neta</span>
            <span className="tarjeta__valor">{dinero(panel.gananciaNeta)}</span>
          </article>
        </div>
      </div>

      <div className="resumen">
        <h3 className="panel__titulo">
          Periodo: {fechaCorta(rango.inicio)} – {fechaCorta(rango.fin)}
        </h3>
        <p className="panel__ayuda">
          Se incluyen movimientos con fecha desde el 15 de este mes hasta el 15 del mes siguiente (o el periodo
          correspondiente).
        </p>
        <div className="resumen__rejilla">
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Ganancia del periodo</span>
            <span className="tarjeta__valor">{dinero(panelPeriodo.totalGanancias)}</span>
          </article>
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Gastos del periodo</span>
            <span className="tarjeta__valor">{dinero(panelPeriodo.gastosDiarios)}</span>
          </article>
          <article className="tarjeta">
            <span className="tarjeta__etiqueta">Neto del periodo</span>
            <span className="tarjeta__valor">{dinero(panelPeriodo.gananciaNeta)}</span>
          </article>
        </div>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Sección</th>
              <th className="celda-num">Ingresos</th>
              <th className="celda-num">Gastos</th>
              <th className="celda-num">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {panel.filas.map((fila) => (
              <tr key={fila.clave}>
                <td>{fila.nombre}</td>
                <td className="celda-num">{dinero(fila.ingresos)}</td>
                <td className="celda-num">{dinero(fila.gastos)}</td>
                <td className="celda-num">{dinero(fila.neto)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Totales</th>
              <th className="celda-num">{dinero(panel.totalIngresos)}</th>
              <th className="celda-num">{dinero(panel.totalGastosSecciones)}</th>
              <th className="celda-num">{dinero(panel.totalGanancias)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="panel__ayuda">
        Fórmula: ganancia neta = ganancia total de las secciones − gastos diarios.
      </p>
    </section>
  )
}