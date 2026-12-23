import type { JSX } from 'react'
import { useDialogo } from '../useDialogo'

const GRUPOS: { titulo: string; teclas: [string[], string][] }[] = [
  {
    titulo: 'Em qualquer aba',
    teclas: [
      [['Ctrl', 'Z'], 'Desfazer'],
      [['Ctrl', 'Y'], 'Refazer'],
      [['Ctrl', 'S'], 'Salvar agora'],
      [['Ctrl', '1 a 4'], 'Trocar de aba'],
      [['F5'], 'Jogar do início'],
      [['Shift', 'F5'], 'Jogar a partir desta cena'],
      [['F6'], 'Ir para a próxima parte da tela'],
      [['Ctrl', '+ ou −'], 'Aumentar ou diminuir a tela']
    ]
  },
  {
    titulo: 'Escrevendo',
    teclas: [
      [['Enter'], 'Próxima fala'],
      [['Shift', 'Enter'], 'Pular linha na mesma fala'],
      [['Alt', '↑ ou ↓'], 'Mudar a fala de lugar'],
      [['Ctrl', 'Page Up ou Page Down'], 'Cena anterior ou seguinte']
    ]
  },
  {
    titulo: 'No jogo',
    teclas: [
      [['Espaço, Enter ou →'], 'Avançar'],
      [['←'], 'Voltar uma fala'],
      [['↑ ou ↓'], 'Andar pelas opções'],
      [['Ctrl', 'S'], 'Salvar a partida'],
      [['F1'], 'Opções'],
      [['Esc'], 'Sair do teste']
    ]
  }
]

/** Lista de teclas (ADR-0051): F1, ou "Ver todas" embaixo das falas. */
export function ShortcutsDialog({ onFechar }: { onFechar: () => void }): JSX.Element {
  const janela = useDialogo(true, onFechar)
  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div
        ref={janela}
        className="modal modal--teclas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-teclas"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="titulo-teclas">Teclas</h2>
          <button type="button" className="entry-remove" aria-label="Fechar" onClick={onFechar}>
            ✕
          </button>
        </header>
        <div className="teclas">
          {GRUPOS.map((g) => (
            <section key={g.titulo}>
              <h3>{g.titulo}</h3>
              <dl>
                {g.teclas.map(([teclas, acao]) => (
                  <div key={acao}>
                    <dt>
                      {teclas.map((t) => (
                        <kbd key={t}>{t}</kbd>
                      ))}
                    </dt>
                    <dd>{acao}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
