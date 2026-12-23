import type { JSX, ReactNode } from 'react'
import type { ImageAsset } from '../types'
import type { StageCharacter } from '../characters'

interface SceneStageProps {
  background: ImageAsset | null
  /** Personagens resolvidos (use resolveStageCharacters). */
  characters: StageCharacter[]
  /** Nome de quem fala na entrada atual (vazio oculta a etiqueta). */
  speakerName?: string
  /** Texto exibido na caixa de diálogo (fala ou pergunta da escolha). */
  dialogueText?: string
  /** Mostra a seta de "há mais adiante" no canto da caixa (ADR-0020). */
  advanceHint?: boolean
  /** O que se vê no fundo, para leitor de tela; vazio = decorativo. */
  backgroundAlt?: string
  /**
   * Só no jogo (ADR-0035): cada fala nova é lida em voz alta pelo leitor
   * de tela. No editor fica desligado, senão ele leria a cada tecla.
   */
  anunciar?: boolean
  /** Lidos junto com a fala, sem aparecer na tela (cena, opções, fim). */
  anuncioAntes?: string
  anuncioDepois?: string
  /** Conteúdo extra sobreposto ao palco (ex.: botões de escolha no jogo). */
  children?: ReactNode
}

/**
 * O palco: renderização pura de uma cena — fundo, até três sprites
 * posicionados (esquerda/centro/direita) e a caixa de diálogo clássica de
 * visual novel (nome de quem fala em destaque sobre o texto).
 *
 * O elenco e as posições são fixos durante a cena; o que muda por fala é
 * o texto e a EXPRESSÃO do personagem que fala (ADR-0016) — quem não está
 * falando é levemente escurecido, convenção visual do gênero.
 *
 * Componente compartilhado entre o preview do editor (R1) e o modo de
 * jogo: garante que o que o escritor vê ao editar é exatamente o que o
 * jogador vê ao jogar.
 */
export function SceneStage({
  background,
  characters,
  speakerName = '',
  dialogueText = '',
  advanceHint = false,
  backgroundAlt = '',
  anunciar = false,
  anuncioAntes = '',
  anuncioDepois = '',
  children
}: SceneStageProps): JSX.Element {
  const hasDialogue = speakerName.trim() !== '' || dialogueText.trim() !== ''
  const someoneSpeaking = characters.some((c) => c.speaking)

  return (
    <div className="scene-stage">
      {background && (
        <img className="scene-stage-background" src={background.url} alt={backgroundAlt} draggable={false} />
      )}

      {characters.map((character) => (
        <img
          key={character.position}
          className={`scene-stage-character scene-stage-character--${character.position} ${
            someoneSpeaking && !character.speaking ? 'is-dimmed' : ''
          }`}
          src={character.url}
          alt={character.alt}
          draggable={false}
        />
      ))}

      {/* A região existe desde o começo, mesmo vazia: leitores de tela só
          anunciam mudanças dentro de uma região que já estava na página. */}
      <div aria-live={anunciar ? 'polite' : undefined} aria-atomic={anunciar || undefined}>
        {anuncioAntes && <p className="so-leitor">{anuncioAntes}</p>}
        {hasDialogue && (
          <div className="dialogue-box">
            {speakerName.trim() !== '' && (
              <div className="dialogue-box-name">{speakerName}</div>
            )}
            {dialogueText.trim() !== '' && (
              <p className="dialogue-box-text">{dialogueText}</p>
            )}
            {/* Seta de avanço: convenção do gênero para "clique para continuar".
                Decorativa — o avanço é por clique em qualquer lugar (ADR-0020). */}
            {advanceHint && (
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
        )}
        {anuncioDepois && <p className="so-leitor">{anuncioDepois}</p>}
      </div>

      {children}
    </div>
  )
}
