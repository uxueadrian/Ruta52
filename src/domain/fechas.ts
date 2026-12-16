import { hoyISO } from './metrics'
import type { Ruta } from './types'

export { hoyISO }

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** Monday first, matching how a Mexican week is read. */
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const PATRON = /^(\d{4})-(\d{2})-(\d{2})$/

export interface Partes {
  anio: number
  mes: number
  dia: number
}

export interface CeldaCalendario {
  fecha: string
  dia: number
  delMes: boolean
  esHoy: boolean
}

/**
 * Builds an ISO date from integers only.
 * Never use `new Date('2026-03-01')`: that parses as UTC midnight and lands on
 * the previous day in Mexico's UTC-6. Integers keep everything local.
 */
export function clave(anio: number, mes: number, dia: number): string {
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function aPartes(iso: string): Partes | null {
  const coincidencia = PATRON.exec(iso)
  if (!coincidencia) {
    return null
  }
  const anio = Number(coincidencia[1])
  const mes = Number(coincidencia[2])
  const dia = Number(coincidencia[3])
  if (anio < 1 || mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return null
  }
  return { anio, mes, dia }
}

export function partes(fecha: string, respaldo: string = hoyISO()): Partes {
  return aPartes(fecha) ?? aPartes(respaldo) ?? { anio: 1970, mes: 1, dia: 1 }
}

export function esFechaValida(fecha: unknown): fecha is string {
  return typeof fecha === 'string' && PATRON.test(fecha)
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(anio, mes, 0).getDate()
}

/** 0 = Monday ... 6 = Sunday. Local integer construction, so no UTC shift. */
export function indiceSemana(anio: number, mes: number, dia: number): number {
  return (new Date(anio, mes - 1, dia).getDay() + 6) % 7
}

export function desplazarMes(anio: number, mes: number, delta: number): Partes {
  const cero = anio * 12 + (mes - 1) + delta
  return { anio: Math.floor(cero / 12), mes: (((cero % 12) + 12) % 12) + 1, dia: 1 }
}

export function etiquetaMes(anio: number, mes: number): string {
  return `${MESES[mes - 1] ?? ''} ${anio}`
}

export function fechaCortaLarga(fecha: string): string {
  const { anio, mes, dia } = partes(fecha)
  return `${dia} de ${MESES[mes - 1] ?? ''} de ${anio}`
}

/**
 * Fixed 6x7 grid so the calendar height never jumps between months.
 */
export function cuadrilla(anio: number, mes: number, hoy: string = hoyISO()): CeldaCalendario[] {
  const primero = new Date(anio, mes - 1, 1)
  const desplazamiento = (primero.getDay() + 6) % 7
  const celdas: CeldaCalendario[] = []

  for (let i = 0; i < 42; i += 1) {
    const numero = i - desplazamiento + 1
    let celdaAnio = anio
    let celdaMes = mes
    let celdaDia = numero

    if (numero < 1) {
      const previo = desplazarMes(anio, mes, -1)
      celdaAnio = previo.anio
      celdaMes = previo.mes
      celdaDia = diasDelMes(previo.anio, previo.mes) + numero
    } else if (numero > diasDelMes(anio, mes)) {
      const siguiente = desplazarMes(anio, mes, 1)
      celdaAnio = siguiente.anio
      celdaMes = siguiente.mes
      celdaDia = numero - diasDelMes(anio, mes)
    }

    const fecha = clave(celdaAnio, celdaMes, celdaDia)
    celdas.push({ fecha, dia: celdaDia, delMes: celdaMes === mes, esHoy: fecha === hoy })
  }

  return celdas
}

export function compararFechas(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function esRutaMultidia(ruta: Ruta): boolean {
  return ruta.fechaFin !== '' && ruta.fechaFin > ruta.fecha
}

/**
 * Normalizes a range so the end can never precede the start. A user typing an
 * end date earlier than the start would otherwise create a route that covers
 * no day at all and silently vanishes from the grid.
 */
export function normalizarRango(fecha: string, fechaFin: string): string {
  return fechaFin !== '' && fechaFin < fecha ? fecha : fechaFin
}

export function rangoDe(ruta: Ruta): { desde: string; hasta: string } {
  // An empty fechaFin means a single-day route, and the end must be the start
  // date. Leaving it as '' would make `fecha <= ''` false for every real date,
  // so the route would cover no day at all and vanish from the grid.
  const hasta = ruta.fechaFin === '' ? ruta.fecha : normalizarRango(ruta.fecha, ruta.fechaFin)
  return { desde: ruta.fecha, hasta }
}

/** ISO strings order lexicographically, so plain comparison is a date compare. */
export function cubreFecha(ruta: Ruta, fecha: string): boolean {
  const { desde, hasta } = rangoDe(ruta)
  return fecha >= desde && fecha <= hasta
}

function diasDesde(a: string, b: string): number {
  const pa = partes(a)
  const pb = partes(b)
  const inicio = Date.UTC(pa.anio, pa.mes - 1, pa.dia)
  const fin = Date.UTC(pb.anio, pb.mes - 1, pb.dia)
  return Math.round((fin - inicio) / 86_400_000)
}

/** Inclusive day count: a one-day route is 1, not 0. */
export function diasDeRuta(ruta: Ruta): number {
  const { desde, hasta } = rangoDe(ruta)
  return diasDesde(desde, hasta) + 1
}

export function etiquetaRango(ruta: Ruta): string {
  const { desde, hasta } = rangoDe(ruta)
  if (desde === hasta) {
    return fechaCortaLarga(desde)
  }
  return `${fechaCortaLarga(desde)} al ${fechaCortaLarga(hasta)} (${diasDeRuta(ruta)} días)`
}
