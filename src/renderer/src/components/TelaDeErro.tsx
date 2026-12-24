import { Component, type ReactNode } from 'react'

/**
 * Uma falha inesperada mostra esta tela em vez de uma janela em branco
 * (ADR-0055). O texto do erro aparece para poder ser enviado a quem cuida
 * da ferramenta; nada é enviado sozinho (R3).
 */
export class TelaDeErro extends Component<{ children: ReactNode }, { erro: string | null }> {
  state = { erro: null as string | null }

  static getDerivedStateFromError(erro: unknown): { erro: string } {
    return { erro: erro instanceof Error ? (erro.stack ?? erro.message) : String(erro) }
  }

  render(): ReactNode {
    if (this.state.erro === null) return this.props.children
    return (
      <main className="tela-erro" role="alert">
        <h1>Algo deu errado</h1>
        <p>
          O projeto continua guardado como estava no último salvamento. Clique em Recomeçar para
          abrir de novo.
        </p>
        <button
          type="button"
          className="toolbar-button toolbar-button--primary"
          onClick={() => location.reload()}
        >
          Recomeçar
        </button>
        <details>
          <summary>Detalhes do erro</summary>
          <pre>{this.state.erro}</pre>
        </details>
      </main>
    )
  }
}
