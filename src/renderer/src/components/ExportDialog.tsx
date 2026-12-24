import { useEffect, useRef, useState, type JSX } from 'react'
import { CATALOGO } from '../roteiro/catalogo'
import { escreverRoteiro } from '../roteiro/escrever'
import type { ProjectFile } from '../types'
import { useDialogo } from '../useDialogo'

type ExportTarget = 'windows' | 'linux' | 'mac'

interface ExportResult {
  ok: boolean
  path?: string
  canceled?: boolean
  error?: string
}

interface ExportDialogProps {
  /** Projeto a embutir no executável ou a escrever em texto. */
  projeto: ProjectFile
  onClose: () => void
}

const TARGETS: { id: ExportTarget; label: string; hint: string }[] = [
  { id: 'windows', label: 'Windows', hint: 'instalador .exe' },
  { id: 'linux', label: 'Linux', hint: 'arquivo .AppImage' },
  { id: 'mac', label: 'macOS', hint: 'imagem .dmg' }
]

type Status = 'escolhendo' | 'gerando' | 'pronto' | 'erro'

/**
 * R3: geração do executável do jogo pela própria ferramenta (ADR-0017).
 *
 * O escritor escolhe o sistema operacional, indica a pasta de destino e a
 * ferramenta produz um executável independente — que roda numa máquina
 * sem a engine instalada e sem as telas de edição.
 */
export function ExportDialog({ projeto, onClose }: ExportDialogProps): JSX.Element {
  const [target, setTarget] = useState<ExportTarget>('windows')
  const [status, setStatus] = useState<Status>('escolhendo')
  const [log, setLog] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [outputPath, setOutputPath] = useState('')
  // No executável, o jogo é uma cópia do programa, só para Windows (ADR-0055).
  const [copia, setCopia] = useState(false)
  const [unavailable, setUnavailable] = useState<string | null>(null)
  const [roteiro, setRoteiro] = useState<{ erro: boolean; texto: string } | null>(null)
  const logRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    window.api?.exportarDisponivel().then((r) => {
      if (!r.ok) setUnavailable(r.motivo ?? 'Exportação indisponível.')
      setCopia(r.copia === true)
    })
  }, [])

  // Progresso do build chega do processo principal em tempo real.
  useEffect(() => {
    const unsubscribe = window.api?.aoProgredirExport((linha) => {
      setLog((atual) => [...atual.slice(-400), linha])
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [log])

  async function generate(): Promise<void> {
    setStatus('gerando')
    setLog([])
    setMessage('')
    // Uma falha do próprio canal (handler ausente, processo encerrado) não
    // pode deixar o diálogo preso em "Gerando…".
    const result: ExportResult | undefined = await window.api
      ?.exportarJogo(target, JSON.stringify(projeto, null, 2))
      .catch((err: unknown) => ({ ok: false, error: String(err) }))
    if (result?.ok) {
      setStatus('pronto')
      setOutputPath(result.path ?? '')
      setMessage(
        copia
          ? 'Jogo pronto. Para enviar a alguém, compacte a pasta inteira.'
          : 'Executável gerado.'
      )
    } else if (result?.canceled) {
      setStatus('escolhendo')
    } else {
      setStatus('erro')
      setMessage(result?.error ?? 'Falha ao gerar o executável.')
    }
  }

  /** ADR-0052: a história como um txt que a biblioteca importa de volta. */
  async function salvarRoteiro(): Promise<void> {
    const { texto, arquivos } = escreverRoteiro(projeto, CATALOGO)
    const r = await window.api?.salvarRoteiro(projeto.story.title, texto, arquivos)
    if (!r || r.canceled) return
    setRoteiro(
      !r.ok
        ? { erro: true, texto: 'Não foi possível salvar o roteiro.' }
        : r.falhas?.length
          ? { erro: true, texto: `Roteiro salvo, mas estes arquivos ficaram de fora: ${r.falhas.join(', ')}.` }
          : {
              erro: false,
              texto:
                arquivos.length > 0
                  ? 'Roteiro salvo. As imagens e os sons estão na pasta de mesmo nome: leve os dois juntos.'
                  : 'Roteiro salvo.'
            }
    )
  }

  const generating = status === 'gerando'
  const janela = useDialogo(true, generating ? undefined : onClose)

  return (
    <div className="modal-backdrop" onClick={generating ? undefined : onClose}>
      <div
        ref={janela}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-exportar"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="titulo-exportar">Exportar</h2>
          <button
            type="button"
            className="entry-remove"
            disabled={generating}
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar"
          >
            ✕
          </button>
        </header>

        <h3 className="exportar-parte">Jogo</h3>
        <p className="modal-hint">
          {copia
            ? 'Cria uma pasta com o jogo para Windows. Quem recebe a pasta joga sem instalar nada.'
            : 'O executável roda em outro computador sem a engine instalada: ele contém a história, as imagens e o modo de jogo, sem as telas de edição.'}
        </p>

        {unavailable ? (
          <p className="modal-error">{unavailable}</p>
        ) : (
          <>
            {!copia && (
            <div className="target-picker" role="group" aria-label="Sistema operacional">
              {TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`target-option ${target === t.id ? 'is-selected' : ''}`}
                  aria-pressed={target === t.id}
                  disabled={generating}
                  onClick={() => setTarget(t.id)}
                >
                  <span className="target-label">{t.label}</span>
                  <span className="target-hint">{t.hint}</span>
                </button>
              ))}
            </div>
            )}

            {!copia && log.length > 0 && (
              <pre className="export-log" ref={logRef}>
                {log.join('\n')}
              </pre>
            )}

            <div role="status">
              {generating && <p className="so-leitor">Gerando o executável…</p>}
              {message && (
                <p className={status === 'erro' ? 'modal-error' : 'modal-success'}>{message}</p>
              )}
            </div>

            <div className="modal-actions">
              {status === 'pronto' && outputPath && (
                <button
                  type="button"
                  className="toolbar-button"
                  onClick={() => window.api?.abrirPasta(outputPath)}
                >
                  Abrir pasta
                </button>
              )}
              <button
                type="button"
                className="toolbar-button toolbar-button--primary"
                disabled={generating}
                onClick={generate}
              >
                {generating ? 'Gerando…' : 'Escolher pasta e gerar'}
              </button>
            </div>
          </>
        )}

        <h3 className="exportar-parte">Roteiro em texto</h3>
        <div className="exportar-roteiro">
          <p className="modal-hint">
            A história toda num .txt, para ler ou escrever fora daqui e importar de volta.
          </p>
          <button type="button" className="toolbar-button" disabled={generating} onClick={salvarRoteiro}>
            Salvar .txt
          </button>
        </div>
        <div role="status">
          {roteiro && <p className={roteiro.erro ? 'modal-error' : 'modal-success'}>{roteiro.texto}</p>}
        </div>
      </div>
    </div>
  )
}
