import { useEffect, useRef, useState, type JSX } from 'react'
import type { AjusteSprite, CharacterDefinition, ImageAsset } from '../types'
import { QUADRO, ajusteAutomatico, redimensionar } from '../ajuste'
import { medirImagem, type MedidaImagem } from '../medirImagem'
import { parseCharacterFileName } from '../characters'
import { normalizarExpressao } from '../nomeSprite'
import { useDialogo } from '../useDialogo'

interface SpriteAdjusterProps {
  /** Imagens que o escritor acabou de escolher no computador. */
  imagens: ImageAsset[]
  /** Personagens que já existem, de onde sai a referência ao fundo. */
  existentes: CharacterDefinition[]
  /**
   * Presente ao adicionar uma expressão pelo cartão do personagem: a
   * janela pede o nome dela (ADR-0041).
   */
  expressaoDe?: CharacterDefinition
  /** Devolve as imagens já com a posição, e o nome da expressão pedida. */
  onConcluir: (prontas: ImageAsset[], expressao: string) => void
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
 * setas movem a imagem.
 */
export function SpriteAdjuster({
  imagens,
  existentes,
  expressaoDe,
  onConcluir,
  onCancelar
}: SpriteAdjusterProps): JSX.Element {
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [ajustes, setAjustes] = useState<AjusteSprite[]>([])
  const [n, setN] = useState(0)
  const [erro, setErro] = useState('')
  const [expressao, setExpressao] = useState('')
  const quadro = useRef<HTMLDivElement>(null)
  const arraste = useRef<{ px: number; py: number; inicio: AjusteSprite } | null>(null)
  const janela = useDialogo(true, onCancelar)

  useEffect(() => {
    let vivo = true
    Promise.all(imagens.map((i) => medirImagem(i.url)))
      .then((medidas) => {
        if (!vivo) return
        const grupos = new Map<string, Etapa>()
        imagens.forEach((imagem, i) => {
          const m = medidas[i]
          const pessoa = parseCharacterFileName(imagem.label).characterId
          const chave = `${pessoa} ${m.largura}x${m.altura}`
          const grupo = grupos.get(chave)
          if (grupo) grupo.imagens.push(imagem)
          else grupos.set(chave, { imagens: [imagem], medida: m })
        })
        const lista = [...grupos.values()]
        setEtapas(lista)
        setAjustes(lista.map((e) => ajusteAutomatico(e.medida.proporcao, e.medida.area)))
      })
      .catch(() => vivo && setErro('Não foi possível abrir esta imagem.'))
    return () => {
      vivo = false
    }
  }, [imagens])

  const etapa = etapas[n]
  const ajuste = ajustes[n]
  // Expressão nova de quem já existe: a referência é o próprio personagem,
  // para todas as expressões ficarem no mesmo lugar.
  const pessoaId = etapa && parseCharacterFileName(etapa.imagens[0].label).characterId
  const referencia = (existentes.find((d) => d.id === pessoaId) ?? existentes[0])?.expressions[0]
    ?.url
  const ultima = n >= etapas.length - 1

  const slug = normalizarExpressao(expressao)
  const repetida = expressaoDe?.expressions.some((e) => e.name === slug) ?? false
  const pronto = ajuste !== undefined && (!expressaoDe || (slug !== '' && !repetida))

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
      etapas.flatMap((e, i) => e.imagens.map((im) => ({ ...im, ajuste: ajustes[i] }))),
      expressao
    )
  }

  const largura = ajuste ? ajuste.altura * ajuste.proporcao : 0
  const pct = (v: number, total: number): string => `${(v / total) * 100}%`

  return (
    <div className="modal-backdrop">
      <div
        ref={janela}
        className="modal modal--ajuste"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ajuste"
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2 id="titulo-ajuste">
            {expressaoDe ? `Nova expressão de ${expressaoDe.name}` : 'Posicionar personagem'}
            {etapas.length > 1 && ` (${n + 1} de ${etapas.length})`}
          </h2>
        </header>
        {erro && (
          <p role="alert" className="modal-error">
            {erro}
          </p>
        )}

        <div
          ref={quadro}
          className="ajuste-quadro"
          role="group"
          aria-label="Imagem no palco. Use as setas para mover."
          tabIndex={0}
          data-foco-inicial={expressaoDe ? undefined : true}
          onKeyDown={aoTeclar}
          onWheel={(e) => ajuste && mudarTamanho(ajuste.altura * (e.deltaY < 0 ? 1.05 : 1 / 1.05))}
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
              src={etapa.imagens[0].url}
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

        {expressaoDe && (
          <div className="menu-editor-field">
            <label htmlFor="nome-expressao">Que expressão é esta?</label>
            <input
              id="nome-expressao"
              type="text"
              data-foco-inicial
              value={expressao}
              maxLength={30}
              placeholder="Ex.: feliz"
              aria-invalid={repetida}
              aria-describedby={repetida ? 'expressao-repetida' : undefined}
              onChange={(e) => setExpressao(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && avancar()}
            />
            {repetida && (
              <p id="expressao-repetida" role="alert" className="modal-error">
                {expressaoDe.name} já tem essa expressão. Escolha outro nome.
              </p>
            )}
          </div>
        )}

        <footer className="modal-actions">
          <button type="button" className="toolbar-button" onClick={onCancelar}>
            Cancelar
          </button>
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
