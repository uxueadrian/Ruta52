import { esFechaValida } from './fechas'
import { fechaCorta } from './formato'
import { anticipoDe, ocupacionDe, pagadoDe, precioDePasajero } from './metrics'
import type { Excursion } from './types'

const CRLF = '\r\n'
const SEPARADOR = ' — '

function texto(bruto: unknown): string {
  return typeof bruto === 'string' ? bruto : ''
}

/** Defensive: a report can be produced straight from an untrusted backup. */
function finito(bruto: unknown): number {
  return typeof bruto === 'number' && Number.isFinite(bruto) ? bruto : 0
}

/**
 * Builds the plain-text passenger list the owner sends to the trip staff.
 * Staff-facing output: it must NEVER contain prices, payments, statuses or
 * any other money figure — the staff is not supposed to see what anyone paid,
 * so not even the excursion's price may appear in the header. The only
 * payment-related signals allowed are the payment states (Liquidado /
 * Anticipo entregado / Anticipo pendiente) and, for pending passengers, the
 * date the owner expects their anticipo (so staff can help remind them) —
 * never any amount. A free passenger
 * (effective total 0, i.e. the owner's guide) is reported as Liquidado — the
 * same state the on-screen table shows — so staff never chase money from them.
 * Each passenger is judged against their OWN anticipo (personal override, else the
 * excursion's) because the owner sometimes lets people pay a smaller advance
 * than the stipulated one. Uses CRLF line endings and ends with a trailing
 * newline, consistent with the CSV module.
 */
export function listaStaffTxt(excursion: Excursion): string {
  const nombreExcursion = texto(excursion.nombre).trim()
  const titulo = nombreExcursion === '' ? 'Excursión sin nombre' : nombreExcursion
  const ocupacion = ocupacionDe(excursion)
  const anticipoRequerido = finito(excursion.anticipoRequerido)

  const lineas: string[] = []
  lineas.push(`LISTA DE PASAJEROS — ${titulo}`)
  lineas.push(
    ocupacion.configurada
      ? `Capacidad del transporte: ${ocupacion.capacidad}`
      : 'Capacidad del transporte: sin configurar',
  )
  lineas.push(`Lugares ocupados: ${ocupacion.ocupados}`)
  if (ocupacion.configurada) {
    lineas.push(`Lugares disponibles: ${ocupacion.disponibles}`)
  }

  const pasajeros = Array.isArray(excursion.pasajeros) ? excursion.pasajeros : []
  const items: string[] = []
  let numero = 0
  for (const pasajero of pasajeros) {
    // An empty row is not a passenger and must not consume a number, same rule
    // as the rest of the app.
    const nombre = texto(pasajero.nombre).trim()
    if (nombre === '') {
      continue
    }
    numero += 1
    const segmentos = [nombre, texto(pasajero.telefono).trim(), texto(pasajero.lugarAbordaje).trim()].filter(
      (segmento) => segmento !== '',
    )
    // The staff collects at boarding, so they need to know WHO still owes and
    // WHO is already settled — but never HOW MUCH, hence states only.
    //
    // A passenger whose effective total is 0 owes nothing: that is a free
    // passenger (the owner's guide, or a waived spot). The table and the CSV
    // already show them as `Liquidado` (0 paid >= 0 owed), so the staff list
    // must say the same instead of inventing an `Anticipo pendiente` from the
    // excursion's advance. This must key off the EFFECTIVE total, not just
    // `montoTotal === 0`: a free spot can also come from a 0 list price.
    //
    // Order matters: a settled passenger must read `Liquidado` even when the
    // excursion's anticipo is higher than their own agreed total (a discounted
    // passenger), otherwise staff would chase an anticipo from someone who
    // already paid everything.
    const pagado = pagadoDe(pasajero)
    const total = precioDePasajero(pasajero, finito(excursion.precioPorPersona))
    // The owner lets each passenger give a smaller advance than the stipulated
    // one, so the threshold is per passenger, not per excursion.
    const anticipo = anticipoDe(pasajero, anticipoRequerido)
    if (total <= 0 || pagado >= total) {
      segmentos.push('Liquidado')
    } else if (anticipo > 0) {
      if (pagado >= anticipo) {
        segmentos.push('Anticipo entregado')
      } else {
        segmentos.push('Anticipo pendiente')
        // The staff helps remind passengers when their anticipo is due, so a
        // pending passenger may carry the date the owner expects it. It is a
        // date, never an amount, and it disappears once the anticipo is in or
        // the passenger is settled. Defensive: like the rest of this report it
        // may run on untrusted data, so only a real ISO date is printed.
        const estimada = texto(pasajero.fechaAnticipoEstimada)
        if (esFechaValida(estimada)) {
          segmentos.push(`Anticipo estimado: ${fechaCorta(estimada)}`)
        }
      }
    }
    items.push(`${numero}. ${segmentos.join(SEPARADOR)}`)
  }
  if (items.length > 0) {
    lineas.push('')
    lineas.push(...items)
  }

  return lineas.join(CRLF) + CRLF
}
