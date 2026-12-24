import { useRef, useState, type JSX } from 'react'
import type { ImageAsset } from '../types'
import { importarImagens } from '../importarImagens'
import { useDialogo } from '../useDialogo'

/** Uma opção da galeria: um fundo ou um personagem. */
export interface ItemGaleria {
  id: string
  nome: string
  url: string
  /** Linha menor sob o nome, ex.: "6 expressões". */
  detalhe?: string
}

interface AssetGalleryProps {
  titulo: string
  dica: string
  itens: ItemGaleria[]
  /** Já estão no projeto: aparecem, mas não podem ser escolhidos de novo. */
  noProjeto: string[]
  formato: 'fundo' | 'retrato'
  /**
   * Guarda as imagens importadas e devolve os ids dos itens que elas
   * formam; vazio se o escritor desistiu.
   */
  onImportar: (imagens: ImageAsset[]) => string[] | Promise<string[]>
  /** Botão a mais no começo da grade; devolve ids como `onImportar`. */
  criar?: { nome: string; onCriar: () => Promise<string[]> }
  onAdicionar: (ids: string[]) => void
  onFechar: () => void
}

/**
 * R1: a galeria, numa janela aberta pelo botão "+ Adicionar" dos painéis
 * (ADR-0038). O escritor marca uma ou várias imagens e as leva para o
 * projeto. Usada para fundos e para personagens.
 */
export function AssetGallery({
  titulo,
  dica,
  itens,
  noProjeto,
  formato,
  onImportar,
  criar,
  onAdicionar,
  onFechar
}: AssetGalleryProps): JSX.Element {
  const [marcados, setMarcados] = useState<string[]>([])
  // Os recém-importados vão para o começo, para não se perderem no fim.
  const [importados, setImportados] = useState<string[]>([])
  const [erro, setErro] = useState('')
  const entrada = useRef<HTMLInputElement>(null)
  const janela = useDialogo(true, onFechar)

  const ordenados = [
    ...itens.filter((i) => importados.includes(i.id)),
    ...itens.filter((i) => !importados.includes(i.id))
  ]

  function alternar(id: string): void {
    setMarcados((atual) =>
      atual.includes(id) ? atual.filter((outro) => outro !== id) : [...atual, id]
    )
  }

  /** Itens novos vão para o começo da grade, já marcados. */
  function receber(ids: string[]): void {
    setImportados((atual) => [...new Set([...ids, ...atual])])
    setMarcados((atual) => [...new Set([...atual, ...ids.filter((id) => !noProjeto.includes(id))])])
  }

  async function importar(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const arquivos = [...(event.target.files ?? [])]
    event.target.value = ''
    if (arquivos.length === 0) return
    try {
      const ids = await onImportar(await importarImagens(arquivos))
      setErro('')
      receber(ids)
    } catch {
      setErro('Não foi possível ler uma das imagens. Use PNG, JPG ou WebP.')
    }
  }

  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div
        ref={janela}
        className="modal modal--galeria"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-galeria"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="titulo-galeria">{titulo}</h2>
          <button
            type="button"
            className="entry-remove"
            title="Fechar"
            aria-label="Fechar"
            onClick={onFechar}
          >
            ✕
          </button>
        </header>
        <p className="modal-hint">{dica}</p>
        {erro && (
          <p role="alert" className="modal-error">
            {erro}
          </p>
        )}

        <ul className={`galeria-grade galeria-grade--${formato}`}>
          {criar && (
            <li>
              <button
                type="button"
                className="galeria-criar"
                onClick={async () => receber(await criar.onCriar())}
              >
                <span aria-hidden="true">+</span>
                {criar.nome}
              </button>
            </li>
          )}
          {ordenados.map((item) => {
            const jaEsta = noProjeto.includes(item.id)
            const marcado = marcados.includes(item.id)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`gallery-item gallery-item--${formato} ${marcado ? 'is-selected' : ''}`}
                  aria-pressed={marcado}
                  disabled={jaEsta}
                  onClick={() => alternar(item.id)}
                >
                  <img src={item.url} alt="" draggable={false} />
                  <span className="gallery-item-label">{item.nome}</span>
                  {(jaEsta || item.detalhe) && (
                    <span className="gallery-item-detalhe">
                      {jaEsta ? 'já está no projeto' : item.detalhe}
                    </span>
                  )}
                  {marcado && (
                    <span className="gallery-item-marca" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        <footer className="galeria-rodape">
          <button
            type="button"
            className="toolbar-button"
            onClick={() => entrada.current?.click()}
          >
            Importar do computador…
          </button>
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={importar}
          />
          <button type="button" className="toolbar-button" onClick={onFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--primary"
            disabled={marcados.length === 0}
            onClick={() => {
              onAdicionar(marcados)
              onFechar()
            }}
          >
            {marcados.length > 0 ? `Adicionar (${marcados.length})` : 'Adicionar'}
          </button>
        </footer>
      </div>
    </div>
  )
}
