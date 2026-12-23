import { useState, type JSX } from 'react'
import type {
  AjusteSprite,
  CharacterDefinition,
  CharacterPosition,
  ImageAsset,
  SceneCharacters
} from '../types'
import { parseCharacterFileName } from '../characters'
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
  /** Imagens importadas, no original (para ajustar — ADR-0039). */
  importadas: ImageAsset[]
  onAjustar: (ajustes: Record<string, AjusteSprite>) => void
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
  onImport,
  importadas,
  onAjustar
}: CharacterPanelProps): JSX.Element {
  const [aberta, setAberta] = useState(false)
  // Personagens à espera de ajuste: um pelo botão do cartão, ou todos os
  // que acabaram de ser importados, em fila.
  const [fila, setFila] = useState<{ ids: string[]; recemImportados: boolean }>({
    ids: [],
    recemImportados: false
  })
  const imagensDe = (id: string): ImageAsset[] =>
    importadas.filter((i) => parseCharacterFileName(i.label).characterId === id)
  const ajustando = definitions.find((d) => d.id === fila.ids[0])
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
                {imagensDe(pessoa.id).length > 0 && (
                  <button
                    type="button"
                    className="toolbar-button escolhido-ajustar"
                    aria-label={`Ajustar ${pessoa.name}`}
                    onClick={() => setFila({ ids: [pessoa.id], recemImportados: false })}
                  >
                    Ajustar tamanho e posição
                  </button>
                )}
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
          onImportar={(imagens) => {
            onImport(imagens)
            const ids = [
              ...new Set(imagens.map((i) => parseCharacterFileName(i.label).characterId))
            ]
            setFila({ ids, recemImportados: true })
            return ids
          }}
          onAdicionar={onAdicionar}
          onFechar={() => setAberta(false)}
        />
      )}

      {ajustando && imagensDe(ajustando.id).length > 0 && (
        <SpriteAdjuster
          key={ajustando.id}
          nome={ajustando.name}
          imagens={imagensDe(ajustando.id)}
          referencias={definitions.filter((d) => imagensDe(d.id).length === 0)}
          rotuloSair={fila.recemImportados ? 'Pular' : 'Cancelar'}
          onSalvar={onAjustar}
          onFechar={() => setFila((f) => ({ ...f, ids: f.ids.slice(1) }))}
        />
      )}
    </section>
  )
}
