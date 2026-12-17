import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PanelExcursiones from './PanelExcursiones'
import type { Excursion, Pasajero } from '../domain/types'

function pasajero(nombre: string): Pasajero {
  return {
    id: `p-${nombre.toLowerCase()}`,
    nombre,
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [],
  }
}

function excursion(campos: Partial<Excursion> & Pick<Excursion, 'nombre'>): Excursion {
  return {
    id: 'e1',
    precioPorPersona: 0,
    anticipoRequerido: 0,
    costoTransporte: 0,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [],
    egresos: [],
    ...campos,
  }
}

function salida(excursiones: Excursion[]): string {
  return renderToStaticMarkup(<PanelExcursiones excursiones={excursiones} />)
}

describe('PanelExcursiones', () => {
  it('muestra el nombre y la ocupacion de cada excursion', () => {
    const html = salida([excursion({ nombre: 'Chichina', capacidadTransporte: 3, pasajeros: [pasajero('Ana'), pasajero('Beto')] })])
    expect(html).toContain('Chichina')
    expect(html).toContain('2 / 3 lugares')
    expect(html).toContain('Disponibles: 1')
  })

  it('muestra SOLD OUT cuando el transporte esta lleno', () => {
    const html = salida([
      excursion({ nombre: 'Teotihuacan', capacidadTransporte: 3, pasajeros: [pasajero('Ana'), pasajero('Beto'), pasajero('Carlota')] }),
    ])
    expect(html).toContain('SOLD OUT')
  })

  it('no marca SOLD OUT cuando quedan lugares', () => {
    const html = salida([excursion({ nombre: 'Chichina', capacidadTransporte: 3, pasajeros: [pasajero('Ana')] })])
    expect(html).not.toContain('SOLD OUT')
  })

  it('muestra cupo sin configurar y nunca SOLD OUT con capacidad 0', () => {
    const html = salida([excursion({ nombre: 'Villahermosa', capacidadTransporte: 0, pasajeros: [pasajero('Ana')] })])
    expect(html).toContain('Cupo sin configurar')
    expect(html).not.toContain('SOLD OUT')
  })

  it('mantiene SOLD OUT con sobreventa de la capacidad', () => {
    const html = salida([
      excursion({
        nombre: 'Taxco',
        capacidadTransporte: 3,
        pasajeros: [pasajero('Ana'), pasajero('Beto'), pasajero('Carlota'), pasajero('Diana')],
      }),
    ])
    expect(html).toContain('SOLD OUT')
  })

  it('muestra el estado vacio sin excursiones', () => {
    const html = salida([])
    expect(html).toContain('Sin excursiones todavía')
  })
})
