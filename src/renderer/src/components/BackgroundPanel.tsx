import { useRef, useState, type JSX } from 'react'
import type { ImageAsset } from '../types'
import { AssetGallery } from './AssetGallery'

interface BackgroundPanelProps {
  /** Todos os fundos disponíveis (embutidos + importados). */
  backgrounds: ImageAsset[]
  /** Ids dos fundos adicionados ao projeto (ADR-0038). */
  escolhidos: string[]
  /** Fundo da cena aberta. */
  selectedId: string | null
  onSelect: (id: string | null) => void
  onAdicionar: (ids: string[]) => void
  onRemover: (id: string) => void
  /** Em quantas cenas o fundo aparece; só sai do projeto quando é zero. */
  cenasQueUsam: (id: string) => number
  onImport: (assets: ImageAsset[]) => void
}

/**
 * R1: fundos do projeto. Começa vazio, com um botão que abre a galeria;
 * depois mostra só o que o escritor adicionou (ADR-0038). Clicar num fundo
 * o aplica à cena; clicar de novo o tira.
 */
export function BackgroundPanel({
  backgrounds,
  escolhidos,
  selectedId,
  onSelect,
  onAdicionar,
  onRemover,
  cenasQueUsam,
  onImport
}: BackgroundPanelProps): JSX.Element {
  const [aberta, setAberta] = useState(false)
  const mais = useRef<HTMLButtonElement>(null)

  /** O botão grande some com o primeiro item; o foco vai para o "+". */
  function fecharGaleria(): void {
    setAberta(false)
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) mais.current?.focus()
    })
  }
  const lista = escolhidos
    .map((id) => backgrounds.find((b) => b.id === id))
    .filter((b): b is ImageAsset => b !== undefined)

  return (
    <section className="panel">
      <div className="panel-topo">
        <h2 className="panel-title">Fundo</h2>
        {lista.length > 0 && (
          <button
            ref={mais}
            type="button"
            className="panel-mais"
            aria-label="Adicionar fundo"
            title="Adicionar fundo"
            onClick={() => setAberta(true)}
          >
            +
          </button>
        )}
      </div>

      {lista.length > 0 && (
        <ul className="escolhidos escolhidos--fundos">
          {lista.map((fundo) => {
            const emUso = selectedId === fundo.id
            return (
              <li key={fundo.id} className={`escolhido ${emUso ? 'is-selected' : ''}`}>
                <button
                  type="button"
                  className="escolhido-fundo"
                  aria-pressed={emUso}
                  onClick={() => onSelect(emUso ? null : fundo.id)}
                >
                  <img src={fundo.url} alt="" draggable={false} />
                  <span className="escolhido-nome">{fundo.label}</span>
                </button>
                {cenasQueUsam(fundo.id) === 0 && (
                  <button
                    type="button"
                    className="escolhido-remover"
                    title="Tirar do projeto"
                    aria-label={`Tirar ${fundo.label} do projeto`}
                    onClick={() => onRemover(fundo.id)}
                  >
                    ✕
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {lista.length === 0 && (
        <button type="button" className="adicionar" onClick={() => setAberta(true)}>
          + Adicionar fundo
        </button>
      )}

      {aberta && (
        <AssetGallery
          titulo="Adicionar fundos"
          dica="Marque os lugares que a sua história vai usar. Você pode escolher vários."
          formato="fundo"
          itens={backgrounds.map((b) => ({
            id: b.id,
            nome: b.label,
            url: b.url,
            detalhe: b.imported ? 'importado' : undefined
          }))}
          noProjeto={escolhidos}
          onImportar={(imagens) => {
            onImport(imagens)
            return imagens.map((i) => i.id)
          }}
          onAdicionar={onAdicionar}
          onFechar={fecharGaleria}
        />
      )}
    </section>
  )
}
