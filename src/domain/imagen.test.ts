import { describe, expect, it } from 'vitest'
import { esArchivoImagenValido, esTipoAceptado, MAX_BYTES_ORIGINAL, TIPOS_ACEPTADOS } from './imagen'

describe('esTipoAceptado', () => {
  it('accepts jpeg, png and webp', () => {
    expect(esTipoAceptado('image/jpeg')).toBe(true)
    expect(esTipoAceptado('image/png')).toBe(true)
    expect(esTipoAceptado('image/webp')).toBe(true)
    expect(TIPOS_ACEPTADOS).toEqual(['image/jpeg', 'image/png', 'image/webp'])
  })

  it('rejects other or empty mime types', () => {
    expect(esTipoAceptado('image/gif')).toBe(false)
    expect(esTipoAceptado('image/svg+xml')).toBe(false)
    expect(esTipoAceptado('application/pdf')).toBe(false)
    expect(esTipoAceptado('')).toBe(false)
  })
})

describe('esArchivoImagenValido', () => {
  it('accepts an image file of a supported type within the size limit', () => {
    expect(esArchivoImagenValido({ type: 'image/jpeg', size: 5 * 1024 * 1024 })).toBe(true)
    expect(esArchivoImagenValido({ type: 'image/png', size: MAX_BYTES_ORIGINAL })).toBe(true)
  })

  it('rejects files above the size limit', () => {
    expect(esArchivoImagenValido({ type: 'image/jpeg', size: MAX_BYTES_ORIGINAL + 1 })).toBe(false)
    expect(esArchivoImagenValido({ type: 'image/png', size: 11 * 1024 * 1024 })).toBe(false)
  })

  it('rejects empty or non-finite sizes', () => {
    expect(esArchivoImagenValido({ type: 'image/webp', size: 0 })).toBe(false)
    expect(esArchivoImagenValido({ type: 'image/webp', size: -1 })).toBe(false)
    expect(esArchivoImagenValido({ type: 'image/webp', size: Number.NaN })).toBe(false)
  })

  it('rejects unsupported types regardless of size', () => {
    expect(esArchivoImagenValido({ type: 'image/gif', size: 100 })).toBe(false)
    expect(esArchivoImagenValido({ type: '', size: 100 })).toBe(false)
  })
})
