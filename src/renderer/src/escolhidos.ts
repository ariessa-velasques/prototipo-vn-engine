/**
 * Personagens e fundos escolhidos para o projeto (ADR-0038).
 *
 * R1: os painéis do editor de cena mostram só o que o escritor adicionou,
 * não a galeria inteira. A lista fica na `Story` e vale para todas as
 * cenas. Projetos anteriores não a têm: para eles, ela nasce do que as
 * cenas já usam.
 *
 * Funções puras, testadas em `testes/escolhidos.test.ts`.
 */
import type { Scene, Story } from './types'

export type TipoEscolhido = 'personagens' | 'fundos'

const CAMPO = { personagens: 'chosenCharacters', fundos: 'chosenBackgrounds' } as const

function usadosNaCena(cena: Scene, tipo: TipoEscolhido): string[] {
  const ids =
    tipo === 'fundos'
      ? [cena.backgroundId]
      : [cena.characters.esquerda, cena.characters.centro, cena.characters.direita]
  return ids.filter((id): id is string => id !== null)
}

/** Ids no projeto, na ordem em que foram adicionados. */
export function escolhidos(story: Story, tipo: TipoEscolhido): string[] {
  // O que uma cena usa sempre aparece, mesmo que a lista não o traga.
  const usados = story.scenes.flatMap((cena) => usadosNaCena(cena, tipo))
  return [...new Set([...(story[CAMPO[tipo]] ?? []), ...usados])]
}

/** Em quantas cenas o item aparece. */
export function cenasQueUsam(story: Story, tipo: TipoEscolhido, id: string): number {
  return story.scenes.filter((cena) => usadosNaCena(cena, tipo).includes(id)).length
}

export function adicionar(story: Story, tipo: TipoEscolhido, ids: string[]): Story {
  return { ...story, [CAMPO[tipo]]: [...new Set([...escolhidos(story, tipo), ...ids])] }
}

/** Tira do projeto; não faz nada se alguma cena ainda usa o item. */
export function remover(story: Story, tipo: TipoEscolhido, id: string): Story {
  if (cenasQueUsam(story, tipo, id) > 0) return story
  return { ...story, [CAMPO[tipo]]: escolhidos(story, tipo).filter((outro) => outro !== id) }
}
