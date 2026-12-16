import { describe, expect, it } from 'vitest'
import {
  clave,
  cubreFecha,
  cuadrilla,
  compararFechas,
  diasDeRuta,
  diasDelMes,
  desplazarMes,
  esRutaMultidia,
  etiquetaMes,
  etiquetaRango,
  indiceSemana,
  normalizarRango,
  partes,
} from './fechas'
import type { Ruta } from './types'

describe('clave', () => {
  it('zero-pads year, month and day', () => {
    expect(clave(2026, 3, 7)).toBe('2026-03-07')
    expect(clave(999, 12, 31)).toBe('0999-12-31')
  })
})

describe('partes', () => {
  it('splits an ISO string into integers', () => {
    expect(partes('2026-03-07')).toEqual({ anio: 2026, mes: 3, dia: 7 })
  })

  it('falls back for malformed input instead of returning NaN', () => {
    expect(partes('basura', '2026-03-15')).toEqual({ anio: 2026, mes: 3, dia: 15 })
    expect(partes('2026-13-01', '2026-03-15')).toEqual({ anio: 2026, mes: 3, dia: 15 })
  })
})

describe('timezone safety', () => {
  it('never shifts a calendar day when round-tripping through parts and clave', () => {
    // The bug this guards: `new Date('2026-03-01')` is UTC midnight, which is
    // February 28 in Mexico's UTC-6 offset.
    for (const fecha of ['2026-01-01', '2026-03-01', '2026-06-15', '2026-11-30', '2024-02-29']) {
      const p = partes(fecha)
      expect(clave(p.anio, p.mes, p.dia)).toBe(fecha)
      expect(new Date(fecha).getDate()).not.toBe(Number(fecha.slice(8, 10)))
    }
  })

  it('indexes weekdays consistently with local integer construction', () => {
    // 2026-03-01 is a Sunday, so Monday-first index must be 6.
    expect(indiceSemana(2026, 3, 1)).toBe(6)
    expect(indiceSemana(2026, 3, 2)).toBe(0)
  })
})

describe('diasDelMes', () => {
  it('handles leap years and month ends', () => {
    expect(diasDelMes(2026, 2)).toBe(28)
    expect(diasDelMes(2024, 2)).toBe(29)
    expect(diasDelMes(2026, 1)).toBe(31)
    expect(diasDelMes(2026, 4)).toBe(30)
  })
})

describe('desplazarMes', () => {
  it('rolls over year boundaries in both directions', () => {
    expect(desplazarMes(2026, 12, 1)).toEqual({ anio: 2027, mes: 1, dia: 1 })
    expect(desplazarMes(2026, 1, -1)).toEqual({ anio: 2025, mes: 12, dia: 1 })
    expect(desplazarMes(2026, 6, 0)).toEqual({ anio: 2026, mes: 6, dia: 1 })
  })
})

describe('etiquetaMes', () => {
  it('labels months in Spanish', () => {
    expect(etiquetaMes(2026, 3)).toBe('Marzo 2026')
    expect(etiquetaMes(2026, 12)).toBe('Diciembre 2026')
  })
})

describe('cuadrilla', () => {
  it('always returns 42 cells so the layout never jumps', () => {
    expect(cuadrilla(2026, 2, '2026-02-10')).toHaveLength(42)
    expect(cuadrilla(2026, 5, '2026-05-10')).toHaveLength(42)
  })

  it('starts on Monday and flags which cells belong to the month', () => {
    const celdas = cuadrilla(2026, 3, '2026-03-15')
    // March 2026 starts on a Sunday, so six leading February cells.
    expect(celdas[0].fecha).toBe('2026-02-23')
    expect(celdas[0].delMes).toBe(false)
    expect(celdas[6].fecha).toBe('2026-03-01')
    expect(celdas[6].delMes).toBe(true)
  })

  it('includes every day of the month exactly once', () => {
    const celdas = cuadrilla(2024, 2, '2024-02-10')
    const delMes = celdas.filter((c) => c.delMes).map((c) => c.dia)
    expect(delMes).toHaveLength(29)
    expect(delMes[0]).toBe(1)
    expect(delMes[28]).toBe(29)
  })

  it('traverses a year boundary in December', () => {
    const celdas = cuadrilla(2026, 12, '2026-12-25')
    const enero = celdas.filter((c) => c.fecha.startsWith('2027-'))
    expect(enero.length).toBeGreaterThan(0)
    expect(enero[0].fecha).toBe('2027-01-01')
  })

  it('marks only the given day as today', () => {
    const celdas = cuadrilla(2026, 3, '2026-03-15')
    expect(celdas.filter((c) => c.esHoy)).toHaveLength(1)
    expect(celdas.find((c) => c.esHoy)?.fecha).toBe('2026-03-15')
  })
})

describe('compararFechas', () => {
  it('orders ISO dates lexicographically', () => {
    expect(compararFechas('2026-03-01', '2026-03-02')).toBe(-1)
    expect(compararFechas('2026-03-02', '2026-03-01')).toBe(1)
    expect(compararFechas('2026-03-01', '2026-03-01')).toBe(0)
  })
})

const ruta = (fecha: string, fechaFin: string): Ruta => ({
  id: 'r1',
  nombre: 'Chichina',
  fecha,
  fechaFin,
  estado: 'planificada',
  notas: '',
})

describe('normalizarRango', () => {
  it('keeps an end date on or after the start', () => {
    expect(normalizarRango('2026-03-01', '2026-03-05')).toBe('2026-03-05')
    expect(normalizarRango('2026-03-01', '2026-03-01')).toBe('2026-03-01')
  })

  it('clamps an end date that precedes the start back to the start', () => {
    expect(normalizarRango('2026-03-05', '2026-03-01')).toBe('2026-03-05')
  })

  it('treats an empty end date as a single day', () => {
    expect(normalizarRango('2026-03-05', '')).toBe('')
  })
})

describe('cubreFecha', () => {
  it('includes every day of a multi-day route, endpoints included', () => {
    const r = ruta('2026-03-01', '2026-03-04')
    expect(cubreFecha(r, '2026-03-01')).toBe(true)
    expect(cubreFecha(r, '2026-03-02')).toBe(true)
    expect(cubreFecha(r, '2026-03-03')).toBe(true)
    expect(cubreFecha(r, '2026-03-04')).toBe(true)
    expect(cubreFecha(r, '2026-02-28')).toBe(false)
    expect(cubreFecha(r, '2026-03-05')).toBe(false)
  })

  it('covers exactly one day when fechaFin is empty', () => {
    const r = ruta('2026-03-01', '')
    expect(cubreFecha(r, '2026-03-01')).toBe(true)
    expect(cubreFecha(r, '2026-03-02')).toBe(false)
  })

  it('covers a range that crosses a month boundary', () => {
    const r = ruta('2026-03-28', '2026-04-02')
    expect(cubreFecha(r, '2026-03-31')).toBe(true)
    expect(cubreFecha(r, '2026-04-01')).toBe(true)
    expect(cubreFecha(r, '2026-04-03')).toBe(false)
  })
})

describe('diasDeRuta', () => {
  it('counts inclusively so a one-day route is 1', () => {
    expect(diasDeRuta(ruta('2026-03-01', ''))).toBe(1)
    expect(diasDeRuta(ruta('2026-03-01', '2026-03-01'))).toBe(1)
  })

  it('counts multi-day spans and month crossings', () => {
    expect(diasDeRuta(ruta('2026-03-01', '2026-03-05'))).toBe(5)
    expect(diasDeRuta(ruta('2026-03-28', '2026-04-02'))).toBe(6)
  })

  it('never returns zero or a negative count for an inverted range', () => {
    expect(diasDeRuta(ruta('2026-03-05', '2026-03-01'))).toBe(1)
  })
})

describe('esRutaMultidia and etiquetaRango', () => {
  it('detects a real multi-day route', () => {
    expect(esRutaMultidia(ruta('2026-03-01', ''))).toBe(false)
    expect(esRutaMultidia(ruta('2026-03-01', '2026-03-01'))).toBe(false)
    expect(esRutaMultidia(ruta('2026-03-01', '2026-03-02'))).toBe(true)
  })

  it('labels a multi-day route with its end date and duration', () => {
    expect(etiquetaRango(ruta('2026-03-01', ''))).toBe('1 de Marzo de 2026')
    expect(etiquetaRango(ruta('2026-03-01', '2026-03-03'))).toBe(
      '1 de Marzo de 2026 al 3 de Marzo de 2026 (3 días)',
    )
  })
})
