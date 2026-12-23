import { useEffect, useRef, useState, type JSX } from 'react'
import type { AjusteSprite, CharacterDefinition, ImageAsset } from '../types'
import { QUADRO, TOPO_CABECA, ajusteAutomatico, redimensionar } from '../ajuste'
import { medirImagem, type MedidaImagem } from '../medirImagem'
import { parseCharacterFileName } from '../characters'
import { useDialogo } from '../useDialogo'

interface SpriteAdjusterProps {
  nome: string
  /** Imagens importadas deste personagem, uma por expressão. */
  imagens: ImageAsset[]
  /** Personagens embutidos, que servem de referência. */
  referencias: CharacterDefinition[]
  /** Rótulo do botão que sai sem ajustar ("Pular" logo após importar). */
  rotuloSair: string
  onSalvar: (ajustes: Record<string, AjusteSprite>) => void
  onFechar: () => void
}

type Ajustes = Record<string, AjusteSprite>

/**
 * R1: ajuste visual de um personagem importado (ADR-0039). Um personagem
 * da galeria aparece atrás, com opacidade baixa, e o escritor arrasta e
 * redimensiona o seu até os dois combinarem.
 *
 * Tudo o que se faz arrastando também se faz pelos controles deslizantes,
 * com o teclado ou com cliques.
 */
export function SpriteAdjuster({
  nome,
  imagens,
  referencias,
  rotuloSair,
  onSalvar,
  onFechar
}: SpriteAdjusterProps): JSX.Element {
  const [medidas, setMedidas] = useState<Record<string, MedidaImagem> | null>(null)
  const [ajustes, setAjustes] = useState<Ajustes>({})
  const [atualId, setAtualId] = useState(imagens[0].id)
  const [juntas, setJuntas] = useState(true)
  const [referenciaId, setReferenciaId] = useState(referencias[0]?.id ?? '')
  const [naFrente, setNaFrente] = useState(false)
  const [erro, setErro] = useState('')
  const quadro = useRef<HTMLDivElement>(null)
  const arraste = useRef<{ px: number; py: number; inicio: AjusteSprite } | null>(null)
  const janela = useDialogo(true, onFechar)

  // Mede uma vez, ao abrir. Quem já foi ajustado abre como estava.
  useEffect(() => {
    let vivo = true
    Promise.all(imagens.map((i) => medirImagem(i.url)))
      .then((lista) => {
        if (!vivo) return
        const mesmaMedida = lista.every(
          (m) => m.largura === lista[0].largura && m.altura === lista[0].altura
        )
        const iniciais = imagens.map(
          (imagem, i) =>
            imagem.ajuste ??
            // Expressões do mesmo tamanho partem iguais: medir cada uma
            // faria o personagem pular ao mudar de expressão.
            ajusteAutomatico(lista[i].proporcao, lista[mesmaMedida ? 0 : i].area)
        )
        const iguais = iniciais.every(
          (a) =>
            a.x === iniciais[0].x && a.y === iniciais[0].y && a.altura === iniciais[0].altura
        )
        setJuntas(iguais)
        setMedidas(Object.fromEntries(imagens.map((imagem, i) => [imagem.id, lista[i]])))
        setAjustes(Object.fromEntries(imagens.map((imagem, i) => [imagem.id, iniciais[i]])))
      })
      .catch(() => vivo && setErro('Não foi possível abrir esta imagem para ajustar.'))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const atual = imagens.find((i) => i.id === atualId) ?? imagens[0]
  const ajuste = ajustes[atual.id]
  const medida = medidas?.[atual.id]
  const referencia = referencias.find((r) => r.id === referenciaId)

  function mudar(novo: AjusteSprite): void {
    setAjustes((antes) => {
      if (!juntas) return { ...antes, [atual.id]: novo }
      // A proporção é do arquivo de cada expressão; o resto é comum.
      return Object.fromEntries(
        Object.entries(antes).map(([id, a]) => [id, { ...novo, proporcao: a.proporcao }])
      )
    })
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

  const largura = ajuste ? ajuste.altura * ajuste.proporcao : 0
  const pct = (v: number, total: number): string => `${(v / total) * 100}%`

  const imagemReferencia = referencia && (
    <img
      className="ajuste-referencia"
      src={referencia.expressions[0]?.url}
      alt=""
      draggable={false}
    />
  )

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
          <h2 id="titulo-ajuste">Ajustar {nome}</h2>
        </header>
        <p className="modal-hint">
          Arraste a imagem até ela combinar com o personagem apagado ao fundo. Assim, todos
          ficam do mesmo tamanho no palco.
        </p>
        {erro && (
          <p role="alert" className="modal-error">
            {erro}
          </p>
        )}

        <div className="ajuste-corpo">
          <div
            ref={quadro}
            className="ajuste-quadro"
            onPointerDown={(e) => {
              if (!ajuste) return
              e.currentTarget.setPointerCapture(e.pointerId)
              arraste.current = { px: e.clientX, py: e.clientY, inicio: ajuste }
            }}
            onPointerMove={aoMover}
            onPointerUp={() => (arraste.current = null)}
            onPointerCancel={() => (arraste.current = null)}
          >
            {!naFrente && imagemReferencia}
            {ajuste && (
              <img
                className="ajuste-imagem"
                src={atual.url}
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
            {naFrente && imagemReferencia}
            <span className="ajuste-guia ajuste-guia--centro" />
            <span
              className="ajuste-guia ajuste-guia--topo"
              style={{ top: pct(TOPO_CABECA, QUADRO.altura) }}
            />
          </div>

          <div className="ajuste-controles">
            <label>
              Personagem de referência
              <select value={referenciaId} onChange={(e) => setReferenciaId(e.target.value)}>
                {referencias.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
                <option value="">Nenhum</option>
              </select>
            </label>
            <label className="ajuste-marcar">
              <input
                type="checkbox"
                checked={naFrente}
                disabled={!referencia}
                onChange={(e) => setNaFrente(e.target.checked)}
              />
              Mostrar a referência na frente
            </label>

            {imagens.length > 1 && (
              <>
                <label>
                  Expressão
                  <select value={atual.id} onChange={(e) => setAtualId(e.target.value)}>
                    {imagens.map((i) => (
                      <option key={i.id} value={i.id}>
                        {parseCharacterFileName(i.label).expression}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ajuste-marcar">
                  <input
                    type="checkbox"
                    checked={juntas}
                    onChange={(e) => setJuntas(e.target.checked)}
                  />
                  Ajustar todas as expressões juntas
                </label>
              </>
            )}

            {ajuste && medida && (
              <>
                <label>
                  Tamanho
                  <input
                    type="range"
                    min={200}
                    max={4000}
                    step={10}
                    value={ajuste.altura}
                    aria-valuetext={`${Math.round((ajuste.altura / QUADRO.altura) * 100)}% da altura do quadro`}
                    onChange={(e) => mudar(redimensionar(ajuste, Number(e.target.value)))}
                  />
                </label>
                <label>
                  Para os lados
                  <input
                    type="range"
                    min={-largura / 2}
                    max={QUADRO.largura + largura / 2}
                    step={2}
                    value={ajuste.x}
                    onChange={(e) => mudar({ ...ajuste, x: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Para cima e para baixo
                  <input
                    type="range"
                    min={-ajuste.altura / 2}
                    max={QUADRO.altura + ajuste.altura / 2}
                    step={2}
                    value={ajuste.y}
                    onChange={(e) => mudar({ ...ajuste, y: Number(e.target.value) })}
                  />
                </label>
                <button
                  type="button"
                  className="toolbar-button"
                  onClick={() => mudar(ajusteAutomatico(medida.proporcao, medida.area))}
                >
                  Centralizar sozinho
                </button>
                {!medida.temTransparencia && (
                  <p className="ajuste-aviso">
                    Esta imagem não tem fundo transparente: no jogo, o retângulo inteiro vai
                    aparecer sobre o cenário.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <footer className="modal-actions">
          <button type="button" className="toolbar-button" onClick={onFechar}>
            {rotuloSair}
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--primary"
            disabled={!ajuste}
            onClick={() => {
              onSalvar(ajustes)
              onFechar()
            }}
          >
            Salvar ajuste
          </button>
        </footer>
      </div>
    </div>
  )
}
