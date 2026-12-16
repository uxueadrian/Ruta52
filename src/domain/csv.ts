import { redondear2, restanteDe } from './metrics'
import type { AbonoFuturo, Excursion, Pasajero } from './types'

/**
 * The day-of-trip control list the owner asked for: who is on board, where they
 * board, their phone, and only what she still has to collect. Totals, abonos
 * detail, expenses and the financial summary stay out on purpose.
 */
const COLUMNAS_CONTROL = ['Nombre', 'Teléfono', 'Aborda', 'Estado de pago', 'Falta']

const COLUMNAS_ABONOS_FUTUROS = ['Nombre Completo', 'Telefono / WhatsApp', 'Monto a Favor', 'Fecha', 'Excursión de Origen']

const COLUMNAS_RESUMEN_ABONOS_FUTUROS = ['Cantidad de Abonos a Favor', 'Total a Favor']

const MARCA_BOM = '\uFEFF'
const COTILLA_CRLF = '\r\n'
const NECESITA_COTILLAS = /[",\n\r]/
const PAGADO = 'Pagado'
const FALTA_POR_PAGAR = 'Falta por pagar'

interface Seccion {
  titulo: string
  columnas: string[]
  filas: string[][]
}

function escaparCampo(valor: string): string {
  if (NECESITA_COTILLAS.test(valor)) {
    return `"${valor.replace(/"/g, '""')}"`
  }
  return valor
}

/**
 * Money leaves here through `redondear2`, the same rounding the app shows on
 * screen, so the report can never print a different figure than the UI. It also
 * absorbs NaN and Infinity exactly like `finito` in metrics.ts.
 */
function monto(n: number): string {
  return redondear2(n).toFixed(2)
}

function texto(bruto: unknown): string {
  return typeof bruto === 'string' ? bruto : ''
}

function nombreDe(pasajero: Pasajero): string {
  return texto(pasajero.nombre).trim()
}

/**
 * Every section prints its title and its header even with no data, so the owner
 * always sees the same layout and can trust that a blank section means "nothing
 * recorded", not "the export lost it".
 */
function componer(secciones: Seccion[]): string {
  const lineas: string[] = []
  secciones.forEach((seccion, indice) => {
    if (indice > 0) {
      lineas.push('')
    }
    lineas.push(escaparCampo(`SECCIÓN: ${seccion.titulo}`))
    lineas.push(seccion.columnas.map(escaparCampo).join(','))
    lineas.push(...seccion.filas.map((fila) => fila.map(escaparCampo).join(',')))
  })
  return MARCA_BOM + lineas.join(COTILLA_CRLF)
}

/**
 * Day-of-trip control sheet for ONE excursion: just the attendees with their
 * phone, boarding point and what they still owe. A passenger is "Pagado" when
 * nothing remains of their own effective total (`montoTotal` override or the
 * excursion list price — free passengers with a zero total are paid by
 * definition), and "Falta por pagar" otherwise, with the remaining amount on
 * the last column. Flat file, no sections: header row and passengers only.
 */
export function excursionACsv(excursion: Excursion): string {
  const pasajeros = Array.isArray(excursion.pasajeros) ? excursion.pasajeros : []
  const precio = excursion.precioPorPersona
  const lineas = [COLUMNAS_CONTROL.map(escaparCampo).join(',')]
  for (const pasajero of pasajeros) {
    // An empty row is a seat the owner never filled in. It is not a passenger.
    if (nombreDe(pasajero) === '') {
      continue
    }
    const restante = restanteDe(pasajero, precio) ?? 0
    const alDia = restante === 0
    lineas.push(
      [
        nombreDe(pasajero),
        texto(pasajero.telefono),
        texto(pasajero.lugarAbordaje),
        alDia ? PAGADO : FALTA_POR_PAGAR,
        alDia ? '' : monto(restante),
      ]
        .map(escaparCampo)
        .join(','),
    )
  }
  return MARCA_BOM + lineas.join(COTILLA_CRLF)
}

function seccionAbonosFuturos(abonos: AbonoFuturo[]): Seccion {
  return {
    titulo: 'Abonos a Favor',
    columnas: COLUMNAS_ABONOS_FUTUROS,
    filas: abonos.map((a) => [
      texto(a?.nombre),
      texto(a?.telefono),
      monto(a?.monto),
      texto(a?.fecha),
      texto(a?.excursionOrigenNombre),
    ]),
  }
}

/**
 * Standalone report for the "Abonos a Favor" section: people who paid for an
 * excursion they could not attend and whose money is now a credit toward a
 * future trip. Kept OUT of the per-excursion CSV on purpose — those passengers
 * are no longer part of any single trip, and it only downloads when the owner
 * asks for it through its own button.
 */
export function abonosFavorACsv(abonos: AbonoFuturo[]): string {
  const lista = Array.isArray(abonos) ? abonos : []
  let total = 0
  for (const a of lista) {
    const valor = Number(a?.monto)
    if (Number.isFinite(valor)) {
      total += valor
    }
  }
  return componer([
    seccionAbonosFuturos(lista),
    {
      titulo: 'Resumen',
      columnas: COLUMNAS_RESUMEN_ABONOS_FUTUROS,
      filas: [[String(lista.length), monto(total)]],
    },
  ])
}
