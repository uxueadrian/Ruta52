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
  return renderToStaticMarkup(<PanelExcursiones excursiones={excursiones} onImagenFondo={() => {}} />)
}

describe('PanelExcursiones', () => {
  it('muestra el nombre y la barra sin exponer la ocupacion numerica', () => {
    const html = salida([excursion({ nombre: 'Chichina', capacidadTransporte: 3, pasajeros: [pasajero('Ana'), pasajero('Beto')] })])
    expect(html).toContain('Chichina')
    expect(html).toContain('progressbar')
    expect(html).not.toContain('lugares')
    expect(html).not.toContain('Disponibles')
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

  it('renderiza el fondo con foto y el velo cuando la excursion tiene imagenFondo', () => {
    const imagen = 'data:image/jpeg;base64,QUJD'
    const html = salida([excursion({ nombre: 'Chichina', imagenFondo: imagen })])
    expect(html).toContain('panel-excursiones__tarjeta--con-foto')
    expect(html).toContain('background-image')
    expect(html).toContain('data:image/jpeg;base64,QUJD')
    expect(html).toContain('panel-excursiones__velo')
  })

  it('no pinta fondo ni velo cuando la excursion no tiene imagenFondo', () => {
    const html = salida([excursion({ nombre: 'Chichina' })])
    expect(html).not.toContain('panel-excursiones__tarjeta--con-foto')
    expect(html).not.toContain('background-image')
    expect(html).not.toContain('panel-excursiones__velo')
  })

  it('muestra "Cargar foto" y no "Quitar foto" sin imagen', () => {
    const html = salida([excursion({ nombre: 'Chichina' })])
    expect(html).toContain('Cargar foto')
    expect(html).not.toContain('Quitar foto')
  })

  it('muestra "Cambiar foto" y "Quitar foto" con imagen', () => {
    const html = salida([excursion({ nombre: 'Chichina', imagenFondo: 'data:image/png;base64,QUJD' })])
    expect(html).toContain('Cambiar foto')
    expect(html).toContain('Quitar foto')
  })

  it('muestra el logo de la marca en cada tarjeta', () => {
    const html = salida([excursion({ nombre: 'Chichina' })])
    expect(html).toContain('logo.webp')
    expect(html).toContain('panel-excursiones__logo')
  })

  it('muestra el boton "Descargar historia", el llamado a la accion y la cuenta en cada tarjeta', () => {
    const html = salida([excursion({ nombre: 'Chichina' })])
    expect(html).toContain('Descargar historia')
    expect(html).toContain('¡Esperen próximas rutas!')
    expect(html).toContain('@ruta52.oficial')
  })
})
