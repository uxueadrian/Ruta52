import { describe, expect, it } from 'vitest'
import {
  EstadoInconsistente,
  conFilaLibre,
  conFilaLibreEnActiva,
  excursionActiva,
  excursionCopia,
  moverPasajeroAAbonoFuturo,
  pasajeroVacio,
  sinExcursion,
} from './registro'
import { calcularResumen } from './metrics'
import type { AbonoFuturo, EstadoApp, Excursion, Pasajero } from './types'

function pasajero(nombre: string): Pasajero {
  return {
    id: `p-${nombre || 'libre'}`,
    nombre,
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [],
  }
}

function excursion(nombre: string, pasajeros: Pasajero[]): Excursion {
  return {
    id: nombre,
    nombre,
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros,
    egresos: [],
  }
}

describe('pasajeroVacio', () => {
  it('creates a nameless passenger with no abonos and a fresh id', () => {
    const p = pasajeroVacio()
    expect(p.nombre).toBe('')
    expect(p.abonos).toEqual([])
    expect(p.id).not.toBe(pasajeroVacio().id)
  })
})

describe('conFilaLibre', () => {
  it('appends an empty row when the registry is empty', () => {
    const e = conFilaLibre(excursion('e1', []))
    expect(e.pasajeros).toHaveLength(1)
    expect(e.pasajeros[0].nombre).toBe('')
  })

  it('appends an empty row when the last passenger is named', () => {
    const e = conFilaLibre(excursion('e1', [pasajero('Ana'), pasajero('Beto')]))
    expect(e.pasajeros.map((p) => p.nombre)).toEqual(['Ana', 'Beto', ''])
  })

  it('treats a whitespace-only name as an empty row', () => {
    const e = conFilaLibre(excursion('e1', [pasajero('   ')]))
    expect(e.pasajeros).toHaveLength(1)
  })

  it('is idempotent when the last row is already empty', () => {
    const primera = conFilaLibre(excursion('e1', [pasajero('Ana')]))
    const segunda = conFilaLibre(primera)
    expect(segunda.pasajeros).toHaveLength(2)
    expect(segunda).toBe(primera)
  })

  it('keeps the excursion parameters untouched', () => {
    const original = excursion('e1', [pasajero('Ana')])
    const e = conFilaLibre(original)
    expect(e.precioPorPersona).toBe(original.precioPorPersona)
    expect(e.nombre).toBe(original.nombre)
    expect(e.id).toBe(original.id)
  })
})

describe('conFilaLibreEnActiva', () => {
  const estado: EstadoApp = {
    excursiones: [excursion('e1', [pasajero('Ana')]), excursion('e2', [pasajero('Beto')])],
    activaId: 'e2',
    rutas: [],
    software: [],
    marketing: [],
    reventas: [],
    gastosDiarios: [],
    abonosFuturos: [],
  }
  it('touches only the active excursion', () => {
    const resultado = conFilaLibreEnActiva(estado)
    expect(resultado.excursiones[0]).toBe(estado.excursiones[0])
    expect(resultado.excursiones[1].pasajeros.map((p) => p.nombre)).toEqual(['Beto', ''])
    expect(resultado.activaId).toBe('e2')
  })
})

describe('excursionActiva', () => {
  const primera = excursion('e1', [pasajero('Ana')])
  const segunda = excursion('e2', [pasajero('Beto')])

  it('resolves the excursion matching activaId', () => {
    const estado: EstadoApp = { excursiones: [primera, segunda], activaId: 'e2', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] }
    const activa = excursionActiva(estado)
    expect(activa.id).toBe('e2')
    expect(activa.nombre).toBe('e2')
    expect(activa).toBe(segunda)
  })

  it('resolves the only excursion when activaId matches it', () => {
    const activa = excursionActiva({ excursiones: [primera], activaId: 'e1', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] })
    expect(activa).toBe(primera)
  })

  it('falls back to the first excursion when activaId is dangling', () => {
    const activa = excursionActiva({ excursiones: [primera, segunda], activaId: 'no-existe', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] })
    expect(activa).toBe(primera)
  })

  it('falls back to the first excursion when activaId is empty', () => {
    expect(excursionActiva({ excursiones: [primera, segunda], activaId: '', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] })).toBe(primera)
  })

  it('throws a Spanish domain error when excursiones is empty', () => {
    const vacio: EstadoApp = { excursiones: [], activaId: 'e1', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] }
    expect(() => excursionActiva(vacio)).toThrow(EstadoInconsistente)
    expect(() => excursionActiva(vacio)).toThrow('El estado no contiene ninguna excursión')
  })

  it('is read-only: it never rewrites activaId like sanear does', () => {
    const estado: EstadoApp = { excursiones: [primera, segunda], activaId: 'no-existe', rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [] }
    excursionActiva(estado)
    expect(estado.activaId).toBe('no-existe')
  })
})

describe('sinExcursion', () => {
  const sustituta = excursion('sustituta', [pasajero('Nueva')])

  function estadoDe(activaId: string, ...ids: string[]): EstadoApp {
    return {
      excursiones: ids.map((id) => excursion(id, [pasajero(id.toUpperCase())])),
      activaId,
      rutas: [], software: [], marketing: [], reventas: [], gastosDiarios: [], abonosFuturos: [],
    }
  }

  it('removes only the target excursion when it is in the middle', () => {
    const resultado = sinExcursion(estadoDe('e2', 'e1', 'e2', 'e3'), 'e2', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['e1', 'e3'])
  })

  it('installs the substitute as the only excursion when the last one is deleted', () => {
    const resultado = sinExcursion(estadoDe('e1', 'e1'), 'e1', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['sustituta'])
    expect(resultado.excursiones[0]).toBe(sustituta)
    expect(resultado.activaId).toBe('sustituta')
  })

  it('re-points activaId to the first remaining excursion when the active one is deleted', () => {
    const resultado = sinExcursion(estadoDe('e1', 'e1', 'e2', 'e3'), 'e1', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['e2', 'e3'])
    expect(resultado.activaId).toBe('e2')
  })

  it('leaves activaId untouched when a non-active excursion is deleted', () => {
    const resultado = sinExcursion(estadoDe('e2', 'e1', 'e2', 'e3'), 'e3', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['e1', 'e2'])
    expect(resultado.activaId).toBe('e2')
  })

  it('is a no-op on the excursion list when the id does not exist', () => {
    const resultado = sinExcursion(estadoDe('e2', 'e1', 'e2'), 'no-existe', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['e1', 'e2'])
    expect(resultado.activaId).toBe('e2')
  })

  it('keeps the invariant: the result always resolves without throwing', () => {
    const casos: EstadoApp[] = [
      estadoDe('e1', 'e1'),
      estadoDe('e1', 'e1', 'e2', 'e3'),
      estadoDe('e2', 'e1', 'e2', 'e3'),
      estadoDe('e3', 'e1', 'e2', 'e3'),
      estadoDe('e1', 'e1', 'e2'),
    ]
    for (const caso of casos) {
      for (const id of ['e1', 'e2', 'e3', 'no-existe']) {
        const resultado = sinExcursion(caso, id, sustituta)
        expect(resultado.excursiones.length).toBeGreaterThan(0)
        expect(() => excursionActiva(resultado)).not.toThrow()
      }
    }
  })

  it('does not mutate the input state', () => {
    const original = estadoDe('e1', 'e1', 'e2')
    const copia = structuredClone(original)
    const resultado = sinExcursion(original, 'e2', sustituta)
    expect(original).toEqual(copia)
    expect(original.excursiones).toHaveLength(2)
    expect(resultado).not.toBe(original)
  })

  it('keeps the free passenger row on the surviving active excursion', () => {
    const resultado = sinExcursion(estadoDe('e1', 'e1', 'e2'), 'e1', sustituta)
    expect(resultado.excursiones.map((e) => e.id)).toEqual(['e2'])
    expect(resultado.excursiones[0].pasajeros.map((p) => p.nombre)).toEqual(['E2', ''])
  })
})

describe('excursionCopia', () => {
  it('keeps only the base name with the "(copia)" suffix and a fresh id', () => {
    const copia = excursionCopia('Cascadas')
    expect(copia.nombre).toBe('Cascadas (copia)')
    expect(copia.id).not.toBe('')
    expect(copia.id).not.toBe(excursionCopia('Cascadas').id)
  })

  it('starts every parameter and capacity at zero so no data bleeds in', () => {
    const copia = excursionCopia('Cascadas')
    expect(copia.precioPorPersona).toBe(0)
    expect(copia.anticipoRequerido).toBe(0)
    expect(copia.costoTransporte).toBe(0)
    expect(copia.otrosGastos).toBe(0)
    expect(copia.capacidadTransporte).toBe(0)
  })

  it('contains no passengers beyond the free row and no expenses', () => {
    const copia = excursionCopia('Cascadas')
    expect(copia.pasajeros).toHaveLength(1)
    expect(copia.pasajeros[0].nombre).toBe('')
    expect(copia.pasajeros[0].abonos).toEqual([])
    expect(copia.egresos).toEqual([])
  })

  it('does not hold any reference to the source excursion data', () => {
    // The whole point of the clean copy: even if the caller later mutates the
    // source excursion, the copy must stay independent. Producing fresh
    // objects (not spreads of the source) guarantees that by construction.
    const fuente = excursion('Dínamos', [pasajero('Ana'), pasajero('Beto')])
    fuente.precioPorPersona = 675
    const copia = excursionCopia(fuente.nombre)
    expect(copia.pasajeros.map((p) => p.nombre)).toEqual([''])
    expect(copia.precioPorPersona).toBe(0)
  })
})
describe('moverPasajeroAAbonoFuturo', () => {
  const ana: Pasajero = {
    id: 'p-ana',
    nombre: 'Ana',
    telefono: '555',
    lugarAbordaje: 'Norte',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [{ id: 'a1', monto: 350, fecha: '2026-03-10' }],
  }
  const beto: Pasajero = {
    id: 'p-beto',
    nombre: 'Beto',
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [],
  }

  function estadoCon(pasajeros: Pasajero[], abonosFuturos: AbonoFuturo[] = []): EstadoApp {
    const e = excursion('Los Dínamos', pasajeros)
    return {
      excursiones: [e],
      activaId: e.id,
      rutas: [],
      software: [],
      marketing: [],
      reventas: [],
      gastosDiarios: [],
      abonosFuturos,
    }
  }

  it('removes the passenger and records a credit for what was paid', () => {
    const resultado = moverPasajeroAAbonoFuturo(estadoCon([ana, beto, pasajeroVacio()]), 'Los Dínamos', 'p-ana', '2026-03-20', 'cred-1')
    expect(resultado).not.toBeNull()
    expect(resultado!.excursiones[0].pasajeros.map((p) => p.nombre)).toEqual(['Beto', ''])
    expect(resultado!.abonosFuturos).toEqual([
      {
        id: 'cred-1',
        nombre: 'Ana',
        telefono: '555',
        monto: 350,
        fecha: '2026-03-20',
        excursionOrigenId: 'Los Dínamos',
        excursionOrigenNombre: 'Los Dínamos',
      },
    ])
  })

  it('credits what was actually paid, not the agreed total', () => {
    const resultado = moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'Los Dínamos', 'p-ana', '2026-03-20', 'c')
    expect(resultado!.abonosFuturos[0].monto).toBe(350)
  })

  it('drops the pending amount and the collected amount from the excursion', () => {
    const estado = estadoCon([ana, beto, pasajeroVacio()])
    const antes = calcularResumen(estado.excursiones[0], '2026-03-20')
    const movido = moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20')
    const despues = calcularResumen(movido!.excursiones[0], '2026-03-20')
    expect(antes.totalRecaudado).toBe(350)
    expect(antes.saldoPendientePorCobrar).toBe(1000)
    expect(despues.totalRecaudado).toBe(0)
    expect(despues.saldoPendientePorCobrar).toBe(675)
  })

  it('does nothing when the passenger never paid', () => {
    expect(moverPasajeroAAbonoFuturo(estadoCon([beto, pasajeroVacio()]), 'Los Dínamos', 'p-beto', '2026-03-20')).toBeNull()
  })

  it('does nothing when the excursion or passenger does not exist', () => {
    expect(moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'nope', 'p-ana', '2026-03-20')).toBeNull()
    expect(moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'Los Dínamos', 'nope', '2026-03-20')).toBeNull()
  })

  it('falls back to a placeholder origin name for an unnamed excursion', () => {
    const e = excursion('', [ana, pasajeroVacio()])
    const estado: EstadoApp = {
      excursiones: [e],
      activaId: e.id,
      rutas: [],
      software: [],
      marketing: [],
      reventas: [],
      gastosDiarios: [],
      abonosFuturos: [],
    }
    const resultado = moverPasajeroAAbonoFuturo(estado, e.id, 'p-ana', '2026-03-20')
    expect(resultado!.abonosFuturos[0].excursionOrigenNombre).toBe('Excursión sin nombre')
  })

  it('does not mutate the input state', () => {
    const estado = estadoCon([ana, beto, pasajeroVacio()])
    const copia = structuredClone(estado)
    moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20')
    expect(estado).toEqual(copia)
  })

  it('stores a partial credit when a smaller monto is given', () => {
    const resultado = moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'Los Dínamos', 'p-ana', '2026-03-20', 'cred-p', 300)
    expect(resultado!.abonosFuturos).toHaveLength(1)
    expect(resultado!.abonosFuturos[0].monto).toBe(300)
    expect(resultado!.excursiones[0].pasajeros.map((p) => p.nombre)).toEqual([''])
  })

  it('keeps rounding the partial monto', () => {
    const resultado = moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'Los Dínamos', 'p-ana', '2026-03-20', 'c', 299.999)
    expect(resultado!.abonosFuturos[0].monto).toBe(300)
  })

  it('still removes the passenger and drops excursion totals with a partial monto', () => {
    const estado = estadoCon([ana, beto, pasajeroVacio()])
    const antes = calcularResumen(estado.excursiones[0], '2026-03-20')
    const movido = moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', 300)
    const despues = calcularResumen(movido!.excursiones[0], '2026-03-20')
    expect(antes.totalRecaudado).toBe(350)
    expect(antes.saldoPendientePorCobrar).toBe(1000)
    expect(despues.totalRecaudado).toBe(0)
    expect(despues.saldoPendientePorCobrar).toBe(675)
  })

  it('accepts a monto equal to the full paid amount', () => {
    const resultado = moverPasajeroAAbonoFuturo(estadoCon([ana, pasajeroVacio()]), 'Los Dínamos', 'p-ana', '2026-03-20', 'c', 350)
    expect(resultado!.abonosFuturos[0].monto).toBe(350)
  })

  it('rejects a monto that is zero, negative, above what was paid, or not finite', () => {
    const estado = estadoCon([ana, pasajeroVacio()])
    const copia = structuredClone(estado)
    expect(moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', 0)).toBeNull()
    expect(moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', -1)).toBeNull()
    expect(moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', 350.01)).toBeNull()
    expect(moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', Number.NaN)).toBeNull()
    expect(moverPasajeroAAbonoFuturo(estado, 'Los Dínamos', 'p-ana', '2026-03-20', 'c', Number.POSITIVE_INFINITY)).toBeNull()
    expect(estado).toEqual(copia)
  })
})
