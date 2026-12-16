import { hoyISO, redondear2 } from './metrics'
import type { Abono, Contrato, EstadoApp, Reventa } from './types'

export interface Rango {
  inicio: string
  fin: string
}

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

function partesFecha(iso: string): { anio: number; mes: number; dia: number } | null {
  const coincidencia = PATRON_FECHA.exec(iso)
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

function fechaValida(iso: string): boolean {
  return PATRON_FECHA.test(iso)
}

function sumarAbonos(abonos: Abono[] | undefined | null): number {
  let suma = 0
  const lista = Array.isArray(abonos) ? abonos : []
  for (const a of lista) {
    const m = Number(a?.monto)
    if (Number.isFinite(m)) {
      suma += m
    }
  }
  return redondear2(suma)
}

function sumarMontos(lista: number[]): number {
  let suma = 0
  for (const n of lista) {
    const v = Number(n)
    if (Number.isFinite(v)) {
      suma += v
    }
  }
  return redondear2(suma)
}

/** The current "15th to 15th" period containing `hoy`. Half-open: [inicio, fin). */
export function rangoQuincena(hoy?: string): Rango {
  const base = hoy && hoy.trim() !== '' && fechaValida(hoy) ? hoy : hoyISO()
  const p = partesFecha(base)
  if (!p) {
    return { inicio: base, fin: base }
  }
  const { anio, mes, dia } = p
  if (dia >= 15) {
    // inicio = 15th of this month, fin = 15th of next month
    const inicioAnio = anio
    const inicioMes = mes
    const finParts = desplazarMes(inicioAnio, inicioMes, 1)
    return {
      inicio: clave(inicioAnio, inicioMes, 15),
      fin: clave(finParts.anio, finParts.mes, 15),
    }
  } else {
    // inicio = 15th of previous month, fin = 15th of this month
    const inicioParts = desplazarMes(anio, mes, -1)
    return {
      inicio: clave(inicioParts.anio, inicioParts.mes, 15),
      fin: clave(anio, mes, 15),
    }
  }
}

function desplazarMes(anio: number, mes: number, delta: number): { anio: number; mes: number } {
  const cero = anio * 12 + (mes - 1) + delta
  const na = Math.floor(cero / 12)
  const nm = ((cero % 12) + 12) % 12 + 1
  return { anio: na, mes: nm }
}

function clave(anio: number, mes: number, dia: number): string {
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

/** True when `fecha` is a valid ISO date inside the half-open range. */
export function enRango(fecha: string, rango: Rango): boolean {
  if (!fecha || !fechaValida(fecha)) {
    return false
  }
  if (!rango || !rango.inicio || !rango.fin) {
    return false
  }
  return fecha >= rango.inicio && fecha < rango.fin
}

export interface TotalContrato {
  total: number
  pagado: number
  pendiente: number
  pagosHechos: number
  pagosPactados: number
}

export function totalDeContrato(c: Contrato): TotalContrato {
  const total = Number.isFinite(c?.total) ? redondear2(c.total) : 0
  const pagado = sumarAbonos(c?.pagos)
  const pagosPactados = Math.max(0, Math.floor(Number(c?.numeroPagos) || 0))
  const pagosHechos = Array.isArray(c?.pagos) ? c.pagos.length : 0
  const pendiente = redondear2(Math.max(0, total - pagado))
  return { total, pagado, pendiente, pagosHechos, pagosPactados }
}

/** venta - inversion. Never clamped: a loss must show as a negative number. */
export function gananciaDeReventa(r: Reventa): number {
  const venta = Number.isFinite(r?.venta) ? r.venta : 0
  const inv = Number.isFinite(r?.inversion) ? r.inversion : 0
  return redondear2(venta - inv)
}

export type ClaveSeccion = 'excursiones' | 'software' | 'marketing' | 'reventa'

export interface FilaPanel {
  clave: ClaveSeccion
  nombre: string
  ingresos: number
  gastos: number
  neto: number
}

export interface Panel {
  filas: FilaPanel[]
  totalIngresos: number
  totalGastosSecciones: number
  /** Sum of every row's `neto`. */
  totalGanancias: number
  gastosDiarios: number
  /** totalGanancias - gastosDiarios. */
  gananciaNeta: number
}

/** `rango` null = all time; a Rango = only movements dated inside it. */
export function calcularPanel(estado: EstadoApp, rango: Rango | null): Panel {
  const filas: FilaPanel[] = [
    { clave: 'excursiones', nombre: 'Excursiones', ingresos: 0, gastos: 0, neto: 0 },
    { clave: 'software', nombre: 'Software', ingresos: 0, gastos: 0, neto: 0 },
    { clave: 'marketing', nombre: 'Marketing', ingresos: 0, gastos: 0, neto: 0 },
    { clave: 'reventa', nombre: 'Reventa', ingresos: 0, gastos: 0, neto: 0 },
  ]

  // excursiones
  const excursiones = Array.isArray(estado?.excursiones) ? estado.excursiones : []
  for (const e of excursiones) {
    const pasajeros = Array.isArray(e?.pasajeros) ? e.pasajeros : []
    for (const p of pasajeros) {
      const abonos = Array.isArray(p?.abonos) ? p.abonos : []
      for (const a of abonos) {
        const m = Number(a?.monto)
        if (!Number.isFinite(m)) continue
        const f = a?.fecha
        if (rango === null || (f && enRango(f, rango))) {
          filas[0].ingresos = redondear2(filas[0].ingresos + m)
        }
      }
    }
    const egresos = Array.isArray(e?.egresos) ? e.egresos : []
    for (const g of egresos) {
      const m = Number(g?.monto)
      if (!Number.isFinite(m)) continue
      const f = g?.fecha
      if (rango === null || (f && enRango(f, rango))) {
        filas[0].gastos = redondear2(filas[0].gastos + m)
      }
    }
  }
  filas[0].neto = redondear2(filas[0].ingresos - filas[0].gastos)

  // software
  const software = Array.isArray(estado?.software) ? estado.software : []
  for (const c of software) {
    const pagos = Array.isArray(c?.pagos) ? c.pagos : []
    for (const a of pagos) {
      const m = Number(a?.monto)
      if (!Number.isFinite(m)) continue
      const f = a?.fecha
      if (rango === null || (f && enRango(f, rango))) {
        filas[1].ingresos = redondear2(filas[1].ingresos + m)
      }
    }
  }
  filas[1].neto = redondear2(filas[1].ingresos - filas[1].gastos)

  // marketing
  const marketing = Array.isArray(estado?.marketing) ? estado.marketing : []
  for (const c of marketing) {
    const pagos = Array.isArray(c?.pagos) ? c.pagos : []
    for (const a of pagos) {
      const m = Number(a?.monto)
      if (!Number.isFinite(m)) continue
      const f = a?.fecha
      if (rango === null || (f && enRango(f, rango))) {
        filas[2].ingresos = redondear2(filas[2].ingresos + m)
      }
    }
  }
  filas[2].neto = redondear2(filas[2].ingresos - filas[2].gastos)

  // reventa
  const reventas = Array.isArray(estado?.reventas) ? estado.reventas : []
  for (const r of reventas) {
    const v = Number(r?.venta)
    const inv = Number(r?.inversion)
    const f = r?.fecha
    const inRange = rango === null || (f && enRango(f, rango))
    if (inRange) {
      if (Number.isFinite(v)) {
        filas[3].ingresos = redondear2(filas[3].ingresos + v)
      }
      if (Number.isFinite(inv)) {
        filas[3].gastos = redondear2(filas[3].gastos + inv)
      }
    }
  }
  filas[3].neto = redondear2(filas[3].ingresos - filas[3].gastos)

  const totalIngresos = sumarMontos(filas.map((f) => f.ingresos))
  const totalGastosSecciones = sumarMontos(filas.map((f) => f.gastos))
  const totalGanancias = sumarMontos(filas.map((f) => f.neto))

  // gastos diarios
  let gastosDiarios = 0
  const gastos = Array.isArray(estado?.gastosDiarios) ? estado.gastosDiarios : []
  for (const g of gastos) {
    const m = Number(g?.monto)
    if (!Number.isFinite(m)) continue
    const f = g?.fecha
    if (rango === null || (f && enRango(f, rango))) {
      gastosDiarios = redondear2(gastosDiarios + m)
    }
  }

  const gananciaNeta = redondear2(totalGanancias - gastosDiarios)

  return {
    filas,
    totalIngresos,
    totalGastosSecciones,
    totalGanancias,
    gastosDiarios,
    gananciaNeta,
  }
}

/** `contratos` = estado.software or estado.marketing. */
export function totalesDeContratos(contratos: Contrato[]): { total: number; pagado: number; pendiente: number } {
  let total = 0
  let pagado = 0
  let pendiente = 0
  const lista = Array.isArray(contratos) ? contratos : []
  for (const c of lista) {
    const t = totalDeContrato(c)
    total = redondear2(total + t.total)
    pagado = redondear2(pagado + t.pagado)
    pendiente = redondear2(pendiente + t.pendiente)
  }
  return { total, pagado, pendiente }
}

export interface FilaCliente {
  cliente: string
  inversion: number
  venta: number
  ganancia: number
  operaciones: number
}

/** Reventa grouped per client, for the "ganancia por cada cliente" table. */
export function gananciaPorCliente(reventas: Reventa[], rango: Rango | null): FilaCliente[] {
  const mapa = new Map<string, { cliente: string; inversion: number; venta: number; ganancia: number; operaciones: number }>()
  const lista = Array.isArray(reventas) ? reventas : []
  for (const r of lista) {
    const f = r?.fecha
    const inRange = rango === null || (f && enRango(f, rango))
    if (!inRange) continue
    const cli = (r?.cliente || '').trim()
    if (cli === '') continue
    let e = mapa.get(cli)
    if (!e) {
      e = { cliente: cli, inversion: 0, venta: 0, ganancia: 0, operaciones: 0 }
      mapa.set(cli, e)
    }
    const v = Number(r?.venta)
    const inv = Number(r?.inversion)
    if (Number.isFinite(v)) {
      e.venta = redondear2(e.venta + v)
    }
    if (Number.isFinite(inv)) {
      e.inversion = redondear2(e.inversion + inv)
    }
    e.operaciones += 1
    e.ganancia = redondear2(e.venta - e.inversion)
  }
  const res: FilaCliente[] = Array.from(mapa.values()).map((e) => ({
    cliente: e.cliente,
    inversion: e.inversion,
    venta: e.venta,
    ganancia: e.ganancia,
    operaciones: e.operaciones,
  }))
  res.sort((a, b) => (b.ganancia < a.ganancia ? -1 : b.ganancia > a.ganancia ? 1 : 0))
  return res
}