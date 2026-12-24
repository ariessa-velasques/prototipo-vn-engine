/**
 * Linguagem de roteiro (ADR-0052): o que o leitor (`ler.ts`) e o gravador
 * (`escrever.ts`) têm em comum. Guia para quem escreve: `LINGUAGEM.md`.
 *
 * Os dois usam `classificar`: o gravador confere por ela se uma linha será
 * lida de volta do jeito certo.
 */
import type { ImageAsset, SoundAsset } from '../types'
import type { Pecas } from '../vestir'

/** Pastas de imagens e sons, dentro da pasta com o mesmo nome do txt. */
export type PastaDoRoteiro = 'fundos' | 'personagens' | 'musicas' | 'efeitos' | 'menu'

export interface ArquivoDoRoteiro {
  pasta: PastaDoRoteiro
  /** Sem a extensão. */
  nome: string
  /** Conteúdo, como data URL. */
  url: string
}

/** O que já vem com a engine. */
export interface Catalogo {
  fundos: ImageAsset[]
  personagens: ImageAsset[]
  sons: SoundAsset[]
  pecas: Pecas
}

/** Forma de comparar nomes: sem maiúsculas, acentos nem pontuação. */
export function chave(texto: string): string {
  const limpo = texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  return limpo || texto.trim().toLowerCase()
}

/** Campos da história, do personagem e da cena. */
const CAMPOS = new Set([
  'historia', 'sobre', 'musica do menu', 'caixa', 'comeca em', 'fundo do projeto',
  'personagem', 'desenho', 'pele', 'cabelo', 'olhos', 'roupa', 'acessorio', 'detalhes', 'expressoes',
  'cena', 'fundo', 'musica', 'descricao', 'esquerda', 'centro', 'direita', 'escolha', 'vai para'
])
const NARRACAO = new Set(['narracao', 'narrador', 'narradora'])

export type Linha =
  | { tipo: 'vazia' }
  | { tipo: 'comentario' }
  | { tipo: 'fim' }
  | { tipo: 'campo'; campo: string; valor: string; complemento?: string }
  | { tipo: 'fala'; nome: string; expressao: string; texto: string }
  /** `talvez`: parece o nome de alguém que não foi apresentado. */
  | { tipo: 'narracao'; texto: string; talvez?: string }
  | { tipo: 'continua'; texto: string }
  | { tipo: 'direcao'; texto: string }
  | { tipo: 'opcao'; texto: string; destino: string | null }

/** "Dona Lúcia", "João da Silva": cada palavra com maiúscula. */
export function pareceNome(texto: string): boolean {
  const palavras = texto.split(/\s+/)
  return (
    palavras.length <= 4 &&
    palavras.every((p, i) => /^\p{Lu}[\p{L}\p{N}'’.-]*$/u.test(p) || (i > 0 && /^(da|de|do|das|dos|e|\d+)$/.test(p)))
  )
}

function lerOpcao(texto: string): Linha {
  // Vale a última seta: o texto da opção pode ter outra.
  const seta = Math.max(texto.lastIndexOf('->'), texto.lastIndexOf('→'))
  if (seta < 0) return { tipo: 'opcao', texto: texto.trim(), destino: null }
  const tamanho = texto[seta] === '→' ? 1 : 2
  return {
    tipo: 'opcao',
    texto: texto.slice(0, seta).trim(),
    destino: texto.slice(seta + tamanho).trim() || null
  }
}

/**
 * Diz o que uma linha é. `conhecido` responde se um nome é de alguém da
 * história; `naEscolha`, se a linha vem logo depois de uma escolha.
 */
export function classificar(
  bruta: string,
  conhecido: (nome: string) => boolean,
  naEscolha = false
): Linha {
  const linha = bruta.trim()
  if (linha === '') return { tipo: 'vazia' }
  if (linha.startsWith('#')) return { tipo: 'comentario' }
  if (linha.startsWith('/')) return { tipo: 'continua', texto: linha.slice(1).trim() }
  if (/^\[.*\]$/.test(linha)) return { tipo: 'direcao', texto: linha.slice(1, -1).trim() }
  if (linha.startsWith('*')) return lerOpcao(linha.slice(1))
  if (naEscolha && /^[-•]\s/.test(linha)) return lerOpcao(linha.slice(1))
  if (/^fim$/i.test(linha)) return { tipo: 'fim' }

  const partes = /^([^:]{1,60}?)\s*(?:\(([^()]{1,40})\)\s*)?:(\s*)(.*)$/u.exec(linha)
  if (!partes) return { tipo: 'narracao', texto: linha }
  const [, nome, expressao, espaco, texto] = partes
  const k = chave(nome)
  if (expressao === undefined) {
    if (NARRACAO.has(k)) return { tipo: 'narracao', texto }
    if (CAMPOS.has(k)) return { tipo: 'campo', campo: k, valor: texto }
    const posicao = /^posi[cç][aã]o de (.+)$/i.exec(nome)
    if (posicao) return { tipo: 'campo', campo: 'posicao', complemento: posicao[1], valor: texto }
  }
  if (conhecido(nome)) return { tipo: 'fala', nome, expressao: expressao ?? '', texto }
  const separado = espaco !== '' || texto === ''
  if (separado && pareceNome(nome)) return { tipo: 'fala', nome, expressao: expressao ?? '', texto }
  const talvez =
    separado && nome.split(/\s+/).length <= 3 && /^\p{Lu}[\p{L}\p{N} '’-]*$/u.test(nome) ? nome : undefined
  return { tipo: 'narracao', texto: linha, talvez }
}

/** Um nome que é também um campo só vira fala se vier com a expressão. */
export const nomeReservado = (nome: string): boolean =>
  CAMPOS.has(chave(nome)) || NARRACAO.has(chave(nome))

export type Direcao =
  | { tipo: 'som'; som: string }
  | { tipo: 'entra'; nome: string; lugar?: 'esquerda' | 'centro' | 'direita' }
  | { tipo: 'sai'; nome: string }
  | { tipo: 'fora'; nome: string }

/** O que está entre colchetes: `[Davi entra]`, `[Som: Trovão]`. */
export function lerDirecao(texto: string): Direcao | null {
  const som = /^(?:som|efeito)\s*:\s*(.+)$/i.exec(texto)
  if (som) return { tipo: 'som', som: som[1].trim() }
  const entra = /^(.+?)\s+entra(?:\s+(?:na|no|à|a|pela|pelo)\s+(esquerda|centro|direita))?\.?$/i.exec(texto)
  if (entra)
    return {
      tipo: 'entra',
      nome: entra[1],
      lugar: entra[2]?.toLowerCase() as 'esquerda' | 'centro' | 'direita' | undefined
    }
  const sai = /^(.+?)\s+sai\.?$/i.exec(texto)
  if (sai) return { tipo: 'sai', nome: sai[1] }
  const fora = /^(.+?)\s+fora do palco\.?$/i.exec(texto)
  return fora ? { tipo: 'fora', nome: fora[1] } : null
}
