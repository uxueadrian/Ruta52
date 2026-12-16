import { useMemo, useState } from 'react'
import { calcularResumen } from '../domain/metrics'
import { plural } from '../domain/formato'
import type { Excursion } from '../domain/types'

interface Props {
  excursiones: Excursion[]
  activaId: string
  hoy: string
  onSeleccionar(id: string): void
  onNueva(): void
  onDuplicar(id: string): void
  onRenombrar(id: string, nombre: string): void
  onEliminar(id: string): void
}

export default function ExcursionTabs({
  excursiones,
  activaId,
  hoy,
  onSeleccionar,
  onNueva,
  onDuplicar,
  onRenombrar,
  onEliminar,
}: Props) {
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [nombreBorrador, setNombreBorrador] = useState('')
  const [porEliminarId, setPorEliminarId] = useState<string | null>(null)

  const conteos = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const e of excursiones) {
      mapa.set(e.id, calcularResumen(e, hoy).totalPasajeros)
    }
    return mapa
  }, [excursiones, hoy])

  const porEliminar = excursiones.find((e) => e.id === porEliminarId)
  const conteoPorEliminar = porEliminar ? conteos.get(porEliminar.id) ?? 0 : 0

  function iniciarRenombrado(e: Excursion) {
    setEditandoId(e.id)
    setNombreBorrador(e.nombre)
    setPorEliminarId(null)
  }

  function confirmarRenombrado(id: string) {
    onRenombrar(id, nombreBorrador)
    setEditandoId(null)
  }

  return (
    <section className="pestanas" aria-label="Excursiones">
      <ul className="pestanas__lista">
        {excursiones.map((e) => {
          const esActiva = e.id === activaId
          const conteo = conteos.get(e.id) ?? 0
          const enEdicion = editandoId === e.id
          return (
            <li key={e.id} className={`pestanas__item${esActiva ? ' pestanas__item--activa' : ''}`}>
              {esActiva && enEdicion ? (
                <div className="pestanas__edicion">
                  <label className="solo-lectores" htmlFor="editar-nombre-excursion">
                    Nuevo nombre de la excursión
                  </label>
                  <input
                    id="editar-nombre-excursion"
                    className="campo__control"
                    value={nombreBorrador}
                    autoFocus
                    onChange={(ev) => setNombreBorrador(ev.target.value)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') {
                        confirmarRenombrado(e.id)
                      }
                      if (ev.key === 'Escape') {
                        setEditandoId(null)
                      }
                    }}
                  />
                  <button type="button" className="boton boton--primario" onClick={() => confirmarRenombrado(e.id)}>
                    Guardar
                  </button>
                  <button type="button" className="boton" onClick={() => setEditandoId(null)}>
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="pestana"
                  aria-current={esActiva ? 'true' : undefined}
                  onClick={() => onSeleccionar(e.id)}
                >
                  <span className="pestana__nombre">{e.nombre || 'Excursión sin nombre'}</span>
                  <span className="pestana__conteo">
                    {conteo} {plural(conteo, 'pasajero', 'pasajeros')}
                  </span>
                </button>
              )}
              {esActiva && !enEdicion ? (
                <div className="pestanas__acciones">
                  <button type="button" className="boton boton--mini" onClick={() => iniciarRenombrado(e)}>
                    Renombrar
                  </button>
                  <button type="button" className="boton boton--mini" onClick={() => onDuplicar(e.id)}>
                    Duplicar
                  </button>
                  <button type="button" className="boton boton--mini boton--peligro" onClick={() => setPorEliminarId(e.id)}>
                    Eliminar
                  </button>
                </div>
              ) : null}
            </li>
          )
        })}
        <li className="pestanas__item">
          <button type="button" className="boton boton--agregar" onClick={onNueva}>
            + Nueva
          </button>
        </li>
      </ul>

      {porEliminar ? (
        <div className="confirmacion" role="alert" aria-label="Confirmar eliminación de excursión">
          <p className="confirmacion__texto">
            ¿Eliminar la excursión &laquo;{porEliminar.nombre || 'Excursión sin nombre'}&raquo;? Se borrarán{' '}
            {conteoPorEliminar} {plural(conteoPorEliminar, 'pasajero', 'pasajeros')} y{' '}
            {plural(
              porEliminar.pasajeros.reduce((total, p) => total + p.abonos.length, 0),
              'abono',
              'abonos',
            )}{' '}
            registrados. Esta acción no se puede deshacer.
          </p>
          <div className="confirmacion__acciones">
            <button
              type="button"
              className="boton boton--peligro"
              onClick={() => {
                onEliminar(porEliminar.id)
                setPorEliminarId(null)
              }}
            >
              Sí, eliminar
            </button>
            <button type="button" className="boton" onClick={() => setPorEliminarId(null)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
