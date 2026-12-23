import { useState, type JSX } from 'react'
import type { StageCharacter } from '../characters'

interface ElencoProps {
  characters: StageCharacter[]
  /** Fundo atual: quando muda, é outro lugar, e ninguém sai andando nele. */
  lugar: string
  /** No jogo, quem está na primeira cena também entra; no editor, já está. */
  entrarNoInicio: boolean
}

interface Palco {
  assinatura: string
  lugar: string
  presentes: StageCharacter[]
  /** Quem entrou, e se espera a cena nova clarear. */
  chegaram: Map<string, 'ja' | 'espera'>
  saindo: StageCharacter[]
}

const assinar = (cs: StageCharacter[]): string =>
  cs.map((c) => `${c.characterId}@${c.position}@${c.url}`).join('|')

/** Compara o palco de antes com o de agora: quem chegou e quem foi embora. */
function atualizar(antes: Palco, agora: StageCharacter[], lugar: string): Palco {
  const mudouLugar = antes.lugar !== lugar
  const ids = new Set(agora.map((c) => c.characterId))
  const estavam = new Set(antes.presentes.map((c) => c.characterId))
  const chegaram = new Map([...antes.chegaram].filter(([id]) => ids.has(id)))
  for (const id of ids) if (!estavam.has(id)) chegaram.set(id, mudouLugar ? 'espera' : 'ja')
  return {
    assinatura: assinar(agora),
    lugar,
    presentes: agora,
    chegaram,
    saindo: mudouLugar
      ? []
      : [...antes.saindo, ...antes.presentes].filter((c) => !ids.has(c.characterId))
  }
}

/**
 * Os personagens no palco (ADR-0049). Quem chega entra pelo lado do seu
 * lugar; quem deixa a cena continua desenhado até terminar de sair.
 */
export function Elenco({ characters, lugar, entrarNoInicio }: ElencoProps): JSX.Element {
  const [guardado, setPalco] = useState<Palco>(() => ({
    assinatura: assinar(characters),
    lugar,
    presentes: characters,
    chegaram: new Map(
      entrarNoInicio ? characters.map((c) => [c.characterId, 'espera' as const]) : []
    ),
    saindo: []
  }))
  let palco = guardado
  if (palco.assinatura !== assinar(characters) || palco.lugar !== lugar) {
    palco = atualizar(palco, characters, lugar)
    setPalco(palco)
  }

  const alguemFala = characters.some((c) => c.speaking)
  const chegada = { ja: 'is-chegando', espera: 'is-chegando is-espera' }

  return (
    <>
      {characters.map((c) => {
        const chegou = palco.chegaram.get(c.characterId)
        return (
          <img
            // A chave é a pessoa: quem só troca de lugar desliza até lá.
            key={c.characterId}
            className={[
              'scene-stage-character',
              `scene-stage-character--${c.position}`,
              alguemFala && !c.speaking ? 'is-dimmed' : '',
              chegou ? chegada[chegou] : ''
            ].join(' ')}
            src={c.url}
            alt={c.alt}
            draggable={false}
          />
        )
      })}
      {palco.saindo.map((c) => (
        <img
          key={c.characterId}
          className={`scene-stage-character scene-stage-character--${c.position} is-saindo`}
          src={c.url}
          alt=""
          draggable={false}
          onAnimationEnd={() =>
            setPalco((p) => ({
              ...p,
              saindo: p.saindo.filter((s) => s.characterId !== c.characterId)
            }))
          }
        />
      ))}
    </>
  )
}
