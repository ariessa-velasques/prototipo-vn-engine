import { useMemo, useRef, useState, type JSX, type ReactNode } from 'react'
import type { CharacterDefinition, FichaPersonagem, ImageAsset } from '../types'
import { idDoPersonagem, nomeDoSprite } from '../nomeSprite'
import { useDialogo } from '../useDialogo'
import { HUMORES, desenharPersonagem, sortear, urlDoDesenho, type Pecas } from '../vestir'

interface CharacterCreatorProps {
  pecas: Pecas
  /** Quem já existe, para não repetir o nome. */
  existentes: CharacterDefinition[]
  /** Mudar o visual de alguém criado aqui; ausente = personagem novo. */
  mudar?: { pessoa: CharacterDefinition; imagens: ImageAsset[] }
  onConcluir: (imagens: ImageAsset[]) => void
  onCancelar: () => void
}

type Aba = 'cabelo' | 'rosto' | 'roupa' | 'detalhes'
const ABAS: [Aba, string][] = [
  ['cabelo', 'Cabelo'],
  ['rosto', 'Rosto'],
  ['roupa', 'Roupa'],
  ['detalhes', 'Detalhes']
]

const SO_CABECA = '70 10 460 460'
const SO_CORPO = '20 390 560 510'

/** Cores de roupa oferecidas, além da original da peça. */
const CORES_ROUPA: [string, string][] = [
  ['#c8453b', 'Vermelho'],
  ['#e8893a', 'Laranja'],
  ['#f0c94a', 'Amarelo'],
  ['#4f9a5f', 'Verde'],
  ['#3f7fbf', 'Azul'],
  ['#8a68b8', 'Roxo'],
  ['#e58fb0', 'Rosa'],
  ['#8a6243', 'Marrom'],
  ['#f2f0ea', 'Branco'],
  ['#3a3a42', 'Preto']
]

let contador = 0

interface EscolhaProps {
  legenda: string
  valor: string
  opcoes: { valor: string; nome: string; miniatura?: string; cor?: string }[]
  onEscolher: (valor: string) => void
  children?: ReactNode
}

/**
 * Um grupo de opções. São botões de rádio de verdade: Tab entra e sai do
 * grupo, as setas trocam a opção, e o leitor de tela diz "3 de 11".
 */
function Escolha({ legenda, valor, opcoes, onEscolher, children }: EscolhaProps): JSX.Element {
  const comImagem = opcoes.some((o) => o.miniatura)
  return (
    <fieldset className="vestir-grupo">
      <legend>{legenda}</legend>
      <div className={comImagem ? 'vestir-pecas' : 'vestir-cores'}>
        {opcoes.map((o) => (
          <label key={o.valor} title={o.nome}>
            <input
              type="radio"
              className="so-leitor"
              name={`vestir-${legenda}`}
              checked={o.valor === valor}
              onChange={() => onEscolher(o.valor)}
            />
            {o.miniatura ? (
              <>
                <img src={o.miniatura} alt="" draggable={false} />
                <span>{o.nome}</span>
              </>
            ) : (
              <>
                <span className="vestir-cor" style={{ background: o.cor }} />
                <span className="so-leitor">{o.nome}</span>
              </>
            )}
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  )
}

/**
 * R1: criar um personagem provisório como num jogo de vestir (ADR-0050).
 * Serve para escrever a história antes de ter os desenhos: ele nasce com
 * seis expressões, e a imagem definitiva entra no lugar depois.
 */
export function CharacterCreator({
  pecas,
  existentes,
  mudar,
  onConcluir,
  onCancelar
}: CharacterCreatorProps): JSX.Element {
  const [ficha, setFicha] = useState<FichaPersonagem>(
    () => mudar?.imagens[0]?.ficha ?? sortear(pecas, Math.random)
  )
  const [nome, setNome] = useState('')
  const [aba, setAba] = useState<Aba>('cabelo')
  const [humor, setHumor] = useState('normal')
  const [faltaNome, setFaltaNome] = useState(false)
  const campoNome = useRef<HTMLInputElement>(null)
  const janela = useDialogo(true, onCancelar)

  const id = idDoPersonagem(
    nome,
    existentes.map((d) => d.id)
  )
  const repetido = !mudar && existentes.some((d) => d.id === id)

  const vestir = (parte: Partial<FichaPersonagem>): void => setFicha((f) => ({ ...f, ...parte }))
  const imagem = useMemo(
    () => urlDoDesenho(desenharPersonagem(ficha, humor, pecas)),
    [ficha, humor, pecas]
  )
  const roupa = pecas.roupas.find((r) => r.id === ficha.roupa) ?? pecas.roupas[0]
  const miniatura = (parte: Partial<FichaPersonagem>, recorte: string): string =>
    urlDoDesenho(desenharPersonagem({ ...ficha, ...parte }, 'normal', pecas, recorte))

  function concluir(): void {
    if (mudar) {
      onConcluir(
        mudar.imagens.map((i) => ({
          ...i,
          ficha,
          url: urlDoDesenho(desenharPersonagem(ficha, i.label.split('_').pop() ?? '', pecas))
        }))
      )
      return
    }
    if (id === '' || repetido) {
      setFaltaNome(true)
      campoNome.current?.focus()
      return
    }
    contador += 1
    onConcluir(
      HUMORES.map(([h]) => ({
        id: `criada-${Date.now()}-${contador}-${h}`,
        label: nomeDoSprite(id, h),
        url: urlDoDesenho(desenharPersonagem(ficha, h, pecas)),
        imported: true,
        ficha
      }))
    )
  }

  /** Cor livre, para quem não achou a sua entre as prontas. */
  const outraCor = (atual: string, prontas: string[], aplicar: (c: string) => void): JSX.Element => (
    <label className="vestir-outra" title="Outra cor">
      <input
        type="color"
        aria-label="Outra cor"
        value={atual}
        onChange={(e) => aplicar(e.target.value)}
      />
      <span className={`vestir-cor ${prontas.includes(atual) ? '' : 'is-escolhida'}`} aria-hidden="true">
        +
      </span>
    </label>
  )

  const erroNome = repetido
    ? 'Já existe um personagem com esse nome.'
    : faltaNome && id === ''
      ? 'Dê um nome ao personagem.'
      : ''
  const coresRoupa = [
    { valor: roupa.cores[0], nome: 'Original', cor: roupa.cores[0] },
    ...CORES_ROUPA.map(([valor, n]) => ({ valor, nome: n, cor: valor }))
  ]
  const coresCabelo = pecas.cabelos.map((c) => ({ valor: c.base, nome: c.nome, cor: c.base }))

  return (
    <div className="modal-backdrop">
      <div
        ref={janela}
        className="modal modal--vestir"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-vestir"
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id="titulo-vestir">{mudar ? `Visual de ${mudar.pessoa.name}` : 'Criar personagem'}</h2>
          <button
            type="button"
            className="toolbar-button"
            onClick={() => setFicha(sortear(pecas, Math.random))}
          >
            Sortear
          </button>
        </header>

        <div className="vestir-corpo">
          <div className="vestir-espelho">
            <img src={imagem} alt="O personagem com as peças escolhidas" draggable={false} />
            <select
              value={humor}
              aria-label="Ver com a expressão"
              onChange={(e) => setHumor(e.target.value)}
            >
              {HUMORES.map(([h, rotulo]) => (
                <option key={h} value={h}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="vestir-armario">
            {!mudar && (
              <div className="menu-editor-field">
                <label htmlFor="nome-criado">Nome do personagem</label>
                <input
                  ref={campoNome}
                  data-foco-inicial
                  id="nome-criado"
                  type="text"
                  value={nome}
                  maxLength={40}
                  placeholder="Ex.: Maria"
                  aria-invalid={erroNome !== ''}
                  aria-describedby={erroNome ? 'erro-nome-criado' : undefined}
                  onChange={(e) => setNome(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && concluir()}
                />
                {erroNome && (
                  <p id="erro-nome-criado" role="alert" className="modal-error">
                    {erroNome}
                  </p>
                )}
              </div>
            )}

            <div className="segmentos" role="group" aria-label="O que você quer mudar">
              {ABAS.map(([a, rotulo]) => (
                <button key={a} type="button" aria-pressed={aba === a} onClick={() => setAba(a)}>
                  {rotulo}
                </button>
              ))}
            </div>

            <div className="vestir-opcoes">
              {aba === 'cabelo' && (
                <>
                  <Escolha
                    legenda="Cor do cabelo"
                    valor={ficha.corCabelo}
                    opcoes={coresCabelo}
                    onEscolher={(corCabelo) => vestir({ corCabelo })}
                  >
                    {outraCor(
                      ficha.corCabelo,
                      coresCabelo.map((c) => c.valor),
                      (corCabelo) => vestir({ corCabelo })
                    )}
                  </Escolha>
                  <Escolha
                    legenda="Penteado"
                    valor={ficha.penteado}
                    opcoes={pecas.penteados.map((p) => ({
                      valor: p.id,
                      nome: p.nome,
                      miniatura: miniatura({ penteado: p.id, acessorio: 'nenhum' }, SO_CABECA)
                    }))}
                    onEscolher={(penteado) => vestir({ penteado })}
                  />
                </>
              )}

              {aba === 'rosto' && (
                <>
                  <Escolha
                    legenda="Pele"
                    valor={ficha.pele}
                    opcoes={pecas.peles.map((p) => ({ valor: p.base, nome: p.nome, cor: p.base }))}
                    onEscolher={(pele) => vestir({ pele })}
                  />
                  <Escolha
                    legenda="Olhos"
                    valor={ficha.olhos}
                    opcoes={pecas.olhos.map((o) => ({
                      valor: o.escuro,
                      nome: o.nome,
                      cor: `linear-gradient(${o.escuro} 35%, ${o.claro})`
                    }))}
                    onEscolher={(olhos) => vestir({ olhos })}
                  />
                </>
              )}

              {aba === 'roupa' && (
                <>
                  <Escolha
                    legenda="Cor da roupa"
                    valor={ficha.corRoupa ?? roupa.cores[0]}
                    opcoes={coresRoupa}
                    onEscolher={(corRoupa) => vestir({ corRoupa })}
                  >
                    {outraCor(
                      ficha.corRoupa ?? roupa.cores[0],
                      coresRoupa.map((c) => c.valor),
                      (corRoupa) => vestir({ corRoupa })
                    )}
                  </Escolha>
                  <Escolha
                    legenda="Peça"
                    valor={ficha.roupa}
                    opcoes={pecas.roupas.map((r) => ({
                      valor: r.id,
                      nome: r.nome,
                      miniatura: miniatura({ roupa: r.id, corRoupa: undefined }, SO_CORPO)
                    }))}
                    // A peça nova chega na cor dela.
                    onEscolher={(nova) => vestir({ roupa: nova, corRoupa: undefined })}
                  />
                </>
              )}

              {aba === 'detalhes' && (
                <>
                  <Escolha
                    legenda="Acessório"
                    valor={ficha.acessorio}
                    opcoes={pecas.acessorios.map((a) => ({
                      valor: a.id,
                      nome: a.nome,
                      miniatura: miniatura({ acessorio: a.id }, SO_CABECA)
                    }))}
                    onEscolher={(acessorio) => vestir({ acessorio })}
                  />
                  <fieldset className="vestir-grupo vestir-marcas">
                    <legend>Também</legend>
                    {(
                      [
                        ['oculos', 'Óculos'],
                        ['barba', 'Barba'],
                        ['rugas', 'Marcas de idade']
                      ] as const
                    ).map(([campo, rotulo]) => (
                      <label key={campo}>
                        <input
                          type="checkbox"
                          checked={ficha[campo] ?? false}
                          onChange={(e) => vestir({ [campo]: e.target.checked })}
                        />
                        {rotulo}
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
            </div>
          </div>
        </div>

        <footer className="modal-actions">
          <button type="button" className="toolbar-button" onClick={onCancelar}>
            Cancelar
          </button>
          <button type="button" className="toolbar-button toolbar-button--primary" onClick={concluir}>
            {mudar ? 'Salvar' : 'Criar'}
          </button>
        </footer>
      </div>
    </div>
  )
}
