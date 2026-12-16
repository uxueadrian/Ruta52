import { describe, expect, it } from 'vitest'
import { rangoQuincena, enRango, calcularPanel, gananciaDeReventa, gananciaPorCliente, totalDeContrato, totalesDeContratos } from './negocios'
import type { EstadoApp, Contrato, Reventa } from './types'

function estadoVacio(): EstadoApp {
  return {
    excursiones: [],
    activaId: '',
    rutas: [],
    software: [],
    marketing: [],
    reventas: [],
    gastosDiarios: [],
    abonosFuturos: [],
  }
}

describe('rangoQuincena', () => {
  it('antes del 15 cae en el periodo anterior', () => {
    expect(rangoQuincena('2026-09-14')).toEqual({ inicio: '2026-08-15', fin: '2026-09-15' })
  })

  it('desde el 15 abre periodo nuevo', () => {
    expect(rangoQuincena('2026-09-15')).toEqual({ inicio: '2026-09-15', fin: '2026-10-15' })
    expect(rangoQuincena('2026-09-30')).toEqual({ inicio: '2026-09-15', fin: '2026-10-15' })
  })

  it('cruza el cambio de año', () => {
    expect(rangoQuincena('2026-01-05')).toEqual({ inicio: '2025-12-15', fin: '2026-01-15' })
    expect(rangoQuincena('2026-12-20')).toEqual({ inicio: '2026-12-15', fin: '2027-01-15' })
  })
})

describe('enRango', () => {
  const rango = { inicio: '2026-09-15', fin: '2026-10-15' }

  it('incluye el inicio y excluye el fin', () => {
    expect(enRango('2026-09-15', rango)).toBe(true)
    expect(enRango('2026-10-14', rango)).toBe(true)
    expect(enRango('2026-10-15', rango)).toBe(false)
    expect(enRango('2026-09-14', rango)).toBe(false)
  })
})

describe('calcularPanel', () => {
  const estado: EstadoApp = {
    excursiones: [
      {
        id: 'e1',
        nombre: 'Dinamos',
        precioPorPersona: 675,
        anticipoRequerido: 0,
        costoTransporte: 0,
        otrosGastos: 0,
        capacidadTransporte: 0,
        pasajeros: [
          { id: 'p1', nombre: 'Ana', telefono: '', lugarAbordaje: '', montoTotal: null, anticipoPersonal: null, abonos: [{ id: 'a1', monto: 675, fecha: '2026-09-20' }] },
        ],
        egresos: [{ id: 'g1', concepto: 'Van', categoria: 'transporte', monto: 500, fecha: '2026-09-21' }],
      },
    ],
    activaId: 'e1',
    rutas: [],
    software: [
      {
        id: 's1',
        cliente: 'ACME',
        servicio: 'landing page',
        total: 10000,
        numeroPagos: 4,
        fecha: '2026-09-01',
        pagos: [{ id: 'pg1', monto: 5000, fecha: '2026-09-25' }],
      },
    ],
    marketing: [
      {
        id: 'm1',
        cliente: 'Beta',
        servicio: 'Campaña',
        total: 2000,
        numeroPagos: 1,
        fecha: '2026-10-20',
        pagos: [{ id: 'pg2', monto: 2000, fecha: '2026-10-20' }],
      },
    ],
    reventas: [
      { id: 'r1', cliente: 'Carlos', concepto: 'Pasaje', inversion: 800, venta: 1200, fecha: '2026-09-18' },
    ],
    gastosDiarios: [
      { id: 'd1', concepto: 'Comida', monto: 150, fecha: '2026-09-22' },
      { id: 'd2', concepto: 'Gasolina', monto: 300, fecha: '2026-10-20' },
    ],
    abonosFuturos: [],
  }

  it('historico suma todo', () => {
    const p = calcularPanel(estado, null)
    expect(p.filas.find((f) => f.clave === 'excursiones')).toMatchObject({ ingresos: 675, gastos: 500, neto: 175 })
    expect(p.filas.find((f) => f.clave === 'software')).toMatchObject({ ingresos: 5000, gastos: 0, neto: 5000 })
    expect(p.filas.find((f) => f.clave === 'marketing')).toMatchObject({ ingresos: 2000, gastos: 0, neto: 2000 })
    expect(p.filas.find((f) => f.clave === 'reventa')).toMatchObject({ ingresos: 1200, gastos: 800, neto: 400 })
    expect(p.totalGanancias).toBe(7575)
    expect(p.gastosDiarios).toBe(450)
    expect(p.gananciaNeta).toBe(7125)
  })

  it('periodo 15/09-15/10 filtra por fecha', () => {
    const p = calcularPanel(estado, { inicio: '2026-09-15', fin: '2026-10-15' })
    expect(p.filas.find((f) => f.clave === 'excursiones')).toMatchObject({ ingresos: 675, gastos: 500 })
    expect(p.filas.find((f) => f.clave === 'software')).toMatchObject({ ingresos: 5000 })
    expect(p.filas.find((f) => f.clave === 'marketing')).toMatchObject({ ingresos: 0 })
    expect(p.gastosDiarios).toBe(150)
  })

  it('estado vacio no revienta', () => {
    const p = calcularPanel(estadoVacio(), null)
    expect(p.filas).toHaveLength(4)
    expect(p.totalGanancias).toBe(0)
    expect(p.gananciaNeta).toBe(0)
  })
})

describe('contratos y reventa', () => {
  const contrato: Contrato = { id: 'c1', cliente: 'X', servicio: 'crm', total: 3000, numeroPagos: 3, fecha: '2026-09-01', pagos: [{ id: 'a', monto: 1000, fecha: '2026-09-02' }] }

  it('totalDeContrato calcula pendiente', () => {
    expect(totalDeContrato(contrato)).toEqual({ total: 3000, pagado: 1000, pendiente: 2000, pagosHechos: 1, pagosPactados: 3 })
  })

  it('totalesDeContratos suma', () => {
    expect(totalesDeContratos([contrato])).toEqual({ total: 3000, pagado: 1000, pendiente: 2000 })
  })

  it('ganancia de reventa permite negativo', () => {
    const r: Reventa = { id: 'r', cliente: 'Y', concepto: 'Pasaje', inversion: 1000, venta: 700, fecha: '2026-09-01' }
    expect(gananciaDeReventa(r)).toBe(-300)
  })

  it('gananciaPorCliente agrupa', () => {
    const lista: Reventa[] = [
      { id: 'r1', cliente: 'Ana', concepto: 'a', inversion: 100, venta: 300, fecha: '2026-09-01' },
      { id: 'r2', cliente: 'Ana', concepto: 'b', inversion: 50, venta: 150, fecha: '2026-09-02' },
      { id: 'r3', cliente: 'Ben', concepto: 'c', inversion: 200, venta: 400, fecha: '2026-09-03' },
    ]
    const filas = gananciaPorCliente(lista, null)
    expect(filas).toHaveLength(2)
    expect(filas[0]).toMatchObject({ cliente: 'Ana', ganancia: 300, operaciones: 2 })
    expect(filas[1]).toMatchObject({ cliente: 'Ben', ganancia: 200, operaciones: 1 })
  })
})
