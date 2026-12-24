import { useEffect, useState, type JSX } from 'react'
import type { ProjetoResumo } from '../../../preload'
import { ajustarSozinho } from '../medirImagem'
import { CATALOGO } from '../roteiro/catalogo'
import { lerRoteiro, type RoteiroLido } from '../roteiro/ler'
import modelo from '../roteiro/modelo.txt?raw'
import type { ProjectFile } from '../types'
import { useDialogo } from '../useDialogo'
import { ScriptImportDialog } from './ScriptImportDialog'

interface ProjectLibraryProps {
  /** Abre um projeto da biblioteca no editor. */
  onAbrir: (id: string) => void
  /** Cria um projeto com este nome e já o abre. */
  onCriar: (nome: string) => void
  /** Guarda um projeto já montado (de um roteiro em texto) e o abre. */
  onReceber: (projeto: ProjectFile) => void
  /** Recarrega a lista (após excluir, duplicar, importar). */
  recarregar: number
  onRecarregar: () => void
  /** Duplica um projeto existente. */
  onDuplicar: (id: string) => void
}

function dataLegivel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

/**
 * Biblioteca de projetos: a primeira tela da ferramenta (ADR-0023).
 *
 * Lista pelo nome tudo o que o escritor já criou, para ele abrir e
 * continuar — sem precisar lembrar onde salvou nem lidar com caminhos de
 * arquivo. Os projetos vivem numa pasta do próprio aplicativo (R3).
 */
export function ProjectLibrary({
  onAbrir,
  onCriar,
  onReceber,
  recarregar,
  onRecarregar,
  onDuplicar
}: ProjectLibraryProps): JSX.Element {
  const [projetos, setProjetos] = useState<ProjetoResumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [criando, setCriando] = useState(false)
  const [nomeNovo, setNomeNovo] = useState('')
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [roteiro, setRoteiro] = useState<RoteiroLido | null>(null)
  const janela = useDialogo(criando, () => setCriando(false))

  useEffect(() => {
    let ativo = true
    window.api?.biblioteca.listar().then((r) => {
      if (!ativo) return
      if (r.ok) setProjetos(r.projetos ?? [])
      else setAviso('Não foi possível ler a pasta de projetos.')
      setCarregando(false)
    })
    return () => {
      ativo = false
    }
  }, [recarregar])

  function criar(): void {
    const nome = nomeNovo.trim()
    if (nome === '') return
    onCriar(nome)
  }

  async function excluir(id: string): Promise<void> {
    const r = await window.api?.biblioteca.excluir(id)
    if (r?.ok) {
      setConfirmarExclusao(null)
      onRecarregar()
    } else {
      setAviso('Não foi possível excluir o projeto.')
    }
  }

  async function importar(): Promise<void> {
    const r = await window.api?.biblioteca.importar()
    if (r?.ok && r.roteiro) {
      setAviso('')
      const { texto, arquivos, nome } = r.roteiro
      const lido = lerRoteiro(texto, CATALOGO, arquivos, nome)
      await ajustarSozinho(lido.semPosicao)
      if (lido.avisos.length > 0) setRoteiro(lido)
      else onReceber(lido.projeto)
    } else if (r?.ok && r.id) onAbrir(r.id)
    else if (r && !r.canceled) setAviso(r.error ?? 'Não foi possível importar o arquivo.')
  }

  async function salvarModelo(): Promise<void> {
    const r = await window.api?.salvarRoteiro('Modelo de roteiro', modelo, [])
    if (r?.ok && r.path) window.api?.abrirPasta(r.path)
    else if (r && !r.canceled) setAviso('Não foi possível salvar o modelo.')
  }

  const maisRecente = projetos[0]

  return (
    <main className="biblioteca">
      <header className="biblioteca-topo">
        <div>
          <p className="biblioteca-marca">Ramine</p>
          <h1>Seus projetos</h1>
          <p>Escolha um projeto para continuar de onde parou, ou comece um novo.</p>
        </div>
        <div className="biblioteca-acoes">
          <button type="button" className="toolbar-button" onClick={importar}>
            Importar arquivo…
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--primary"
            onClick={() => setCriando(true)}
          >
            + Novo projeto
          </button>
        </div>
      </header>

      {criando && (
        <div className="modal-backdrop" onClick={() => setCriando(false)}>
          <div
            ref={janela}
            className="modal modal--estreito"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-novo-projeto"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2 id="titulo-novo-projeto">Novo projeto</h2>
            </div>
            <div className="menu-editor-field">
              <label htmlFor="nome-projeto">Como se chama a sua visual novel?</label>
              <input
                id="nome-projeto"
                type="text"
                data-foco-inicial
                value={nomeNovo}
                maxLength={80}
                placeholder="Ex.: Depois da Aula"
                onChange={(e) => setNomeNovo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && criar()}
              />
              <span className="panel-hint">Você pode mudar esse nome depois.</span>
            </div>
            <div className="modal-actions">
              <button type="button" className="toolbar-button" onClick={() => setCriando(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="toolbar-button toolbar-button--primary"
                disabled={nomeNovo.trim() === ''}
                onClick={criar}
              >
                Criar e abrir
              </button>
            </div>
          </div>
        </div>
      )}

      {roteiro && (
        <ScriptImportDialog
          lido={roteiro}
          onAbrir={() => onReceber(roteiro.projeto)}
          onClose={() => setRoteiro(null)}
        />
      )}

      {aviso && <p role="alert" className="modal-error biblioteca-aviso">{aviso}</p>}

      {carregando ? (
        <p className="biblioteca-vazia">Carregando…</p>
      ) : projetos.length === 0 ? (
        <div className="biblioteca-vazia">
          <p>Você ainda não tem projetos.</p>
          <p className="panel-hint">
            Crie o primeiro em “+ Novo projeto”. Ele fica guardado aqui e você pode
            voltar quando quiser.
          </p>
        </div>
      ) : (
        <>
          {maisRecente && (
            <button
              type="button"
              className="projeto-continuar"
              onClick={() => onAbrir(maisRecente.id)}
            >
              <span className="projeto-continuar-rotulo">Continuar</span>
              <span className="projeto-continuar-nome">{maisRecente.nome}</span>
              <span className="projeto-continuar-data">
                editado em {dataLegivel(maisRecente.atualizadoEm)}
              </span>
            </button>
          )}

          <ul className="projeto-lista">
            {projetos.map((projeto) => (
              <li key={projeto.id} className="projeto-item">
                <button
                  type="button"
                  className="projeto-abrir"
                  onClick={() => onAbrir(projeto.id)}
                >
                  <span className="projeto-nome">{projeto.nome}</span>
                  <span className="projeto-meta">
                    {projeto.cenas} {projeto.cenas === 1 ? 'cena' : 'cenas'} · editado em{' '}
                    {dataLegivel(projeto.atualizadoEm)}
                  </span>
                </button>
                <div className="projeto-item-acoes">
                  <button
                    type="button"
                    className="toolbar-button"
                    title="Cria uma cópia para experimentar sem mexer no original"
                    aria-label={`Duplicar ${projeto.nome}`}
                    onClick={() => onDuplicar(projeto.id)}
                  >
                    Duplicar
                  </button>
                  {confirmarExclusao === projeto.id ? (
                    <>
                      <button
                        type="button"
                        className="toolbar-button toolbar-button--danger"
                        aria-label={`Excluir mesmo ${projeto.nome}`}
                        onClick={() => excluir(projeto.id)}
                      >
                        Excluir mesmo
                      </button>
                      <button
                        type="button"
                        className="toolbar-button"
                        data-foco-inicial
                        onClick={() => setConfirmarExclusao(null)}
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="toolbar-button toolbar-button--danger"
                      aria-label={`Excluir ${projeto.nome}`}
                      onClick={() => setConfirmarExclusao(projeto.id)}
                    >
                      Excluir
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="biblioteca-rodape">
        Os projetos ficam guardados neste computador e são salvos sozinhos enquanto você
        escreve. Prefere escrever num .txt?{' '}
        <button type="button" className="botao-texto" onClick={salvarModelo}>
          Salvar um modelo
        </button>{' '}
        e depois importe o arquivo aqui.
      </p>
    </main>
  )
}
