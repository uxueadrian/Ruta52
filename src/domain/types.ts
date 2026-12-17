export interface Abono {
  id: string
  monto: number
  fecha: string
}

export interface Pasajero {
  id: string
  nombre: string
  telefono: string
  lugarAbordaje: string
  /**
   * Agreed total for this passenger. Null means "use the excursion's
   * precioPorPersona". Lets the owner charge some passengers less.
   */
  montoTotal: number | null
  /**
   * Agreed anticipo for this passenger. Null means "use the excursion's
   * anticipoRequerido". Lets the owner accept a smaller advance than the
   * stipulated one; 0 means this passenger has no anticipo at all.
   */
  anticipoPersonal: number | null
  /**
   * Estimated date (ISO YYYY-MM-DD) when this passenger would give their
   * anticipo. Pure planning data for the owner: nothing else reads it.
   * Omitted or empty means "not set yet".
   */
  fechaAnticipoEstimada?: string
  abonos: Abono[]
}

export type CategoriaEgreso = 'transporte' | 'otros'

export interface Egreso {
  id: string
  concepto: string
  categoria: CategoriaEgreso
  monto: number
  fecha: string
}

export interface Excursion {
  id: string
  nombre: string
  precioPorPersona: number
  anticipoRequerido: number
  costoTransporte: number
  otrosGastos: number
  /** How many passengers fit in the transport. 0 means "not configured yet". */
  capacidadTransporte: number
  /**
   * Optional card background photo as a JPEG data URL (scaled down on upload).
   * Omitted when the excursion has no photo.
   */
  imagenFondo?: string
  pasajeros: Pasajero[]
  egresos: Egreso[]
}

export type EstadoRuta = 'planificada' | 'confirmada' | 'completada' | 'cancelada'

export interface Ruta {
  id: string
  nombre: string
  fecha: string
  /** Empty string means a single-day route. Otherwise the last day it covers. */
  fechaFin: string
  estado: EstadoRuta
  notas: string
}

export const TIPOS_SOFTWARE = ['landing page', 'crm', 'agendas', 'automatizacion', 'otros'] as const
export type TipoSoftware = (typeof TIPOS_SOFTWARE)[number]

/** A sale in the software agency (Thalex Systems) or the marketing agency. */
export interface Contrato {
  id: string
  cliente: string
  /** For software: one of TIPOS_SOFTWARE. For marketing: free text. */
  servicio: string
  /** Agreed total price of the deal. */
  total: number
  /** How many payments the deal was split into. */
  numeroPagos: number
  fecha: string
  /** Money actually received so far. */
  pagos: Abono[]
}

/** A resale: bought something, sold it to someone at a markup. */
export interface Reventa {
  id: string
  cliente: string
  /** What was bought/sold. */
  concepto: string
  /** What the owner paid for it. */
  inversion: number
  /** What the buyer paid the owner (sale price). */
  venta: number
  fecha: string
}

/** A personal/everyday expense the owner types in by hand. */
export interface GastoDiario {
  id: string
  concepto: string
  monto: number
  fecha: string
}

/**
 * Money a passenger already gave for an excursion they can no longer attend.
 * It is kept as a credit toward a future trip (no refunds). The amount is what
 * they had actually paid, NOT what they still owed, and it leaves the origin
 * excursion's books when the credit is created.
 */
export interface AbonoFuturo {
  id: string
  nombre: string
  telefono: string
  /** Total already received from this person, to be applied to a future trip. */
  monto: number
  /** Date the credit was recorded (the reschedule day). */
  fecha: string
  /** Excursion the credit came from, so the owner knows why it exists. */
  excursionOrigenId: string
  excursionOrigenNombre: string
}

export interface EstadoApp {
  excursiones: Excursion[]
  activaId: string
  rutas: Ruta[]
  software: Contrato[]
  marketing: Contrato[]
  reventas: Reventa[]
  gastosDiarios: GastoDiario[]
  /** Credits for passengers who paid but will travel on a future excursion. */
  abonosFuturos: AbonoFuturo[]
}