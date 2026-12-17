import { slug } from './formato'

/** Instagram story canvas size: vertical 9:16 at full resolution. */
export const HISTORIA_ANCHO = 1080
export const HISTORIA_ALTO = 1920

/** Call to action drawn on every exported story. */
export const CTA_HISTORIA = '¡Esperen próximas rutas!'

/** Official Instagram handle shown on every story card and export. */
export const CUENTA_HISTORIA = '@ruta52.oficial'

/** Brand logo asset (same-origin) drawn at the top of every exported story. */
const LOGO_HISTORIA = '/logo.webp'

/** Display font stacks: real branding fonts with system fallbacks. */
const FUENTE_NOMBRE = "'Montserrat', 'Segoe UI', system-ui, sans-serif"
const FUENTE_SOLD = "'Bebas Neue', 'Arial Narrow', sans-serif"

/** Safe horizontal area for every text block on the 1080px-wide canvas. */
const ANCHO_UTIL = HISTORIA_ANCHO - 120

/**
 * Word-wraps a string into lines of at most `maxCaracteres` characters.
 * Words are never broken: a word longer than the limit gets its own line.
 * Empty (or whitespace-only) input yields a single empty line so callers can
 * always iterate over the result.
 */
export function envolverTexto(texto: string, maxCaracteres: number): string[] {
  const palabras = texto.trim().split(/\s+/).filter((palabra) => palabra !== '')
  if (palabras.length === 0) {
    return ['']
  }
  const lineas: string[] = []
  let actual = ''
  for (const palabra of palabras) {
    if (actual === '') {
      actual = palabra
    } else if (`${actual} ${palabra}`.length <= maxCaracteres) {
      actual = `${actual} ${palabra}`
    } else {
      lineas.push(actual)
      actual = palabra
    }
  }
  if (actual !== '') {
    lineas.push(actual)
  }
  return lineas
}

/** Loads an image from a URL/data URL, rejecting with a Spanish message. */
function cargarImagen(fuente: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image()
    imagen.onload = () => resolver(imagen)
    imagen.onerror = () => rechazar(new Error('No se pudo cargar la foto de la historia.'))
    imagen.src = fuente
  })
}

/**
 * Preloads the exact display fonts the canvas will use (Bebas Neue for SOLD
 * OUT, Montserrat for the name, CTA and handle). Best-effort: any failure is
 * swallowed so the download always proceeds with the system-font fallback
 * instead of blocking or crashing.
 */
async function cargarFuentes(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load('300px "Bebas Neue"'),
      document.fonts.load('800 96px Montserrat'),
      document.fonts.load('600 54px Montserrat'),
      document.fonts.load('700 44px Montserrat'),
    ])
    await document.fonts.ready
  } catch {
    // Non-fatal: the fallback stacks in FUENTE_NOMBRE/FUENTE_SOLD still render.
  }
}

/**
 * Renders the Instagram story for an excursion on a 1080x1920 canvas and
 * triggers a PNG download. The story shows ONLY: photo background, excursion
 * name with a purple accent bar, a giant SOLD OUT, the call to action and the
 * brand Instagram handle — never occupancy numbers, progress bars or any
 * counter. Display fonts are preloaded first (non-fatal). All canvas work
 * happens at call time so this module stays safe to import in a Node test
 * environment.
 */
export async function descargarHistoria(excursion: { nombre: string; imagenFondo?: string }): Promise<void> {
  await cargarFuentes()
  const lienzo = document.createElement('canvas')
  lienzo.width = HISTORIA_ANCHO
  lienzo.height = HISTORIA_ALTO
  const ctx = lienzo.getContext('2d')
  if (!ctx) {
    throw new Error('No se pudo generar la historia.')
  }

  // Background: the excursion photo cover-fit and centered, or a dark
  // fallback with a subtle diagonal purple gradient when there is no photo.
  if (excursion.imagenFondo) {
    const imagen = await cargarImagen(excursion.imagenFondo)
    const escala = Math.max(HISTORIA_ANCHO / imagen.width, HISTORIA_ALTO / imagen.height)
    const ancho = imagen.width * escala
    const alto = imagen.height * escala
    ctx.drawImage(imagen, (HISTORIA_ANCHO - ancho) / 2, (HISTORIA_ALTO - alto) / 2, ancho, alto)
  } else {
    ctx.fillStyle = '#0a0a0f'
    ctx.fillRect(0, 0, HISTORIA_ANCHO, HISTORIA_ALTO)
    const brillo = ctx.createLinearGradient(0, HISTORIA_ALTO, HISTORIA_ANCHO, 0)
    brillo.addColorStop(0, 'rgba(123, 47, 247, 0)')
    brillo.addColorStop(1, 'rgba(123, 47, 247, 0.25)')
    ctx.fillStyle = brillo
    ctx.fillRect(0, 0, HISTORIA_ANCHO, HISTORIA_ALTO)
  }

  // Dark readability gradient over the whole story (photo or fallback).
  const velo = ctx.createLinearGradient(0, 0, 0, HISTORIA_ALTO)
  velo.addColorStop(0, 'rgba(10, 10, 15, 0.55)')
  velo.addColorStop(1, 'rgba(10, 10, 15, 0.9)')
  ctx.fillStyle = velo
  ctx.fillRect(0, 0, HISTORIA_ANCHO, HISTORIA_ALTO)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Brand logo centered at the top, on top of the dark overlay so it stays
  // legible over photos. Non-fatal: if the asset fails to load the story is
  // exported without it (the layout gap below remains, harmlessly).
  let logo: HTMLImageElement | null = null
  try {
    logo = await cargarImagen(LOGO_HISTORIA)
  } catch {
    logo = null
  }
  if (logo) {
    const anchoLogo = 300
    const natural = logo.naturalWidth > 0 ? logo.naturalWidth : logo.width
    const naturalAlto = logo.naturalHeight > 0 ? logo.naturalHeight : logo.height
    if (natural > 0 && naturalAlto > 0) {
      const altoLogo = Math.round(anchoLogo * (naturalAlto / natural))
      ctx.drawImage(logo, (HISTORIA_ANCHO - anchoLogo) / 2, 90, anchoLogo, altoLogo)
    }
  }

  // Small purple accent bar introducing the excursion name (brand highlight).
  // Placed below the logo block so nothing overlaps.
  ctx.fillStyle = '#a855f7'
  ctx.fillRect((HISTORIA_ANCHO - 120) / 2, 460, 120, 8)

  // Excursion name near the top: uppercase Montserrat 800, word-wrapped and
  // measured so the widest line is proportionally shrunk into the safe area.
  ctx.fillStyle = '#ffffff'
  let tamanoNombre = 96
  ctx.font = `800 ${tamanoNombre}px ${FUENTE_NOMBRE}`
  const lineasNombre = envolverTexto(excursion.nombre.toUpperCase(), 14)
  const anchoMasLargo = lineasNombre.reduce((maximo, linea) => Math.max(maximo, ctx.measureText(linea).width), 0)
  if (anchoMasLargo > ANCHO_UTIL) {
    tamanoNombre = Math.max(48, Math.floor(tamanoNombre * (ANCHO_UTIL / anchoMasLargo)))
    ctx.font = `800 ${tamanoNombre}px ${FUENTE_NOMBRE}`
  }
  let yNombre = 530
  for (const linea of lineasNombre) {
    ctx.fillText(linea, HISTORIA_ANCHO / 2, yNombre)
    yNombre += 110
  }

  // Giant plain SOLD OUT centered in the middle: white Bebas Neue with a
  // purple glow, letter-spacing simulated with spaces, NO box or background
  // rect. The letters are measured and the font shrunk to fit if needed.
  // Always drawn: the owner downloads the story exactly when the trip is
  // sold out.
  const textoSold = 'S O L D   O U T'
  let tamanoSold = 300
  ctx.font = `${tamanoSold}px ${FUENTE_SOLD}`
  const anchoSold = ctx.measureText(textoSold).width
  if (anchoSold > ANCHO_UTIL) {
    tamanoSold = Math.floor(tamanoSold * (ANCHO_UTIL / anchoSold))
    ctx.font = `${tamanoSold}px ${FUENTE_SOLD}`
  }
  ctx.save()
  ctx.shadowColor = '#a855f7'
  ctx.shadowBlur = 40
  ctx.fillStyle = '#ffffff'
  ctx.fillText(textoSold, HISTORIA_ANCHO / 2, HISTORIA_ALTO / 2)
  ctx.fillText(textoSold, HISTORIA_ANCHO / 2, HISTORIA_ALTO / 2)
  ctx.restore()

  // Call to action in the lower area.
  ctx.fillStyle = '#d8b4fe'
  ctx.font = `600 54px ${FUENTE_NOMBRE}`
  ctx.fillText(CTA_HISTORIA, HISTORIA_ANCHO / 2, 1600)

  // Brand Instagram handle near the bottom edge.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.font = `700 44px ${FUENTE_NOMBRE}`
  ctx.fillText(CUENTA_HISTORIA, HISTORIA_ANCHO / 2, 1800)

  // Export as PNG and trigger the download, then release the object URL.
  let blob: Blob | null = null
  try {
    blob = await new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, 'image/png'))
  } catch {
    throw new Error('No se pudo generar la imagen de la historia.')
  }
  if (!blob) {
    throw new Error('No se pudo generar la imagen de la historia.')
  }
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `historia-${slug(excursion.nombre)}.png`
  enlace.click()
  URL.revokeObjectURL(url)
}
