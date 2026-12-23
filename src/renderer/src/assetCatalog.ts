/**
 * Catálogo dos assets embutidos na ferramenta.
 *
 * As imagens são SVGs locais, resolvidos pelo Vite em tempo de build —
 * nenhuma é carregada da internet (R3). O escritor também pode importar
 * imagens do próprio computador pelos painéis de seleção (R1), que são
 * adicionadas em tempo de execução à lista exibida.
 *
 * Os sprites embutidos seguem a MESMA convenção de nomes dos arquivos
 * importados (`identidade_expressao`, ADR-0016): o agrupamento por
 * personagem é feito pelo mesmo código nos dois casos, sem exceção para
 * os assets internos.
 *
 * Os desenhos da galeria ampliada saem de `ferramentas/arte` (ADR-0033).
 */
import type { ImageAsset } from './types'

const backgroundUrls = import.meta.glob<string>('./assets/backgrounds/*.svg', {
  eager: true,
  query: '?url',
  import: 'default'
})
const characterUrls = import.meta.glob<string>('./assets/characters/*.svg', {
  eager: true,
  query: '?url',
  import: 'default'
})

/** [nome do arquivo, rótulo na galeria]. O id `bg-<arquivo>` vai para os projetos salvos. */
const BACKGROUNDS: [string, string][] = [
  ['quarto-dia', 'Quarto de dia'],
  ['quarto-noite', 'Quarto à noite'],
  ['escola', 'Escola'],
  ['biblioteca', 'Biblioteca'],
  ['cafe', 'Café'],
  ['estacao', 'Estação de trem'],
  ['rua-noite', 'Rua à noite'],
  ['praia-dia', 'Praia de dia'],
  ['praia-tarde', 'Praia ao pôr do sol'],
  ['floresta-dia', 'Floresta de dia'],
  ['floresta-noite', 'Floresta à noite'],
  ['castelo', 'Castelo'],
  // Primeira versão da galeria: ficam porque projetos salvos usam estes ids.
  ['quarto', 'Quarto (simples)'],
  ['sala-de-aula', 'Sala de aula (simples)'],
  ['parque', 'Parque (simples)']
]

const EXPRESSOES = ['normal', 'feliz', 'triste', 'brava', 'surpresa', 'envergonhada']

/** A primeira expressão de cada personagem é a padrão. */
const CHARACTERS: [string, string[]][] = [
  ['mio', EXPRESSOES],
  ['marco', EXPRESSOES],
  ['nara', EXPRESSOES],
  ['davi', EXPRESSOES],
  ['amora', EXPRESSOES],
  ['teo', EXPRESSOES],
  ['iara', EXPRESSOES],
  ['vicente', EXPRESSOES],
  ['yuna', EXPRESSOES],
  ['kaori', EXPRESSOES],
  ['rosa', EXPRESSOES],
  ['tomas', EXPRESSOES],
  // Primeira versão da galeria: ficam porque projetos salvos usam estes nomes.
  ['aiko', ['neutra', 'feliz', 'triste']],
  ['bruno', ['neutro']],
  ['sakura', ['neutra']]
]

export const BUILTIN_BACKGROUNDS: ImageAsset[] = BACKGROUNDS.map(([file, label]) => ({
  id: `bg-${file}`,
  label,
  url: backgroundUrls[`./assets/backgrounds/${file}.svg`]
}))

/** `label` = nome do arquivo sem extensão: é ele que carrega a convenção. */
export const BUILTIN_CHARACTERS: ImageAsset[] = CHARACTERS.flatMap(([name, expressions]) =>
  expressions.map((expression) => ({
    id: `ch-${name}-${expression}`,
    label: `${name}_${expression}`,
    url: characterUrls[`./assets/characters/${name}_${expression}.svg`]
  }))
)
