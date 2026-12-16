import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App'

function html(vistaInicial?: 'panel' | 'excursiones' | 'calendario' | 'software' | 'marketing' | 'reventa' | 'gastos'): string {
  return renderToStaticMarkup(<App vistaInicial={vistaInicial} />)
}

function htmlExcursiones(): string {
  return html('excursiones')
}

describe('App', () => {
  it('monta el resumen, los parametros y el registro de pasajeros', () => {
    const salida = htmlExcursiones()
    expect(salida).toContain('Control de Excursiones')
    expect(salida).toContain('Resumen financiero')
    expect(salida).toContain('Pasajeros registrados')
    expect(salida).toContain('Ingreso total proyectado')
    expect(salida).toContain('Total recaudado')
    expect(salida).toContain('Saldo pendiente por cobrar')
    expect(salida).toContain('Faltante para pagar la van')
    expect(salida).toContain('Ganancia neta proyectada')
    expect(salida).toContain('Parámetros de la excursión')
    expect(salida).toContain('Nombre del siguiente pasajero')
    expect(salida).toContain('Nombre de la excursión')
    expect(salida).toContain('Lugares para cubrir la van')
    expect(salida).toContain('Sobran:')
  })

  it('monta la barra de herramientas y el selector de excursiones', () => {
    const salida = htmlExcursiones()
    expect(salida).toContain('Exportar CSV')
    expect(salida).toContain('Descargar abonos a favor')
    expect(salida).toContain('Exportar JSON')
    expect(salida).toContain('Importar JSON')
    expect(salida).toContain('Lista para staff')
    expect(salida).toContain('+ Pasajero')
    expect(salida).toContain('+ Nueva')
  })

  it('solo ofrece la lista del staff en la vista de excursiones', () => {
    expect(html('panel')).not.toContain('Lista para staff')
    expect(htmlExcursiones()).toContain('Lista para staff')
  })

  it('monta el panel de gastos reales y las nuevas tarjetas de caja', () => {
    const salida = htmlExcursiones()
    expect(salida).toContain('Gastos reales')
    expect(salida).toContain('Efectivo en mano')
    expect(salida).toContain('Saldo pendiente de la van')
    expect(salida).toContain('Total gastado')
    expect(salida).toContain('+ Gasto')
  })

  it('distingue las estimaciones de los gastos reales', () => {
    const salida = htmlExcursiones()
    expect(salida).toContain('Costo estimado de la van')
    expect(salida).toContain('Otros gastos estimados')
  })

  it('ofrece el switch entre excursiones y calendario', () => {
    const salida = htmlExcursiones()
    expect(salida).toContain('Excursiones')
    expect(salida).toContain('Calendario de rutas')
  })

  it('formatea el dinero en pesos mexicanos', () => {
    expect(htmlExcursiones()).toContain('$')
  })

  it('nunca deja NaN ni undefined en pantalla', () => {
    const salida = htmlExcursiones()
    expect(salida).not.toContain('NaN')
    expect(salida).not.toContain('undefined')
  })

  it('muestra el panel principal con las cinco secciones', () => {
    const salida = html()
    expect(salida).toContain('Panel principal')
    expect(salida).toContain('Ganancia total')
    expect(salida).toContain('Ganancia neta')
    expect(salida).toContain('Periodo:')
    expect(salida).toContain('Thalex Systems (Software)')
    expect(salida).toContain('Reventa')
    expect(salida).toContain('Gastos diarios')
    expect(salida).not.toContain('NaN')
    expect(salida).not.toContain('undefined')
  })
})