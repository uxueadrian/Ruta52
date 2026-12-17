import { slug } from './formato'

/** Instagram story canvas size: vertical 9:16 at full resolution. */
export const HISTORIA_ANCHO = 1080
export const HISTORIA_ALTO = 1920

/** Call to action drawn on every exported story. */
export const CTA_HISTORIA = '¡Esperen próximas rutas!'

const FUENTE = "'Segoe UI', system-ui, sans-serif"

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
 * Renders the Instagram story for an excursion on a 1080x1920 canvas and
 * triggers a PNG download. The story shows ONLY: photo background, excursion
 * name, a giant SOLD OUT and the call to action — never occupancy numbers,
 * progress bars or any counter. All canvas work happens at call time so this
 * module stays safe to import in a Node test environment.
 */
export async function descargarHistoria(excursion: { nombre: string; imagenFondo?: string }): Promise<void> {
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

  // Excursion name near the top, word-wrapped so it never leaves the canvas.
  ctx.fillStyle = '#ffffff'
  ctx.font = `bold 72px ${FUENTE}`
  const lineasNombre = envolverTexto(excursion.nombre, 20)
  let yNombre = 180
  for (const linea of lineasNombre) {
    ctx.fillText(linea, HISTORIA_ANCHO / 2, yNombre)
    yNombre += 88
  }

  // Giant plain SOLD OUT centered in the middle: white text with a purple
  // glow, letter-spacing simulated with spaces, NO box or background rect.
  // The letters are measured and the font shrunk to fit if needed. Always
  // drawn: the owner downloads the story exactly when the trip is sold out.
  const textoSold = 'S O L D   O U T'
  const anchoMaximo = HISTORIA_ANCHO - 120
  let tamanoSold = 200
  ctx.font = `bold ${tamanoSold}px ${FUENTE}`
  const anchoSold = ctx.measureText(textoSold).width
  if (anchoSold > anchoMaximo) {
    tamanoSold = Math.floor(tamanoSold * (anchoMaximo / anchoSold))
    ctx.font = `bold ${tamanoSold}px ${FUENTE}`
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
  ctx.font = `600 52px ${FUENTE}`
  ctx.fillText(CTA_HISTORIA, HISTORIA_ANCHO / 2, 1650)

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
