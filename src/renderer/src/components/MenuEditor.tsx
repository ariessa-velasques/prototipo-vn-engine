import { useRef, type JSX } from 'react'
import type { SoundAsset, Story } from '../types'
import { GameMenu } from '../player/GameMenu'
import { SoundPicker } from './SoundPicker'

interface MenuEditorProps {
  story: Story
  sons: SoundAsset[]
  onImportarSom: (som: SoundAsset) => void
  onStoryChange: (patch: Partial<Story>) => void
}

/**
 * Editor do menu do jogo exportado.
 *
 * A estrutura do menu é fixa (Jogar, Sobre, Sair — adicional de
 * demonstração, fora do escopo formal R1–R4), mas o CONTEÚDO é do
 * escritor (R2): o título do jogo, o texto da tela "Sobre" e a imagem de
 * fundo (ADR-0024) são escolhidos aqui, salvos na Story e exibidos no
 * jogo exportado e no preview ao lado.
 */
export function MenuEditor({
  story,
  sons,
  onImportarSom,
  onStoryChange
}: MenuEditorProps): JSX.Element {
  const inputImagem = useRef<HTMLInputElement>(null)

  // R3: a imagem é lida como data URL — fica no projeto salvo e viaja no
  // executável exportado; nada sai do computador do escritor (ADR-0014).
  function enviarImagem(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => onStoryChange({ menuBackground: String(reader.result) })
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  return (
    <div className="menu-editor">
      <section className="menu-editor-form">
        <div className="menu-editor-field">
          <label htmlFor="game-title">Título do jogo</label>
          <input
            id="game-title"
            type="text"
            value={story.title}
            maxLength={80}
            onChange={(e) => onStoryChange({ title: e.target.value })}
          />
        </div>

        <div className="menu-editor-field">
          <label htmlFor="game-about">Texto da tela &quot;Sobre&quot;</label>
          <textarea
            id="game-about"
            value={story.about}
            rows={6}
            maxLength={2000}
            placeholder={'Escreva aqui as informações do seu jogo:\nautoria, créditos, agradecimentos…'}
            onChange={(e) => onStoryChange({ about: e.target.value })}
          />
        </div>

        <div className="menu-editor-field">
          <span className="menu-editor-rotulo">Música do menu</span>
          <SoundPicker
            tipo="musica"
            sons={sons}
            valor={story.menuMusicId ?? ''}
            semSom={[{ valor: '', nome: 'Sem música' }]}
            rotulo="Música do menu"
            onChange={(id) => onStoryChange({ menuMusicId: id || undefined })}
            onImportar={onImportarSom}
          />
        </div>

        {/* ADR-0024: imagem de fundo do menu, enviada pelo escritor. */}
        <div className="menu-editor-field">
          <span className="menu-editor-rotulo">Imagem de fundo do menu</span>
          {story.menuBackground ? (
            <div className="menu-fundo-atual">
              <img src={story.menuBackground} alt="Fundo do menu escolhido" />
              <div className="menu-fundo-acoes">
                <button
                  type="button"
                  className="toolbar-button"
                  onClick={() => inputImagem.current?.click()}
                >
                  Trocar imagem
                </button>
                <button
                  type="button"
                  className="toolbar-button toolbar-button--danger"
                  onClick={() => onStoryChange({ menuBackground: null })}
                >
                  Remover
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="gallery-import"
              onClick={() => inputImagem.current?.click()}
            >
              + Enviar imagem de fundo
            </button>
          )}
          <input
            ref={inputImagem}
            type="file"
            accept="image/*"
            hidden
            onChange={enviarImagem}
          />
        </div>
      </section>

      <section className="menu-editor-preview">
        <h2 className="panel-title">Como fica no jogo</h2>
        <div className="menu-editor-preview-frame">
          <GameMenu
            title={story.title}
            about={story.about}
            background={story.menuBackground ?? null}
          />
        </div>
      </section>
    </div>
  )
}
