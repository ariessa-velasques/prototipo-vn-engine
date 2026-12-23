import { useEffect, useRef, useState, type JSX } from 'react'
import type { AjusteSprite, CharacterDefinition, ImageAsset } from '../types'
import { QUADRO, ajusteAutomatico, redimensionar, urlAjustada } from '../ajuste'
import { medirImagem, type MedidaImagem } from '../medirImagem'
import { idDoPersonagem, nomeDoSprite, normalizarExpressao, sugerirNomes } from '../nomeSprite'
import { useDialogo } from '../useDialogo'

/**
 * O que a janela pergunta além da posição:
 * - personagem novo: o nome dele e a expressão de cada imagem;
 * - expressão nova de alguém: só a expressão;
 * - mudar a posição: nada.
 */
export type ModoPosicionar =
  | { tipo: 'personagem' }
  | { tipo: 'expressao'; pessoa: CharacterDefinition }
  | { tipo: 'posicao'; pessoa: CharacterDefinition }

interface SpriteAdjusterProps {
  modo: ModoPosicionar
  imagens: ImageAsset[]
  /** Personagens que já existem, de onde sai a referência ao fundo. */
  existentes: CharacterDefinition[]
  /** Nomes de desenhos provisórios (ADR-0050): a imagem nova os substitui. */
  provisorias: string[]
  /** Devolve as imagens com a posição e o nome da convenção (ADR-0016). */
  onConcluir: (prontas: ImageAsset[]) => void
  onCancelar: () => void
}

/** Imagens posicionadas de uma vez: expressões iguais em tamanho. */
interface Etapa {
  imagens: ImageAsset[]
  medida: MedidaImagem
}

const TAMANHO_MIN = 200
const TAMANHO_MAX = 4000
const PASSO_TECLA = 5

/**
 * R1: posicionar o personagem ao importar, como se faz com uma foto de
 * perfil (ADR-0040): arrastar, dar zoom e concluir. Com o teclado, as
 * setas movem a imagem. O escritor diz quem é e que expressão mostra; o
 * nome da convenção quem monta é a ferramenta (ADR-0041, ADR-0042).
 */
export function SpriteAdjuster({
  modo,
  imagens,
  existentes,
  provisorias,
  onConcluir,
  onCancelar
}: SpriteAdjusterProps): JSX.Element {
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [ajustes, setAjustes] = useState<AjusteSprite[]>([])
  const [n, setN] = useState(0)
  const [erro, setErro] = useState('')
  /** Nome do personagem em cada etapa; só no modo 'personagem'. */
  const [nomes, setNomes] = useState<string[]>([])
  /** Expressão digitada para cada imagem, por id. */
  const [expressoes, setExpressoes] = useState<Record<string, string>>({})
  /** Imagem mostrada no quadro, quando a etapa tem várias. */
  const [visivelId, setVisivelId] = useState('')
  const primeiroCampo = useRef<HTMLInputElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const arraste = useRef<{ px: number; py: number; inicio: AjusteSprite } | null>(null)
  const janela = useDialogo(true, onCancelar)

  useEffect(() => {
    let vivo = true
    Promise.all(imagens.map((i) => medirImagem(i.url)))
      .then((medidas) => {
        if (!vivo) return
        const grupos = new Map<string, Etapa>()
        const digitadas: Record<string, string> = {}
        imagens.forEach((imagem, i) => {
          const m = medidas[i]
          const sugestao = sugerirNomes(imagem.label)
          if (modo.tipo === 'personagem')
            digitadas[imagem.id] = sugestao.expressao || (i === 0 ? 'Normal' : '')
          // Sem nome reconhecível, não dá para saber se são da mesma
          // pessoa: cada imagem tem a sua etapa.
          const pessoa =
            modo.tipo !== 'personagem' ? '' : sugestao.personagem.toLowerCase() || imagem.id
          const chave = `${pessoa} ${m.largura}x${m.altura}`
          const grupo = grupos.get(chave)
          if (grupo) grupo.imagens.push(imagem)
          else grupos.set(chave, { imagens: [imagem], medida: m })
        })
        const lista = [...grupos.values()]
        setExpressoes(digitadas)
        setNomes(lista.map((e) => sugerirNomes(e.imagens[0].label).personagem))
        setAjustes(
          lista.map(
            (e) => e.imagens[0].ajuste ?? ajusteAutomatico(e.medida.proporcao, e.medida.area)
          )
        )
        setEtapas(lista)
      })
      .catch(() => vivo && setErro('Não foi possível abrir esta imagem.'))
    return () => {
      vivo = false
    }
    // As imagens e o modo não mudam enquanto a janela está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagens])

  // Cada etapa começa no primeiro campo ou, sem campos, na imagem.
  useEffect(() => {
    if (etapas.length > 0) (primeiroCampo.current ?? quadro.current)?.focus()
  }, [etapas, n])

  const etapa = etapas[n]
  const ajuste = ajustes[n]
  const ultima = n >= etapas.length - 1
  const visivel = etapa?.imagens.find((i) => i.id === visivelId) ?? etapa?.imagens[0]

  const idsExistentes = existentes.map((d) => d.id)
  const idDaEtapa = (i: number): string =>
    modo.tipo === 'personagem' ? idDoPersonagem(nomes[i] ?? '', idsExistentes) : modo.pessoa.id
  const pessoaId = idDaEtapa(n)
  const jaExiste = existentes.find((d) => d.id === pessoaId)

  // A referência é o próprio personagem, quando ele já tem outra imagem,
  // para todas as expressões ficarem no mesmo lugar.
  const urlsAbertas = imagens.map(urlAjustada)
  const referencia = (
    jaExiste?.expressions.find((e) => !urlsAbertas.includes(e.url)) ?? existentes[0]?.expressions[0]
  )?.url

  /** A imagem entra no lugar de um desenho provisório? */
  function substitui(imagem: ImageAsset): boolean {
    const expressao = expressoes[imagem.id] ?? ''
    return expressao !== '' && provisorias.includes(nomeDoSprite(pessoaId, expressao))
  }

  /** Essa expressão já é de outra imagem do mesmo personagem? */
  function repetida(imagem: ImageAsset): boolean {
    const slug = normalizarExpressao(expressoes[imagem.id] ?? '')
    if (slug === '') return false
    const outras = etapas
      .slice(0, n + 1)
      .flatMap((e, i) => (idDaEtapa(i) === pessoaId ? e.imagens : []))
      .filter((i) => i.id !== imagem.id)
    return (
      ((jaExiste?.expressions.some((e) => normalizarExpressao(e.name) === slug) ?? false) &&
        !substitui(imagem)) ||
      outras.some((i) => normalizarExpressao(expressoes[i.id] ?? '') === slug)
    )
  }

  const pronto =
    ajuste !== undefined &&
    (modo.tipo === 'posicao' ||
      (pessoaId !== '' &&
        etapa.imagens.every(
          (i) => normalizarExpressao(expressoes[i.id] ?? '') !== '' && !repetida(i)
        )))

  function mudarNome(nome: string): void {
    setNomes((antes) => antes.map((v, i) => (i === n ? nome : v)))
    // Mesma pessoa e mesmo tamanho de uma etapa anterior: mesma posição.
    const id = idDoPersonagem(nome, idsExistentes)
    const igual = etapas.findIndex(
      (e, i) =>
        i < n &&
        id !== '' &&
        idDaEtapa(i) === id &&
        e.medida.largura === etapa.medida.largura &&
        e.medida.altura === etapa.medida.altura
    )
    if (igual >= 0) mudar(ajustes[igual])
  }

  function mudar(novo: AjusteSprite): void {
    setAjustes((antes) => antes.map((a, i) => (i === n ? novo : a)))
  }

  function mudarTamanho(altura: number): void {
    mudar(redimensionar(ajuste, Math.min(TAMANHO_MAX, Math.max(TAMANHO_MIN, altura))))
  }

  function aoMover(e: React.PointerEvent): void {
    const a = arraste.current
    if (!a || !quadro.current) return
    const escala = QUADRO.largura / quadro.current.getBoundingClientRect().width
    mudar({
      ...a.inicio,
      x: a.inicio.x + (e.clientX - a.px) * escala,
      y: a.inicio.y + (e.clientY - a.py) * escala
    })
  }

  function aoTeclar(e: React.KeyboardEvent): void {
    const dx = { ArrowLeft: -PASSO_TECLA, ArrowRight: PASSO_TECLA }[e.key] ?? 0
    const dy = { ArrowUp: -PASSO_TECLA, ArrowDown: PASSO_TECLA }[e.key] ?? 0
    if (!ajuste || (!dx && !dy)) return
    e.preventDefault()
    mudar({ ...ajuste, x: ajuste.x + dx, y: ajuste.y + dy })
  }

  function avancar(): void {
    if (!pronto) return
    if (!ultima) {
      setN(n + 1)
      return
    }
    onConcluir(
      etapas.flatMap((e, i) =>
        e.imagens.map((im) => ({
          ...im,
          ajuste: ajustes[i],
          label: modo.tipo === 'posicao' ? im.label : nomeDoSprite(idDaEtapa(i), expressoes[im.id])
        }))
      )
    )
  }

  const largura = ajuste ? ajuste.altura * ajuste.proporcao : 0
  const titulo = {
    personagem: () => 'Novo personagem',
    expressao: (nome: string) => `Nova expressão de ${nome}`,
    posicao: (nome: string) => `Posição de ${nome}`
  }[modo.tipo](modo.tipo === 'personagem' ? '' : modo.pessoa.name)
  const pct = (v: number, total: number): string => `${(v / total) * 100}%`

  return (
    <div className="modal-backdrop">
      <div
        ref={janela}
        className={`modal modal--ajuste ${modo.tipo === 'posicao' ? '' : 'com-campos'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ajuste"
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id="titulo-ajuste">
            {titulo}
            {etapas.length > 1 && ` (${n + 1} de ${etapas.length})`}
          </h2>
        </header>
        {erro && (
          <p role="alert" className="modal-error">
            {erro}
          </p>
        )}

        <div className="ajuste-corpo">
          <div className="ajuste-imagens">
            <div
              ref={quadro}
              className="ajuste-quadro"
              role="group"
              aria-label="Imagem no palco. Use as setas para mover."
              tabIndex={0}
              onKeyDown={aoTeclar}
              onWheel={(e) =>
                ajuste && mudarTamanho(ajuste.altura * (e.deltaY < 0 ? 1.05 : 1 / 1.05))
              }
              onPointerDown={(e) => {
                if (!ajuste) return
                e.currentTarget.setPointerCapture(e.pointerId)
                arraste.current = { px: e.clientX, py: e.clientY, inicio: ajuste }
              }}
              onPointerMove={aoMover}
              onPointerUp={() => (arraste.current = null)}
              onPointerCancel={() => (arraste.current = null)}
            >
              {etapa && referencia && (
                <img className="ajuste-referencia" src={referencia} alt="" draggable={false} />
              )}
              {ajuste && (
                <img
                  className="ajuste-imagem"
                  src={visivel?.url}
                  alt=""
                  draggable={false}
                  style={{
                    left: pct(ajuste.x - largura / 2, QUADRO.largura),
                    top: pct(ajuste.y - ajuste.altura / 2, QUADRO.altura),
                    width: pct(largura, QUADRO.largura),
                    height: pct(ajuste.altura, QUADRO.altura)
                  }}
                />
              )}
            </div>

            <label className="ajuste-zoom">
              <span aria-hidden="true">−</span>
              <input
                type="range"
                aria-label="Tamanho"
                min={TAMANHO_MIN}
                max={TAMANHO_MAX}
                step={10}
                disabled={!ajuste}
                value={ajuste?.altura ?? TAMANHO_MIN}
                onChange={(e) => mudarTamanho(Number(e.target.value))}
              />
              <span aria-hidden="true">+</span>
            </label>
          </div>

          {modo.tipo !== 'posicao' && etapa && (
            <div className="ajuste-campos">
              {modo.tipo === 'personagem' && (
                <div className="menu-editor-field">
                  <label htmlFor="nome-personagem">Nome do personagem</label>
                  <input
                    ref={primeiroCampo}
                    id="nome-personagem"
                    type="text"
                    value={nomes[n]}
                    maxLength={40}
                    placeholder="Ex.: Maria"
                    onChange={(e) => mudarNome(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && avancar()}
                  />
                  {jaExiste && (
                    <span className="panel-hint">
                      {jaExiste.name} já existe: a imagem entra como expressão nova.
                    </span>
                  )}
                </div>
              )}
              {etapa.imagens.map((imagem, i) => (
                <div key={imagem.id} className="menu-editor-field">
                  <label htmlFor={`expressao-${i}`}>
                    {etapa.imagens.length > 1 ? `Expressão ${i + 1}` : 'Que expressão é esta?'}
                  </label>
                  <input
                    ref={i === 0 && modo.tipo === 'expressao' ? primeiroCampo : undefined}
                    id={`expressao-${i}`}
                    type="text"
                    value={expressoes[imagem.id] ?? ''}
                    maxLength={30}
                    placeholder="Ex.: feliz"
                    aria-invalid={repetida(imagem)}
                    aria-describedby={repetida(imagem) ? `repetida-${i}` : undefined}
                    onFocus={() => setVisivelId(imagem.id)}
                    onChange={(e) =>
                      setExpressoes((antes) => ({ ...antes, [imagem.id]: e.target.value }))
                    }
                    onKeyDown={(e) => e.key === 'Enter' && avancar()}
                  />
                  {substitui(imagem) && !repetida(imagem) && (
                    <span className="panel-hint">Entra no lugar do desenho provisório.</span>
                  )}
                  {repetida(imagem) && (
                    <p id={`repetida-${i}`} role="alert" className="modal-error">
                      Esse personagem já tem essa expressão. Escolha outro nome.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="modal-actions">
          <button type="button" className="toolbar-button" onClick={onCancelar}>
            Cancelar
          </button>
          {n > 0 && (
            <button type="button" className="toolbar-button" onClick={() => setN(n - 1)}>
              Voltar
            </button>
          )}
          <button
            type="button"
            className="toolbar-button toolbar-button--primary"
            disabled={!pronto}
            onClick={avancar}
          >
            {ultima ? 'Concluir' : 'Próximo'}
          </button>
        </footer>
      </div>
    </div>
  )
}
