import type { Egreso, Excursion, Pasajero } from './types'

export type EstatusPago = 'Liquidado' | 'Anticipo Pagado' | 'Pendiente' | ''

export interface Resumen {
  totalPasajeros: number
  ingresoTotalProyectado: number
  totalRecaudado: number
  totalRecaudadoHoy: number
  saldoPendientePorCobrar: number
  totalEgresos: number
  totalEgresosHoy: number
  egresosTransporte: number
  egresosOtros: number
  efectivoEnMano: number
  saldoTransporte: number
  transporteCubierto: boolean
  otrosGastos: number
  variacionOtros: number
  faltanteTransporte: number
  faltanteTotal: number
  gananciaNetaProyectada: number
  gananciaNetaRealizada: number
}

function finito(n: number): number {
  return Number.isFinite(n) ? n : 0
}

function nombreDe(p: Pasajero): string {
  return typeof p.nombre === 'string' ? p.nombre.trim() : ''
}

function abonosDe(p: Pasajero) {
  return Array.isArray(p.abonos) ? p.abonos : []
}

function egresosDe(e: Excursion): Egreso[] {
  return Array.isArray(e.egresos) ? e.egresos : []
}

export function hoyISO(): string {
  const ahora = new Date()
  const mes = String(ahora.getMonth() + 1).padStart(2, '0')
  const dia = String(ahora.getDate()).padStart(2, '0')
  return `${ahora.getFullYear()}-${mes}-${dia}`
}

export function redondear2(n: number): number {
  const valor = finito(n)
  return Math.round((valor + Number.EPSILON) * 100) / 100
}

export interface Ocupacion {
  capacidad: number
  ocupados: number
  disponibles: number
  configurada: boolean
}

/**
 * Seat occupancy of the transport: how many named passengers are on board and
 * how many seats are still free. A capacity of 0 means "not configured yet";
 * free seats never go negative (an overbooked van still reports 0 free).
 */
export function ocupacionDe(excursion: Excursion): Ocupacion {
  const capacidad = Math.max(0, Math.floor(finito(excursion.capacidadTransporte)))
  const pasajeros = Array.isArray(excursion.pasajeros) ? excursion.pasajeros : []
  // Same rule as everywhere else: an empty (or whitespace-only) row is not a
  // passenger and does not consume a seat.
  const ocupados = pasajeros.filter((p) => nombreDe(p) !== '').length
  return {
    capacidad,
    ocupados,
    disponibles: Math.max(0, capacidad - ocupados),
    configurada: capacidad > 0,
  }
}

export interface CoberturaVan {
  /** Seats still to sell so projected money covers the van; null when the list price is unknown. */
  necesito: number | null
  /** Seats left after reserving the needed ones; null when capacity or the needed count is unknown. */
  sobran: number | null
  /** Van cost minus cash received minus what named passengers still owe; never negative. */
  faltanteProyectado: number
}

/**
 * How many more seats pay for the van and how many are left over. The shortfall
 * counts cash already received PLUS what every named passenger still owes
 * (anticipo givers and non-payers alike), so a registered-but-unpaid passenger
 * still counts toward covering the van. New seats are priced at the list price.
 */
export function coberturaVan(e: Excursion, r: Resumen): CoberturaVan {
  const costo = finito(e.costoTransporte)
  const precio = finito(e.precioPorPersona)
  const prometido = redondear2(r.totalRecaudado + r.saldoPendientePorCobrar)
  const faltanteProyectado = redondear2(Math.max(0, costo - prometido))
  let necesito: number | null = 0
  if (faltanteProyectado > 0) {
    // Integer cents keep the ceiling exact (no float 2.0000000000000004 seats).
    const centsFaltan = Math.round(faltanteProyectado * 100)
    const centsPrecio = Math.round(precio * 100)
    necesito = centsPrecio > 0 ? Math.ceil(centsFaltan / centsPrecio) : null
  }
  const o = ocupacionDe(e)
  const sobran = o.configurada && necesito !== null ? Math.max(0, o.capacidad - o.ocupados - necesito) : null
  return { necesito, sobran, faltanteProyectado }
}

export function pagadoDe(p: Pasajero): number {
  let suma = 0
  for (const abono of abonosDe(p)) {
    suma += finito(abono.monto)
  }
  return redondear2(suma)
}

/** Effective price for this passenger: their agreed total, else the excursion list price. */
export function precioDePasajero(p: Pasajero, precioPorDefecto: number): number {
  if (typeof p.montoTotal === 'number' && Number.isFinite(p.montoTotal)) {
    return redondear2(Math.max(0, p.montoTotal))
  }
  return finito(precioPorDefecto)
}

/** Effective anticipo for this passenger: their personal override, else the excursion's stipulated anticipo. */
export function anticipoDe(p: Pasajero, anticipoPorDefecto: number): number {
  if (typeof p.anticipoPersonal === 'number' && Number.isFinite(p.anticipoPersonal)) {
    return redondear2(Math.max(0, p.anticipoPersonal))
  }
  return finito(anticipoPorDefecto)
}

export function restanteDe(p: Pasajero, precio: number): number | null {
  if (nombreDe(p) === '') {
    return null
  }
  return redondear2(Math.max(0, precioDePasajero(p, precio) - pagadoDe(p)))
}

export function estatusDe(p: Pasajero, precio: number): EstatusPago {
  if (nombreDe(p) === '') {
    return ''
  }
  const pagado = pagadoDe(p)
  if (pagado >= precioDePasajero(p, precio)) {
    return 'Liquidado'
  }
  if (pagado > 0) {
    return 'Anticipo Pagado'
  }
  return 'Pendiente'
}

/**
 * Sums every recorded expense, split by category.
 * `hoyISO` filtering lets the owner see today's cash outflow, mirroring the
 * "collected today" figure on the income side.
 */
export function resumenEgresos(e: Excursion, hoy: string = hoyISO()) {
  let total = 0
  let hoyTotal = 0
  let transporte = 0
  let otros = 0
  for (const egreso of egresosDe(e)) {
    const monto = finito(egreso.monto)
    total += monto
    if (egreso.categoria === 'transporte') {
      transporte += monto
    } else {
      otros += monto
    }
    if (egreso.fecha === hoy) {
      hoyTotal += monto
    }
  }
  return {
    totalEgresos: redondear2(total),
    totalEgresosHoy: redondear2(hoyTotal),
    egresosTransporte: redondear2(transporte),
    egresosOtros: redondear2(otros),
  }
}

export function calcularResumen(e: Excursion, hoy: string = hoyISO()): Resumen {
  const precio = finito(e.precioPorPersona)
  const transporte = finito(e.costoTransporte)
  const otros = finito(e.otrosGastos)
  const pasajeros = Array.isArray(e.pasajeros) ? e.pasajeros : []

  const totalPasajeros = pasajeros.filter((p) => nombreDe(p) !== '').length
  // Sum of agreed totals (list price when the passenger has no override), so
  // charging some passengers less is reflected in the projection.
  let ingresoProyectado = 0
  for (const p of pasajeros) {
    if (nombreDe(p) === '') {
      continue
    }
    ingresoProyectado += precioDePasajero(p, precio)
  }
  const ingresoTotalProyectado = redondear2(ingresoProyectado)

  let recaudado = 0
  let recaudadoHoy = 0
  let pendiente = 0
  for (const p of pasajeros) {
    for (const abono of abonosDe(p)) {
      const monto = finito(abono.monto)
      recaudado += monto
      if (abono.fecha === hoy) {
        recaudadoHoy += monto
      }
    }
    const restante = restanteDe(p, precio)
    if (restante !== null) {
      pendiente += restante
    }
  }

  const totalRecaudado = redondear2(recaudado)
  const totalRecaudadoHoy = redondear2(recaudadoHoy)
  const saldoPendientePorCobrar = redondear2(pendiente)
  const gastos = resumenEgresos(e, hoy)

  // Cash actually left the owner's pocket, so it can be negative when the van
  // was paid before any passenger paid in. That negative is true information
  // and is deliberately not clamped.
  const efectivoEnMando = redondear2(totalRecaudado - gastos.totalEgresos)

  // How much of the van is still owed, independent of what is in the till.
  const saldoTransporte = redondear2(Math.max(0, transporte - gastos.egresosTransporte))

  return {
    totalPasajeros,
    ingresoTotalProyectado,
    totalRecaudado,
    totalRecaudadoHoy,
    saldoPendientePorCobrar,
    ...gastos,
    efectivoEnMano: efectivoEnMando,
    saldoTransporte,
    // No open van balance is trivially "covered"; otherwise the till must
    // cover whatever is still owed. Comparing cash against a zero balance
    // would flag a paid-off van as uncovered whenever cash is negative.
    transporteCubierto: saldoTransporte === 0 || efectivoEnMando >= saldoTransporte,
    otrosGastos: redondear2(otros),
    variacionOtros: redondear2(gastos.egresosOtros - otros),
    // Kept on the original spreadsheet definition (recaudado vs. planned cost)
    // so the owner does not lose the numbers she already knows.
    faltanteTransporte: redondear2(Math.max(0, transporte - totalRecaudado)),
    faltanteTotal: redondear2(Math.max(0, transporte + otros - totalRecaudado)),
    gananciaNetaProyectada: redondear2(ingresoTotalProyectado - transporte - otros),
    // Realized uses real outflow, not the estimate: subtracting money that was
    // never spent would be fiction.
    gananciaNetaRealizada: redondear2(totalRecaudado - gastos.totalEgresos),
  }
}
