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

/**
 * Identidade do personagem a partir do nome digitado. Se já existe alguém
 * com esse nome, é a mesma pessoa, ainda que o id use "_" no lugar do "-".
 */
export function idDoPersonagem(nome: string, existentes: string[]): string {
  const id = normalizarExpressao(nome)
  return existentes.find((outro) => normalizarExpressao(outro) === id) ?? id
}

/** Nomes que câmeras, celulares e programas dão sozinhos aos arquivos. */
const NOME_AUTOMATICO =
  /^(img|image|imagem|foto|photo|pxl|dsc|screenshot|captura|whatsapp|untitled|sem[ _-]?t[ií]tulo|download)([^a-zà-ú]|$)|\d{3,}/i

/**
 * Ponto de partida para os campos ao importar: quem já usa a convenção
 * `personagem_expressao` só confere; nome automático fica em branco.
 */
export function sugerirNomes(arquivo: string): { personagem: string; expressao: string } {
  if (NOME_AUTOMATICO.test(arquivo)) return { personagem: '', expressao: '' }
  const partes = /^(.+)_([^_]+)$/.exec(arquivo)
  const [personagem, expressao] = partes ? [partes[1], partes[2]] : [arquivo, '']
  return { personagem: nomeLegivel(personagem), expressao: primeiraMaiuscula(expressao) }
}

function primeiraMaiuscula(texto: string): string {
  const limpo = texto.replace(/[-_]+/g, ' ').trim()
  return limpo.charAt(0).toUpperCase() + limpo.slice(1)
}

/** "ana-maria" → "Ana Maria"; "joao_da_silva" → "Joao da Silva". */
export function nomeLegivel(id: string): string {
  return id
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(' ')
    .map((p, i) => (i > 0 && /^(da|de|do|das|dos|e)$/i.test(p) ? p : primeiraMaiuscula(p)))
    .join(' ')
}

export const DEFAULT_EXPRESSION = 'padrão'

/**
 * Interpreta o nome do arquivo (sem extensão) na convenção
 * `identidade_expressao`. Só o primeiro "_" separa: `ana_maria_feliz`
 * seria identidade "ana" — por isso a divisão usa o ÚLTIMO "_", que
 * casa melhor com nomes compostos (`ana_maria_feliz` → "ana_maria" +
 * "feliz").
 */
export function parseCharacterFileName(baseName: string): {
  characterId: string
  expression: string
} {
  const separator = baseName.lastIndexOf('_')
  if (separator <= 0 || separator === baseName.length - 1) {
    return { characterId: baseName.toLowerCase(), expression: DEFAULT_EXPRESSION }
  }
  return {
    characterId: baseName.slice(0, separator).toLowerCase(),
    expression: baseName.slice(separator + 1).toLowerCase()
  }
}
