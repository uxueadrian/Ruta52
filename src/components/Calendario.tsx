import { useState } from 'react'
import {
  cubreFecha,
  cuadrilla,
  desplazarMes,
  diasDeRuta,
  esRutaMultidia,
  etiquetaMes,
  etiquetaRango,
  fechaCortaLarga,
  normalizarRango,
  partes,
  DIAS_SEMANA,
} from '../domain/fechas'
import { plural } from '../domain/formato'
import type { EstadoRuta, Ruta } from '../domain/types'

interface Props {
  rutas: Ruta[]
  hoy: string
  onAgregar(nombre: string, fecha: string, fechaFin: string, estado: EstadoRuta, notas: string): void
  onActualizar(id: string, parte: Partial<Ruta>): void
  onQuitar(id: string): void
  onConvertir(ruta: Ruta): void
}

const ESTADOS: { valor: EstadoRuta; etiqueta: string }[] = [
  { valor: 'planificada', etiqueta: 'Planificada' },
  { valor: 'confirmada', etiqueta: 'Confirmada' },
  { valor: 'completada', etiqueta: 'Realizada' },
  { valor: 'cancelada', etiqueta: 'Cancelada' },
]

const ORDEN_ESTADO: Record<EstadoRuta, number> = {
  planificada: 0,
  confirmada: 1,
  completada: 2,
  cancelada: 3,
}

export default function Calendario({ rutas, hoy, onAgregar, onActualizar, onQuitar, onConvertir }: Props) {
  const inicial = partes(hoy)
  const [anio, setAnio] = useState(inicial.anio)
  const [mes, setMes] = useState(inicial.mes)
  const [diaSel, setDiaSel] = useState<string | null>(hoy)
  const [nombre, setNombre] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [estado, setEstado] = useState<EstadoRuta>('planificada')
  const [notas, setNotas] = useState('')

  function mover(delta: number): void {
    const destino = desplazarMes(anio, mes, delta)
    setAnio(destino.anio)
    setMes(destino.mes)
  }

  function elegirDia(fecha: string): void {
    setDiaSel(fecha)
    setNombre('')
    setFechaFin('')
    setEstado('planificada')
    setNotas('')
  }

  function agregar(): void {
    const fecha = diaSel ?? hoy
    onAgregar(
      nombre.trim() === '' ? 'Ruta sin nombre' : nombre.trim(),
      fecha,
      normalizarRango(fecha, fechaFin),
      estado,
      notas.trim(),
    )
    setNombre('')
    setFechaFin('')
    setNotas('')
    setEstado('planificada')
  }

  const celdas = cuadrilla(anio, mes, hoy)
  // A multi-day route shows up on every day it covers, including days that fall
  // in the next or previous month, so the grid lookup is a range test.
  const delDia = (fecha: string) => rutas.filter((ruta) => cubreFecha(ruta, fecha))

  const proximas = [...rutas]
    .filter((r) => r.estado !== 'cancelada')
    .sort((a, b) => (a.fecha === b.fecha ? ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] : a.fecha < b.fecha ? -1 : 1))

  return (
    <div className="calendario">
      <section className="panel" aria-labelledby="titulo-calendario">
        <h2 className="panel__titulo" id="titulo-calendario">
          Calendario de rutas
        </h2>
        <p className="panel__ayuda">
          Anote aquí las excursiones que se van a hacer para no repetir fechas ni perder el orden. Cuando una ruta se
          vaya a realizar, conviértala en excursión y capture los números ahí.
        </p>

        <div className="calendario__barra">
          <button type="button" className="boton boton--mini" onClick={() => mover(-1)} aria-label="Mes anterior">
            &larr;
          </button>
          <h3 className="calendario__mes">{etiquetaMes(anio, mes)}</h3>
          <button type="button" className="boton boton--mini" onClick={() => mover(1)} aria-label="Mes siguiente">
            &rarr;
          </button>
          <button
            type="button"
            className="boton boton--mini"
            onClick={() => {
              setAnio(inicial.anio)
              setMes(inicial.mes)
              setDiaSel(hoy)
            }}
          >
            Hoy
          </button>
        </div>

        <div className="calendario__dias-semana" role="presentation">
          {DIAS_SEMANA.map((dia) => (
            <span key={dia}>{dia}</span>
          ))}
        </div>

        <div className="calendario__rejilla" role="grid" aria-label={`Rutas de ${etiquetaMes(anio, mes)}`}>
          {celdas.map((celda) => {
            const delCelda = delDia(celda.fecha)
            const clases = ['calendario__celda']
            if (!celda.delMes) clases.push('calendario__celda--fuera')
            if (celda.esHoy) clases.push('calendario__celda--hoy')
            if (celda.fecha === diaSel) clases.push('calendario__celda--elegida')
            if (delCelda.some((ruta) => ruta.fecha !== celda.fecha)) clases.push('calendario__celda--continua')
            return (
              <button
                type="button"
                key={celda.fecha}
                className={clases.join(' ')}
                onClick={() => elegirDia(celda.fecha)}
                aria-label={`${fechaCortaLarga(celda.fecha)}, ${delCelda.length} ${plural(delCelda.length, 'ruta', 'rutas')}`}
              >
                <span className="calendario__numero">{celda.dia}</span>
                {delCelda.length > 0 ? (
                  <span className="calendario__rutas">
                    {delCelda.slice(0, 2).map((ruta) => {
                      const continua = ruta.fecha !== celda.fecha
                      return (
                        <span
                          className={`punto punto--${ruta.estado}${continua ? ' punto--continua' : ''}`}
                          key={ruta.id}
                          title={etiquetaRango(ruta)}
                        >
                          {continua ? `\u21b3 ${ruta.nombre}` : ruta.nombre}
                        </span>
                      )
                    })}
                    {delCelda.length > 2 ? <span className="punto punto--mas">+{delCelda.length - 2}</span> : null}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </section>

      <section className="panel" aria-labelledby="titulo-dia">
        <h2 className="panel__titulo" id="titulo-dia">
          {diaSel ? fechaCortaLarga(diaSel) : 'Elija un día'}
        </h2>

        {diaSel ? (
          <>
            {delDia(diaSel).length === 0 ? (
              <p className="vacio">Sin rutas en este día.</p>
            ) : (
              <ul className="rutas__dia">
                {delDia(diaSel).map((ruta) => (
                  <li className="rutas__item" key={ruta.id}>
                    <input
                      className="campo__control rutas__nombre"
                      value={ruta.nombre}
                      aria-label="Nombre de la ruta"
                      onChange={(ev) => onActualizar(ruta.id, { nombre: ev.target.value })}
                    />
                    <input
                      className="campo__control"
                      type="date"
                      value={ruta.fecha}
                      aria-label="Fecha de inicio"
                      onChange={(ev) => {
                        const inicio = ev.target.value === '' ? ruta.fecha : ev.target.value
                        onActualizar(ruta.id, { fecha: inicio, fechaFin: normalizarRango(inicio, ruta.fechaFin) })
                      }}
                    />
                    <input
                      className="campo__control"
                      type="date"
                      value={ruta.fechaFin}
                      min={ruta.fecha}
                      aria-label="Fecha de fin, vacía si dura un solo día"
                      placeholder="Un día"
                      onChange={(ev) => onActualizar(ruta.id, { fechaFin: normalizarRango(ruta.fecha, ev.target.value) })}
                    />
                    <select
                      className="campo__control rutas__estado"
                      value={ruta.estado}
                      aria-label="Estado de la ruta"
                      onChange={(ev) => onActualizar(ruta.id, { estado: ev.target.value as EstadoRuta })}
                    >
                      {ESTADOS.map((opcion) => (
                        <option key={opcion.valor} value={opcion.valor}>
                          {opcion.etiqueta}
                        </option>
                      ))}
                    </select>
                    <input
                      className="campo__control rutas__notas"
                      value={ruta.notas}
                      placeholder="Notas"
                      aria-label="Notas de la ruta"
                      onChange={(ev) => onActualizar(ruta.id, { notas: ev.target.value })}
                    />
                    <span className="rutas__duracion">
                      {esRutaMultidia(ruta) ? `${diasDeRuta(ruta)} días` : 'Un día'}
                    </span>
                    <button
                      type="button"
                      className="boton boton--mini"
                      onClick={() => onConvertir(ruta)}
                      disabled={ruta.estado === 'completada'}
                    >
                      Convertir en excursión
                    </button>
                    <button type="button" className="boton boton--mini boton--peligro" onClick={() => onQuitar(ruta.id)}>
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form
              className="rutas__alta"
              onSubmit={(ev) => {
                ev.preventDefault()
                agregar()
              }}
            >
              <div className="campo campo--ancho">
                <label className="campo__etiqueta" htmlFor="ruta-nombre">
                  Nueva ruta para este día
                </label>
                <input
                  id="ruta-nombre"
                  className="campo__control"
                  value={nombre}
                  placeholder="Teotihuacán"
                  onChange={(ev) => setNombre(ev.target.value)}
                />
              </div>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="ruta-hasta">
                  Termina
                </label>
                <input
                  id="ruta-hasta"
                  className="campo__control"
                  type="date"
                  min={diaSel}
                  value={fechaFin}
                  placeholder="Un solo día"
                  onChange={(ev) => setFechaFin(normalizarRango(diaSel, ev.target.value))}
                />
              </div>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="ruta-estado">
                  Estado
                </label>
                <select
                  id="ruta-estado"
                  className="campo__control"
                  value={estado}
                  onChange={(ev) => setEstado(ev.target.value as EstadoRuta)}
                >
                  {ESTADOS.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo campo--ancho">
                <label className="campo__etiqueta" htmlFor="ruta-notas">
                  Notas
                </label>
                <input
                  id="ruta-notas"
                  className="campo__control"
                  value={notas}
                  placeholder="Salida 7am, 12 pasajeros"
                  onChange={(ev) => setNotas(ev.target.value)}
                />
              </div>
              <button type="submit" className="boton boton--primario">
                + Ruta
              </button>
            </form>
          </>
        ) : null}
      </section>

      <section className="panel" aria-labelledby="titulo-proximas">
        <h2 className="panel__titulo" id="titulo-proximas">
          Próximas rutas
        </h2>
        {proximas.length === 0 ? (
          <p className="vacio">No hay rutas planeadas todavía.</p>
        ) : (
          <ul className="rutas__lista">
            {proximas.map((ruta) => (
              <li className="rutas__fila" key={ruta.id}>
                <span className={`punto punto--${ruta.estado}`}>{ruta.nombre}</span>
                <span className="rutas__fecha">{etiquetaRango(ruta)}</span>
                <span className="rutas__estado-texto">{ESTADOS.find((e) => e.valor === ruta.estado)?.etiqueta}</span>
                {ruta.notas !== '' ? <span className="rutas__nota">{ruta.notas}</span> : <span />}
                <button type="button" className="boton boton--mini" onClick={() => elegirDia(ruta.fecha)}>
                  Ver
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
