import { useCallback, useEffect, useRef, useState } from 'react'

const LETRAS_POR_SEGUNDO = 48

/**
 * Faz a fala aparecer aos poucos (ADR-0047). Devolve quantas letras já se
 * veem e uma função que mostra o resto de uma vez.
 *
 * `chave` identifica a fala: duas falas seguidas podem ter o mesmo texto.
 */
export function useTextoAosPoucos(
  total: number,
  chave: string,
  ativo: boolean
): { visiveis: number; completo: boolean; completar: () => void } {
  const [progresso, setProgresso] = useState({ chave: '', visiveis: 0 })
  const quadro = useRef(0)

  useEffect(() => {
    if (!ativo) return
    const comeco = performance.now()
    const passo = (): void => {
      const n = Math.floor(((performance.now() - comeco) / 1000) * LETRAS_POR_SEGUNDO)
      setProgresso({ chave, visiveis: Math.min(n, total) })
      if (n < total) quadro.current = requestAnimationFrame(passo)
    }
    quadro.current = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro.current)
  }, [chave, total, ativo])

  const completar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    setProgresso({ chave, visiveis: total })
  }, [chave, total])

  const visiveis = !ativo ? total : progresso.chave === chave ? progresso.visiveis : 0
  return { visiveis, completo: visiveis >= total, completar }
}
