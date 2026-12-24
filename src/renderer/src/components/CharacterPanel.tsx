import { useRef, useState, type JSX } from 'react'
import type {
  CharacterDefinition,
  CharacterExpression,
  CharacterPosition,
  ImageAsset,
  Scene,
  SceneCharacters
} from '../types'
import { urlAjustada } from '../ajuste'
import { parseCharacterFileName } from '../characters'
import { marcarPalco } from '../palco'
import { importarImagens } from '../importarImagens'
import { renomear } from '../nomeSprite'
import type { Pecas } from '../vestir'
import { AssetGallery } from './AssetGallery'
import { CampoNome } from './CampoNome'
import { CharacterCreator } from './CharacterCreator'
import { ExpressionsDialog } from './ExpressionsDialog'
import { SpriteAdjuster, type ModoPosicionar } from './SpriteAdjuster'

interface CharacterPanelProps {
  /** Todos os personagens disponíveis, já agrupados por identidade. */
  definitions: CharacterDefinition[]
  /** Ids dos personagens adicionados ao projeto (ADR-0038). */
  escolhidos: string[]
  /** Personagens desta cena, por lugar do palco. */
  characters: SceneCharacters
  onCharactersChange: (characters: SceneCharacters) => void
  /** Cena aberta: as falas em que alguém pode entrar ou sair. */
  scene: Scene
  onStageMovesChange: (stageMoves: Scene['stageMoves']) => void
  onAdicionar: (ids: string[]) => void
  onRemover: (id: string) => void
  /** Em quantas cenas o personagem aparece; só sai do projeto quando é zero. */
  cenasQueUsam: (id: string) => number
  onImport: (assets: ImageAsset[]) => void
  /** Imagens de personagem importadas, no original. */
  importadas: ImageAsset[]
  /** Guarda a nova posição de imagens já importadas. */
  onReposicionar: (imagens: ImageAsset[]) => void
  /** Em quantas falas da história a expressão aparece. */
  falasCom: (personagemId: string, expressao: string) => number
  onApagarExpressao: (personagemId: string, expressao: string, substituta: string) => void
  /** Nomes que o escritor deu, por id (ADR-0054). */
  nomes?: Record<string, string>
  onNomes: (nomes: Record<string, string>) => void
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
  scene,
  onStageMovesChange,
  onAdicionar,
  onRemover,
  cenasQueUsam,
  onImport,
  importadas,
  onReposicionar,
  falasCom,
  onApagarExpressao,
  nomes,
  onNomes
}: CharacterPanelProps): JSX.Element {
  const [aberta, setAberta] = useState(false)
  const mais = useRef<HTMLButtonElement>(null)

  /** O botão grande some com o primeiro item; o foco vai para o "+". */
  function fecharGaleria(): void {
    setAberta(false)
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) mais.current?.focus()
    })
  }
  // Imagens escolhidas no computador, à espera de posição. Só entram no
  // projeto quando o escritor conclui (ADR-0040).
  const [aPosicionar, setAPosicionar] = useState<{
    modo: ModoPosicionar
    imagens: ImageAsset[]
    concluir: (prontas: ImageAsset[]) => void
  } | null>(null)
  // ADR-0050: a janela de vestir; as peças só são lidas quando ela abre.
  const [aVestir, setAVestir] = useState<{
    pecas: Pecas
    mudar?: { pessoa: CharacterDefinition; imagens: ImageAsset[] }
    concluir: (imagens: ImageAsset[]) => void
  } | null>(null)

  async function vestir(mudar?: CharacterDefinition): Promise<string[]> {
    const pecas = (await import('../assets/pecas.json')).default as Pecas
    return new Promise((resolve) => {
      setAVestir({
        pecas,
        mudar: mudar && { pessoa: mudar, imagens: criadasDe(mudar.id) },
        concluir: (imagens) => {
          setAVestir(null)
          if (imagens.length > 0) (mudar ? onReposicionar : onImport)(imagens)
          resolve([...new Set(imagens.map((i) => parseCharacterFileName(i.label).characterId))])
        }
      })
    })
  }

  /** As imagens de alguém que foram feitas na janela de vestir. */
  function criadasDe(id: string): ImageAsset[] {
    return importadas.filter((i) => i.ficha && parseCharacterFileName(i.label).characterId === id)
  }

  const [verExpressoesDe, setVerExpressoesDe] = useState<string | null>(null)
  const pessoaVista = definitions.find((d) => d.id === verExpressoesDe)
  // Um personagem aberto por vez: os outros são só uma linha (ADR-0044).
  const [abertoId, setAbertoId] = useState<string | null>(null)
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
      const imagens = await importarImagens(arquivos)
      setErro('')
      setAPosicionar({
        modo: { tipo: 'expressao', pessoa },
        imagens,
        concluir: (prontas) => {
          setAPosicionar(null)
          if (prontas.length > 0) onImport(prontas)
        }
      })
    } catch {
      setErro('Não foi possível ler essa imagem. Use PNG, JPG ou WebP.')
    }
  }

  function pedirImagem(pessoa: CharacterDefinition): void {
    pedida.current = pessoa
    arquivo.current?.click()
  }

  /** A imagem importada por trás de uma expressão; nada, se é da galeria. */
  function imagemDe(expressao: CharacterExpression): ImageAsset | undefined {
    return importadas.find((i) => urlAjustada(i) === expressao.url)
  }

  /** ADR-0042: quem está na mesma posição (importadas juntas) muda junto. */
  function mudarPosicao(pessoa: CharacterDefinition, expressao: CharacterExpression): void {
    const escolhida = imagemDe(expressao)
    if (!escolhida) return
    const mesma = JSON.stringify(escolhida.ajuste)
    const outras = importadas.filter(
      (i) =>
        i.id !== escolhida.id &&
        parseCharacterFileName(i.label).characterId === pessoa.id &&
        JSON.stringify(i.ajuste) === mesma
    )
    setAPosicionar({
      modo: { tipo: 'posicao', pessoa },
      imagens: [escolhida, ...outras],
      concluir: (prontas) => {
        setAPosicionar(null)
        if (prontas.length > 0) onReposicionar(prontas)
      }
    })
  }

  /** ADR-0049: em que fala a pessoa entra ou depois de qual ela sai. */
  function renderMarca(pessoa: CharacterDefinition, qual: 'enterAt' | 'exitAfter'): JSX.Element {
    const entrada = qual === 'enterAt'
    const falas = scene.dialogue
      .map((e, i) => ({ id: e.id, texto: `${i + 1}. ${e.text.trim().slice(0, 40) || '(em branco)'}` }))
      // Entrar na primeira é "no começo"; sair depois da última, "no fim".
      .slice(entrada ? 1 : 0, entrada ? undefined : -1)
    const marcada = scene.stageMoves?.[pessoa.id]?.[qual]
    return (
      <label>
        {entrada ? 'Entra' : 'Sai'}
        <select
          value={falas.some((f) => f.id === marcada) ? marcada : ''}
          aria-label={
            entrada ? `Quando ${pessoa.name} entra` : `Quando ${pessoa.name} sai da cena`
          }
          onChange={(e) =>
            onStageMovesChange(marcarPalco(scene, pessoa.id, qual, e.target.value || undefined))
          }
        >
          <option value="">{entrada ? 'no começo' : 'no fim da cena'}</option>
          <optgroup label={entrada ? 'Na fala' : 'Depois da fala'}>
            {falas.map((f) => (
              <option key={f.id} value={f.id}>
                {f.texto}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
    )
  }

  return (
    <section className="panel">
      <div className="panel-topo">
        <h2 className="panel-title">Personagens</h2>
        {lista.length > 0 && (
          <button
            ref={mais}
            type="button"
            className="panel-mais"
            aria-label="Adicionar personagem"
            title="Adicionar personagem"
            onClick={() => setAberta(true)}
          >
            +
          </button>
        )}
      </div>

      {lista.length > 0 && (
        <ul className="pessoas">
          {lista.map((pessoa) => {
            const lugarAtual = LUGARES.find((l) => characters[l.value] === pessoa.id)
            const aberto = abertoId === pessoa.id
            return (
              <li key={pessoa.id} className={`pessoa ${aberto ? 'is-aberta' : ''}`}>
                <button
                  type="button"
                  className="pessoa-linha"
                  aria-expanded={aberto}
                  onClick={() => setAbertoId(aberto ? null : pessoa.id)}
                >
                  <img src={pessoa.expressions[0]?.url} alt="" draggable={false} />
                  <span className="escolhido-nome" title={pessoa.name}>
                    {pessoa.name}
                  </span>
                  {lugarAtual && <span className="pessoa-lugar">{lugarAtual.label}</span>}
                </button>
                {aberto && (
                  <div className="pessoa-detalhe">
                    <CampoNome
                      nome={pessoa.name}
                      onMudar={(escrito) => {
                        const r = renomear(nomes, pessoa.id, escrito, definitions)
                        if ('erro' in r) return r.erro
                        onNomes(r.nomes)
                        return ''
                      }}
                    />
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
                    {lugarAtual && scene.dialogue.length > 1 && (
                      <div className="pessoa-palco">
                        {renderMarca(pessoa, 'enterAt')}
                        {renderMarca(pessoa, 'exitAfter')}
                      </div>
                    )}
                    <div className="pessoa-acoes">
                      <button
                        type="button"
                        className="expressoes-ver"
                        aria-label={`Ver expressões de ${pessoa.name}`}
                        onClick={() => setVerExpressoesDe(pessoa.id)}
                      >
                        {pessoa.expressions.length === 1
                          ? '1 expressão'
                          : `${pessoa.expressions.length} expressões`}
                      </button>
                      <button
                        type="button"
                        className="expressoes-ver"
                        aria-label={`Adicionar expressão de ${pessoa.name}`}
                        onClick={() => pedirImagem(pessoa)}
                      >
                        + Expressão
                      </button>
                      {criadasDe(pessoa.id).length > 0 && (
                        <button
                          type="button"
                          className="expressoes-ver"
                          aria-label={`Mudar o visual de ${pessoa.name}`}
                          onClick={() => vestir(pessoa)}
                        >
                          Visual
                        </button>
                      )}
                      {cenasQueUsam(pessoa.id) === 0 && (
                        <button
                          type="button"
                          className="expressoes-ver pessoa-tirar"
                          aria-label={`Tirar ${pessoa.name} do projeto`}
                          onClick={() => onRemover(pessoa.id)}
                        >
                          Tirar
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={novaExpressao} />
      {erro && (
        <p role="alert" className="modal-error">
          {erro}
        </p>
      )}

      {lista.length === 0 && (
        <button type="button" className="adicionar" onClick={() => setAberta(true)}>
          + Adicionar personagem
        </button>
      )}

      {aberta && (
        <AssetGallery
          titulo="Adicionar personagens"
          dica="Marque quem participa da história, crie alguém ou importe os seus desenhos."
          criar={{ nome: 'Criar personagem', onCriar: () => vestir() }}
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
                modo: { tipo: 'personagem' },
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
          onFechar={fecharGaleria}
        />
      )}

      {pessoaVista && (
        <ExpressionsDialog
          pessoa={pessoaVista}
          importada={(e) => imagemDe(e) !== undefined}
          falasCom={(expressao) => falasCom(pessoaVista.id, expressao)}
          onAdicionar={() => pedirImagem(pessoaVista)}
          onMudarPosicao={(e) => mudarPosicao(pessoaVista, e)}
          onApagar={(expressao, substituta) =>
            onApagarExpressao(pessoaVista.id, expressao, substituta)
          }
          onFechar={() => setVerExpressoesDe(null)}
        />
      )}

      {aVestir && (
        <CharacterCreator
          pecas={aVestir.pecas}
          existentes={definitions}
          mudar={aVestir.mudar}
          onConcluir={aVestir.concluir}
          onCancelar={() => aVestir.concluir([])}
        />
      )}

      {aPosicionar && (
        <SpriteAdjuster
          modo={aPosicionar.modo}
          imagens={aPosicionar.imagens}
          existentes={definitions}
          provisorias={importadas.filter((i) => i.ficha).map((i) => i.label)}
          onConcluir={aPosicionar.concluir}
          onCancelar={() => aPosicionar.concluir([])}
        />
      )}
    </section>
  )
}
