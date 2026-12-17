import { describe, expect, it } from 'vitest'
import {
  CTA_HISTORIA,
  CUENTA_HISTORIA,
  HISTORIA_ALTO,
  HISTORIA_ANCHO,
  envolverTexto,
  escalarTitulo,
} from './historia'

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

describe('escalarTitulo', () => {
  // Layout bounds mirrored from historia.ts: the name block starts at y 530
  // and must end above the vertically centered SOLD OUT (y 960 minus margin).
  const INICIO_TITULO = 530
  const ESPACIO_TITULO = HISTORIA_ALTO / 2 - 180 - INICIO_TITULO

  it('mantiene el tamano maximo para un nombre corto de una linea', () => {
    const titulo = escalarTitulo('Chichina')
    expect(titulo.lineas).toEqual(['CHICHINA'])
    expect(titulo.tamanio).toBe(96)
    expect(titulo.paso).toBe(110)
  })

  it('reduce el tamano y envuelve en mas lineas un nombre largo', () => {
    const titulo = escalarTitulo('Excursión al Cañón del Sumidero')
    expect(titulo.tamanio).toBeLessThan(96)
    expect(titulo.lineas.length).toBeGreaterThan(1)
    for (const linea of titulo.lineas) {
      expect(linea.length).toBeLessThanOrEqual(20)
    }
    expect(titulo.lineas.length * titulo.paso).toBeLessThanOrEqual(ESPACIO_TITULO)
  })

  it('nunca devuelve un bloque que invada el SOLD OUT, ni siquiera con un nombre absurdo', () => {
    const nombreAbsurdo = Array.from({ length: 24 }, (_, i) => `palabra${i} larguisima`).join(' ')
    const titulo = escalarTitulo(nombreAbsurdo)
    expect(titulo.tamanio).toBeGreaterThanOrEqual(40)
    expect(titulo.lineas.length * titulo.paso).toBeLessThanOrEqual(ESPACIO_TITULO)
    expect(titulo.lineas.length).toBeLessThanOrEqual(Math.floor(ESPACIO_TITULO / titulo.paso))
    expect(INICIO_TITULO + titulo.lineas.length * titulo.paso).toBeLessThan(HISTORIA_ALTO / 2 - 180)
  })

  it('marca el recorte con puntos suspensivos cuando el nombre no cabe ni al minimo', () => {
    const nombreAbsurdo = Array.from({ length: 40 }, (_, i) => `palabra${i}`).join(' ')
    const titulo = escalarTitulo(nombreAbsurdo)
    expect(titulo.tamanio).toBe(40)
    const ultima = titulo.lineas[titulo.lineas.length - 1]
    expect(ultima.endsWith('…')).toBe(true)
  })

  it('maneja un nombre vacio sin romper el layout', () => {
    const titulo = escalarTitulo('')
    expect(titulo.lineas).toEqual([''])
    expect(titulo.tamanio).toBe(96)
    expect(titulo.lineas.length * titulo.paso).toBeLessThanOrEqual(ESPACIO_TITULO)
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
