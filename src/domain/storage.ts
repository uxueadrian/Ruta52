import { hoyISO, redondear2 } from './metrics'
import { nuevoId } from './id'
import { esFechaValida, normalizarRango } from './fechas'
import type {
  Abono,
  CategoriaEgreso,
  EstadoApp,
  EstadoRuta,
  Excursion,
  Pasajero,
  Ruta,
  Contrato,
  Reventa,
  GastoDiario,
  AbonoFuturo,
} from './types'

export const STORAGE_KEY = 'ruta52gestion:v1'

const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/

export class ErrorDeFormato extends Error {
  constructor(mensaje: string) {
    super(mensaje)
    this.name = 'ErrorDeFormato'
  }
}

function esRegistro(bruto: unknown): bruto is Record<string, unknown> {
  return typeof bruto === 'object' && bruto !== null && !Array.isArray(bruto)
}

function texto(bruto: unknown, predeterminado = ''): string {
  return typeof bruto === 'string' ? bruto : predeterminado
}

/**
 * Reads a monetary value from JSON or from a hand-edited backup.
 * Returns null when the value is not interpretable as a finite number.
 */
function leerMonto(bruto: unknown): number | null {
  if (typeof bruto === 'number') {
    return Number.isFinite(bruto) ? redondear2(bruto) : null
  }
  if (typeof bruto === 'string') {
    const limpio = bruto.trim().replace(/[^0-9.-]/g, '')
    if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
      return null
    }
    const valor = Number(limpio)
    return Number.isFinite(valor) ? redondear2(valor) : null
  }
  return null
}

function leerMontoObligatorio(bruto: unknown, predeterminado: number): number {
  return leerMonto(bruto) ?? predeterminado
}

function leerFecha(bruto: unknown): string {
  return typeof bruto === 'string' && PATRON_FECHA.test(bruto) ? bruto : hoyISO()
}

function sanearAbono(bruto: unknown, contexto: string): Abono | null {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un abono válido.`)
  }
  const monto = leerMonto(bruto.monto)
  if (monto === null) {
    return null
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    monto,
    fecha: leerFecha(bruto.fecha),
  }
}

function sanearPasajero(bruto: unknown, contexto: string): Pasajero {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un pasajero válido.`)
  }
  const abonosBrutos = bruto.abonos
  if (abonosBrutos !== undefined && !Array.isArray(abonosBrutos)) {
    throw new ErrorDeFormato(`${contexto} tiene una lista de abonos inválida.`)
  }
  const abonos: Abono[] = []
  const lista = Array.isArray(abonosBrutos) ? abonosBrutos : []
  for (let i = 0; i < lista.length; i += 1) {
    const abono = sanearAbono(lista[i], `El abono ${i + 1} de "${texto(bruto.nombre) || 'pasajero sin nombre'}"`)
    if (abono) {
      abonos.push(abono)
    }
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    nombre: texto(bruto.nombre),
    telefono: texto(bruto.telefono),
    lugarAbordaje: texto(bruto.lugarAbordaje),
    // Absent or invalid reads as null: the passenger falls back to the list
    // price. An explicit 0 survives, meaning a free passenger.
    montoTotal: leerMonto(bruto.montoTotal),
    // Same rule as montoTotal: absent or invalid (old backups) reads as null,
    // so the passenger falls back to the excursion's anticipoRequerido. An
    // explicit 0 survives, meaning a passenger with no anticipo at all.
    anticipoPersonal: leerMonto(bruto.anticipoPersonal),
    // Planning-only date the owner expects to collect the anticipo. Kept only
    // when it is a valid ISO date; anything else (old backups, garbage) is
    // dropped so the field stays omitted.
    ...(esFechaValida(bruto.fechaAnticipoEstimada) ? { fechaAnticipoEstimada: bruto.fechaAnticipoEstimada } : {}),
    abonos,
  }
}

const CATEGORIAS: CategoriaEgreso[] = ['transporte', 'otros']
const ESTADOS_RUTA: EstadoRuta[] = ['planificada', 'confirmada', 'completada', 'cancelada']

function leerCategoria(bruto: unknown): CategoriaEgreso {
  return CATEGORIAS.includes(bruto as CategoriaEgreso) ? (bruto as CategoriaEgreso) : 'otros'
}

function leerEstadoRuta(bruto: unknown): EstadoRuta {
  return ESTADOS_RUTA.includes(bruto as EstadoRuta) ? (bruto as EstadoRuta) : 'planificada'
}

function sanearEgreso(bruto: unknown, contexto: string) {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un gasto válido.`)
  }
  const monto = leerMonto(bruto.monto)
  if (monto === null) {
    return null
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    concepto: texto(bruto.concepto),
    categoria: leerCategoria(bruto.categoria),
    monto,
    fecha: leerFecha(bruto.fecha),
  }
}

function sanearRuta(bruto: unknown, posicion: number): Ruta {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`La ruta ${posicion + 1} del archivo no es válida.`)
  }
  const fecha = esFechaValida(bruto.fecha) ? (bruto.fecha as string) : hoyISO()
  const fechaFinBruta = esFechaValida(bruto.fechaFin) ? (bruto.fechaFin as string) : ''
  return {
    id: texto(bruto.id) || nuevoId(),
    nombre: texto(bruto.nombre),
    fecha,
    fechaFin: normalizarRango(fecha, fechaFinBruta),
    estado: leerEstadoRuta(bruto.estado),
    notas: texto(bruto.notas),
  }
}

function sanearContrato(bruto: unknown, contexto: string): Contrato | null {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un contrato válido.`)
  }
  const total = leerMontoObligatorio(bruto.total, 0)
  const numeroPagosRaw = Number(bruto.numeroPagos)
  const numeroPagos = Number.isFinite(numeroPagosRaw) ? Math.max(0, Math.floor(numeroPagosRaw)) : 0
  const pagosBrutos = bruto.pagos
  if (pagosBrutos !== undefined && !Array.isArray(pagosBrutos)) {
    throw new ErrorDeFormato(`${contexto} tiene una lista de pagos inválida.`)
  }
  const pagos: Abono[] = []
  const listaPagos = Array.isArray(pagosBrutos) ? pagosBrutos : []
  for (let i = 0; i < listaPagos.length; i += 1) {
    const a = sanearAbono(listaPagos[i], `${contexto} — pago ${i + 1}`)
    if (a) {
      pagos.push(a)
    }
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    cliente: texto(bruto.cliente),
    servicio: texto(bruto.servicio),
    total,
    numeroPagos,
    fecha: leerFecha(bruto.fecha),
    pagos,
  }
}

function sanearReventa(bruto: unknown, contexto: string): Reventa | null {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es una reventa válida.`)
  }
  const inversion = leerMontoObligatorio(bruto.inversion, 0)
  const venta = leerMontoObligatorio(bruto.venta, 0)
  return {
    id: texto(bruto.id) || nuevoId(),
    cliente: texto(bruto.cliente),
    concepto: texto(bruto.concepto),
    inversion,
    venta,
    fecha: leerFecha(bruto.fecha),
  }
}

function sanearGastoDiario(bruto: unknown, contexto: string): GastoDiario | null {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un gasto diario válido.`)
  }
  const monto = leerMonto(bruto.monto)
  if (monto === null) {
    return null
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    concepto: texto(bruto.concepto),
    monto,
    fecha: leerFecha(bruto.fecha),
  }
}

function sanearAbonoFuturo(bruto: unknown, contexto: string): AbonoFuturo | null {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`${contexto} no es un abono a favor válido.`)
  }
  const monto = leerMonto(bruto.monto)
  if (monto === null) {
    return null
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    nombre: texto(bruto.nombre),
    telefono: texto(bruto.telefono),
    monto,
    fecha: leerFecha(bruto.fecha),
    excursionOrigenId: texto(bruto.excursionOrigenId),
    excursionOrigenNombre: texto(bruto.excursionOrigenNombre),
  }
}

/** Longest data URL we accept as an excursion background photo (~700 KB chars). */
const MAX_LARGO_IMAGEN_FONDO = 700_000

function esImagenFondoValida(valor: unknown): boolean {
  return typeof valor === 'string' && valor.startsWith('data:image/') && valor.length <= MAX_LARGO_IMAGEN_FONDO
}

function sanearExcursion(bruto: unknown, posicion: number): Excursion {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato(`La excursión ${posicion + 1} del archivo no es válida.`)
  }
  const pasajerosBrutos = bruto.pasajeros
  if (!Array.isArray(pasajerosBrutos)) {
    throw new ErrorDeFormato(`La excursión "${texto(bruto.nombre) || posicion + 1}" no contiene una lista de pasajeros.`)
  }
  const pasajeros: Pasajero[] = []
  for (let i = 0; i < pasajerosBrutos.length; i += 1) {
    pasajeros.push(sanearPasajero(pasajerosBrutos[i], `El pasajero ${i + 1} de "${texto(bruto.nombre) || posicion + 1}"`))
  }
  const egresosBrutos = bruto.egresos
  if (egresosBrutos !== undefined && !Array.isArray(egresosBrutos)) {
    throw new ErrorDeFormato(`La excursión "${texto(bruto.nombre) || posicion + 1}" tiene una lista de gastos inválida.`)
  }
  const egresos = []
  const listaEgresos = Array.isArray(egresosBrutos) ? egresosBrutos : []
  for (let i = 0; i < listaEgresos.length; i += 1) {
    const gasto = sanearEgreso(listaEgresos[i], `El gasto ${i + 1} de "${texto(bruto.nombre) || posicion + 1}"`)
    if (gasto) {
      egresos.push(gasto)
    }
  }
  return {
    id: texto(bruto.id) || nuevoId(),
    nombre: texto(bruto.nombre),
    precioPorPersona: leerMontoObligatorio(bruto.precioPorPersona, 0),
    anticipoRequerido: leerMontoObligatorio(bruto.anticipoRequerido, 0),
    costoTransporte: leerMontoObligatorio(bruto.costoTransporte, 0),
    otrosGastos: leerMontoObligatorio(bruto.otrosGastos, 0),
    // A seat count, not money: always a non-negative integer. Absent field (old
    // backups) reads as 0, meaning "not configured yet".
    capacidadTransporte: Math.max(0, Math.floor(leerMontoObligatorio(bruto.capacidadTransporte, 0))),
    // Background photo: kept only when it is a data:image/... string small
    // enough for localStorage. Anything else (old backups, garbage) is dropped.
    ...(esImagenFondoValida(bruto.imagenFondo) ? { imagenFondo: bruto.imagenFondo as string } : {}),
    pasajeros,
    egresos,
  }
}

/**
 * Normalizes untrusted data into a complete EstadoApp.
 * Rejects structurally broken payloads with a Spanish ErrorDeFormato message.
 */
export function sanear(bruto: unknown): EstadoApp {
  if (!esRegistro(bruto)) {
    throw new ErrorDeFormato('El archivo no contiene datos de Control de Excursiones.')
  }
  if (!Array.isArray(bruto.excursiones)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de excursiones.')
  }
  if (bruto.excursiones.length === 0) {
    throw new ErrorDeFormato('El archivo no contiene ninguna excursión.')
  }
  const excursiones: Excursion[] = []
  for (let i = 0; i < (bruto.excursiones as unknown[]).length; i += 1) {
    excursiones.push(sanearExcursion((bruto.excursiones as unknown[])[i], i))
  }
  const activaId = texto(bruto.activaId)
  const existeActiva = excursiones.some((e) => e.id === activaId)

  const rutasBrutas = bruto.rutas
  if (rutasBrutas !== undefined && !Array.isArray(rutasBrutas)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de rutas válida.')
  }
  const rutas: Ruta[] = []
  const listaRutas = Array.isArray(rutasBrutas) ? rutasBrutas : []
  for (let i = 0; i < listaRutas.length; i += 1) {
    rutas.push(sanearRuta(listaRutas[i], i))
  }

  const softwareBrutas = bruto.software
  if (softwareBrutas !== undefined && !Array.isArray(softwareBrutas)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de contratos de software válida.')
  }
  const software: Contrato[] = []
  const listaSoftware = Array.isArray(softwareBrutas) ? softwareBrutas : []
  for (let i = 0; i < listaSoftware.length; i += 1) {
    const c = sanearContrato(listaSoftware[i], `El contrato de software ${i + 1}`)
    if (c) software.push(c)
  }

  const marketingBrutas = bruto.marketing
  if (marketingBrutas !== undefined && !Array.isArray(marketingBrutas)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de contratos de marketing válida.')
  }
  const marketing: Contrato[] = []
  const listaMarketing = Array.isArray(marketingBrutas) ? marketingBrutas : []
  for (let i = 0; i < listaMarketing.length; i += 1) {
    const c = sanearContrato(listaMarketing[i], `El contrato de marketing ${i + 1}`)
    if (c) marketing.push(c)
  }

  const reventasBrutas = bruto.reventas
  if (reventasBrutas !== undefined && !Array.isArray(reventasBrutas)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de reventas válida.')
  }
  const reventas: Reventa[] = []
  const listaReventas = Array.isArray(reventasBrutas) ? reventasBrutas : []
  for (let i = 0; i < listaReventas.length; i += 1) {
    const r = sanearReventa(listaReventas[i], `La reventa ${i + 1}`)
    if (r) reventas.push(r)
  }

  const gastosDiariosBrutas = bruto.gastosDiarios
  if (gastosDiariosBrutas !== undefined && !Array.isArray(gastosDiariosBrutas)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de gastos diarios válida.')
  }
  const gastosDiarios: GastoDiario[] = []
  const listaGastos = Array.isArray(gastosDiariosBrutas) ? gastosDiariosBrutas : []
  for (let i = 0; i < listaGastos.length; i += 1) {
    const g = sanearGastoDiario(listaGastos[i], `El gasto diario ${i + 1}`)
    if (g) gastosDiarios.push(g)
  }

  const abonosFuturosBrutos = bruto.abonosFuturos
  if (abonosFuturosBrutos !== undefined && !Array.isArray(abonosFuturosBrutos)) {
    throw new ErrorDeFormato('El archivo no contiene una lista de abonos a favor válida.')
  }
  const abonosFuturos: AbonoFuturo[] = []
  const listaAbonosFuturos = Array.isArray(abonosFuturosBrutos) ? abonosFuturosBrutos : []
  for (let i = 0; i < listaAbonosFuturos.length; i += 1) {
    const a = sanearAbonoFuturo(listaAbonosFuturos[i], `El abono a favor ${i + 1}`)
    if (a) abonosFuturos.push(a)
  }

  return {
    excursiones,
    activaId: existeActiva ? activaId : excursiones[0].id,
    rutas,
    software,
    marketing,
    reventas,
    gastosDiarios,
    abonosFuturos,
  }
}

export function estadoInicial(): EstadoApp {
  const excursion: Excursion = {
    id: nuevoId(),
    nombre: 'Los Dínamos',
    precioPorPersona: 675,
    anticipoRequerido: 350,
    costoTransporte: 3000,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [],
    egresos: [],
  }
  return {
    excursiones: [excursion],
    activaId: excursion.id,
    rutas: [],
    software: [],
    marketing: [],
    reventas: [],
    gastosDiarios: [],
    abonosFuturos: [],
  }
}

export function cargar(): EstadoApp | null {
  try {
    const crudo = window.localStorage.getItem(STORAGE_KEY)
    if (!crudo) {
      return null
    }
    return sanear(JSON.parse(crudo))
  } catch {
    return null
  }
}

export function guardar(estado: EstadoApp): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(estado))
  } catch {
    return
  }
}