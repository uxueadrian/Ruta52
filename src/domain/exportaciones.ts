import { abonosFavorACsv, excursionACsv } from './csv'
import { fechaCorta, nombreArchivo } from './formato'
import type { EstadoApp, Excursion } from './types'

export interface Descarga {
  nombre: string
  contenido: string
  tipo: string
}

const TIPO_CSV = 'text/csv;charset=utf-8'
const NOMBRE_SIN_NOMBRE = 'Excursión sin nombre'

/** Download date in dd-mm-yyyy, the form the owner already knows. */
function fechaDeArchivo(hoy: string): string {
  return fechaCorta(hoy).split('/').join('-')
}

function nombreDeExcursion(excursion: Excursion): string {
  const limpio = typeof excursion?.nombre === 'string' ? excursion.nombre.trim() : ''
  return limpio === '' ? NOMBRE_SIN_NOMBRE : limpio
}

/**
 * One file per excursion, never mixed: the owner reviews each trip on its own.
 * The abonos a favor CSV is deliberately NOT part of this — it downloads only
 * through its own button, when the owner asks for it.
 */
export function descargasCsvExcursiones(estado: EstadoApp, hoy: string): Descarga[] {
  const excursiones = Array.isArray(estado?.excursiones) ? estado.excursiones : []
  const fecha = fechaDeArchivo(hoy)
  return excursiones.map((excursion) => ({
    nombre: `${nombreArchivo(`Excursión - ${nombreDeExcursion(excursion)} - ${fecha}`)}.csv`,
    contenido: excursionACsv(excursion),
    tipo: TIPO_CSV,
  }))
}

/**
 * The "Abonos a favor" report, downloaded on explicit request only.
 */
export function descargaCsvAbonosFavor(estado: EstadoApp, hoy: string): Descarga {
  const abonos = Array.isArray(estado?.abonosFuturos) ? estado.abonosFuturos : []
  return {
    nombre: `${nombreArchivo(`Abonos a favor - ${fechaDeArchivo(hoy)}`)}.csv`,
    contenido: abonosFavorACsv(abonos),
    tipo: TIPO_CSV,
  }
}
