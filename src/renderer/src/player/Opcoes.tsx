import { useState, type JSX } from 'react'
import {
  ESCALAS_FONTE,
  guardarPreferencias,
  lerPreferencias,
  type Preferencias
} from './preferencias'
import { SOM_ESCOLHER } from '../soundCatalog'
import { aplicarVolumes, tocarEfeito } from './som'

interface OpcoesProps {
  /** Avisa quem está jogando, para a mudança valer na hora. */
  onMudar?: (preferencias: Preferencias) => void
}

/** Opções do jogo: texto e som. A mesma tela no menu e durante a partida. */
export function Opcoes({ onMudar }: OpcoesProps): JSX.Element {
  const [prefs, setPrefs] = useState(lerPreferencias)

  function mudar(parte: Partial<Preferencias>): void {
    const novas = { ...prefs, ...parte }
    setPrefs(novas)
    guardarPreferencias(novas)
    aplicarVolumes()
    onMudar?.(novas)
  }

  const volume = (rotulo: string, nome: 'volumeMusica' | 'volumeEfeitos'): JSX.Element => (
    <label className="opcao">
      <span>{rotulo}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={prefs[nome]}
        aria-valuetext={prefs[nome] === 0 ? 'mudo' : `${prefs[nome]}%`}
        onChange={(e) => mudar({ [nome]: Number(e.target.value) })}
        // Ao soltar, um toque mostra o volume novo.
        onPointerUp={() => nome === 'volumeEfeitos' && tocarEfeito(SOM_ESCOLHER, true)}
      />
      <span className="opcao-valor" aria-hidden="true">
        {prefs[nome] === 0 ? 'mudo' : prefs[nome]}
      </span>
    </label>
  )

  return (
    <div className="opcoes">
      <div className="opcao" role="group" aria-label="Tamanho do texto">
        <span>Tamanho do texto</span>
        <div className="opcao-fonte">
          <button
            type="button"
            aria-label="Diminuir o texto"
            disabled={prefs.nivelFonte === 0}
            onClick={() => mudar({ nivelFonte: prefs.nivelFonte - 1 })}
          >
            A−
          </button>
          <button
            type="button"
            aria-label="Aumentar o texto"
            disabled={prefs.nivelFonte === ESCALAS_FONTE.length - 1}
            onClick={() => mudar({ nivelFonte: prefs.nivelFonte + 1 })}
          >
            A+
          </button>
        </div>
        <span className="opcao-valor">{Math.round(ESCALAS_FONTE[prefs.nivelFonte] * 100)}%</span>
      </div>
      {volume('Música', 'volumeMusica')}
      {volume('Efeitos', 'volumeEfeitos')}
      <label className="opcao">
        <span>Texto aos poucos</span>
        <input
          type="checkbox"
          checked={prefs.textoAosPoucos}
          onChange={(e) => mudar({ textoAosPoucos: e.target.checked })}
        />
      </label>
      <details className="opcoes-teclas">
        <summary>Teclas</summary>
        <p>
          Espaço, Enter ou → avança. ← volta uma fala. ↑ e ↓ andam pelas opções, e Enter escolhe.
          Ctrl+S salva. F1 abre esta tela. Ctrl e + aumenta tudo. F11 usa a tela cheia.
        </p>
      </details>
    </div>
  )
}
