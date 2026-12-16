import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Calendario from './Calendario'
import type { Ruta } from '../domain/types'

function ruta(campos: Partial<Ruta> & Pick<Ruta, 'fecha'>): Ruta {
  return {
    id: 'r1',
    nombre: 'Chichina',
    fechaFin: '',
    estado: 'planificada',
    notas: '',
    ...campos,
  }
}

function html(rutas: Ruta[], hoy: string): string {
  return renderToStaticMarkup(
    <Calendario
      rutas={rutas}
      hoy={hoy}
      onAgregar={() => {}}
      onActualizar={() => {}}
      onQuitar={() => {}}
      onConvertir={() => {}}
    />,
  )
}

/** Cells showing exactly one route. The grid aria-label is the only place this count is meaningful. */
function celdasConUnaRuta(salida: string): number {
  return salida.split(', 1 ruta"').length - 1
}

describe('Calendario con rutas multi-dia', () => {
  it('muestra la ruta en cada uno de los dias que ocupa', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    // Start day plus three more covered days.
    expect(celdasConUnaRuta(salida)).toBe(4)
  })

  it('marca los dias de continuacion con la flecha y no el dia de inicio', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    expect(salida.split('\u21b3 Chichina').length - 1).toBe(3)
  })

  it('no marca nada como continuacion en el dia de inicio de la ruta', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    // The start day renders the bare name, never the continuation marker.
    expect(salida).toContain('>Chichina<')
  })

  it('deja los dias fuera del rango sin esa ruta', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    expect(salida).toContain(', 0 rutas"')
  })

  it('arrastra los dias que caen en el mes siguiente dentro de la rejilla', () => {
    // March 28 through April 2: viewing March must still show April 1 and 2,
    // which land in the trailing out-of-month cells.
    const salida = html([ruta({ fecha: '2026-03-28', fechaFin: '2026-04-02' })], '2026-03-28')
    expect(celdasConUnaRuta(salida)).toBe(6)
  })

  it('muestra una ruta de un solo dia en exactamente un dia', () => {
    const salida = html([ruta({ fecha: '2026-03-10' })], '2026-03-10')
    expect(celdasConUnaRuta(salida)).toBe(1)
    expect(salida).not.toContain('\u21b3 Chichina')
  })

  it('anuncia el rango y la duracion en el title de la ruta', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    expect(salida).toContain('(4 d\u00edas)')
  })

  it('indica la duracion en el panel del dia seleccionado', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    expect(salida).toContain('>4 d\u00edas<')
  })

  it('trata una ruta de un solo dia como un dia, no como un rango', () => {
    const salida = html([ruta({ fecha: '2026-03-10' })], '2026-03-10')
    expect(salida).toContain('>Un d\u00eda<')
  })

  it('lista el rango completo en la tabla de rutas', () => {
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-13' })], '2026-03-10')
    expect(salida).toContain('10 de Marzo de 2026 al 13 de Marzo de 2026 (4 d\u00edas)')
  })

  it('muestra el panel de la ruta cuando se elige un dia intermedio', () => {
    // hoy is the second day of a three-day route.
    const salida = html([ruta({ fecha: '2026-03-10', fechaFin: '2026-03-12' })], '2026-03-11')
    expect(salida).toContain('>3 d\u00edas<')
    expect(salida).toContain('aria-label="Fecha de inicio"')
    expect(salida).toContain('aria-label="Fecha de fin, vac\u00eda si dura un solo d\u00eda"')
  })

  it('expone el campo de fecha de fin del formulario de alta', () => {
    const salida = html([], '2026-03-10')
    expect(salida).toContain('Termina')
    expect(salida).toContain('Un solo d\u00eda')
  })

  it('cuenta varias rutas que comparten un dia', () => {
    const salida = html(
      [
        ruta({ id: 'r1', nombre: 'Chichina', fecha: '2026-03-10', fechaFin: '2026-03-12' }),
        ruta({ id: 'r2', nombre: 'Teotihuacan', fecha: '2026-03-11' }),
      ],
      '2026-03-11',
    )
    // The shared day reports two routes.
    expect(salida).toContain(', 2 rutas"')
  })

  it('oculta del listado una ruta cancelada que cae fuera del mes visible', () => {
    const cancelada = html([ruta({ fecha: '2026-04-20', estado: 'cancelada' })], '2026-03-05')
    expect(cancelada).not.toContain('Chichina')
  })

  it('incluye en el listado una ruta vigente fuera del mes visible', () => {
    const vigente = html([ruta({ fecha: '2026-04-20' })], '2026-03-05')
    expect(vigente).toContain('Chichina')
  })

  it('no muestra NaN ni undefined con una ruta sin nombre', () => {
    const salida = html([ruta({ nombre: '', fecha: '2026-03-10', fechaFin: '2026-03-12' })], '2026-03-10')
    expect(salida).not.toContain('NaN')
    expect(salida).not.toContain('undefined')
  })
})