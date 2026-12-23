import type { JSX } from 'react'
import type { RoteiroLido } from '../roteiro/ler'
import { useDialogo } from '../useDialogo'

interface ScriptImportDialogProps {
  lido: RoteiroLido
  onAbrir: () => void
  onClose: () => void
}

/**
 * O que conferir num roteiro em texto antes de virar projeto (ADR-0052).
 * Só aparece quando há algo a dizer; nada ali impede de importar.
 */
export function ScriptImportDialog({ lido, onAbrir, onClose }: ScriptImportDialogProps): JSX.Element {
  const janela = useDialogo(true, onClose)
  const { avisos, projeto } = lido
  const vazio = avisos.some((a) => a.linha === 0)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={janela}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-roteiro"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="titulo-roteiro">
            {vazio
              ? 'Não encontrei uma história neste arquivo'
              : avisos.length === 1
                ? '1 ponto para conferir no roteiro'
                : `${avisos.length} pontos para conferir no roteiro`}
          </h2>
        </header>
        <p className="modal-hint">
          {vazio
            ? 'Use o modelo, na tela de projetos, para ver como escrever.'
            : `Li ${projeto.story.scenes.length} ${projeto.story.scenes.length === 1 ? 'cena' : 'cenas'} de "${projeto.story.title}". Você pode corrigir o texto e importar de novo, ou abrir assim e ajustar na engine.`}
        </p>
        {!vazio && (
          <ul className="roteiro-avisos" tabIndex={0} aria-label="Pontos para conferir">
            {avisos.map((a, i) => (
              <li key={i}>
                <strong>Linha {a.linha}</strong>
                <span>{a.texto}</span>
              </li>
            ))}
          </ul>
        )}
        <footer className="modal-actions">
          <button type="button" className="toolbar-button" onClick={onClose}>
            {vazio ? 'Fechar' : 'Cancelar'}
          </button>
          {!vazio && (
            <button type="button" className="toolbar-button toolbar-button--primary" onClick={onAbrir}>
              Abrir assim mesmo
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}
