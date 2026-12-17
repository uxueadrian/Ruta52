import { describe, expect, it } from 'vitest'
import { CTA_HISTORIA, CUENTA_HISTORIA, HISTORIA_ALTO, HISTORIA_ANCHO, envolverTexto } from './historia'

describe('envolverTexto', () => {
  it('devuelve una linea vacia para texto vacio', () => {
    expect(envolverTexto('', 20)).toEqual([''])
  })

  it('devuelve una linea vacia para texto de solo espacios', () => {
    expect(envolverTexto('   ', 20)).toEqual([''])
  })

  it('mantiene el texto en una linea cuando cabe', () => {
    expect(envolverTexto('Chichina', 20)).toEqual(['Chichina'])
  })

  it('rompe en espacios respetando el maximo de caracteres', () => {
    expect(envolverTexto('ruta del cazador', 10)).toEqual(['ruta del', 'cazador'])
  })

  it('nunca rompe una palabra mas larga que el maximo', () => {
    expect(envolverTexto('San Cristobal de las Casas', 8)).toEqual([
      'San',
      'Cristobal',
      'de las',
      'Casas',
    ])
  })

  it('cada linea respeta el maximo de caracteres', () => {
    const lineas = envolverTexto('Excursion a las cascadas de Agua Azul', 12)
    for (const linea of lineas) {
      expect(linea.length).toBeLessThanOrEqual(12)
    }
  })

  it('colapsa espacios multiples y recorta bordes', () => {
    expect(envolverTexto('  ruta   magica  ', 20)).toEqual(['ruta magica'])
  })
})

describe('constantes de la historia', () => {
  it('expone el tamano vertical 9:16 de Instagram', () => {
    expect(HISTORIA_ANCHO).toBe(1080)
    expect(HISTORIA_ALTO).toBe(1920)
  })

  it('expone el texto del llamado a la accion', () => {
    expect(CTA_HISTORIA).toBe('¡Esperen próximas rutas!')
  })

  it('expone la cuenta de Instagram de la marca', () => {
    expect(CUENTA_HISTORIA).toBe('@ruta52.oficial')
  })
})
