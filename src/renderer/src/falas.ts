/**
 * Escrita corrida das falas (ADR-0048): dividir, mover e colar.
 *
 * Funções puras, testadas em `testes/falas.test.ts`. R2: só mudam de lugar
 * ou repartem o que o escritor digitou; nenhum texto é criado.
 */
import type { CharacterDefinition, DialogueEntry, DialogueLine } from './types'

/** Leva uma fala para antes da entrada que está em `destino`. */
export function moverFala(dialogue: DialogueEntry[], id: string, destino: number): DialogueEntry[] {
  const origem = dialogue.findIndex((e) => e.id === id)
  if (origem < 0 || dialogue[origem].type === 'choice') return dialogue
  const resto = dialogue.filter((e) => e.id !== id)
  // Nada passa da escolha, que encerra a cena.
  const fim = resto.at(-1)?.type === 'choice' ? resto.length - 1 : resto.length
  const lugar = Math.max(0, Math.min(destino > origem ? destino - 1 : destino, fim))
  if (lugar === origem) return dialogue
  return [...resto.slice(0, lugar), dialogue[origem], ...resto.slice(lugar)]
}

/**
 * Enter numa fala: o que vem depois do cursor vai para uma fala nova, logo
 * abaixo. No fim do texto, a nova começa com quem falou antes desta, para
 * uma conversa entre duas pessoas seguir sem usar o mouse.
 */
export function continuarFala(
  dialogue: DialogueEntry[],
  id: string,
  cursor: number,
  novoId: string
): DialogueEntry[] {
  const i = dialogue.findIndex((e) => e.id === id)
  const fala = dialogue[i]
  if (fala?.type !== 'line') return dialogue
  const resto = fala.text.slice(cursor).trimStart()
  const anterior = dialogue[i - 1]
  const quem = resto === '' && anterior?.type === 'line' ? anterior : fala
  const nova: DialogueLine = {
    id: novoId,
    type: 'line',
    speakerId: quem.speakerId,
    expression: quem.expression,
    text: resto
  }
  const atual = resto === '' ? fala : { ...fala, text: fala.text.slice(0, cursor).trimEnd() }
  return [...dialogue.slice(0, i), atual, nova, ...dialogue.slice(i + 1)]
}

/** Reparte um texto longo sem perder nada: no fim de uma frase, se houver. */
export function repartir(texto: string, limite: number): string[] {
  const partes: string[] = []
  let resto = texto
  while (resto.length > limite) {
    const trecho = resto.slice(0, limite + 1)
    const frase = Math.max(...['. ', '! ', '? ', '… '].map((f) => trecho.lastIndexOf(f))) + 1
    const palavra = trecho.lastIndexOf(' ')
    const corte = frase > limite / 3 ? frase : palavra > 0 ? palavra : limite
    partes.push(resto.slice(0, corte).trimEnd())
    resto = resto.slice(corte).trimStart()
  }
  return [...partes, resto]
}

/**
 * Texto colado com várias linhas: cada linha vira uma fala. "Nome: texto"
 * é atribuído à pessoa quando ela está na cena.
 */
export function falasDoTexto(
  texto: string,
  elenco: CharacterDefinition[],
  modelo: DialogueLine,
  limite: number,
  novoId: () => string
): DialogueLine[] {
  const linhas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '')
    .map((linha) => {
      const dois = linha.indexOf(':')
      const nome = linha.slice(0, dois).trim().toLocaleLowerCase()
      const quem = dois > 0 ? elenco.find((p) => p.name.toLocaleLowerCase() === nome) : undefined
      const fala = linha.slice(dois + 1).trim()
      return quem && fala !== '' ? { quem, texto: fala } : { quem: undefined, texto: linha }
    })
  // Se o texto diz quem fala, as linhas sem nome são narração.
  const temNomes = linhas.some((l) => l.quem)
  return linhas.flatMap(({ quem, texto: fala }) =>
    repartir(fala, limite).map((text) => ({
      id: novoId(),
      type: 'line' as const,
      speakerId: quem?.id ?? (temNomes ? '' : modelo.speakerId),
      expression: quem ? (quem.expressions[0]?.name ?? '') : temNomes ? '' : modelo.expression,
      text
    }))
  )
}
