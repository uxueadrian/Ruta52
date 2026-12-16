import { describe, expect, it } from 'vitest'
import { descargaCsvAbonosFavor, descargasCsvExcursiones } from './exportaciones'
import type { AbonoFuturo, EstadoApp, Excursion } from './types'

const HOY = '2026-03-15'

function excursion(id: string, nombre: string): Excursion {
  return {
    id,
    nombre,
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 0,
    capacidadTransporte: 14,
    pasajeros: [],
    egresos: [],
  }
}

function estado(excursiones: Excursion[], abonosFuturos: AbonoFuturo[] = []): EstadoApp {
  return {
    excursiones,
    activaId: excursiones[0]?.id ?? '',
    rutas: [],
    software: [],
    marketing: [],
    reventas: [],
    gastosDiarios: [],
    abonosFuturos,
  }
}

describe('descargasCsvExcursiones', () => {
  it('genera un archivo por excursión con el nombre legible de siempre', () => {
    const descargas = descargasCsvExcursiones(estado([excursion('e1', 'Los Dínamos'), excursion('e2', 'Xochimilco')]), HOY)
    expect(descargas.map((d) => d.nombre)).toEqual([
      'Excursión - Los Dínamos - 15-03-2026.csv',
      'Excursión - Xochimilco - 15-03-2026.csv',
    ])
    expect(descargas.every((d) => d.tipo === 'text/csv;charset=utf-8')).toBe(true)
  })

  it('cada archivo es la lista de control de esa excursión, con BOM', () => {
    const descargas = descargasCsvExcursiones(estado([excursion('e1', 'Los Dínamos')]), HOY)
    expect(descargas[0].contenido.charCodeAt(0)).toBe(0xfeff)
    expect(descargas[0].contenido.slice(1).split('\r\n')).toEqual([
      'Nombre,Teléfono,Aborda,Estado de pago,Falta',
    ])
  })

  it('nunca incluye el CSV de abonos a favor, aunque haya abonos registrados', () => {
    const abonos: AbonoFuturo[] = [
      { id: 'c1', nombre: 'Ana', telefono: '555', monto: 350, fecha: HOY, excursionOrigenId: 'e1', excursionOrigenNombre: 'Los Dínamos' },
    ]
    const descargas = descargasCsvExcursiones(estado([excursion('e1', 'Los Dínamos')], abonos), HOY)
    expect(descargas).toHaveLength(1)
    expect(descargas.every((d) => !d.nombre.includes('Abonos'))).toBe(true)
    expect(descargas.every((d) => !d.contenido.includes('Abonos a Favor'))).toBe(true)
  })

  it('usa el nombre de reserva para una excursión sin nombre y no truena sin estado', () => {
    const descargas = descargasCsvExcursiones(estado([excursion('e1', '   ')]), HOY)
    expect(descargas[0].nombre).toBe('Excursión - Excursión sin nombre - 15-03-2026.csv')
    expect(descargasCsvExcursiones(undefined as unknown as EstadoApp, HOY)).toEqual([])
  })
})

describe('descargaCsvAbonosFavor', () => {
  it('genera un único archivo de abonos con su nombre de siempre', () => {
    const abonos: AbonoFuturo[] = [
      { id: 'c1', nombre: 'Ana', telefono: '555', monto: 350, fecha: HOY, excursionOrigenId: 'e1', excursionOrigenNombre: 'Los Dínamos' },
    ]
    const d = descargaCsvAbonosFavor(estado([], abonos), HOY)
    expect(d).toEqual({
      nombre: 'Abonos a favor - 15-03-2026.csv',
      contenido: expect.any(String),
      tipo: 'text/csv;charset=utf-8',
    })
    expect(d.contenido).toContain('SECCIÓN: Abonos a Favor')
    expect(d.contenido).toContain('Ana,555,350.00,2026-03-15,Los Dínamos')
  })

  it('permite descargar aunque no haya abonos: sale el esqueleto', () => {
    const d = descargaCsvAbonosFavor(estado([]), HOY)
    expect(d.nombre).toBe('Abonos a favor - 15-03-2026.csv')
    expect(d.contenido).toContain('SECCIÓN: Abonos a Favor')
    expect(d.contenido).toContain('Cantidad de Abonos a Favor,Total a Favor')
  })
})
