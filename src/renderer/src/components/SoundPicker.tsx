import { useEffect, useRef, useState, type JSX } from 'react'
import type { SoundAsset } from '../types'
import { abrirAudio, pararEfeito, tocarEfeito, tocarMusica } from '../player/som'

const IMPORTAR = '__importar__'
/** Limite do arquivo importado: o projeto inteiro é salvo a cada mudança. */
const LIMITE_MB = 12

interface SoundPickerProps {
  tipo: SoundAsset['kind']
  sons: SoundAsset[]
  /** Id do som, ou o `valor` de uma das opções sem som. */
  valor: string
  /** Opções sem som, antes da lista (ex.: "Sem música"). */
  semSom: { valor: string; nome: string }[]
  rotulo: string
  /** Só a lista, sem o botão de ouvir: o som toca ao ser escolhido. */
  compacto?: boolean
  onChange: (valor: string) => void
  onImportar: (som: SoundAsset) => void
}

/** R1: escolher uma música ou um efeito, da engine ou do computador. */
export function SoundPicker({
  tipo,
  sons,
  valor,
  semSom,
  rotulo,
  compacto = false,
  onChange,
  onImportar
}: SoundPickerProps): JSX.Element {
  const arquivo = useRef<HTMLInputElement>(null)
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState('')
  const doTipo = sons.filter((s) => s.kind === tipo)
  const importados = doTipo.filter((s) => s.imported)
  const escolhido = doTipo.find((s) => s.id === valor)

  // Sair da tela interrompe o que estava sendo ouvido.
  useEffect(
    () => () => {
      if (!compacto) tocarMusica(null)
      pararEfeito()
    },
    [compacto]
  )

  function ouvir(som: SoundAsset | undefined): void {
    setOuvindo(som !== undefined)
    tocarMusica(som)
  }

  function escolher(novo: string): void {
    if (novo === IMPORTAR) {
      arquivo.current?.click()
      return
    }
    setErro('')
    onChange(novo)
    const som = doTipo.find((s) => s.id === novo)
    if (tipo === 'efeito') {
      if (som) tocarEfeito(som)
      else pararEfeito()
    } else if (ouvindo) {
      ouvir(som)
    }
  }

  // R3: o arquivo vira data URL e viaja no projeto; nada sai do computador.
  async function importar(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > LIMITE_MB * 1024 * 1024) {
      setErro(`Esse arquivo passa de ${LIMITE_MB} MB. Use um menor.`)
      return
    }
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const leitor = new FileReader()
        leitor.onload = () => resolve(String(leitor.result))
        leitor.onerror = () => reject(leitor.error)
        leitor.readAsDataURL(file)
      })
      await abrirAudio(url)
      const som: SoundAsset = {
        id: `som-${crypto.randomUUID()}`,
        label: file.name.replace(/\.[^.]+$/, ''),
        kind: tipo,
        url,
        imported: true
      }
      setErro('')
      onImportar(som)
      onChange(som.id)
      if (tipo === 'efeito') tocarEfeito(som)
      else if (ouvindo) ouvir(som)
    } catch {
      setErro('Não foi possível ler esse arquivo de som.')
    }
  }

  return (
    <div className={`som ${compacto ? 'som--compacto' : ''} ${escolhido ? 'tem-som' : ''}`}>
      <select value={valor} aria-label={rotulo} onChange={(e) => escolher(e.target.value)}>
        {semSom.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.nome}
          </option>
        ))}
        <optgroup label="Da engine">
          {doTipo
            .filter((s) => !s.imported)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {compacto ? `♪ ${s.label}` : s.label}
              </option>
            ))}
        </optgroup>
        {importados.length > 0 && (
          <optgroup label="Suas">
            {importados.map((s) => (
              <option key={s.id} value={s.id}>
                {compacto ? `♪ ${s.label}` : s.label}
              </option>
            ))}
          </optgroup>
        )}
        <option value={IMPORTAR}>Importar do computador…</option>
      </select>
      {!compacto && escolhido && (
        <button
          type="button"
          className="som-ouvir"
          aria-label={ouvindo ? 'Parar' : `Ouvir ${escolhido.label}`}
          title={ouvindo ? 'Parar' : 'Ouvir'}
          onClick={() => ouvir(ouvindo ? undefined : escolhido)}
        >
          {ouvindo ? '■' : '▶'}
        </button>
      )}
      <input ref={arquivo} type="file" accept="audio/*" hidden onChange={importar} />
      {erro && (
        <p role="alert" className="modal-error">
          {erro}
        </p>
      )}
    </div>
  )
}
