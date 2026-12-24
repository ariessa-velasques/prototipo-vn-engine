import { useId, useState, type JSX } from 'react'

interface CampoNomeProps {
  nome: string
  /** Tenta mudar o nome; devolve o motivo quando não dá, ou ''. */
  onMudar: (escrito: string) => string
}

/**
 * Nome do personagem (ADR-0054). Vale ao sair do campo ou com Enter, e não
 * a cada letra: um nome pela metade poderia ser o de outra pessoa.
 */
export function CampoNome({ nome, onMudar }: CampoNomeProps): JSX.Element {
  const id = useId()
  const [escrito, setEscrito] = useState(nome)
  const [erro, setErro] = useState('')
  // O nome também muda por fora do campo, ao desfazer.
  const [anterior, setAnterior] = useState(nome)
  if (nome !== anterior) {
    setAnterior(nome)
    setEscrito(nome)
    setErro('')
  }

  function concluir(): void {
    if (escrito === nome) return setErro('')
    const motivo = onMudar(escrito)
    setErro(motivo)
    // Em branco ou só com símbolos a mais, o nome volta a ser o que vale.
    if (!motivo) setEscrito(nome)
  }

  return (
    <div className="pessoa-nome">
      <label htmlFor={id}>Nome</label>
      <input
        id={id}
        type="text"
        value={escrito}
        maxLength={40}
        aria-invalid={erro !== ''}
        aria-describedby={erro ? `${id}-erro` : undefined}
        onChange={(e) => setEscrito(e.target.value)}
        onBlur={concluir}
        onKeyDown={(e) => {
          if (e.key === 'Enter') concluir()
          if (e.key === 'Escape') {
            setEscrito(nome)
            setErro('')
          }
        }}
      />
      {erro && (
        <p id={`${id}-erro`} role="alert" className="modal-error">
          {erro}
        </p>
      )}
    </div>
  )
}
