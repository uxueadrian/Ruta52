import { describe, expect, it } from 'vitest'
import {
  anticipoDe,
  calcularResumen,
  coberturaVan,
  estatusDe,
  hoyISO,
  ocupacionDe,
  pagadoDe,
  precioDePasajero,
  restanteDe,
  redondear2,
} from './metrics'
import type { Abono, Excursion, Pasajero } from './types'

const HOY = '2026-03-15'
const AYER = '2026-03-14'

function abono(monto: number, fecha: string = HOY): Abono {
  return { id: `ab-${monto}-${fecha}`, monto, fecha }
}

function pasajero(
  nombre: string,
  abonos: Abono[] = [],
  montoTotal: number | null = null,
  anticipoPersonal: number | null = null,
): Pasajero {
  return { id: `p-${nombre || 'vacio'}`, nombre, telefono: '', lugarAbordaje: '', montoTotal, anticipoPersonal, abonos }
}

function excursion(parte: Partial<Excursion> = {}): Excursion {
  return {
    id: 'e1',
    nombre: 'Los Dínamos',
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [],
    egresos: [],
    ...parte,
  }
}

describe('hoyISO', () => {
  it('returns a local calendar date in YYYY-MM-DD without timezone shifting', () => {
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const ahora = new Date()
    const esperado = [
      ahora.getFullYear(),
      String(ahora.getMonth() + 1).padStart(2, '0'),
      String(ahora.getDate()).padStart(2, '0'),
    ].join('-')
    expect(hoyISO()).toBe(esperado)
  })
})

describe('redondear2', () => {
  it('rounds to two decimals', () => {
    expect(redondear2(1234.567)).toBe(1234.57)
    expect(redondear2(0.1 + 0.2)).toBe(0.3)
  })

  it('coerces non-finite values to zero', () => {
    expect(redondear2(Number.NaN)).toBe(0)
    expect(redondear2(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('reglas por pasajero', () => {
  it('returns null restante and blank status for an empty-name row', () => {
    const fila = pasajero('   ')
    expect(restanteDe(fila, 675)).toBeNull()
    expect(estatusDe(fila, 675)).toBe('')
    expect(pagadoDe(fila)).toBe(0)
  })

  it('adds up every abono as the paid amount', () => {
    expect(pagadoDe(pasajero('Ana', [abono(350), abono(325)]))).toBe(675)
  })

  it('is Pendiente when nothing has been paid', () => {
    expect(estatusDe(pasajero('Ana'), 675)).toBe('Pendiente')
    expect(restanteDe(pasajero('Ana'), 675)).toBe(675)
  })

  it('is Anticipo Pagado when partially paid', () => {
    const p = pasajero('Ana', [abono(350)])
    expect(estatusDe(p, 675)).toBe('Anticipo Pagado')
    expect(restanteDe(p, 675)).toBe(325)
  })

  it('is Liquidado at the exact boundary pagado === precio', () => {
    const p = pasajero('Ana', [abono(350), abono(325)])
    expect(pagadoDe(p)).toBe(675)
    expect(estatusDe(p, 675)).toBe('Liquidado')
    expect(restanteDe(p, 675)).toBe(0)
  })

  it('clamps restante to zero on overpayment and stays Liquidado', () => {
    const p = pasajero('Ana', [abono(400), abono(400, AYER)])
    expect(pagadoDe(p)).toBe(800)
    expect(restanteDe(p, 675)).toBe(0)
    expect(estatusDe(p, 675)).toBe('Liquidado')
  })

  it('never reports a negative restante', () => {
    expect(restanteDe(pasajero('Ana', [abono(1000)]), 675)).toBe(0)
  })
})

describe('ocupacionDe', () => {
  it('reports not-configured when capacity is 0', () => {
    const o = ocupacionDe(excursion({ capacidadTransporte: 0, pasajeros: [pasajero('Ana')] }))
    expect(o).toEqual({ capacidad: 0, ocupados: 1, disponibles: 0, configurada: false })
  })

  it('counts only named passengers and subtracts them from free seats', () => {
    const o = ocupacionDe(
      excursion({
        capacidadTransporte: 14,
        pasajeros: [pasajero('Ana'), pasajero('Beto'), pasajero('Caro')],
      }),
    )
    expect(o).toEqual({ capacidad: 14, ocupados: 3, disponibles: 11, configurada: true })
  })

  it('does not count empty or whitespace-only rows as occupied seats', () => {
    const o = ocupacionDe(
      excursion({
        capacidadTransporte: 8,
        pasajeros: [pasajero('Ana'), pasajero(''), pasajero('   ')],
      }),
    )
    expect(o.ocupados).toBe(1)
    expect(o.disponibles).toBe(7)
  })

  it('floors available seats at 0 when the van is overbooked', () => {
    const o = ocupacionDe(
      excursion({
        capacidadTransporte: 8,
        pasajeros: Array.from({ length: 9 }, (_, i) => pasajero(`P${i}`)),
      }),
    )
    expect(o.ocupados).toBe(9)
    expect(o.disponibles).toBe(0)
    expect(o.configurada).toBe(true)
  })

  it('reports a full van as 0 free seats without going negative', () => {
    const o = ocupacionDe(
      excursion({
        capacidadTransporte: 2,
        pasajeros: [pasajero('Ana'), pasajero('Beto')],
      }),
    )
    expect(o.disponibles).toBe(0)
  })
})

describe('precioDePasajero', () => {
  it('falls back to the list price when montoTotal is null', () => {
    expect(precioDePasajero(pasajero('Ana'), 675)).toBe(675)
  })

  it('returns the override when set', () => {
    expect(precioDePasajero(pasajero('Ana', [], 400), 675)).toBe(400)
  })

  it('keeps a 0 override so a free passenger stays free', () => {
    expect(precioDePasajero(pasajero('Ana', [], 0), 675)).toBe(0)
  })

  it('ignores a non-finite override and falls back to the list price', () => {
    const roto = { ...pasajero('Ana'), montoTotal: Number.NaN }
    expect(precioDePasajero(roto, 675)).toBe(675)
  })

  it('restanteDe and estatusDe honor the override', () => {
    const p = pasajero('Ana', [abono(400)], 400)
    expect(restanteDe(p, 675)).toBe(0)
    expect(estatusDe(p, 675)).toBe('Liquidado')
  })
})

describe('anticipoDe', () => {
  it('falls back to the excursion anticipo when anticipoPersonal is null', () => {
    expect(anticipoDe(pasajero('Ana'), 350)).toBe(350)
  })

  it('falls back to the excursion anticipo when the field is absent (old backups)', () => {
    const sinCampo = { ...pasajero('Ana') } as Partial<Pasajero>
    delete sinCampo.anticipoPersonal
    expect(anticipoDe(sinCampo as Pasajero, 350)).toBe(350)
  })

  it('returns the personal override when set', () => {
    expect(anticipoDe(pasajero('Ana', [], null, 50), 350)).toBe(50)
  })

  it('keeps a 0 override so that passenger has no anticipo at all', () => {
    expect(anticipoDe(pasajero('Ana', [], null, 0), 350)).toBe(0)
  })

  it('clamps a negative override to 0', () => {
    expect(anticipoDe(pasajero('Ana', [], null, -100), 350)).toBe(0)
  })

  it('ignores a non-finite override and falls back to the excursion anticipo', () => {
    const roto = { ...pasajero('Ana'), anticipoPersonal: Number.NaN }
    expect(anticipoDe(roto, 350)).toBe(350)
  })

  it('coerces a non-finite default to 0', () => {
    expect(anticipoDe(pasajero('Ana'), Number.NaN)).toBe(0)
  })
})

describe('calcularResumen', () => {
  it('returns zeros when there are no passengers', () => {
    const r = calcularResumen(excursion(), HOY)
    expect(r).toEqual({
      totalPasajeros: 0,
      ingresoTotalProyectado: 0,
      totalRecaudado: 0,
      totalRecaudadoHoy: 0,
      saldoPendientePorCobrar: 0,
      totalEgresos: 0,
      totalEgresosHoy: 0,
      egresosTransporte: 0,
      egresosOtros: 0,
      efectivoEnMano: 0,
      saldoTransporte: 3000,
      transporteCubierto: false,
      otrosGastos: 0,
      variacionOtros: 0,
      faltanteTransporte: 3000,
      faltanteTotal: 3000,
      gananciaNetaProyectada: -3000,
      gananciaNetaRealizada: 0,
    })
  })

  it('excludes blank-name rows from the count and from the pending balance', () => {
    const e = excursion({
      pasajeros: [
        pasajero('Ana', [abono(350)]),
        pasajero(''),
        pasajero('  ', [abono(100)]),
      ],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalPasajeros).toBe(1)
    expect(r.ingresoTotalProyectado).toBe(675)
    expect(r.saldoPendientePorCobrar).toBe(325)
  })

  it('counts every abono received, even on an unnamed row, as collected', () => {
    const e = excursion({
      pasajeros: [pasajero('Ana', [abono(350)]), pasajero('', [abono(100)])],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalRecaudado).toBe(450)
    expect(r.totalRecaudadoHoy).toBe(450)
    expect(r.totalPasajeros).toBe(1)
  })

  it('sums mixed agreed totals into the projected income', () => {
    const e = excursion({
      pasajeros: [pasajero('Ana'), pasajero('Beto', [], 400)],
    })
    const r = calcularResumen(e, HOY)
    expect(r.ingresoTotalProyectado).toBe(1075)
    expect(r.saldoPendientePorCobrar).toBe(1075)
  })

  it('computes income, pending balance and both profit figures', () => {
    const e = excursion({
      otrosGastos: 450,
      pasajeros: [
        pasajero('Ana', [abono(675)]),
        pasajero('Beto', [abono(350)]),
        pasajero('Caro', [abono(100)]),
      ],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalPasajeros).toBe(3)
    expect(r.ingresoTotalProyectado).toBe(2025)
    expect(r.totalRecaudado).toBe(1125)
    expect(r.saldoPendientePorCobrar).toBe(900)
    expect(r.faltanteTransporte).toBe(1875)
    expect(r.faltanteTotal).toBe(2325)
    expect(r.gananciaNetaProyectada).toBe(2025 - 3000 - 450)
    // Realized subtracts what was actually spent, not the estimate.
    expect(r.gananciaNetaRealizada).toBe(1125)
  })

  it('reports zero transport shortfall once the van is covered', () => {
    const e = excursion({
      otrosGastos: 200,
      pasajeros: Array.from({ length: 5 }, (_, i) => pasajero(`P${i}`, [abono(700)])),
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalRecaudado).toBe(3500)
    expect(r.faltanteTransporte).toBe(0)
    expect(r.faltanteTotal).toBe(0)
  })

  it('includes other fixed costs in the total shortfall', () => {
    const e = excursion({
      otrosGastos: 200,
      pasajeros: [pasajero('Ana', [abono(350), abono(350)])],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalRecaudado).toBe(700)
    expect(r.faltanteTransporte).toBe(2300)
    expect(r.faltanteTotal).toBe(2500)
  })

  it('counts only abonos dated today in the collected-today figure', () => {
    const e = excursion({
      pasajeros: [
        pasajero('Ana', [abono(350), abono(325, AYER)]),
        pasajero('Beto', [abono(150, '2026-01-02')]),
        pasajero('Caro', [abono(200, HOY)]),
      ],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalRecaudado).toBe(1025)
    expect(r.totalRecaudadoHoy).toBe(550)
  })

  it('defaults hoy to the current calendar date when not provided', () => {
    const e = excursion({ pasajeros: [pasajero('Ana', [abono(100, hoyISO())])] })
    expect(calcularResumen(e).totalRecaudadoHoy).toBe(100)
  })

  it('survives repeated decimal abonos without float drift', () => {
    const e = excursion({
      costoTransporte: 0,
      otrosGastos: 0,
      pasajeros: Array.from({ length: 3 }, (_, i) =>
        pasajero(`P${i}`, [abono(0.1), abono(0.2)]),
      ),
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalRecaudado).toBe(0.9)
    expect(r.saldoPendientePorCobrar).toBe(2024.1)
    expect(r.gananciaNetaRealizada).toBe(0.9)
  })

  it('adds many 0.1 deposits to an exact total', () => {
    const e = excursion({
      costoTransporte: 0,
      otrosGastos: 0,
      pasajeros: Array.from({ length: 10 }, (_, i) => pasajero(`P${i}`, [abono(0.1)])),
    })
    expect(calcularResumen(e, HOY).totalRecaudado).toBe(1)
  })

  it('coerces non-finite input numbers to zero', () => {
    const roto = {
      ...excursion({ costoTransporte: Number.NaN, otrosGastos: Number.POSITIVE_INFINITY }),
      precioPorPersona: Number.NaN,
      pasajeros: [
        {
          id: 'p1',
          nombre: 'Ana',
          telefono: '',
          lugarAbordaje: '',
          montoTotal: null,
          anticipoPersonal: null,
          abonos: [{ id: 'a1', monto: Number.NaN, fecha: HOY }],
        },
      ],
    }
    const r = calcularResumen(roto, HOY)
    expect(r.totalRecaudado).toBe(0)
    expect(r.faltanteTransporte).toBe(0)
    expect(r.faltanteTotal).toBe(0)
    expect(r.gananciaNetaProyectada).toBe(0)
    expect(r.gananciaNetaRealizada).toBe(0)
  })

  it('flags an open van balance as uncovered even when the till is negative', () => {
    const e = excursion({
      costoTransporte: 6000,
      pasajeros: [pasajero('Ana')],
      egresos: [{ id: 'g1', concepto: 'Anticipo van', categoria: 'transporte', monto: 3000, fecha: HOY }],
    })
    const r = calcularResumen(e, HOY)
    expect(r.saldoTransporte).toBe(3000)
    expect(r.efectivoEnMano).toBe(-3000)
    expect(r.transporteCubierto).toBe(false)
  })

  it('never returns a negative transport or total shortfall', () => {    const e = excursion({
      costoTransporte: 1000,
      otrosGastos: 500,
      pasajeros: [pasajero('Ana', [abono(9000)])],
    })
    const r = calcularResumen(e, HOY)
    expect(r.faltanteTransporte).toBe(0)
    expect(r.faltanteTotal).toBe(0)
  })

  it('marks a negative projected profit when costs exceed projected income', () => {
    const e = excursion({
      costoTransporte: 3000,
      otrosGastos: 500,
      pasajeros: [pasajero('Ana')],
    })
    const r = calcularResumen(e, HOY)
    expect(r.ingresoTotalProyectado).toBe(675)
    expect(r.gananciaNetaProyectada).toBe(-2825)
    // Nothing spent yet, so realized reflects only that nothing came in.
    expect(r.gananciaNetaRealizada).toBe(0)
  })

  it('splits expenses by category and by date', () => {
    const e = excursion({
      otrosGastos: 500,
      pasajeros: [pasajero('Ana', [abono(1000)])],
      egresos: [
        { id: 'g1', concepto: 'Anticipo van', categoria: 'transporte', monto: 1500, fecha: HOY },
        { id: 'g2', concepto: 'Casetas', categoria: 'otros', monto: 220.5, fecha: AYER },
        { id: 'g3', concepto: 'Guía', categoria: 'otros', monto: 400, fecha: HOY },
      ],
    })
    const r = calcularResumen(e, HOY)
    expect(r.totalEgresos).toBe(2120.5)
    expect(r.totalEgresosHoy).toBe(1900)
    expect(r.egresosTransporte).toBe(1500)
    expect(r.egresosOtros).toBe(620.5)
    expect(r.variacionOtros).toBe(120.5)
  })

  it('lets the till go negative when the van was paid before anyone paid in', () => {
    const e = excursion({
      pasajeros: [pasajero('Ana')],
      egresos: [{ id: 'g1', concepto: 'Anticipo van', categoria: 'transporte', monto: 3000, fecha: HOY }],
    })
    const r = calcularResumen(e, HOY)
    expect(r.efectivoEnMano).toBe(-3000)
    expect(r.saldoTransporte).toBe(0)
    expect(r.transporteCubierto).toBe(true)
  })

  it('reduces the van balance by what was already paid to transport', () => {
    const e = excursion({
      pasajeros: [pasajero('Ana', [abono(2000)])],
      egresos: [{ id: 'g1', concepto: 'Anticipo van', categoria: 'transporte', monto: 1500, fecha: AYER }],
    })
    const r = calcularResumen(e, HOY)
    expect(r.saldoTransporte).toBe(1500)
    expect(r.efectivoEnMano).toBe(500)
    expect(r.transporteCubierto).toBe(false)
  })

  it('keeps faltanteTransporte on the original spreadsheet definition', () => {
    // Even with 1500 already paid to the van, the owner's original formula
    // compares recaudado against the full cost, so it must not silently change.
    const e = excursion({
      pasajeros: [pasajero('Ana', [abono(2000)])],
      egresos: [{ id: 'g1', concepto: 'Anticipo van', categoria: 'transporte', monto: 1500, fecha: AYER }],
    })
    const r = calcularResumen(e, HOY)
    expect(r.faltanteTransporte).toBe(1000)
  })
})

describe('coberturaVan', () => {
  it('counts seats needed from cash plus what passengers still owe', () => {
    const e = excursion({
      precioPorPersona: 675,
      costoTransporte: 3000,
      capacidadTransporte: 14,
      pasajeros: [pasajero('Ana', [abono(350)])],
    })
    const c = coberturaVan(e, calcularResumen(e, HOY))
    expect(c.faltanteProyectado).toBe(2325) // 3000 - (350 cash + 325 still owed)
    expect(c.necesito).toBe(4) // ceil(2325 / 675)
    expect(c.sobran).toBe(9) // 14 - 1 - 4
  })

  it('needs zero seats when projected payments already cover the van', () => {
    const e = excursion({
      precioPorPersona: 675,
      costoTransporte: 1000,
      capacidadTransporte: 14,
      pasajeros: [pasajero('Ana'), pasajero('Beto')],
    })
    const c = coberturaVan(e, calcularResumen(e, HOY))
    expect(c.faltanteProyectado).toBe(0)
    expect(c.necesito).toBe(0)
    expect(c.sobran).toBe(12) // 14 - 2 - 0
  })

  it('cannot count seats without a list price but still reports the shortfall', () => {
    const e = excursion({ precioPorPersona: 0, costoTransporte: 3000, capacidadTransporte: 14 })
    const c = coberturaVan(e, calcularResumen(e, HOY))
    expect(c.faltanteProyectado).toBe(3000)
    expect(c.necesito).toBeNull()
    expect(c.sobran).toBeNull()
  })

  it('cannot count leftovers without a configured capacity', () => {
    const e = excursion({
      precioPorPersona: 675,
      costoTransporte: 3000,
      capacidadTransporte: 0,
      pasajeros: [pasajero('Ana')],
    })
    const c = coberturaVan(e, calcularResumen(e, HOY))
    expect(c.necesito).toBe(4) // ceil(2325 / 675), Ana owes 675
    expect(c.sobran).toBeNull()
  })

  it('floors the leftover at zero when the van is overbooked', () => {
    const e = excursion({
      precioPorPersona: 675,
      costoTransporte: 1000,
      capacidadTransporte: 2,
      pasajeros: [pasajero('Ana'), pasajero('Beto'), pasajero('Caro')],
    })
    const c = coberturaVan(e, calcularResumen(e, HOY))
    expect(c.necesito).toBe(0)
    expect(c.sobran).toBe(0)
  })
})
