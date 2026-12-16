import { describe, expect, it } from 'vitest'
import { abonosFavorACsv, excursionACsv } from './csv'
import { estadoInicial } from './storage'
import type { Abono, AbonoFuturo, Excursion, Pasajero } from './types'

const HOY = '2026-03-15'

const CABECERA_CONTROL = 'Nombre,Teléfono,Aborda,Estado de pago,Falta'

function abono(monto: number, fecha: string): Abono {
  return { id: `ab-${monto}-${fecha}`, monto, fecha }
}

function pasajero(nombre: string, abonos: Abono[] = [], extra: Partial<Pasajero> = {}): Pasajero {
  return {
    id: `p-${nombre || 'vacio'}`,
    nombre,
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos,
    ...extra,
  }
}

function excursionBase(): Excursion {
  return {
    id: 'e1',
    nombre: 'Los Dínamos',
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 200,
    capacidadTransporte: 14,
    pasajeros: [],
    egresos: [],
  }
}

function dinamos(): Excursion {
  return {
    ...excursionBase(),
    pasajeros: [
      pasajero('Ana', [abono(350, '2026-03-01'), abono(325, HOY)], { telefono: '5512345678', lugarAbordaje: 'Zona Norte' }),
      pasajero('Beto', [abono(350, '2026-03-10')]),
      // An unseated row the owner leaves behind: it must not reach the report.
      pasajero('', [abono(100, '2026-03-01')]),
    ],
    egresos: [
      { id: 'g1', concepto: 'Renta de la van', categoria: 'transporte', monto: 3000, fecha: '2026-03-01' },
      { id: 'g2', concepto: 'Combustible', categoria: 'transporte', monto: 150.5, fecha: HOY },
      { id: 'g3', concepto: 'Bósforo, refacciones "urgentes"', categoria: 'otros', monto: 89.99, fecha: '2026-03-12' },
    ],
  }
}

function xochimilco(): Excursion {
  return {
    id: 'e2',
    nombre: 'Xochimilco',
    precioPorPersona: 500,
    anticipoRequerido: 250,
    costoTransporte: 2200,
    otrosGastos: 0,
    capacidadTransporte: 8,
    pasajeros: [pasajero('Carla', [abono(500, HOY)])],
    egresos: [
      { id: 'g4', concepto: 'Camión\ncon chofer', categoria: 'transporte', monto: 1200, fecha: '2026-03-14' },
    ],
  }
}

function sinBom(csv: string): string {
  return csv.startsWith('\uFEFF') ? csv.slice(1) : csv
}

function renglones(csv: string): string[] {
  return sinBom(csv).split('\r\n')
}

describe('excursionACsv', () => {
  it('antepone el BOM UTF-8 y une cada renglón con CRLF', () => {
    const csv = excursionACsv(dinamos())
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv[1]).toBe('N')
    const cuerpo = csv.slice(1)
    const posiciones = [...cuerpo.matchAll(/\n/g)].map((m) => m.index as number)
    expect(posiciones.length).toBeGreaterThan(0)
    expect(posiciones.every((i) => cuerpo[i - 1] === '\r')).toBe(true)
  })

  it('es solo la lista de control: cabecera y pasajeros, sin secciones ni resumen', () => {
    const csv = excursionACsv(dinamos())
    expect(sinBom(csv)).toBe(
      [
        CABECERA_CONTROL,
        'Ana,5512345678,Zona Norte,Pagado,',
        'Beto,,,Falta por pagar,325.00',
      ].join('\r\n'),
    )
    expect(csv).not.toContain('SECCIÓN')
    expect(csv).not.toContain('3000.00')
    expect(csv).not.toContain('Gastos')
    expect(csv).not.toContain('Resumen')
  })

  it('contiene solo la excursión pedida, nunca datos de otra', () => {
    const csvDinos = excursionACsv(dinamos())
    expect(csvDinos).toContain('Ana')
    expect(csvDinos).not.toContain('Carla')

    const csvXochi = excursionACsv(xochimilco())
    expect(sinBom(csvXochi)).toBe([CABECERA_CONTROL, 'Carla,,,Pagado,'].join('\r\n'))
    expect(csvXochi).not.toContain('Ana')
    expect(csvXochi).not.toContain('Beto')
  })

  it('marca Pagado solo cuando el pasajero no debe nada, y Falta con el restante', () => {
    const excursion: Excursion = {
      ...excursionBase(),
      pasajeros: [
        // Full paid: exactly her total.
        pasajero('Pagada', [abono(675, HOY)]),
        // Partial payment: still owes the difference.
        pasajero('Medio', [abono(300, HOY)]),
        // Nothing paid yet.
        pasajero('Nada'),
        // Free passenger (agreed total 0): paid by definition, even with abonos.
        pasajero('Guía', [abono(100, HOY)], { montoTotal: 0 }),
        // Personal override above what she paid.
        pasajero('Trato', [abono(350, HOY)], { montoTotal: 400 }),
      ],
    }
    expect(renglones(excursionACsv(excursion)).slice(1)).toEqual([
      'Pagada,,,Pagado,',
      'Medio,,,Falta por pagar,375.00',
      'Nada,,,Falta por pagar,675.00',
      'Guía,,,Pagado,',
      'Trato,,,Falta por pagar,50.00',
    ])
  })

  it('omite a los pasajeros sin nombre', () => {
    const csv = excursionACsv(dinamos())
    expect(renglones(csv)).toHaveLength(3)
    expect(csv).not.toContain('100.00')
  })

  it('escapa coma, comilla doble, salto de línea y retorno de carro según RFC 4180', () => {
    const conCR = pasajero('Ana', [], { lugarAbordaje: 'Zona\r norte', telefono: '55,"1"' })
    const csv = sinBom(excursionACsv({ ...dinamos(), pasajeros: [conCR] }))
    expect(csv).toContain('"55,""1"""')
    // A bare carriage return would look like a row break to a naive parser; the
    // field is quoted so RFC 4180 parsers keep it as one value.
    expect(csv).toContain('"Zona\r norte"')
    expect(renglones(csv)).toHaveLength(2)
  })

  it('omite las comillas en los valores que no las necesitan', () => {
    const csv = excursionACsv(dinamos())
    expect(csv).toContain('\nAna,5512345678,Zona Norte,Pagado,\r\n')
  })

  it('imprime solo la cabecera cuando la excursión no tiene un solo pasajero', () => {
    const csv = sinBom(excursionACsv({ ...dinamos(), pasajeros: [], egresos: [] }))
    expect(csv).toBe(CABECERA_CONTROL)
  })

  it('imprime el esqueleto para la excursión inicial de la aplicación', () => {
    const inicial = estadoInicial().excursiones[0]
    expect(sinBom(excursionACsv(inicial))).toBe(CABECERA_CONTROL)
  })

  it('no truena con listas que no son arreglos', () => {
    const roto = {
      id: 'x',
      nombre: 'Lista rota',
      precioPorPersona: 100,
      anticipoRequerido: 50,
      costoTransporte: 200,
      otrosGastos: 0,
      capacidadTransporte: 0,
      pasajeros: 'no-es-un-arreglo',
      egresos: 'no-es-un-arreglo',
    } as unknown as Excursion
    expect(() => excursionACsv(roto)).not.toThrow()
    expect(sinBom(excursionACsv(roto))).toBe(CABECERA_CONTROL)
  })

  it('no truena con montos NaN y no imprime NaN', () => {
    const raros = {
      id: 'y',
      nombre: 'Montos raros',
      precioPorPersona: Number.NaN,
      anticipoRequerido: Number.NaN,
      costoTransporte: Number.NaN,
      otrosGastos: Number.NaN,
      capacidadTransporte: Number.NaN,
      pasajeros: [pasajero('Ana', [{ id: 'a', monto: Number.NaN, fecha: HOY }])],
      egresos: [],
    } as unknown as Excursion
    const csv = excursionACsv(raros)
    expect(csv).not.toContain('NaN')
    expect(renglones(csv).slice(1)).toEqual(['Ana,,,Pagado,'])
  })
})

describe('abonosFavorACsv', () => {
  const abonos: AbonoFuturo[] = [
    {
      id: 'c1',
      nombre: 'Ana',
      telefono: '5512345678',
      monto: 350,
      fecha: '2026-03-20',
      excursionOrigenId: 'e1',
      excursionOrigenNombre: 'Los Dínamos',
    },
    {
      id: 'c2',
      nombre: 'Beto',
      telefono: '',
      monto: 200.5,
      fecha: '2026-03-21',
      excursionOrigenId: 'e2',
      excursionOrigenNombre: 'Xochimilco',
    },
  ]

  it('emite sus propias secciones con BOM y CRLF', () => {
    const csv = abonosFavorACsv(abonos)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toContain('\r\n')
    expect(renglones(csv).filter((l) => l.startsWith('SECCIÓN: '))).toEqual([
      'SECCIÓN: Abonos a Favor',
      'SECCIÓN: Resumen',
    ])
  })

  it('lista cada abono a favor y una fila de totales', () => {
    const csv = abonosFavorACsv(abonos)
    const todas = renglones(csv)
    const inicio = todas.indexOf('SECCIÓN: Abonos a Favor')
    expect(todas[inicio + 1]).toBe('Nombre Completo,Telefono / WhatsApp,Monto a Favor,Fecha,Excursión de Origen')
    expect(todas.slice(inicio + 2, inicio + 4)).toEqual([
      'Ana,5512345678,350.00,2026-03-20,Los Dínamos',
      'Beto,,200.50,2026-03-21,Xochimilco',
    ])
    const inicioResumen = todas.indexOf('SECCIÓN: Resumen')
    expect(todas[inicioResumen + 1]).toBe('Cantidad de Abonos a Favor,Total a Favor')
    expect(todas[inicioResumen + 2]).toBe('2,550.50')
  })

  it('imprime el esqueleto cuando no hay abonos a favor', () => {
    const csv = abonosFavorACsv([])
    const todas = renglones(csv)
    expect(todas.filter((l) => l.startsWith('SECCIÓN: '))).toEqual(['SECCIÓN: Abonos a Favor', 'SECCIÓN: Resumen'])
    expect(todas[todas.indexOf('SECCIÓN: Resumen') + 2]).toBe('0,0.00')
  })

  it('no truena con un valor que no es arreglo', () => {
    expect(() => abonosFavorACsv('no-es-arreglo' as unknown as AbonoFuturo[])).not.toThrow()
    const csv = abonosFavorACsv('x' as unknown as AbonoFuturo[])
    const todas = renglones(csv)
    expect(todas[todas.indexOf('SECCIÓN: Resumen') + 2]).toBe('0,0.00')
  })
})
