export function nuevoId(): string {
  const cripto = globalThis.crypto
  if (cripto && typeof cripto.randomUUID === 'function') {
    return cripto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function idCampoNombre(pasajeroId: string): string {
  return `campo-nombre-${pasajeroId}`
}
