import { useState } from 'react'
import { ocupacionDe, redondear2 } from '../domain/metrics'
import type { Excursion } from '../domain/types'

type CampoMonto = 'precioPorPersona' | 'anticipoRequerido' | 'costoTransporte' | 'otrosGastos'

interface Props {
  excursion: Excursion
  onCambiar(parte: Partial<Excursion>): void
}

const CAMPOS: { campo: CampoMonto; etiqueta: string; ayuda: string }[] = [
  {
    campo: 'precioPorPersona',
    etiqueta: 'Precio por persona',
    ayuda: 'Precio de lista que paga cada pasajero.',
  },
  {
    campo: 'anticipoRequerido',
    etiqueta: 'Anticipo requerido',
    ayuda: 'Monto sugerido para apartar el lugar. Es el valor por defecto al registrar un abono.',
  },
  {
    campo: 'costoTransporte',
    etiqueta: 'Costo estimado de la van',
    ayuda: 'Cuánto va a costar el transporte en total. Lo que ya pagó va en Gastos reales.',
  },
  {
    campo: 'otrosGastos',
    etiqueta: 'Otros gastos estimados',
    ayuda: 'Presupuesto de casetas, entradas y guías. Lo que realmente gastó va en Gastos reales.',
  },
]

function aMonto(texto: string): number {
  const limpio = texto.replace(/[^0-9.-]/g, '')
  if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
    return 0
  }
  const valor = Number(limpio)
  if (!Number.isFinite(valor)) {
    return 0
  }
  return redondear2(Math.max(0, valor))
}

/** Same text-then-parse style as money, but a seat count is an integer >= 0. */
function aCapacidad(texto: string): number {
  const limpio = texto.replace(/[^0-9.-]/g, '')
  if (limpio === '' || limpio === '-' || limpio === '.' || limpio === '-.') {
    return 0
  }
  const valor = Number(limpio)
  if (!Number.isFinite(valor)) {
    return 0
  }
  return Math.max(0, Math.floor(valor))
}

const CAPACIDADES_RAPIDAS = [8, 14, 20]

function aBorrador(excursion: Excursion): Record<CampoMonto, string> {
  return {
    precioPorPersona: String(excursion.precioPorPersona),
    anticipoRequerido: String(excursion.anticipoRequerido),
    costoTransporte: String(excursion.costoTransporte),
    otrosGastos: String(excursion.otrosGastos),
  }
}

export default function ParametrosPanel({ excursion, onCambiar }: Props) {
  const [borrador, setBorrador] = useState<Record<CampoMonto, string>>(() => aBorrador(excursion))
  const [borradorCapacidad, setBorradorCapacidad] = useState(() => String(excursion.capacidadTransporte))
  const ocupacion = ocupacionDe(excursion)

  function escribir(campo: CampoMonto, texto: string) {
    setBorrador((actual) => ({ ...actual, [campo]: texto }))
    onCambiar({ [campo]: aMonto(texto) })
  }

  function escribirCapacidad(texto: string) {
    setBorradorCapacidad(texto)
    onCambiar({ capacidadTransporte: aCapacidad(texto) })
  }

  function elegirCapacidad(valor: number) {
    setBorradorCapacidad(String(valor))
    onCambiar({ capacidadTransporte: valor })
  }

  return (
    <section className="panel" aria-labelledby="titulo-parametros">
      <h2 className="panel__titulo" id="titulo-parametros">
        Parámetros de la excursión
      </h2>
      <div className="parametros">
        <div className="campo campo--ancho">
          <label className="campo__etiqueta" htmlFor="campo-nombre">
            Nombre de la excursión
          </label>
          <input
            id="campo-nombre"
            className="campo__control"
            value={excursion.nombre}
            placeholder="Los Dínamos"
            onChange={(ev) => onCambiar({ nombre: ev.target.value })}
          />
        </div>
        {CAMPOS.map(({ campo, etiqueta, ayuda }) => (
          <div className="campo" key={campo}>
            <label className="campo__etiqueta" htmlFor={`campo-${campo}`}>
              {etiqueta}
            </label>
            <input
              id={`campo-${campo}`}
              className="campo__control campo__control--monto"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={borrador[campo]}
              onChange={(ev) => escribir(campo, ev.target.value)}
              onBlur={() => setBorrador((actual) => ({ ...actual, [campo]: String(excursion[campo]) }))}
            />
            <p className="campo__ayuda">{ayuda}</p>
          </div>
        ))}
        <div className="campo campo--ancho">
          <label className="campo__etiqueta" htmlFor="campo-capacidad">
            Capacidad del transporte
          </label>
          <input
            id="campo-capacidad"
            className="campo__control campo__control--monto"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={borradorCapacidad}
            onChange={(ev) => escribirCapacidad(ev.target.value)}
            onBlur={() => setBorradorCapacidad(String(excursion.capacidadTransporte))}
          />
          <div className="capacidad-rapida">
            {CAPACIDADES_RAPIDAS.map((valor) => (
              <button key={valor} type="button" className="boton boton--mini" onClick={() => elegirCapacidad(valor)}>
                {valor} pasajeros
              </button>
            ))}
          </div>
          <p className="campo__ayuda">
            Lugares disponibles en la van o camión. Se usa para calcular los lugares libres en la lista del staff.
          </p>
          {ocupacion.configurada ? (
            <p className="campo__ayuda">
              Ocupados: {ocupacion.ocupados} de {ocupacion.capacidad} · Disponibles: {ocupacion.disponibles}
            </p>
          ) : (
            <p className="campo__ayuda">Sin capacidad configurada.</p>
          )}
        </div>
      </div>
    </section>
  )
}
