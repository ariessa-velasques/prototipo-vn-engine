/**
 * O que acontece com as falas quando uma expressão é apagada (ADR-0042).
 * Funções puras, testadas em `testes/expressoes.test.ts`.
 */
import type { DialogueEntry, Story } from './types'

function usa(entrada: DialogueEntry, personagemId: string, expressao: string): boolean {
  return (
    entrada.type === 'line' &&
    entrada.speakerId === personagemId &&
    entrada.expression === expressao
  )
}

/** Em quantas falas da história o personagem mostra a expressão. */
export function falasComExpressao(story: Story, personagemId: string, expressao: string): number {
  return story.scenes
    .flatMap((cena) => cena.dialogue)
    .filter((entrada) => usa(entrada, personagemId, expressao)).length
}

/** Troca a expressão em todas as falas do personagem. */
export function trocarExpressao(
  story: Story,
  personagemId: string,
  de: string,
  para: string
): Story {
  return {
    ...story,
    scenes: story.scenes.map((cena) => ({
      ...cena,
      dialogue: cena.dialogue.map((entrada) =>
        entrada.type === 'line' && usa(entrada, personagemId, de)
          ? { ...entrada, expression: para }
          : entrada
      )
    }))
  }
}
