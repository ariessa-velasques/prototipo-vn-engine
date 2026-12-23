/**
 * Músicas e efeitos embutidos (ADR-0046), gerados por `ferramentas/som`.
 *
 * Os arquivos entram no aplicativo como texto (data URL) e só são
 * carregados quando vão tocar: páginas abertas do disco não podem usar
 * `fetch` em arquivos vizinhos.
 */
import type { SoundAsset } from './types'

const arquivos = import.meta.glob<string>('./assets/sounds/*.ogg', {
  query: '?inline',
  import: 'default'
})

/** [arquivo, rótulo]. O nome do arquivo é o id e vai para os projetos salvos. */
const MUSICAS: [string, string][] = [
  ['dia-tranquilo', 'Dia tranquilo'],
  ['passeio', 'Passeio'],
  ['saudade', 'Saudade'],
  ['misterio', 'Mistério'],
  ['noite', 'Noite'],
  ['tensao', 'Tensão']
]

const EFEITOS: [string, string][] = [
  ['sino', 'Sino'],
  ['telefone', 'Telefone'],
  ['batida-na-porta', 'Batida na porta'],
  ['passos', 'Passos'],
  ['trovao', 'Trovão'],
  ['coracao', 'Coração'],
  ['susto', 'Susto'],
  ['vento', 'Vento'],
  ['brilho', 'Brilho']
]

export const BUILTIN_SOUNDS: SoundAsset[] = [
  ...MUSICAS.map(([id, label]) => ({ id, label, kind: 'musica' as const })),
  ...EFEITOS.map(([id, label]) => ({ id, label, kind: 'efeito' as const }))
]

/** Sons da própria interface do jogo: não aparecem para o escritor. */
export const SOM_AVANCAR: SoundAsset = { id: 'ui-avancar', label: '', kind: 'efeito' }
export const SOM_ESCOLHER: SoundAsset = { id: 'ui-escolher', label: '', kind: 'efeito' }

/** Conteúdo do som, como data URL. */
export async function conteudoDoSom(som: SoundAsset): Promise<string> {
  if (som.url) return som.url
  const carregar = arquivos[`./assets/sounds/${som.id}.ogg`]
  if (!carregar) throw new Error(`Som desconhecido: ${som.id}`)
  return carregar()
}
