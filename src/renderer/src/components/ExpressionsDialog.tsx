import { useState, type JSX } from 'react'
import type { CharacterDefinition, CharacterExpression } from '../types'
import { useDialogo } from '../useDialogo'

interface ExpressionsDialogProps {
  pessoa: CharacterDefinition
  /** Só as importadas podem ser mudadas; as da galeria são fixas. */
  importada: (expressao: CharacterExpression) => boolean
  /** Em quantas falas da história a expressão aparece. */
  falasCom: (expressao: string) => number
  onAdicionar: () => void
  onMudarPosicao: (expressao: CharacterExpression) => void
  onApagar: (expressao: string, substituta: string) => void
  onFechar: () => void
}

/**
 * R1: expressões de um personagem, para conferir, mudar a posição ou
 * apagar (ADR-0042). Fica numa janela própria, e não no painel da cena,
 * porque o que se faz aqui vale para a história inteira.
 */
export function ExpressionsDialog({
  pessoa,
  importada,
  falasCom,
  onAdicionar,
  onMudarPosicao,
  onApagar,
  onFechar
}: ExpressionsDialogProps): JSX.Element {
  const [aApagar, setAApagar] = useState<CharacterExpression | null>(null)
  const janela = useDialogo(true, onFechar)
  const substituta = pessoa.expressions.find((e) => e.name !== aApagar?.name)
  const falas = aApagar ? falasCom(aApagar.name) : 0

  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div
        ref={janela}
        className="modal modal--galeria"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-expressoes"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="titulo-expressoes">Expressões de {pessoa.name}</h2>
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
        <p className="modal-hint">O que você muda aqui vale para todas as cenas da história.</p>

        <ul className="galeria-grade">
          {pessoa.expressions.map((expressao) => (
            <li key={expressao.name} className="gallery-item gallery-item--retrato expressao">
              <img src={expressao.url} alt="" draggable={false} />
              <span className="gallery-item-label">{expressao.label}</span>
              {importada(expressao) ? (
                <div className="expressao-acoes">
                  <button
                    type="button"
                    className="lugar"
                    aria-label={`Mudar a posição de ${expressao.label}`}
                    onClick={() => onMudarPosicao(expressao)}
                  >
                    Posição
                  </button>
                  {pessoa.expressions.length > 1 && (
                    <button
                      type="button"
                      className="lugar"
                      aria-label={`Apagar ${expressao.label}`}
                      onClick={() => setAApagar(expressao)}
                    >
                      Apagar
                    </button>
                  )}
                </div>
              ) : (
                <span className="gallery-item-detalhe">da galeria</span>
              )}
            </li>
          ))}
        </ul>

        {aApagar && substituta ? (
          <footer className="galeria-rodape" role="alert">
            <p className="galeria-pergunta">
              Apagar “{aApagar.label}”?
              {falas > 0 &&
                ` ${falas === 1 ? '1 fala passa' : `${falas} falas passam`} a usar “${substituta.label}”.`}
            </p>
            <button type="button" className="toolbar-button" onClick={() => setAApagar(null)}>
              Não apagar
            </button>
            <button
              type="button"
              className="toolbar-button toolbar-button--primary"
              onClick={() => {
                onApagar(aApagar.name, substituta.name)
                setAApagar(null)
                janela.current?.focus()
              }}
            >
              Apagar
            </button>
          </footer>
        ) : (
          <footer className="galeria-rodape">
            <button type="button" className="toolbar-button" onClick={onAdicionar}>
              + Expressão
            </button>
            <button
              type="button"
              className="toolbar-button toolbar-button--primary"
              onClick={onFechar}
            >
              Pronto
            </button>
          </footer>
        )}
      </div>
    </div>
  )
}
