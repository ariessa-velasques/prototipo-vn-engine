/**
 * Desfazer e refazer do projeto inteiro (ADR-0051). O estado é imutável
 * (ADR-0002), então cada passo guardado é só uma referência. Funções puras,
 * testadas em `testes/historico.test.ts`.
 */
export interface Historico<T> {
  passado: T[]
  futuro: T[]
}

export const HISTORICO_VAZIO: Historico<never> = { passado: [], futuro: [] }

const LIMITE = 100

/** Mudanças mais próximas que isto são uma só: digitar, arrastar. */
export const PAUSA_MS = 600

/** Guarda `antes`. Numa mudança que continua a anterior, só apaga o refazer. */
export function guardar<T>(h: Historico<T>, antes: T, continua: boolean): Historico<T> {
  if (continua && h.passado.length > 0) return h.futuro.length > 0 ? { ...h, futuro: [] } : h
  return { passado: [...h.passado.slice(-(LIMITE - 1)), antes], futuro: [] }
}

/** Um passo para trás ou para a frente; null quando não há para onde ir. */
export function mover<T>(
  h: Historico<T>,
  atual: T,
  sentido: 'desfazer' | 'refazer'
): { historico: Historico<T>; atual: T } | null {
  const [de, para] = sentido === 'desfazer' ? [h.passado, h.futuro] : [h.futuro, h.passado]
  if (de.length === 0) return null
  const [resto, destino] = [de.slice(0, -1), [...para, atual]]
  return {
    atual: de[de.length - 1],
    historico:
      sentido === 'desfazer'
        ? { passado: resto, futuro: destino }
        : { passado: destino, futuro: resto }
  }
}

/** Onde o cursor deve ficar: logo depois do trecho que mudou no texto. */
export function pontoDaMudanca(antes: string, depois: string): number {
  let fim = 0
  const max = Math.min(antes.length, depois.length)
  while (fim < max && antes[antes.length - 1 - fim] === depois[depois.length - 1 - fim]) fim++
  return depois.length - fim
}
