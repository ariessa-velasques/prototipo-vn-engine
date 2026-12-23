import type { CSSProperties, JSX } from 'react'
import type { CaixaDialogo, CharacterPosition } from '../types'
import { corDoTexto } from '../caixaDialogo'

interface DialogueBoxProps {
  aparencia: CaixaDialogo
  /** Nome de quem fala (vazio oculta a etiqueta). */
  nome: string
  texto: string
  /** Lugar de quem fala: é para lá que o formato "balão" aponta. */
  lugar?: CharacterPosition
  /** Quantas letras já aparecem (ADR-0047); ausente = todas. */
  visiveis?: number
  /** Mostra a seta de "há mais adiante" no canto da caixa (ADR-0020). */
  seta?: boolean
}

/**
 * A caixa de diálogo, no formato e nas cores escolhidos pelo escritor
 * (ADR-0043). O desenho de cada formato fica no CSS; daqui saem as cores.
 */
export function DialogueBox({
  aparencia,
  nome,
  texto,
  lugar,
  visiveis,
  seta = false
}: DialogueBoxProps): JSX.Element {
  const textoDoNome = corDoTexto(aparencia.corNome)
  // A listra da fita se afasta da cor do texto, para não tirar contraste.
  const oposta = textoDoNome === '#ffffff' ? 'black' : 'white'
  const cores = {
    '--caixa-fundo': aparencia.cor,
    '--caixa-texto': corDoTexto(aparencia.cor),
    '--caixa-nome': aparencia.corNome,
    '--caixa-nome-texto': textoDoNome,
    '--caixa-nome-listra': `color-mix(in srgb, ${aparencia.corNome} 78%, ${oposta})`
  } as CSSProperties
  const aponta = nome.trim() !== '' && lugar ? `aponta-${lugar}` : ''

  return (
    <div className={`dialogue-box dialogue-box--${aparencia.formato} ${aponta}`} style={cores}>
      {nome.trim() !== '' && <div className="dialogue-box-name">{nome}</div>}
      {texto.trim() !== '' && (
        <p className="dialogue-box-text">
          {visiveis === undefined ? (
            texto
          ) : (
            // O resto já ocupa o lugar dele: a caixa não muda de tamanho.
            <>
              {texto.slice(0, visiveis)}
              <span className="texto-por-vir">{texto.slice(visiveis)}</span>
            </>
          )}
        </p>
      )}
      {/* Seta de avanço: convenção do gênero para "clique para continuar".
          Decorativa — o avanço é por clique em qualquer lugar (ADR-0020). */}
      {seta && (
        <span className="dialogue-advance" aria-hidden="true">
          <svg viewBox="0 0 12 8" width="12" height="8" focusable="false">
            <path
              d="M1 1.5 L6 6.5 L11 1.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </div>
  )
}
