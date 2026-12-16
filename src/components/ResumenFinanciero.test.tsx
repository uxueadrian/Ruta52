import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import ResumenFinanciero from './ResumenFinanciero'
import { calcularResumen, coberturaVan } from '../domain/metrics'
import { dinero } from '../domain/formato'
import type { Excursion, Pasajero } from '../domain/types'

const HOY = '2026-11-08'

function pasajero(nombre: string, montoAbono = 0): Pasajero {
  return {
    id: `p-${nombre}`,
    nombre,
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: montoAbono > 0 ? [{ id: `a-${nombre}`, monto: montoAbono, fecha: HOY }] : [],
  }
}

function excursion(extra: Partial<Excursion> = {}): Excursion {
  return {
    id: 'e1',
    nombre: 'Los Dínamos',
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 0,
    capacidadTransporte: 14,
    pasajeros: [],
    egresos: [],
    ...extra,
  }
}

/** renderToStaticMarkup inserts `<!-- -->` between adjacent text nodes; strip them. */
function html(extra: Partial<Excursion>): string {
  const e = excursion(extra)
  const resumen = calcularResumen(e, HOY)
  const salida = renderToStaticMarkup(
    <ResumenFinanciero resumen={resumen} cobertura={coberturaVan(e, resumen)} costoTransporte={e.costoTransporte} />,
  )
  return salida.replace(/<!--\s*-->/g, '')
}

describe('ResumenFinanciero', () => {
  it('shows how many seats are still needed to cover the van', () => {
    const salida = html({
      precioPorPersona: 675,
      costoTransporte: 3000,
      capacidadTransporte: 14,
      pasajeros: [pasajero('Ana', 350)],
    })
    expect(salida).toContain('Lugares para cubrir la van')
    expect(salida).toContain('>4<')
    expect(salida).toContain('Sobran: 9 lugares')
  })

  it('counts zero needed seats when projected payments already cover the van', () => {
    const salida = html({
      precioPorPersona: 675,
      costoTransporte: 1000,
      capacidadTransporte: 14,
      pasajeros: [pasajero('Ana'), pasajero('Beto')],
    })
    expect(salida).toContain('>0<')
    expect(salida).toContain('Sobran: 12 lugares')
  })

  it('shows the van price and the projected shortfall in small print', () => {
    const salida = html({ precioPorPersona: 675, costoTransporte: 3000, capacidadTransporte: 14 })
    expect(salida).toContain(`Van: ${dinero(3000)} · Falta: ${dinero(3000)}`)
  })

  it('asks for the list price when the van still needs money', () => {
    const salida = html({ precioPorPersona: 0, costoTransporte: 3000, capacidadTransporte: 14 })
    expect(salida).toContain('>—<')
    expect(salida).toContain('Falta precio por persona')
  })

  it('reports missing capacity only on the leftover seats', () => {
    const salida = html({
      precioPorPersona: 675,
      costoTransporte: 3000,
      capacidadTransporte: 0,
      pasajeros: [pasajero('Ana')],
    })
    expect(salida).toContain('>4<')
    expect(salida).toContain('Sobran: sin capacidad configurada')
  })
})
