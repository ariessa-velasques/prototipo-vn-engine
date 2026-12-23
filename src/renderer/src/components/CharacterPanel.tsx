import { useRef, useState, type JSX } from 'react'
import type { CharacterDefinition, CharacterPosition, ImageAsset, SceneCharacters } from '../types'
import { parseCharacterFileName } from '../characters'
import { importarImagens } from '../importarImagens'
import { nomeDoSprite } from '../nomeSprite'
import { AssetGallery } from './AssetGallery'
import { SpriteAdjuster } from './SpriteAdjuster'

interface CharacterPanelProps {
  /** Todos os personagens disponíveis, já agrupados por identidade. */
  definitions: CharacterDefinition[]
  /** Ids dos personagens adicionados ao projeto (ADR-0038). */
  escolhidos: string[]
  /** Personagens desta cena, por lugar do palco. */
  characters: SceneCharacters
  onCharactersChange: (characters: SceneCharacters) => void
  onAdicionar: (ids: string[]) => void
  onRemover: (id: string) => void
  /** Em quantas cenas o personagem aparece; só sai do projeto quando é zero. */
  cenasQueUsam: (id: string) => number
  onImport: (assets: ImageAsset[]) => void
}

const LUGARES: { value: CharacterPosition; label: string }[] = [
  { value: 'esquerda', label: 'Esquerda' },
  { value: 'centro', label: 'Centro' },
  { value: 'direita', label: 'Direita' }
]

/**
 * R1: personagens do projeto. Começa vazio, com um botão que abre a
 * galeria; depois mostra só quem o escritor adicionou, cada um com os três
 * lugares do palco (ADR-0038).
 *
 * O elenco vale para a cena inteira; qual expressão cada um mostra é
 * decidido fala a fala, no editor de diálogo (ADR-0016).
 */
export function CharacterPanel({
  definitions,
  escolhidos,
  characters,
  onCharactersChange,
  onAdicionar,
  onRemover,
  cenasQueUsam,
  onImport
}: CharacterPanelProps): JSX.Element {
  const [aberta, setAberta] = useState(false)
  // Imagens escolhidas no computador, à espera de posição. Só entram no
  // projeto quando o escritor conclui (ADR-0040).
  const [aPosicionar, setAPosicionar] = useState<{
    imagens: ImageAsset[]
    expressaoDe?: CharacterDefinition
    concluir: (prontas: ImageAsset[], expressao: string) => void
  } | null>(null)
  const [erro, setErro] = useState('')
  const arquivo = useRef<HTMLInputElement>(null)
  const pedida = useRef<CharacterDefinition | null>(null)
  const lista = escolhidos
    .map((id) => definitions.find((d) => d.id === id))
    .filter((d): d is CharacterDefinition => d !== undefined)

  /** Põe no lugar (saindo de onde estava) ou, se já está nele, tira. */
  function alternarLugar(id: string, lugar: CharacterPosition): void {
    const novo = { ...characters }
    const jaEsta = novo[lugar] === id
    for (const { value } of LUGARES) if (novo[value] === id) novo[value] = null
    if (!jaEsta) novo[lugar] = id
    onCharactersChange(novo)
  }

  /** ADR-0041: o escritor escolhe a imagem e diz a expressão; o nome é nosso. */
  async function novaExpressao(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const arquivos = [...(event.target.files ?? [])]
    event.target.value = ''
    const pessoa = pedida.current
    if (!pessoa || arquivos.length === 0) return
    try {
      const [imagem] = await importarImagens(arquivos)
      setErro('')
      setAPosicionar({
        // Já com o personagem no nome: é ele que aparece ao fundo.
        imagens: [{ ...imagem, label: nomeDoSprite(pessoa.id, 'nova') }],
        expressaoDe: pessoa,
        concluir: (prontas, expressao) => {
          setAPosicionar(null)
          if (prontas.length === 0) return
          onImport(prontas.map((p) => ({ ...p, label: nomeDoSprite(pessoa.id, expressao) })))
        }
      })
    } catch {
      setErro('Não foi possível ler essa imagem.')
    }
  }

  return (
    <section className="panel">
      <h2 className="panel-title">Personagens</h2>
      <p className="panel-hint">
        {lista.length === 0
          ? 'Adicione quem participa da sua história.'
          : 'Escolha o lugar de cada um nesta cena. Clique de novo para tirar do palco.'}
      </p>

      {lista.length > 0 && (
        <ul className="escolhidos">
          {lista.map((pessoa) => {
            const emCena = LUGARES.some((l) => characters[l.value] === pessoa.id)
            return (
              <li
                key={pessoa.id}
                className={`escolhido escolhido-pessoa ${emCena ? 'is-selected' : ''}`}
              >
                <img src={pessoa.expressions[0]?.url} alt="" draggable={false} />
                <span className="escolhido-nome" title={pessoa.name}>
                  {pessoa.name}
                </span>
                <div className="expressoes">
                  <span>
                    {pessoa.expressions.length === 1
                      ? '1 expressão'
                      : `${pessoa.expressions.length} expressões`}
                  </span>
                  <button
                    type="button"
                    className="lugar"
                    aria-label={`Adicionar expressão de ${pessoa.name}`}
                    onClick={() => {
                      pedida.current = pessoa
                      arquivo.current?.click()
                    }}
                  >
                    + Expressão
                  </button>
                </div>
                <div className="lugares" role="group" aria-label={`Lugar de ${pessoa.name}`}>
                  {LUGARES.map((lugar) => (
                    <button
                      key={lugar.value}
                      type="button"
                      className="lugar"
                      aria-pressed={characters[lugar.value] === pessoa.id}
                      onClick={() => alternarLugar(pessoa.id, lugar.value)}
                    >
                      {lugar.label}
                    </button>
                  ))}
                </div>
                {cenasQueUsam(pessoa.id) === 0 && (
                  <button
                    type="button"
                    className="escolhido-remover"
                    title="Tirar do projeto"
                    aria-label={`Tirar ${pessoa.name} do projeto`}
                    onClick={() => onRemover(pessoa.id)}
                  >
                    ✕
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <input ref={arquivo} type="file" accept="image/*" hidden onChange={novaExpressao} />
      {erro && (
        <p role="alert" className="modal-error">
          {erro}
        </p>
      )}

      <button
        type="button"
        className={`adicionar ${lista.length === 0 ? 'is-vazio' : ''}`}
        onClick={() => setAberta(true)}
      >
        + Adicionar personagem
      </button>

      {aberta && (
        <AssetGallery
          titulo="Adicionar personagens"
          dica="Marque quem participa da história. Para usar os seus desenhos, nomeie os arquivos como nome_expressão (ex.: maria_triste.png): as expressões se juntam sozinhas."
          formato="retrato"
          itens={definitions.map((d) => ({
            id: d.id,
            nome: d.name,
            url: d.expressions[0]?.url ?? '',
            detalhe:
              d.expressions.length === 1 ? '1 expressão' : `${d.expressions.length} expressões`
          }))}
          noProjeto={escolhidos}
          onImportar={(imagens) =>
            new Promise((resolve) => {
              setAPosicionar({
                imagens,
                concluir: (prontas) => {
                  setAPosicionar(null)
                  if (prontas.length > 0) onImport(prontas)
                  resolve([
                    ...new Set(prontas.map((i) => parseCharacterFileName(i.label).characterId))
                  ])
                }
              })
            })
          }
          onAdicionar={onAdicionar}
          onFechar={() => setAberta(false)}
        />
      )}

      {aPosicionar && (
        <SpriteAdjuster
          imagens={aPosicionar.imagens}
          existentes={definitions}
          expressaoDe={aPosicionar.expressaoDe}
          onConcluir={aPosicionar.concluir}
          onCancelar={() => aPosicionar.concluir([], '')}
        />
      )}
    </section>
  )
}
