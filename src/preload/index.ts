import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

/**
 * Ponte segura entre o renderer e o processo principal (contextIsolation).
 * A interface nunca toca o disco nem executa processos: pede por aqui e o
 * processo principal resolve (ADR-0014).
 */
const api = {
  /** Biblioteca de projetos (ADR-0023) — só na ferramenta de autoria. */
  biblioteca: {
    listar: (): Promise<ListarProjetosResultado> => ipcRenderer.invoke('biblioteca:listar'),
    ler: (id: string): Promise<LerResultado> => ipcRenderer.invoke('biblioteca:ler', id),
    gravar: (id: string, conteudo: string): Promise<GravarResultado> =>
      ipcRenderer.invoke('biblioteca:gravar', id, conteudo),
    excluir: (id: string): Promise<SimplesResultado> =>
      ipcRenderer.invoke('biblioteca:excluir', id),
    importar: (): Promise<ImportarResultado> => ipcRenderer.invoke('biblioteca:importar'),
    ultimoAberto: (): Promise<{ ok: boolean; id: string | null }> =>
      ipcRenderer.invoke('biblioteca:ultimoAberto'),
    definirUltimo: (id: string | null): Promise<SimplesResultado> =>
      ipcRenderer.invoke('biblioteca:definirUltimo', id)
  },

  /** Salva o roteiro em texto, com as imagens e os sons ao lado (ADR-0052). */
  salvarRoteiro: (
    nome: string,
    texto: string,
    arquivos: ArquivoSolto[]
  ): Promise<ExportarResultado & { falhas?: string[] }> =>
    ipcRenderer.invoke('roteiro:salvar', nome, texto, arquivos),

  /** Saves do jogo (ADR-0025) — existe também no executável exportado. */
  saves: {
    listar: (storyId: string): Promise<ListarSavesResultado> =>
      ipcRenderer.invoke('saves:listar', storyId),
    gravar: (storyId: string, save: SaveJogo): Promise<{ ok: boolean; id?: string }> =>
      ipcRenderer.invoke('saves:gravar', storyId, save),
    excluir: (storyId: string, saveId: string): Promise<SimplesResultado> =>
      ipcRenderer.invoke('saves:excluir', storyId, saveId)
  },

  /** R3: geração do executável do jogo (ADR-0017). */
  exportarDisponivel: (): Promise<{ ok: boolean; motivo?: string; copia?: boolean }> =>
    ipcRenderer.invoke('jogo:exportar-disponivel'),
  /** A história do jogo exportado pelo executável (ADR-0055). */
  lerJogo: (): Promise<string> => ipcRenderer.invoke('jogo:ler'),
  exportarJogo: (alvo: ExportTarget, conteudo: string): Promise<ExportarResultado> =>
    ipcRenderer.invoke('jogo:exportar', alvo, conteudo),
  aoProgredirExport: (callback: (linha: string) => void): (() => void) => {
    const handler = (_event: unknown, linha: string): void => callback(linha)
    ipcRenderer.on('jogo:exportar-progresso', handler)
    return () => ipcRenderer.removeListener('jogo:exportar-progresso', handler)
  },
  abrirPasta: (caminho: string): Promise<void> =>
    ipcRenderer.invoke('jogo:abrir-pasta', caminho)
}

export interface ProjetoResumo {
  id: string
  nome: string
  cenas: number
  atualizadoEm: string
}

/** Um ponto salvo da partida (ADR-0025), num dos lotes fixos (ADR-0028). */
export interface SaveJogo {
  id: string
  /** Lote de 1 a 5; salvar no mesmo lote substitui a partida anterior. */
  slot: number
  sceneId: string
  entryIndex: number
  /** Música que tocava (ADR-0046); ausente nos saves antigos. */
  musica?: string | null
  /** Para o jogador reconhecer o save sem abrir. */
  cena: string
  trecho: string
  salvoEm: string
}

export interface SimplesResultado {
  ok: boolean
  error?: string
}

export interface ListarProjetosResultado extends SimplesResultado {
  projetos?: ProjetoResumo[]
}

export interface ListarSavesResultado extends SimplesResultado {
  saves?: SaveJogo[]
}

export interface LerResultado extends SimplesResultado {
  conteudo?: string
}

export interface GravarResultado extends SimplesResultado {
  salvoEm?: string
}

export interface ImportarResultado extends SimplesResultado {
  id?: string
  canceled?: boolean
  /** Veio um txt: a interface é que o transforma em projeto (ADR-0052). */
  roteiro?: { nome: string; texto: string; arquivos: ArquivoSolto[] }
}

export interface ArquivoSolto {
  pasta: 'fundos' | 'personagens' | 'musicas' | 'efeitos' | 'menu'
  nome: string
  /** Data URL. */
  url: string
}

export type ExportTarget = 'windows' | 'linux' | 'mac'

export interface ExportarResultado {
  ok: boolean
  path?: string
  canceled?: boolean
  error?: string
}

export type Api = typeof api

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
