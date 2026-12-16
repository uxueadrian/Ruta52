import { nuevoId } from './id'
import { pagadoDe, redondear2 } from './metrics'
import type { AbonoFuturo, EstadoApp, Excursion, Pasajero } from './types'

export const MENSAJE_SIN_EXCURSION =
  'El estado no contiene ninguna excursión. Toda lista de excursiones debe tener al menos una.'

/**
 * Violation of an internal invariant, as opposed to ErrorDeFormato, which
 * reports untrusted input. Reaching this means a producer of EstadoApp broke
 * the "at least one excursion" rule.
 */
export class EstadoInconsistente extends Error {
  constructor(mensaje: string = MENSAJE_SIN_EXCURSION) {
    super(mensaje)
    this.name = 'EstadoInconsistente'
  }
}

export function pasajeroVacio(): Pasajero {
  return {
    id: nuevoId(),
    nombre: '',
    telefono: '',
    lugarAbordaje: '',
    montoTotal: null,
    anticipoPersonal: null,
    abonos: [],
  }
}

/**
 * Builds the result of the Duplicar action as a CLEAN excursion: only the
 * base name is carried over (with the "(copia)" suffix), while every
 * parameter, passenger, abono and expense starts empty. Copying the source
 * excursion's data made one trip's parameters and passengers literally appear
 * inside another excursion, which the owner found confusing; each excursion
 * must own its data exclusively, so the duplicate is a blank slate.
 */
export function excursionCopia(nombreBase: string): Excursion {
  return {
    id: nuevoId(),
    nombre: `${nombreBase} (copia)`,
    precioPorPersona: 0,
    anticipoRequerido: 0,
    costoTransporte: 0,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [pasajeroVacio()],
    egresos: [],
  }
}

/**
 * Guarantees the registry ends with one empty row, so a new passenger can
 * always be typed without touching a button. Idempotent by design.
 */
export function conFilaLibre(e: Excursion): Excursion {
  const ultimo = e.pasajeros[e.pasajeros.length - 1]
  if (ultimo && ultimo.nombre.trim() === '') {
    return e
  }
  return { ...e, pasajeros: [...e.pasajeros, pasajeroVacio()] }
}

export function conFilaLibreEnActiva(estado: EstadoApp): EstadoApp {
  return {
    ...estado,
    excursiones: estado.excursiones.map((e) => (e.id === estado.activaId ? conFilaLibre(e) : e)),
  }
}

/**
 * Returns the active excursion, or the first one when activaId is dangling
 * (same repair sanear applies, so both stay consistent).
 *
 * WHY THIS EXISTS: every producer of EstadoApp must keep at least one
 * excursion -- estadoInicial seeds one, sanear rejects an empty list, and
 * eliminarExcursion substitutes a fresh one. TypeScript cannot see that rule
 * from the EstadoApp shape alone, so without this accessor every caller would
 * need a non-null assertion on the active excursion. Routing the empty case
 * through a deliberate error makes the invariant checkable by the compiler and
 * turns a future regression into "El estado no contiene ninguna excursión"
 * instead of "Cannot read properties of undefined".
 */
export function excursionActiva(estado: EstadoApp): Excursion {
  const primera = estado.excursiones.at(0)
  if (primera === undefined) {
    throw new EstadoInconsistente()
  }
  return estado.excursiones.find((e) => e.id === estado.activaId) ?? primera
}

/**
 * Removes one excursion, upholding the "at least one excursion" invariant.
 *
 * This is the ONLY deletion path in the app: every other producer of EstadoApp
 * either seeds an excursion, appends one, or length-preserving maps over the
 * list. Filtering is the single operation that can empty it, so the empty case
 * is handled here rather than left to each caller.
 *
 * `sustituta` is passed in instead of built internally so the function stays
 * pure and deterministic: generating ids here would make the output impossible
 * to assert. Callers own naming (App.tsx passes excursionNueva(1)).
 *
 * When the filter would leave nothing, `sustituta` becomes the only excursion
 * and activaId points at it. Otherwise activaId follows the deletion only if the
 * deleted excursion was the active one. conFilaLibreEnActiva keeps the free
 * passenger row on the surviving active excursion, matching previous behavior.
 */
export function sinExcursion(estado: EstadoApp, id: string, sustituta: Excursion): EstadoApp {
  const restantes = estado.excursiones.filter((e) => e.id !== id)
  const primera = restantes.at(0)
  if (primera === undefined) {
    return { ...estado, excursiones: [sustituta], activaId: sustituta.id }
  }
  const siguienteId = estado.activaId === id ? primera.id : estado.activaId
  return conFilaLibreEnActiva({ ...estado, excursiones: restantes, activaId: siguienteId })
}

/**
 * Moves a passenger who paid but can no longer attend into the "Abonos a favor"
 * registry. This is the "no refunds, credit it to the next trip" action:
 *
 * - The passenger leaves the origin excursion. Because every total is derived
 *   from the passenger list, their `restante` stops being owed (saldo pendiente
 *   por cobrar drops) AND what they had paid leaves this excursion's `Total
 *   recaudado` — the money now lives in the credit table, tagged for a future
 *   trip. That is exactly what the owner asked for: only the money already
 *   received survives, the rest is never expected.
 * - The credit stores the amount actually paid (`pagadoDe`), never the agreed
 *   total, and keeps the origin excursion name for context.
 *
 * `monto` optionally overrides the credited amount (a partial credit: the
 * passenger paid more than the owner is willing to keep as credit). When
 * omitted the full paid amount is credited, as before. When given, it must be
 * a finite number greater than zero and not above what the passenger actually
 * paid — otherwise the call is rejected with null, the same failure path as
 * every other invalid case. The passenger leaves the excursion either way.
 *
 * Returns null (no change) when the passenger does not exist, has no name, or
 * never paid anything — there would be nothing to credit. `idCredito` is an
 * injection point so tests can assert a deterministic result, mirroring
 * `sinExcursion`'s `sustituta` rationale.
 */
export function moverPasajeroAAbonoFuturo(
  estado: EstadoApp,
  excursionId: string,
  pasajeroId: string,
  hoy: string,
  idCredito: string = nuevoId(),
  monto?: number,
): EstadoApp | null {
  const excursion = estado.excursiones.find((e) => e.id === excursionId)
  if (!excursion) {
    return null
  }
  const pasajero = excursion.pasajeros.find((p) => p.id === pasajeroId)
  if (!pasajero || pasajero.nombre.trim() === '') {
    return null
  }
  const pagado = pagadoDe(pasajero)
  if (pagado <= 0) {
    return null
  }
  let montoCredito = redondear2(pagado)
  if (monto !== undefined) {
    if (!Number.isFinite(monto) || monto <= 0 || monto > pagado) {
      return null
    }
    montoCredito = redondear2(monto)
  }
  const nombreOrigen = excursion.nombre.trim() === '' ? 'Excursión sin nombre' : excursion.nombre.trim()
  const credito: AbonoFuturo = {
    id: idCredito,
    nombre: pasajero.nombre.trim(),
    telefono: pasajero.telefono,
    monto: montoCredito,
    fecha: hoy,
    excursionOrigenId: excursion.id,
    excursionOrigenNombre: nombreOrigen,
  }
  return {
    ...estado,
    excursiones: estado.excursiones.map((e) =>
      e.id === excursionId
        ? conFilaLibre({ ...e, pasajeros: e.pasajeros.filter((p) => p.id !== pasajeroId) })
        : e,
    ),
    abonosFuturos: [...estado.abonosFuturos, credito],
  }
}
