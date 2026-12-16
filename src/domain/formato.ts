const MONEDA = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})

const CANTIDAD = new Intl.NumberFormat('es-MX', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

export function dinero(n: number): string {
  return MONEDA.format(Number.isFinite(n) ? n : 0)
}

export function cantidad(n: number): string {
  return CANTIDAD.format(Number.isFinite(n) ? n : 0)
}

export function plural(n: number, singular: string, pluralForma: string): string {
  return n === 1 ? singular : pluralForma
}

export function fechaCorta(fecha: string): string {
  const coincidencia = PATRON_FECHA.exec(fecha)
  if (!coincidencia) {
    return fecha
  }
  return `${coincidencia[3]}/${coincidencia[2]}/${coincidencia[1]}`
}

/**
 * Parses what a person actually types into a number. `type="number"` is not
 * used for money anywhere in this app because it produces locale commas and
 * exponent garbage; this keeps the field as plain text with a decimal keypad.
 */
export function aMonto(texto: string): number {
  const limpio = texto.replace(/[^0-9.-]/g, '')
  if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
    return 0
  }
  const valor = Number(limpio)
  if (!Number.isFinite(valor)) {
    return 0
  }
  return Math.max(0, valor)
}

/**
 * File-name-safe form of a title: lowercase, without accents, with runs of
 * non-alphanumerics collapsed into single dashes. Used so each excursion's
 * export file is identifiable at a glance.
 */
export function slug(texto: string): string {
  const limpio = texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return limpio === '' ? 'excursion' : limpio
}

/**
 * Human-friendly download name. Unlike `slug`, it keeps the original title
 * (accents, capitals and spaces) and only replaces characters a filesystem
 * rejects, so the owner can tell files apart by reading the name.
 */
export function nombreArchivo(texto: string): string {
  const limpio = texto
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
  return limpio === '' ? 'excursion' : limpio
}
