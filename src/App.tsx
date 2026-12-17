import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import Calendario from './components/Calendario'
import EgresosPanel from './components/EgresosPanel'
import ExcursionTabs from './components/ExcursionTabs'
import ParametrosPanel from './components/ParametrosPanel'
import PasajerosTable from './components/PasajerosTable'
import ResumenFinanciero from './components/ResumenFinanciero'
import PanelPrincipal from './components/PanelPrincipal'
import ContratosPanel from './components/ContratosPanel'
import ReventaPanel from './components/ReventaPanel'
import GastosDiariosPanel from './components/GastosDiariosPanel'
import AbonosFavorPanel from './components/AbonosFavorPanel'
import PanelExcursiones from './components/PanelExcursiones'
import { hoyISO } from './domain/fechas'
import { descargaCsvAbonosFavor, descargasCsvExcursiones } from './domain/exportaciones'
import { dinero, plural, slug } from './domain/formato'
import { idCampoNombre, nuevoId } from './domain/id'
import { calcularResumen, coberturaVan, redondear2 } from './domain/metrics'
import { rangoQuincena, calcularPanel } from './domain/negocios'
import { conFilaLibre, conFilaLibreEnActiva, excursionActiva, excursionCopia, moverPasajeroAAbonoFuturo, pasajeroVacio, sinExcursion } from './domain/registro'
import { listaStaffTxt } from './domain/staff'
import { ErrorDeFormato, cargar, estadoInicial, guardar, sanear } from './domain/storage'
import { TIPOS_SOFTWARE } from './domain/types'
import type { Abono, CategoriaEgreso, EstadoApp, EstadoRuta, Excursion, Pasajero, Ruta, Contrato, Reventa, GastoDiario } from './domain/types'

type Aviso = { texto: string; tono: 'ok' | 'error' }
type Vista = 'panel' | 'excursiones' | 'calendario' | 'software' | 'marketing' | 'reventa' | 'gastos' | 'abonos'

const NOMBRE_SIN_NOMBRE = 'Excursión sin nombre'

function excursionNueva(indice: number): Excursion {
  return {
    id: nuevoId(),
    nombre: `Excursión ${indice}`,
    precioPorPersona: 0,
    anticipoRequerido: 0,
    costoTransporte: 0,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [pasajeroVacio()],
    egresos: [],
  }
}

function excursionDesdeRuta(ruta: Ruta): Excursion {
  return conFilaLibre({
    id: nuevoId(),
    nombre: ruta.nombre.trim() === '' ? NOMBRE_SIN_NOMBRE : ruta.nombre.trim(),
    precioPorPersona: 0,
    anticipoRequerido: 0,
    costoTransporte: 0,
    otrosGastos: 0,
    capacidadTransporte: 0,
    pasajeros: [pasajeroVacio()],
    egresos: [],
  })
}

function descargar(nombreArchivo: string, contenido: string, tipo: string): void {
  const blob = new Blob([contenido], { type: tipo })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}

function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorDeFormato) {
    return error.message
  }
  return 'No se pudo leer el archivo. Verifique que sea un respaldo JSON generado por esta aplicación.'
}

function App({ vistaInicial = 'panel' as Vista }: { vistaInicial?: Vista } = {}) {
  const [estado, setEstado] = useState<EstadoApp>(() => conFilaLibreEnActiva(cargar() ?? estadoInicial()))
  const [hoy, setHoy] = useState(hoyISO)
  const [vista, setVista] = useState<Vista>(vistaInicial)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const archivoRef = useRef<HTMLInputElement>(null)
  const guardadoEnMontaje = useRef(false)

  useEffect(() => {
    if (!guardadoEnMontaje.current) {
      guardadoEnMontaje.current = true
      return
    }
    guardar(estado)
  }, [estado])

  useEffect(() => {
    function alVolver() {
      setHoy((previo) => (previo === hoyISO() ? previo : hoyISO()))
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [])

  const activa = useMemo(() => excursionActiva(estado), [estado])
  const resumen = useMemo(() => calcularResumen(activa, hoy), [activa, hoy])
  const cobertura = useMemo(() => coberturaVan(activa, resumen), [activa, resumen])
  const rango = useMemo(() => rangoQuincena(hoy), [hoy])
  const panelTotal = useMemo(() => calcularPanel(estado, null), [estado])
  const panelPeriodo = useMemo(() => calcularPanel(estado, rango), [estado, rango])
  const gastoPeriodo = panelPeriodo.gastosDiarios

  function conExcursion(id: string, cambio: (e: Excursion) => Excursion): void {
    setEstado((actual) => ({
      ...actual,
      excursiones: actual.excursiones.map((e) => (e.id === id ? conFilaLibre(cambio(e)) : e)),
    }))
  }

  function actualizarActiva(parte: Partial<Excursion>): void {
    conExcursion(activa.id, (e) => ({ ...e, ...parte }))
  }

  function editarPasajero(
    id: string,
    parte: Partial<
      Pick<Pasajero, 'nombre' | 'telefono' | 'lugarAbordaje' | 'montoTotal' | 'anticipoPersonal' | 'fechaAnticipoEstimada'>
    >,
  ): void {
    conExcursion(activa.id, (e) => ({
      ...e,
      pasajeros: e.pasajeros.map((p) => (p.id === id ? { ...p, ...parte } : p)),
    }))
  }

  function eliminarPasajero(id: string): void {
    conExcursion(activa.id, (e) => ({ ...e, pasajeros: e.pasajeros.filter((p) => p.id !== id) }))
  }

  function agregarAbono(pasajeroId: string, monto: number, fecha: string): void {
    const abono: Abono = { id: nuevoId(), monto: redondear2(monto), fecha }
    conExcursion(activa.id, (e) => ({
      ...e,
      pasajeros: e.pasajeros.map((p) => (p.id === pasajeroId ? { ...p, abonos: [...p.abonos, abono] } : p)),
    }))
  }

  function quitarAbono(pasajeroId: string, abonoId: string): void {
    conExcursion(activa.id, (e) => ({
      ...e,
      pasajeros: e.pasajeros.map((p) => (p.id === pasajeroId ? { ...p, abonos: p.abonos.filter((a) => a.id !== abonoId) } : p)),
    }))
  }

  function abonarAProxima(pasajeroId: string, monto?: number): void {
    const actualizado = moverPasajeroAAbonoFuturo(estado, activa.id, pasajeroId, hoy, undefined, monto)
    if (!actualizado) {
      setAviso({
        texto: 'No se pudo mover: el pasajero no existe o no tiene abonos registrados.',
        tono: 'error',
      })
      return
    }
    const credito = actualizado.abonosFuturos[actualizado.abonosFuturos.length - 1]
    setEstado(actualizado)
    setAviso({
      texto: `${credito.nombre} pasó a Abonos a favor con ${dinero(credito.monto)}. Su restante ya no se cobra en esta excursión.`,
      tono: 'ok',
    })
  }

  function quitarAbonoFuturo(id: string): void {
    setEstado((actual) => ({ ...actual, abonosFuturos: actual.abonosFuturos.filter((a) => a.id !== id) }))
    setAviso({ texto: 'Se quitó el abono a favor.', tono: 'ok' })
  }

  function agregarExcursion(): void {
    const nueva = excursionNueva(estado.excursiones.length + 1)
    setEstado((actual) => ({ ...actual, excursiones: [...actual.excursiones, nueva], activaId: nueva.id }))
    setAviso(null)
  }

  function duplicarExcursion(id: string): void {
    const original = estado.excursiones.find((e) => e.id === id)
    if (!original) {
      return
    }
    // The copy is a blank slate (only the name carries over): one excursion's
    // parameters, passengers and expenses must never appear inside another.
    const base = original.nombre.trim() === '' ? NOMBRE_SIN_NOMBRE : original.nombre.trim()
    const copia = excursionCopia(base)
    setEstado((actual) => ({ ...actual, excursiones: [...actual.excursiones, copia], activaId: copia.id }))
    setAviso({
      texto: `Se creó "${copia.nombre}" vacía, lista para capturar sus propios datos.`,
      tono: 'ok',
    })
  }

  function renombrarExcursion(id: string, nombre: string): void {
    const limpio = nombre.trim()
    setEstado((actual) => ({
      ...actual,
      excursiones: actual.excursiones.map((e) => (e.id === id ? { ...e, nombre: limpio === '' ? NOMBRE_SIN_NOMBRE : limpio } : e)),
    }))
  }

  // imagen === null removes the optional field entirely (same shape sanear
  // produces for excursions without a photo).
  function asignarImagenFondo(id: string, imagen: string | null): void {
    setEstado((actual) => ({
      ...actual,
      excursiones: actual.excursiones.map((e) =>
        e.id === id ? { ...e, imagenFondo: imagen === null ? undefined : imagen } : e,
      ),
    }))
  }

  function eliminarExcursion(id: string): void {
    setEstado((actual) => sinExcursion(actual, id, excursionNueva(1)))
    setAviso(null)
  }

  function agregarEgreso(concepto: string, categoria: CategoriaEgreso, monto: number, fecha: string): void {
    conExcursion(activa.id, (e) => ({
      ...e,
      egresos: [...e.egresos, { id: nuevoId(), concepto, categoria, monto: redondear2(monto), fecha }],
    }))
  }

  function quitarEgreso(id: string): void {
    conExcursion(activa.id, (e) => ({ ...e, egresos: e.egresos.filter((g) => g.id !== id) }))
  }

  function agregarRuta(nombre: string, fecha: string, fechaFin: string, estadoRuta: EstadoRuta, notas: string): void {
    setEstado((actual) => ({
      ...actual,
      rutas: [...actual.rutas, { id: nuevoId(), nombre, fecha, fechaFin, estado: estadoRuta, notas }],
    }))
  }

  function actualizarRuta(id: string, parte: Partial<Ruta>): void {
    setEstado((actual) => ({
      ...actual,
      rutas: actual.rutas.map((r) => (r.id === id ? { ...r, ...parte } : r)),
    }))
  }

  function quitarRuta(id: string): void {
    setEstado((actual) => ({ ...actual, rutas: actual.rutas.filter((r) => r.id !== id) }))
  }

  function convertirRuta(ruta: Ruta): void {
    const nueva = excursionDesdeRuta(ruta)
    setEstado((actual) => ({
      ...actual,
      excursiones: [...actual.excursiones, nueva],
      activaId: nueva.id,
      rutas: actual.rutas.map((r) => (r.id === ruta.id ? { ...r, estado: 'completada' } : r)),
    }))
    setVista('excursiones')
    setAviso({
      texto: `Se creó la excursión "${nueva.nombre}". Capture el precio, el transporte y los pasajeros.`,
      tono: 'ok',
    })
  }

  function exportarCsv(): void {
    // One file per excursion, never mixed: the owner reviews each trip on its
    // own. Abonos a favor are NOT here — they download only through their own
    // button, when the owner asks for them.
    const descargas = descargasCsvExcursiones(estado, hoy)
    for (const d of descargas) {
      descargar(d.nombre, d.contenido, d.tipo)
    }
    setAviso({
      texto: `Se descargó un CSV por excursión (${descargas.length} ${plural(descargas.length, 'archivo', 'archivos')}).`,
      tono: 'ok',
    })
  }

  function exportarAbonosFavor(): void {
    const d = descargaCsvAbonosFavor(estado, hoy)
    descargar(d.nombre, d.contenido, d.tipo)
    setAviso({ texto: 'Se descargó el CSV de abonos a favor.', tono: 'ok' })
  }

  function exportarJson(): void {
    descargar(`respaldo-excursiones-${hoy}.json`, JSON.stringify(estado, null, 2), 'application/json')
    setAviso({ texto: 'Se descargó el respaldo completo en JSON.', tono: 'ok' })
  }

  function exportarListaStaff(): void {
    const base = slug(activa.nombre.trim() === '' ? NOMBRE_SIN_NOMBRE : activa.nombre.trim())
    descargar(`lista-staff-${base}-${hoy}.txt`, listaStaffTxt(activa), 'text/plain;charset=utf-8')
    setAviso({ texto: 'Se descargó la lista del staff sin precios.', tono: 'ok' })
  }

  async function alElegirArchivo(ev: ChangeEvent<HTMLInputElement>): Promise<void> {
    const archivo = ev.target.files?.[0]
    ev.target.value = ''
    if (!archivo) {
      return
    }
    try {
      const texto = await archivo.text()
      const importado = conFilaLibreEnActiva(sanear(JSON.parse(texto)))
      setEstado(importado)
      const total = importado.excursiones.length
      setAviso({
        texto: `Se importaron ${total} ${plural(total, 'excursión', 'excursiones')}.`,
        tono: 'ok',
      })
    } catch (error) {
      setAviso({ texto: mensajeDeError(error), tono: 'error' })
    }
  }

  function enfocarNuevoPasajero(): void {
    const ultimo = activa.pasajeros[activa.pasajeros.length - 1]
    if (ultimo) {
      document.getElementById(idCampoNombre(ultimo.id))?.focus()
    }
  }

  // Contratos helpers
  function actualizarCampoConjunto<K extends 'software' | 'marketing'>(campo: K, updater: (arr: Contrato[]) => Contrato[]): void {
    setEstado((actual) => ({ ...actual, [campo]: updater(actual[campo]) }))
  }

  // software
  function agregarSoftware(datos: Omit<Contrato, 'id' | 'pagos'>): void {
    actualizarCampoConjunto('software', (arr) => [...arr, { id: nuevoId(), pagos: [], ...datos }])
  }
  function actualizarSoftware(id: string, datos: Omit<Contrato, 'id' | 'pagos'>): void {
    actualizarCampoConjunto('software', (arr) => arr.map((c) => (c.id === id ? { ...c, ...datos } : c)))
  }
  function quitarSoftware(id: string): void {
    actualizarCampoConjunto('software', (arr) => arr.filter((c) => c.id !== id))
  }
  function registrarPagoSoftware(contratoId: string, monto: number, fecha: string): void {
    actualizarCampoConjunto('software', (arr) =>
      arr.map((c) => (c.id === contratoId ? { ...c, pagos: [...c.pagos, { id: nuevoId(), monto: redondear2(monto), fecha }] } : c)),
    )
  }
  function quitarPagoSoftware(contratoId: string, pagoId: string): void {
    actualizarCampoConjunto('software', (arr) =>
      arr.map((c) => (c.id === contratoId ? { ...c, pagos: c.pagos.filter((a) => a.id !== pagoId) } : c)),
    )
  }

  // marketing
  function agregarMarketing(datos: Omit<Contrato, 'id' | 'pagos'>): void {
    actualizarCampoConjunto('marketing', (arr) => [...arr, { id: nuevoId(), pagos: [], ...datos }])
  }
  function actualizarMarketing(id: string, datos: Omit<Contrato, 'id' | 'pagos'>): void {
    actualizarCampoConjunto('marketing', (arr) => arr.map((c) => (c.id === id ? { ...c, ...datos } : c)))
  }
  function quitarMarketing(id: string): void {
    actualizarCampoConjunto('marketing', (arr) => arr.filter((c) => c.id !== id))
  }
  function registrarPagoMarketing(contratoId: string, monto: number, fecha: string): void {
    actualizarCampoConjunto('marketing', (arr) =>
      arr.map((c) => (c.id === contratoId ? { ...c, pagos: [...c.pagos, { id: nuevoId(), monto: redondear2(monto), fecha }] } : c)),
    )
  }
  function quitarPagoMarketing(contratoId: string, pagoId: string): void {
    actualizarCampoConjunto('marketing', (arr) =>
      arr.map((c) => (c.id === contratoId ? { ...c, pagos: c.pagos.filter((a) => a.id !== pagoId) } : c)),
    )
  }

  // reventas
  function agregarReventa(datos: Omit<Reventa, 'id'>): void {
    setEstado((actual) => ({ ...actual, reventas: [...actual.reventas, { id: nuevoId(), ...datos }] }))
  }
  function actualizarReventa(id: string, datos: Omit<Reventa, 'id'>): void {
    setEstado((actual) => ({ ...actual, reventas: actual.reventas.map((r) => (r.id === id ? { ...r, ...datos } : r)) }))
  }
  function quitarReventa(id: string): void {
    setEstado((actual) => ({ ...actual, reventas: actual.reventas.filter((r) => r.id !== id) }))
  }

  // gastos diarios
  function agregarGastoDiario(datos: Omit<GastoDiario, 'id'>): void {
    setEstado((actual) => ({ ...actual, gastosDiarios: [...actual.gastosDiarios, { id: nuevoId(), ...datos }] }))
  }
  function actualizarGastoDiario(id: string, datos: Omit<GastoDiario, 'id'>): void {
    setEstado((actual) => ({ ...actual, gastosDiarios: actual.gastosDiarios.map((g) => (g.id === id ? { ...g, ...datos } : g)) }))
  }
  function quitarGastoDiario(id: string): void {
    setEstado((actual) => ({ ...actual, gastosDiarios: actual.gastosDiarios.filter((g) => g.id !== id) }))
  }

  return (
    <div className="app">
      <header className="app__cabecera">
        <div className="app__identidad">
          <h1 className="app__titulo">Control de Excursiones</h1>
          <p className="app__subtitulo">Abonos, saldos pendientes y utilidad de cada excursión.</p>
        </div>
        <div className="barra">
          <button type="button" className="boton" onClick={exportarCsv}>
            Exportar CSV
          </button>
          <button type="button" className="boton" onClick={exportarAbonosFavor}>
            Descargar abonos a favor
          </button>
          <button type="button" className="boton" onClick={exportarJson}>
            Exportar JSON
          </button>
          <button type="button" className="boton" onClick={() => archivoRef.current?.click()}>
            Importar JSON
          </button>
          {vista === 'excursiones' ? (
            <>
              <button type="button" className="boton" onClick={exportarListaStaff}>
                Lista para staff
              </button>
              <button type="button" className="boton boton--primario" onClick={enfocarNuevoPasajero}>
                + Pasajero
              </button>
            </>
          ) : null}
        </div>
      </header>

      <nav className="vistas" aria-label="Secciones">
        <button type="button" className={`vistas__boton${vista === 'panel' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('panel')}>
          Panel principal
        </button>
        <button type="button" className={`vistas__boton${vista === 'excursiones' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('excursiones')}>
          Excursiones
        </button>
        <button type="button" className={`vistas__boton${vista === 'calendario' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('calendario')}>
          Calendario de rutas
        </button>
        <button type="button" className={`vistas__boton${vista === 'software' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('software')}>
          Thalex Systems (Software)
        </button>
        <button type="button" className={`vistas__boton${vista === 'marketing' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('marketing')}>
          Marketing
        </button>
        <button type="button" className={`vistas__boton${vista === 'reventa' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('reventa')}>
          Reventa
        </button>
        <button type="button" className={`vistas__boton${vista === 'gastos' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('gastos')}>
          Gastos diarios
        </button>
        <button type="button" className={`vistas__boton${vista === 'abonos' ? ' vistas__boton--activa' : ''}`} onClick={() => setVista('abonos')}>
          Abonos a favor
        </button>
      </nav>

      {aviso ? (
        <p className={`aviso aviso--${aviso.tono}`} role="alert">
          <span className="aviso__texto">{aviso.texto}</span>
          <button type="button" className="boton boton--mini" onClick={() => setAviso(null)}>
            Cerrar
          </button>
        </p>
      ) : null}

      {vista === 'panel' ? (
        <main className="app__contenido">
          <PanelPrincipal panel={panelTotal} panelPeriodo={panelPeriodo} rango={rango} hoy={hoy} />
        </main>
      ) : vista === 'calendario' ? (
        <main className="app__contenido">
          <Calendario rutas={estado.rutas} hoy={hoy} onAgregar={agregarRuta} onActualizar={actualizarRuta} onQuitar={quitarRuta} onConvertir={convertirRuta} />
        </main>
      ) : vista === 'software' ? (
        <main className="app__contenido">
          <ContratosPanel
            titulo="Thalex Systems (Software)"
            descripcion="Clientes que contrataron desarrollo web, CRM, agendas, automatización u otros servicios."
            etiquetaServicio="Tipo de servicio"
            tipos={TIPOS_SOFTWARE}
            contratos={estado.software}
            hoy={hoy}
            onAgregar={agregarSoftware}
            onActualizar={actualizarSoftware}
            onQuitar={quitarSoftware}
            onRegistrarPago={registrarPagoSoftware}
            onQuitarPago={quitarPagoSoftware}
          />
        </main>
      ) : vista === 'marketing' ? (
        <main className="app__contenido">
          <ContratosPanel
            titulo="Marketing"
            descripcion="Contratos de marketing para llevar ganancias."
            etiquetaServicio="Servicio"
            contratos={estado.marketing}
            hoy={hoy}
            onAgregar={agregarMarketing}
            onActualizar={actualizarMarketing}
            onQuitar={quitarMarketing}
            onRegistrarPago={registrarPagoMarketing}
            onQuitarPago={quitarPagoMarketing}
          />
        </main>
      ) : vista === 'reventa' ? (
        <main className="app__contenido">
          <ReventaPanel reventas={estado.reventas} hoy={hoy} onAgregar={agregarReventa} onActualizar={actualizarReventa} onQuitar={quitarReventa} />
        </main>
      ) : vista === 'gastos' ? (
        <main className="app__contenido">
          <GastosDiariosPanel
            gastos={estado.gastosDiarios}
            hoy={hoy}
            gastoPeriodo={gastoPeriodo}
            rango={rango}
            onAgregar={agregarGastoDiario}
            onActualizar={actualizarGastoDiario}
            onQuitar={quitarGastoDiario}
          />
        </main>
      ) : vista === 'abonos' ? (
        <main className="app__contenido">
          <AbonosFavorPanel abonos={estado.abonosFuturos} onQuitar={quitarAbonoFuturo} />
        </main>
      ) : (
        <>
          <ExcursionTabs
            excursiones={estado.excursiones}
            activaId={activa.id}
            hoy={hoy}
            onSeleccionar={(id) => setEstado((actual) => ({ ...actual, activaId: id }))}
            onNueva={agregarExcursion}
            onDuplicar={duplicarExcursion}
            onRenombrar={renombrarExcursion}
            onEliminar={eliminarExcursion}
          />

          <main className="app__contenido">
            <PanelExcursiones
              excursiones={estado.excursiones}
              onImagenFondo={asignarImagenFondo}
              onError={(m) => setAviso({ texto: m, tono: 'error' })}
            />
            <ResumenFinanciero resumen={resumen} cobertura={cobertura} costoTransporte={activa.costoTransporte} />
            <ParametrosPanel key={activa.id} excursion={activa} onCambiar={actualizarActiva} />
            <EgresosPanel key={activa.id} excursion={activa} resumen={resumen} hoy={hoy} onAgregar={agregarEgreso} onQuitar={quitarEgreso} />
            <section className="panel" aria-labelledby="titulo-pasajeros">
              <h2 className="panel__titulo" id="titulo-pasajeros">
                Pasajeros
              </h2>
              <p className="panel__ayuda">
                El monto pagado se calcula sumando los abonos registrados. Para corregir una cifra, agregue o quite un abono: el total, el restante y el estatus se recalculan solos.
              </p>
              <PasajerosTable
                key={activa.id}
                excursion={activa}
                hoy={hoy}
                onEditar={editarPasajero}
                onEliminar={eliminarPasajero}
                onAbono={agregarAbono}
                onQuitarAbono={quitarAbono}
                onAbonarAProxima={abonarAProxima}
              />
            </section>
          </main>
        </>
      )}

      <input
        ref={archivoRef}
        type="file"
        accept="application/json,.json"
        className="oculto"
        tabIndex={-1}
        aria-hidden="true"
        onChange={alElegirArchivo}
      />
    </div>
  )
}

export default App
