import { useState, type JSX, type KeyboardEvent } from 'react'
import type { SaveJogo } from '../../../preload'
import { andarNaLista } from '../foco'
import { Opcoes } from './Opcoes'
import { SaveSlots } from './SaveSlots'

interface GameMenuProps {
  title: string
  /** Texto da tela "Sobre", escrito pelo escritor no editor de menu (R2). */
  about: string
  /** Imagem de fundo enviada pelo escritor, como data URL (ADR-0024). */
  background?: string | null
  /** Partidas salvas (ADR-0025); lista vazia esconde Continuar e Carregar. */
  saves?: SaveJogo[]
  /** Ausentes no preview do editor de menu (botões desabilitados). */
  onStart?: () => void
  onContinue?: (save: SaveJogo) => void
  onDeleteSave?: (saveId: string) => void
  /** Retoma a partida de um lote (ADR-0028). */
  onLoadSlot?: (slot: number) => void
  onQuit?: () => void
}

/**
 * Menu inicial do jogo exportado: estrutura fixa, conteúdo do escritor
 * (título, texto do "Sobre" e imagem de fundo).
 *
 * Nota de escopo: o menu é um adicional de demonstração — NÃO deriva de
 * nenhum requisito do mapeamento sistemático (R1–R4) e por isso não
 * aparece na tabela de rastreabilidade do ARCHITECTURE.md.
 */
export function GameMenu({
  title,
  about,
  background,
  saves = [],
  onStart,
  onContinue,
  onDeleteSave,
  onLoadSlot,
  onQuit
}: GameMenuProps): JSX.Element {
  const [tela, setTela] = useState<'menu' | 'sobre' | 'saves' | 'opcoes'>('menu')

  // ADR-0024: com imagem de fundo, o conteúdo ganha uma superfície própria
  // — a legibilidade não pode depender da imagem que o escritor escolheu.
  const classe = `game-menu ${background ? 'game-menu--com-imagem' : ''}`
  const estilo = background ? { backgroundImage: `url(${background})` } : undefined
  const ultimoSave = saves[0]

  /** ADR-0051: setas entre os botões; Esc volta ao menu. */
  function aoTeclar(e: KeyboardEvent<HTMLDivElement>): void {
    if (e.key === 'Escape' && tela !== 'menu') setTela('menu')
    else if (!(e.target instanceof HTMLInputElement)) andarNaLista(e, e.currentTarget)
  }

  if (tela === 'sobre') {
    return (
      <div key={tela} className={classe} style={estilo} onKeyDown={aoTeclar}>
        <div className="game-menu-conteudo">
          <h1 className="game-menu-title game-menu-title--small" tabIndex={-1} data-foco-inicial>Sobre</h1>
          <p className="game-about-text">
            {about.trim() !== '' ? about : 'O escritor ainda não preencheu esta tela.'}
          </p>
          <div className="game-menu-actions">
            <button
              type="button"
              className="player-choice-button"
              onClick={() => setTela('menu')}
            >
              Voltar
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (tela === 'opcoes') {
    return (
      <div key={tela} className={classe} style={estilo} onKeyDown={aoTeclar}>
        <div className="game-menu-conteudo">
          <h1 className="game-menu-title game-menu-title--small" tabIndex={-1} data-foco-inicial>Opções</h1>
          <div className="game-menu-opcoes">
            <Opcoes />
          </div>
          <div className="game-menu-actions">
            <button
              type="button"
              className="player-choice-button"
              onClick={() => setTela('menu')}
            >
              Voltar
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (tela === 'saves') {
    return (
      <div key={tela} className={classe} style={estilo} onKeyDown={aoTeclar}>
        <div className="game-menu-conteudo">
          <h1 className="game-menu-title game-menu-title--small" tabIndex={-1} data-foco-inicial>Suas partidas</h1>
          <SaveSlots
            saves={saves}
            modo="carregar"
            onEscolher={(slot) => onLoadSlot?.(slot)}
            onExcluir={onDeleteSave ? (slot) => onDeleteSave(`slot-${slot}`) : undefined}
            onFechar={() => setTela('menu')}
          />
        </div>
      </div>
    )
  }

  return (
    <div key={tela} className={classe} style={estilo} onKeyDown={aoTeclar}>
      <div className="game-menu-conteudo">
        <h1 className="game-menu-title">{title}</h1>
        <div className="game-menu-actions">
          {ultimoSave && (
            <button
              type="button"
              className="player-choice-button"
              disabled={!onContinue}
              onClick={() => onContinue?.(ultimoSave)}
            >
              Continuar
            </button>
          )}
          <button
            type="button"
            className="player-choice-button"
            disabled={!onStart}
            onClick={onStart}
          >
            {ultimoSave ? 'Novo jogo' : 'Jogar'}
          </button>
          <button
            type="button"
            className="player-choice-button"
            onClick={() => setTela('saves')}
          >
            Carregar jogo
          </button>
          <button
            type="button"
            className="player-choice-button"
            onClick={() => setTela('sobre')}
          >
            Sobre
          </button>
          <button
            type="button"
            className="player-choice-button"
            onClick={() => setTela('opcoes')}
          >
            Opções
          </button>
          <button
            type="button"
            className="player-choice-button"
            disabled={!onQuit}
            onClick={onQuit}
          >
            Sair
          </button>
        </div>
        <p className="game-menu-footer">
          criado com o protótipo de engine no-code para visual novels
        </p>
      </div>
    </div>
  )
}
