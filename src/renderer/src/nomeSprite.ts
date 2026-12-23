/**
 * Nome da expressão, do jeito que o escritor digitou, na forma usada pela
 * convenção `personagem_expressao` (ADR-0016). O "_" separa as duas
 * partes, então não pode aparecer dentro da expressão.
 */
export function normalizarExpressao(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** O nome que o escritor daria ao arquivo; aqui, quem dá é a ferramenta. */
export function nomeDoSprite(personagemId: string, expressao: string): string {
  return `${personagemId}_${normalizarExpressao(expressao)}`
}
