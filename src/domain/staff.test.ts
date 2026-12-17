import { describe, expect, it } from 'vitest'
import { listaStaffTxt } from './staff'
import type { Excursion, Pasajero } from './types'

function pasajero(nombre: string, extra: Partial<Pasajero> = {}): Pasajero {
  return {
    id: `p-${nombre || 'vacio'}`,
    nombre,
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [],
    ...extra,
  }
}

function excursion(parte: Partial<Excursion> = {}): Excursion {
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
    ...parte,
  }
}

describe('listaStaffTxt', () => {
  it('prints the header, the occupancy block and every passenger in CRLF plain text', () => {
    const e = excursion({
      pasajeros: [
        pasajero('Ana López', { telefono: '5512345678', lugarAbordaje: 'Zona Norte' }),
        pasajero('Beto Ruiz', { telefono: '5598765432', lugarAbordaje: 'Centro' }),
      ],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toBe(
      [
        'LISTA DE PASAJEROS — Los Dínamos',
        'Capacidad del transporte: 14',
        'Lugares ocupados: 2',
        'Lugares disponibles: 12',
        '',
        '1. Ana López — 5512345678 — Zona Norte — Anticipo pendiente',
        '2. Beto Ruiz — 5598765432 — Centro — Anticipo pendiente',
        '',
      ].join('\r\n'),
    )
    expect(txt.endsWith('\r\n')).toBe(true)
  })

  it('never leaks prices, payments or any money into the staff list', () => {
    const e = excursion({
      precioPorPersona: 675,
      pasajeros: [
        pasajero('Ana López', {
          telefono: '5512345678',
          lugarAbordaje: 'Zona Norte',
          montoTotal: 675,
          abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-15' }],
        }),
      ],
    })
    const txt = listaStaffTxt(e)
    for (const prohibido of ['675', '$', 'precio', 'abono', 'pagado', 'total']) {
      expect(txt).not.toContain(prohibido)
    }
  })

  it('prints "sin configurar" and omits the free-seats line when capacity is 0', () => {
    const e = excursion({
      capacidadTransporte: 0,
      pasajeros: [pasajero('Ana López')],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toContain('Capacidad del transporte: sin configurar')
    expect(txt).not.toContain('Lugares disponibles')
    expect(txt).toContain('Lugares ocupados: 1')
  })

  it('omits empty phone and boarding-place segments instead of printing empty dashes', () => {
    const e = excursion({
      pasajeros: [
        pasajero('Ana López', { telefono: '5512345678', lugarAbordaje: 'Zona Norte' }),
        pasajero('Beto Ruiz', { telefono: '5598765432' }),
        pasajero('Carla Díaz', { lugarAbordaje: 'Centro' }),
        pasajero('Diego Pérez'),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — 5512345678 — Zona Norte — Anticipo pendiente')
    expect(lineas).toContain('2. Beto Ruiz — 5598765432 — Anticipo pendiente')
    expect(lineas).toContain('3. Carla Díaz — Centro — Anticipo pendiente')
    expect(lineas).toContain('4. Diego Pérez — Anticipo pendiente')
  })

  it('skips empty-named rows and keeps the numbering continuous', () => {
    const e = excursion({
      capacidadTransporte: 8,
      pasajeros: [pasajero('Ana López'), pasajero(''), pasajero('   '), pasajero('Beto Ruiz')],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toContain('Lugares ocupados: 2')
    expect(txt).not.toMatch(/^3\. /m)
    const items = txt.split('\r\n').filter((linea) => /^\d+\. /.test(linea))
    expect(items).toEqual(['1. Ana López — Anticipo pendiente', '2. Beto Ruiz — Anticipo pendiente'])
  })

  it('prints only the header and the occupancy block when there are no named passengers', () => {
    const e = excursion({ pasajeros: [pasajero(''), pasajero('   ')] })
    const txt = listaStaffTxt(e)
    expect(txt).toBe(
      [
        'LISTA DE PASAJEROS — Los Dínamos',
        'Capacidad del transporte: 14',
        'Lugares ocupados: 0',
        'Lugares disponibles: 14',
        '',
      ].join('\r\n'),
    )
    expect(txt).not.toMatch(/^\d+\. /m)
  })

  it('falls back to "Excursión sin nombre" when the excursion has no name', () => {
    const txt = listaStaffTxt(excursion({ nombre: '   ' }))
    expect(txt).toContain('LISTA DE PASAJEROS — Excursión sin nombre')
  })

  it('marks the anticipo as entregado only when the paid sum reaches the required anticipo', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        // Exactly the required anticipo counts as entregado.
        pasajero('Ana López', { abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-01' }] }),
        // A full payment is settled, not merely entregado.
        pasajero('Beto Ruiz', { abonos: [{ id: 'a2', monto: 675, fecha: '2026-03-01' }] }),
        // Below the anticipo is still pendiente, even after paying something.
        pasajero('Carla Díaz', { abonos: [{ id: 'a3', monto: 200, fecha: '2026-03-01' }] }),
        pasajero('Diego Pérez'),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Anticipo entregado')
    expect(lineas).toContain('2. Beto Ruiz — Liquidado')
    expect(lineas).toContain('3. Carla Díaz — Anticipo pendiente')
    expect(lineas).toContain('4. Diego Pérez — Anticipo pendiente')
  })

  it('says Liquidado for a discounted passenger paid in full, even below the anticipo', () => {
    // Their own total is lower than the excursion's anticipo, so comparing
    // against the anticipo alone would chase money they already paid.
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        pasajero('Ana López', { montoTotal: 300, abonos: [{ id: 'a1', monto: 300, fecha: '2026-03-01' }] }),
        pasajero('Beto Ruiz', { montoTotal: 300, abonos: [{ id: 'a2', monto: 150, fecha: '2026-03-01' }] }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Liquidado')
    // Below their own total, so staff still has something to collect.
    expect(lineas).toContain('2. Beto Ruiz — Anticipo pendiente')
  })

  it('treats a 0 total (0 owed / 0 paid) as free and reports Liquidado, like the table', () => {
    // A free spot can come from a 0 list price even when montoTotal is null.
    // The table shows it as Liquidado (0 >= 0), so the staff list must too.
    const e = excursion({
      precioPorPersona: 0,
      anticipoRequerido: 350,
      pasajeros: [pasajero('Ana López')],
    })
    expect(listaStaffTxt(e)).toContain('1. Ana López — Liquidado')
  })

  it('says Liquidado even for an excursion that requires no anticipo', () => {
    const e = excursion({
      anticipoRequerido: 0,
      pasajeros: [
        pasajero('Ana López', { abonos: [{ id: 'a1', monto: 675, fecha: '2026-03-01' }] }),
        pasajero('Beto Ruiz', { abonos: [{ id: 'a2', monto: 100, fecha: '2026-03-01' }] }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Liquidado')
    expect(lineas).toContain('2. Beto Ruiz')
    expect(lineas.filter((l) => l.startsWith('2. Beto Ruiz — '))).toEqual([])
  })

  it('reports a free passenger as Liquidado instead of chasing an anticipo', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [pasajero('Ana López', { montoTotal: 0, abonos: [{ id: 'a1', monto: 675, fecha: '2026-03-01' }] })],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Liquidado')
  })

  it('omits the anticipo segment when the excursion requires no anticipo', () => {
    const e = excursion({
      anticipoRequerido: 0,
      pasajeros: [pasajero('Ana López', { abonos: [{ id: 'a1', monto: 100, fecha: '2026-03-01' }] })],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toContain('1. Ana López')
    expect(txt).not.toContain('Anticipo')
  })

  it('reports a free passenger (montoTotal 0) as Liquidado, even with abonos', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        // Free passenger: costs 0 in the app, owes nothing, so staff must
        // never be told anything about an anticipo for them.
        pasajero('Ana López', { montoTotal: 0, abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-01' }] }),
        // A normal passenger in the same list keeps its state.
        pasajero('Beto Ruiz', { montoTotal: 675, abonos: [{ id: 'a2', monto: 350, fecha: '2026-03-01' }] }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Liquidado')
    expect(lineas).toContain('2. Beto Ruiz — Anticipo entregado')
  })

  it('judges each passenger against their own anticipo, not the excursion one', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        // The owner lets this passenger give a smaller advance than the
        // stipulated one, so paying only 50 already settles their anticipo.
        pasajero('Ana López', { anticipoPersonal: 50, abonos: [{ id: 'a1', monto: 50, fecha: '2026-03-01' }] }),
        // A sibling passenger with no override still follows the excursion's
        // 350: the same 100 collected would leave them pendiente.
        pasajero('Beto Ruiz', { abonos: [{ id: 'a2', monto: 100, fecha: '2026-03-01' }] }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Anticipo entregado')
    expect(lineas).toContain('2. Beto Ruiz — Anticipo pendiente')
  })

  it('omits the anticipo segment for a passenger with a personal 0, yet still says Liquidado when paid in full', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        // The owner waived the anticipo for this passenger but they paid the
        // full total, so the settled branch still applies first.
        pasajero('Ana López', { anticipoPersonal: 0, abonos: [{ id: 'a1', monto: 675, fecha: '2026-03-01' }] }),
        // Same waived anticipo, nothing paid: no segment at all, not even
        // "Anticipo pendiente", because there is nothing to collect.
        pasajero('Beto Ruiz', { anticipoPersonal: 0 }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Liquidado')
    expect(lineas).toContain('2. Beto Ruiz')
    expect(lineas.filter((l) => l.startsWith('2. Beto Ruiz — '))).toEqual([])
  })

  it('never prints how much the anticipo is, only its state', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [pasajero('Ana López', { telefono: '5511223344' })],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toContain('Anticipo pendiente')
    expect(txt).not.toContain('350')
  })

  it('shows the estimated anticipo date for pending passengers so staff can remind them', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        pasajero('Ana López', { fechaAnticipoEstimada: '2026-12-20' }),
        // Nothing estimated for Beto: no date segment at all.
        pasajero('Beto Ruiz'),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Anticipo pendiente — Anticipo estimado: 20/12/2026')
    expect(lineas).toContain('2. Beto Ruiz — Anticipo pendiente')
  })

  it('never shows the estimated date once the anticipo is in or the passenger is settled', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [
        // Anticipo already covered: the date is useless for staff.
        pasajero('Ana López', { fechaAnticipoEstimada: '2026-12-20', abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-01' }] }),
        // Paid in full: settled, no reminder either.
        pasajero('Beto Ruiz', { fechaAnticipoEstimada: '2026-12-25', abonos: [{ id: 'a2', monto: 675, fecha: '2026-03-01' }] }),
      ],
    })
    const lineas = listaStaffTxt(e).split('\r\n')
    expect(lineas).toContain('1. Ana López — Anticipo entregado')
    expect(lineas).toContain('2. Beto Ruiz — Liquidado')
    expect(lineas.filter((l) => l.includes('estimado'))).toEqual([])
  })

  it('drops a malformed estimated date instead of printing garbage', () => {
    const e = excursion({
      anticipoRequerido: 350,
      pasajeros: [pasajero('Ana López', { fechaAnticipoEstimada: 'not-a-date' })],
    })
    const txt = listaStaffTxt(e)
    expect(txt).toContain('1. Ana López — Anticipo pendiente')
    expect(txt).not.toContain('estimado')
  })
})
