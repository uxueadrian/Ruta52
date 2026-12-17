/**
 * Photo upload pipeline for excursion background images.
 *
 * Pure helpers are exported for tests; reducirImagen touches the canvas/DOM
 * ONLY when the user picks a file (never at render time), so the component
 * stays renderable in a Node test environment.
 */

export const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp']

export function esTipoAceptado(tipo: string): boolean {
  return (TIPOS_ACEPTADOS as readonly string[]).includes(tipo)
}

/** Hard cap on the uploaded file size: 10 MB before any resizing. */
export const MAX_BYTES_ORIGINAL = 10 * 1024 * 1024

export function esArchivoImagenValido(archivo: { type: string; size: number }): boolean {
  return esTipoAceptado(archivo.type) && Number.isFinite(archivo.size) && archivo.size > 0 && archivo.size <= MAX_BYTES_ORIGINAL
}

/**
 * Reads a File and turns it into a JPEG data URL, downscaled to maxAncho px
 * wide (aspect ratio preserved) when the original is larger.
 * Rejects with a Spanish Error message on validation, read or load failures.
 */
export function reducirImagen(archivo: File, maxAncho = 1280, calidad = 0.82): Promise<string> {
  return new Promise<string>((resolver, rechazar) => {
    if (!esArchivoImagenValido(archivo)) {
      rechazar(new Error('El archivo debe ser una imagen JPEG, PNG o WebP de hasta 10 MB.'))
      return
    }

    const lector = new FileReader()
    lector.onerror = () => {
      rechazar(new Error('No se pudo leer el archivo de imagen. Intenta de nuevo.'))
    }
    lector.onload = () => {
      const dataUrl = typeof lector.result === 'string' ? lector.result : ''
      if (dataUrl === '') {
        rechazar(new Error('No se pudo leer el archivo de imagen. Intenta de nuevo.'))
        return
      }
      const imagen = new Image()
      imagen.onerror = () => {
        rechazar(new Error('La imagen no es válida o está dañada.'))
      }
      imagen.onload = () => {
        try {
          const anchoOriginal = imagen.naturalWidth
          const altoOriginal = imagen.naturalHeight
          if (anchoOriginal <= 0 || altoOriginal <= 0) {
            rechazar(new Error('La imagen no es válida o está dañada.'))
            return
          }
          const escala = anchoOriginal > maxAncho ? maxAncho / anchoOriginal : 1
          const ancho = Math.max(1, Math.round(anchoOriginal * escala))
          const alto = Math.max(1, Math.round(altoOriginal * escala))
          const lienzo = document.createElement('canvas')
          lienzo.width = ancho
          lienzo.height = alto
          const contexto = lienzo.getContext('2d')
          if (!contexto) {
            rechazar(new Error('No se pudo procesar la imagen. Intenta de nuevo.'))
            return
          }
          contexto.drawImage(imagen, 0, 0, ancho, alto)
          resolver(lienzo.toDataURL('image/jpeg', calidad))
        } catch {
          rechazar(new Error('No se pudo procesar la imagen. Intenta de nuevo.'))
        }
      }
      imagen.src = dataUrl
    }
    lector.readAsDataURL(archivo)
  })
}
