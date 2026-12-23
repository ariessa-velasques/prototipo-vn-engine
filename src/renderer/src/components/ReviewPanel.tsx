import type { JSX } from 'react'
import type { Scene } from '../types'
import type { Aviso, NivelAviso } from '../revisao'

interface ReviewPanelProps {
  avisos: Aviso[]
  scenes: Scene[]
  /** Abre a cena no editor, com a fala do aviso já selecionada. */
  onAbrir: (sceneId: string, entryId?: string) => void
}

const NIVEIS: { nivel: NivelAviso; titulo: string; explicacao: string }[] = [
  {
    nivel: 'problema',
    titulo: 'Problemas',
    explicacao: 'O jogo trava, acaba antes da hora ou mostra algo faltando.'
  },
  {
    nivel: 'atencao',
    titulo: 'Vale conferir',
    explicacao: 'O jogo funciona, mas talvez não seja o que você queria.'
  },
  {
    nivel: 'dica',
    titulo: 'Para mais gente poder jogar',
    explicacao: 'Ajuda quem joga com leitor de tela.'
  }
]

/**
 * Revisão da história (ADR-0034): lista as pontas soltas e leva até cada
 * uma. Não corrige nada sozinha — a decisão é sempre do escritor (R2).
 */
export function ReviewPanel({ avisos, scenes, onAbrir }: ReviewPanelProps): JSX.Element {
  const titulos = new Map(scenes.map((c) => [c.id, c.title]))

  return (
    <main className="revisao">
      <h2 className="revisao-titulo">Revisão da história</h2>
      <p className="panel-hint">
        A ferramenta procura pontas soltas, como uma opção sem destino. Ela não lê o sentido
        do texto, não usa IA e não muda nada: quem decide é você.
      </p>

      {avisos.length === 0 && (
        <p className="modal-success">Nenhuma ponta solta encontrada.</p>
      )}

      {NIVEIS.map(({ nivel, titulo, explicacao }) => {
        const doNivel = avisos.filter((a) => a.nivel === nivel)
        if (doNivel.length === 0) return null
        return (
          <section key={nivel} className={`revisao-grupo revisao-grupo--${nivel}`}>
            <h3>
              {titulo} ({doNivel.length})
            </h3>
            <p className="panel-hint">{explicacao}</p>
            <ul>
              {doNivel.map((aviso) => {
                const cena = titulos.get(aviso.sceneId) || 'Cena sem nome'
                return (
                  <li key={aviso.id} className="revisao-item">
                    <div>
                      <span className="revisao-cena">{cena}</span>
                      <span>{aviso.texto}</span>
                    </div>
                    <button
                      type="button"
                      className="toolbar-button"
                      aria-label={`Abrir a cena ${cena}: ${aviso.texto}`}
                      onClick={() => onAbrir(aviso.sceneId, aviso.entryId)}
                    >
                      Abrir a cena
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </main>
  )
}
