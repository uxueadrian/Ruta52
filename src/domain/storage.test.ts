import { describe, expect, it } from 'vitest'
import { diasDeRuta } from './fechas'
import { excursionActiva, conFilaLibreEnActiva } from './registro'
import { ErrorDeFormato, STORAGE_KEY, estadoInicial, sanear } from './storage'

const RESPALDO = {
  excursiones: [
    {
      id: 'e1',
      nombre: 'Los Dínamos',
      precioPorPersona: 675,
      anticipoRequerido: 350,
      costoTransporte: 3000,
      otrosGastos: 0,
      pasajeros: [
        { id: 'p1', nombre: 'Ana', telefono: '55', lugarAbordaje: 'Norte', abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-15' }] },
      ],
    },
  ],
  activaId: 'e1',
}

describe('estadoInicial', () => {
  it('seeds one Los Dínamos excursion with zero passengers', () => {
    const estado = estadoInicial()
    expect(estado.excursiones).toHaveLength(1)
    const e = estado.excursiones[0]
    expect(estado.activaId).toBe(e.id)
    expect(e.nombre).toBe('Los Dínamos')
    expect(e.precioPorPersona).toBe(675)
    expect(e.anticipoRequerido).toBe(350)
    expect(e.costoTransporte).toBe(3000)
    expect(e.otrosGastos).toBe(0)
    expect(e.capacidadTransporte).toBe(0)
    expect(e.pasajeros).toEqual([])
  })

  it('uses the versioned storage key', () => {
    expect(STORAGE_KEY).toBe('ruta52gestion:v1')
  })

  it('always yields a state whose active excursion resolves', () => {
    const activa = excursionActiva(conFilaLibreEnActiva(estadoInicial()))
    expect(activa.nombre).toBe('Los Dínamos')
    expect(activa.pasajeros.every((p) => p.nombre === '')).toBe(true)
  })
})

describe('sanear', () => {
  // RESPALDO is a literal v1 payload: written before expenses and routes
  // existed. The owner's real data looks exactly like this, so loading it must
  // never lose a passenger or an abono.
  it('loads a v1 backup without losing any existing record', () => {
    const estado = sanear(RESPALDO)
    expect(estado.excursiones).toHaveLength(1)
    const e = estado.excursiones[0]
    expect(e.id).toBe('e1')
    expect(e.nombre).toBe('Los Dínamos')
    expect(e.precioPorPersona).toBe(675)
    expect(e.anticipoRequerido).toBe(350)
    expect(e.costoTransporte).toBe(3000)
    expect(e.pasajeros).toHaveLength(1)
    expect(e.pasajeros[0].nombre).toBe('Ana')
    expect(e.pasajeros[0].telefono).toBe('55')
    expect(e.pasajeros[0].lugarAbordaje).toBe('Norte')
    expect(e.pasajeros[0].abonos).toEqual([{ id: 'a1', monto: 350, fecha: '2026-03-15' }])
    expect(estado.activaId).toBe('e1')
  })

  it('backfills egresos and rutas as empty lists instead of rejecting the file', () => {
    const estado = sanear(RESPALDO)
    expect(estado.excursiones[0].egresos).toEqual([])
    expect(estado.rutas).toEqual([])
  })

  it('round-trips a sanitized v1 backup stably', () => {
    const una = sanear(RESPALDO)
    const dos = sanear(JSON.parse(JSON.stringify(una)))
    expect(dos).toEqual(una)
  })

  it('backfills fechaFin as a single-day range for routes saved before multi-day support', () => {
    // This is the shape written by the version the owner was already using to
    // create routes: no `fechaFin` at all.
    const estado = sanear({
      ...RESPALDO,
      rutas: [{ id: 'r1', nombre: 'Teotihuacán', fecha: '2026-04-05', estado: 'planificada', notas: '7am' }],
    })
    expect(estado.rutas).toHaveLength(1)
    expect(estado.rutas[0].nombre).toBe('Teotihuacán')
    expect(estado.rutas[0].fecha).toBe('2026-04-05')
    expect(estado.rutas[0].notas).toBe('7am')
    expect(estado.rutas[0].fechaFin).toBe('')
    expect(diasDeRuta(estado.rutas[0])).toBe(1)
  })

  it('keeps a multi-day range and clamps an end date that precedes the start', () => {
    const estado = sanear({
      ...RESPALDO,
      rutas: [
        { id: 'r1', nombre: 'Chichina', fecha: '2026-04-10', fechaFin: '2026-04-12', estado: 'planificada' },
        { id: 'r2', nombre: 'Invertida', fecha: '2026-04-20', fechaFin: '2026-04-18', estado: 'planificada' },
      ],
    })
    expect(estado.rutas[0].fechaFin).toBe('2026-04-12')
    expect(diasDeRuta(estado.rutas[0])).toBe(3)
    expect(estado.rutas[1].fechaFin).toBe('2026-04-20')
    expect(diasDeRuta(estado.rutas[1])).toBe(1)
  })

  it('rejects a non-array egresos or rutas as a broken shape', () => {
    expect(() => sanear({ ...RESPALDO, excursiones: [{ ...RESPALDO.excursiones[0], egresos: 'nope' }] })).toThrow(
      /lista de gastos/,
    )
    expect(() => sanear({ ...RESPALDO, rutas: 'nope' })).toThrow(/lista de rutas/)
  })

  it('falls back to safe enum values for unknown categories and states', () => {
    const estado = sanear({
      ...RESPALDO,
      rutas: [
        { id: 'r1', nombre: 'Chichina', fecha: '2026-04-02', estado: 'inventado', notas: '' },
        { id: 'r2', nombre: 'X', fecha: 'basura', notas: '' },
      ],
      excursiones: [
        {
          ...RESPALDO.excursiones[0],
          egresos: [{ id: 'g1', concepto: 'Casetas', categoria: 'inventada', monto: 120, fecha: '2026-03-15' }],
        },
      ],
    })
    expect(estado.rutas[0].estado).toBe('planificada')
    expect(estado.rutas[1].fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(estado.excursiones[0].egresos[0].categoria).toBe('otros')
  })

  it('rejects non-objects, empty lists and non-array passengers with a Spanish message', () => {
    const casos: unknown[] = [null, 42, 'texto', [], { activaId: 'e1' }, { excursiones: [] }]
    for (const caso of casos) {
      expect(() => sanear(caso)).toThrow(ErrorDeFormato)
      try {
        sanear(caso)
        expect.unreachable()
      } catch (error) {
        expect((error as Error).message).toMatch(/^(El archivo|La excursión|El pasajero|El abono)/)
        expect((error as Error).message).not.toMatch(/undefined|NaN|\[object/)
      }
    }
    expect(() => sanear({ ...RESPALDO, excursiones: [{ ...RESPALDO.excursiones[0], pasajeros: 'nope' }] })).toThrow(
      /lista de pasajeros/,
    )
  })

  it('generates ids and dates for records that lack them', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          precioPorPersona: 500,
          pasajeros: [{ nombre: 'Ana', abonos: [{ monto: 100 }] }],
        },
      ],
    })
    const e = estado.excursiones[0]
    expect(e.id).not.toBe('')
    expect(e.anticipoRequerido).toBe(0)
    expect(e.otrosGastos).toBe(0)
    const abono = e.pasajeros[0].abonos[0]
    expect(abono.id).not.toBe('')
    expect(abono.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(e.pasajeros[0].telefono).toBe('')
    expect(e.pasajeros[0].lugarAbordaje).toBe('')
  })

  it('reads numeric strings and drops abonos with unreadable amounts', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          precioPorPersona: '500',
          costoTransporte: '$1,200.50',
          pasajeros: [
            { nombre: 'Ana', abonos: [{ monto: '100' }, { monto: 'no es numero' }, { monto: null }] },
          ],
        },
      ],
    })
    const e = estado.excursiones[0]
    expect(e.precioPorPersona).toBe(500)
    expect(e.costoTransporte).toBe(1200.5)
    expect(e.pasajeros[0].abonos).toHaveLength(1)
    expect(e.pasajeros[0].abonos[0].monto).toBe(100)
  })

  it('reads an explicit per-passenger total and falls back to null otherwise', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          precioPorPersona: 500,
          pasajeros: [
            { nombre: 'Ana', montoTotal: 400, abonos: [] },
            { nombre: 'Beto', montoTotal: 0, abonos: [] },
            { nombre: 'Caro', montoTotal: 'no es numero', abonos: [] },
            { nombre: 'Dano', abonos: [] },
          ],
        },
      ],
    })
    const [ana, beto, caro, dano] = estado.excursiones[0].pasajeros
    expect(ana.montoTotal).toBe(400)
    // 0 is a valid override: a free passenger.
    expect(beto.montoTotal).toBe(0)
    expect(caro.montoTotal).toBeNull()
    expect(dano.montoTotal).toBeNull()
  })

  it('reads an explicit per-passenger anticipo and falls back to null otherwise', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          precioPorPersona: 500,
          anticipoRequerido: 150,
          pasajeros: [
            { nombre: 'Ana', anticipoPersonal: 50, abonos: [] },
            { nombre: 'Beto', anticipoPersonal: 0, abonos: [] },
            { nombre: 'Caro', anticipoPersonal: 'no es numero', abonos: [] },
            { nombre: 'Dano', abonos: [] },
          ],
        },
      ],
    })
    const [ana, beto, caro, dano] = estado.excursiones[0].pasajeros
    expect(ana.anticipoPersonal).toBe(50)
    // 0 is a valid override: a passenger with no anticipo at all.
    expect(beto.anticipoPersonal).toBe(0)
    expect(caro.anticipoPersonal).toBeNull()
    expect(dano.anticipoPersonal).toBeNull()
  })

  it('keeps a valid fechaAnticipoEstimada and drops anything else', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          precioPorPersona: 500,
          pasajeros: [
            { nombre: 'Ana', fechaAnticipoEstimada: '2026-04-01', abonos: [] },
            { nombre: 'Beto', fechaAnticipoEstimada: '01/04/2026', abonos: [] },
            { nombre: 'Caro', fechaAnticipoEstimada: 42, abonos: [] },
            { nombre: 'Dano', abonos: [] },
          ],
        },
      ],
    })
    const [ana, beto, caro, dano] = estado.excursiones[0].pasajeros
    expect(ana.fechaAnticipoEstimada).toBe('2026-04-01')
    expect(beto).not.toHaveProperty('fechaAnticipoEstimada')
    expect(caro).not.toHaveProperty('fechaAnticipoEstimada')
    expect(dano).not.toHaveProperty('fechaAnticipoEstimada')
  })

  it('replaces a dangling activaId with the first excursion id', () => {
    const estado = sanear({ ...RESPALDO, activaId: 'no-existe' })
    expect(estado.activaId).toBe('e1')
  })

  it('drops abonos whose date is malformed and falls back to today', () => {
    const estado = sanear({
      excursiones: [
        {
          nombre: 'Chichina',
          pasajeros: [{ nombre: 'Ana', abonos: [{ monto: 100, fecha: '15/03/2026' }] }],
        },
      ],
    })
    const fecha = estado.excursiones[0].pasajeros[0].abonos[0].fecha
    expect(fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(fecha).not.toBe('15/03/2026')
  })

  it('defaults capacidadTransporte to 0 for backups written before the field existed', () => {
    const estado = sanear(RESPALDO)
    expect(estado.excursiones[0].capacidadTransporte).toBe(0)
  })

  it('reads a valid integer capacity', () => {
    const estado = sanear({
      ...RESPALDO,
      excursiones: [{ ...RESPALDO.excursiones[0], capacidadTransporte: 14 }],
    })
    expect(estado.excursiones[0].capacidadTransporte).toBe(14)
  })

  it('floors a decimal capacity and clamps a negative one to zero', () => {
    const estado = sanear({
      ...RESPALDO,
      excursiones: [
        { ...RESPALDO.excursiones[0], id: 'e-decimal', capacidadTransporte: '14.9' },
        { ...RESPALDO.excursiones[0], id: 'e-negativa', capacidadTransporte: -5 },
      ],
    })
    expect(estado.excursiones[0].capacidadTransporte).toBe(14)
    expect(estado.excursiones[1].capacidadTransporte).toBe(0)
  })

  it('preserves a valid imagenFondo data URL', () => {
    const imagen = 'data:image/jpeg;base64,QUJD'
    const estado = sanear({
      ...RESPALDO,
      excursiones: [{ ...RESPALDO.excursiones[0], imagenFondo: imagen }],
    })
    expect(estado.excursiones[0].imagenFondo).toBe(imagen)
  })

  it('drops an invalid imagenFondo (wrong prefix, not a string, or too long)', () => {
    const demasiadoLarga = 'data:image/jpeg;base64,' + 'A'.repeat(700_001)
    const estado = sanear({
      ...RESPALDO,
      excursiones: [
        { ...RESPALDO.excursiones[0], id: 'e-otra', imagenFondo: 'https://example.com/foto.jpg' },
        { ...RESPALDO.excursiones[0], id: 'e-nostr', imagenFondo: 42 },
        { ...RESPALDO.excursiones[0], id: 'e-larga', imagenFondo: demasiadoLarga },
        { ...RESPALDO.excursiones[0], id: 'e-ok' },
      ],
    })
    expect(estado.excursiones[0]).not.toHaveProperty('imagenFondo')
    expect(estado.excursiones[1]).not.toHaveProperty('imagenFondo')
    expect(estado.excursiones[2]).not.toHaveProperty('imagenFondo')
    expect(estado.excursiones[3]).not.toHaveProperty('imagenFondo')
  })
})
describe('abonos a favor', () => {
  it('backfills abonosFuturos as an empty list for old backups', () => {
    const estado = sanear(RESPALDO)
    expect(estado.abonosFuturos).toEqual([])
  })

  it('starts estadoInicial with no abonos a favor', () => {
    expect(estadoInicial().abonosFuturos).toEqual([])
  })

  it('sanitizes a valid abono a favor and defaults its missing strings', () => {
    const estado = sanear({
      ...RESPALDO,
      abonosFuturos: [{ monto: '350', fecha: '2026-03-20', nombre: 'Ana', telefono: '555' }],
    })
    expect(estado.abonosFuturos).toHaveLength(1)
    expect(estado.abonosFuturos[0]).toMatchObject({
      nombre: 'Ana',
      telefono: '555',
      monto: 350,
      fecha: '2026-03-20',
      excursionOrigenId: '',
      excursionOrigenNombre: '',
    })
    expect(estado.abonosFuturos[0].id).not.toBe('')
  })

  it('drops an abono a favor without a usable monto and keeps the rest', () => {
    const estado = sanear({
      ...RESPALDO,
      abonosFuturos: [{ monto: 'no-es-numero' }, { monto: 100, nombre: 'Beto' }],
    })
    expect(estado.abonosFuturos).toHaveLength(1)
    expect(estado.abonosFuturos[0].nombre).toBe('Beto')
  })

  it('rejects a non-array abonosFuturos', () => {
    expect(() => sanear({ ...RESPALDO, abonosFuturos: {} })).toThrow(ErrorDeFormato)
  })
})
