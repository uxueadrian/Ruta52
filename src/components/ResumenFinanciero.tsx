import { dinero } from '../domain/formato'
import type { CoberturaVan, Resumen } from '../domain/metrics'

interface Props {
  resumen: Resumen
  cobertura: CoberturaVan
  costoTransporte: number
}

export default function ResumenFinanciero({ resumen, cobertura, costoTransporte }: Props) {
  const vanCubierta = resumen.faltanteTransporte === 0
  const enPerdida = resumen.gananciaNetaProyectada < 0
  const cajaNegativa = resumen.efectivoEnMano < 0

  return (
    <section className="resumen" aria-labelledby="titulo-resumen">
      <h2 className="panel__titulo" id="titulo-resumen">
        Resumen financiero
      </h2>
      <div className="resumen__rejilla">
        <article className="tarjeta">
          <h3 className="tarjeta__etiqueta">Pasajeros registrados</h3>
          <p className="tarjeta__valor tarjeta__valor--conteo">{resumen.totalPasajeros}</p>
          <p className="tarjeta__detalle">Personas con nombre capturado.</p>
        </article>

        <article className="tarjeta">
          <h3 className="tarjeta__etiqueta">Ingreso total proyectado</h3>
          <p className="tarjeta__valor">{dinero(resumen.ingresoTotalProyectado)}</p>
          <p className="tarjeta__detalle">Suma de los totales acordados con cada pasajero.</p>
        </article>

        <article className="tarjeta">
          <h3 className="tarjeta__etiqueta">Total recaudado</h3>
          <p className="tarjeta__valor">{dinero(resumen.totalRecaudado)}</p>
          <p className="tarjeta__detalle">Hoy: {dinero(resumen.totalRecaudadoHoy)}</p>
        </article>

        <article className="tarjeta">
          <h3 className="tarjeta__etiqueta">Saldo pendiente por cobrar</h3>
          <p className="tarjeta__valor">{dinero(resumen.saldoPendientePorCobrar)}</p>
          <p className="tarjeta__detalle">Suma de lo que falta de cada pasajero.</p>
        </article>

        <article className={`tarjeta${cajaNegativa ? ' tarjeta--perdida' : ' tarjeta--cumplida'}`}>
          <h3 className="tarjeta__etiqueta">Efectivo en mano</h3>
          <p className="tarjeta__valor">{dinero(resumen.efectivoEnMano)}</p>
          <p className="tarjeta__detalle">Lo recaudado menos lo que ya gastó.</p>
          {cajaNegativa ? (
            <p className="tarjeta__aviso tarjeta__aviso--perdida">Ya gastó más de lo que entró</p>
          ) : null}
        </article>

        {/* The big number is how many more seats must be sold so the projected money
            covers the van: cash in hand plus what every registered passenger still owes,
            anticipo or not. "Sobran" is what is left of the capacity once those needed
            seats are reserved; the small line pairs the van price with the projected
            shortfall (the cash-only figure lives in the "Faltante para pagar la van" card). */}
        <article className="tarjeta">
          <h3 className="tarjeta__etiqueta">Lugares para cubrir la van</h3>
          <p className="tarjeta__valor tarjeta__valor--conteo">
            {cobertura.necesito === null ? '—' : cobertura.necesito}
          </p>
          <p className="tarjeta__detalle">
            {cobertura.sobran === null ? 'Sobran: sin capacidad configurada' : `Sobran: ${cobertura.sobran} lugares`}
          </p>
          <p className="tarjeta__detalle">
            Van: {dinero(costoTransporte)} · Falta: {dinero(cobertura.faltanteProyectado)}
          </p>
          {cobertura.necesito === null ? (
            <p className="tarjeta__aviso tarjeta__aviso--pendiente">Falta precio por persona</p>
          ) : null}
        </article>

        <article className={`tarjeta${resumen.transporteCubierto ? ' tarjeta--cumplida' : ''}`}>
          <h3 className="tarjeta__etiqueta">Saldo pendiente de la van</h3>
          <p className="tarjeta__valor">{dinero(resumen.saldoTransporte)}</p>
          <p className="tarjeta__detalle">Faltante por reunir: {dinero(resumen.faltanteTransporte)}</p>
          {resumen.transporteCubierto ? (
            <p className="tarjeta__aviso tarjeta__aviso--ok">La caja alcanza para la van</p>
          ) : (
            <p className="tarjeta__aviso tarjeta__aviso--pendiente">La caja no alcanza todavía</p>
          )}
        </article>

        <article className={`tarjeta${vanCubierta ? ' tarjeta--cumplida' : ''}`}>
          <h3 className="tarjeta__etiqueta">Faltante para pagar la van</h3>
          <p className="tarjeta__valor">{dinero(resumen.faltanteTransporte)}</p>
          <p className="tarjeta__detalle">Con otros gastos: {dinero(resumen.faltanteTotal)}</p>
          {vanCubierta ? (
            <p className="tarjeta__aviso tarjeta__aviso--ok">Van cubierta</p>
          ) : (
            <p className="tarjeta__aviso tarjeta__aviso--pendiente">Van pendiente</p>
          )}
        </article>

        <article className={`tarjeta${enPerdida ? ' tarjeta--perdida' : ''}`}>
          <h3 className="tarjeta__etiqueta">Ganancia neta proyectada</h3>
          <p className="tarjeta__valor">{dinero(resumen.gananciaNetaProyectada)}</p>
          <p className="tarjeta__detalle">Con gastos reales: {dinero(resumen.gananciaNetaRealizada)}</p>
          {enPerdida ? <p className="tarjeta__aviso tarjeta__aviso--perdida">Proyección en pérdida</p> : null}
        </article>
      </div>
    </section>
  )
}
