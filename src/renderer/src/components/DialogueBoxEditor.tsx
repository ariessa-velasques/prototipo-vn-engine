import type { JSX } from 'react'
import type { CaixaDialogo, CharacterDefinition, ImageAsset, Story } from '../types'
import { CAIXA_PADRAO, FORMATOS, caixaDaHistoria } from '../caixaDialogo'
import { findCharacter, resolveStageCharacters } from '../characters'
import { DialogueBox } from './DialogueBox'
import { SceneStage } from './SceneStage'

interface DialogueBoxEditorProps {
  story: Story
  backgrounds: ImageAsset[]
  definitions: CharacterDefinition[]
  onChange: (caixa: CaixaDialogo) => void
}

interface Cor {
  nome: string
  valor: string
}

const CORES_CAIXA: Cor[] = [
  { nome: 'Branco', valor: '#ffffff' },
  { nome: 'Creme', valor: '#f6ecd9' },
  { nome: 'Cinza', valor: '#dde1e4' },
  { nome: 'Azul-claro', valor: '#d6e6f2' },
  { nome: 'Preto', valor: '#17181a' },
  { nome: 'Azul-escuro', valor: '#1f2c42' },
  { nome: 'Verde-escuro', valor: '#1f3b31' },
  { nome: 'Vinho', valor: '#4b1f2c' }
]

const CORES_NOME: Cor[] = [
  { nome: 'Papel kraft', valor: '#e6dccb' },
  { nome: 'Branco', valor: '#ffffff' },
  { nome: 'Amarelo', valor: '#f2c14e' },
  { nome: 'Azul-claro', valor: '#a9cbe4' },
  { nome: 'Grafite', valor: '#3a464e' },
  { nome: 'Azul', valor: '#2f5d8c' },
  { nome: 'Verde', valor: '#2f7a5a' },
  { nome: 'Vermelho', valor: '#a8323e' }
]

/** Uma linha de cores prontas, com "Outra cor" no fim. */
function EscolhaCor({
  titulo,
  grupo,
  cores,
  valor,
  onChange
}: {
  titulo: string
  grupo: string
  cores: Cor[]
  valor: string
  onChange: (valor: string) => void
}): JSX.Element {
  const pronta = cores.some((c) => c.valor === valor.toLowerCase())
  return (
    <fieldset className="caixa-campo">
      <legend>{titulo}</legend>
      <div className="caixa-cores">
        {cores.map((cor) => (
          <label key={cor.valor} className="caixa-cor" title={cor.nome}>
            <input
              type="radio"
              className="so-leitor"
              name={grupo}
              checked={cor.valor === valor.toLowerCase()}
              onChange={() => onChange(cor.valor)}
            />
            <span className="caixa-cor-amostra" style={{ background: cor.valor }} />
            <span className="so-leitor">{cor.nome}</span>
          </label>
        ))}
        <label className={`caixa-outra-cor ${pronta ? '' : 'is-active'}`}>
          <input type="color" value={valor} onChange={(e) => onChange(e.target.value)} />
          Outra cor
        </label>
      </div>
    </fieldset>
  )
}

/**
 * R1: aparência da caixa de diálogo (ADR-0043). Vale para a história
 * inteira; a prévia é o mesmo palco do jogo, com uma cena do escritor.
 */
export function DialogueBoxEditor({
  story,
  backgrounds,
  definitions,
  onChange
}: DialogueBoxEditorProps): JSX.Element {
  const caixa = caixaDaHistoria(story.dialogueBox)

  // Uma fala de verdade, de preferência com alguém falando.
  const falas = story.scenes.flatMap((cena) =>
    cena.dialogue.map((entrada, indice) => ({ cena, entrada, indice }))
  )
  const comTexto = falas.filter(
    (f) => f.cena.backgroundId !== null && f.entrada.type === 'line' && f.entrada.text.trim() !== ''
  )
  const exemplo =
    comTexto.find((f) => f.entrada.type === 'line' && f.entrada.speakerId !== '') ?? comTexto[0]
  const fundo =
    backgrounds.find((b) => b.id === exemplo?.cena.backgroundId) ?? backgrounds[0] ?? null
  const quemFala =
    exemplo?.entrada.type === 'line' ? findCharacter(definitions, exemplo.entrada.speakerId) : null

  return (
    <div className="menu-editor">
      <section className="menu-editor-form">
        <h2 className="panel-title">Caixa de diálogo</h2>
        <p className="panel-hint">
          Vale para a história inteira. A cor das letras se ajusta sozinha, para o texto ficar
          sempre fácil de ler.
        </p>

        <fieldset className="caixa-campo">
          <legend>Formato</legend>
          <div className="caixa-formatos">
            {FORMATOS.map((formato) => (
              <label key={formato.id} className="caixa-formato">
                <input
                  type="radio"
                  className="so-leitor"
                  name="formato-caixa"
                  checked={caixa.formato === formato.id}
                  onChange={() => onChange({ ...caixa, formato: formato.id })}
                />
                <span className="caixa-mini" aria-hidden="true">
                  <DialogueBox
                    aparencia={{ ...caixa, formato: formato.id }}
                    nome="Nome"
                    texto="Texto da fala"
                    lugar="centro"
                  />
                </span>
                <span className="caixa-formato-nome">{formato.nome}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <EscolhaCor
          titulo="Cor da caixa"
          grupo="cor-caixa"
          cores={CORES_CAIXA}
          valor={caixa.cor}
          onChange={(cor) => onChange({ ...caixa, cor })}
        />
        <EscolhaCor
          titulo="Cor do nome"
          grupo="cor-nome"
          cores={CORES_NOME}
          valor={caixa.corNome}
          onChange={(corNome) => onChange({ ...caixa, corNome })}
        />

        <button type="button" className="toolbar-button" onClick={() => onChange(CAIXA_PADRAO)}>
          Voltar ao padrão
        </button>
      </section>

      <section className="menu-editor-preview">
        <h2 className="panel-title">Como fica no jogo</h2>
        <div className="menu-editor-preview-frame">
          <SceneStage
            caixa={caixa}
            background={fundo}
            characters={
              exemplo ? resolveStageCharacters(exemplo.cena, exemplo.indice, definitions) : []
            }
            speakerName={exemplo ? (quemFala?.name ?? '') : 'Nome'}
            dialogueText={exemplo?.entrada.text ?? 'É assim que as falas vão aparecer no jogo.'}
            advanceHint
          />
        </div>
      </section>
    </div>
  )
}
