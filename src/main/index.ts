import { app, shell, dialog, ipcMain, BrowserWindow, Menu } from 'electron'
import { readFile, writeFile, mkdtemp, mkdir, readdir, rename, rm, stat } from 'fs/promises'
import { existsSync, readFileSync } from 'fs'
import { randomUUID } from 'crypto'
import { spawn } from 'child_process'
import { tmpdir } from 'os'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { arquivoDoJogo, exportarCopia } from './exportarCopia'
import { lerRoteiroDoDisco, registerRoteiroIpc } from './roteiro'

const PROJECT_FILTERS = [
  { name: 'Projeto de Visual Novel', extensions: ['vnproj', 'json'] }
]

/** Pasta dos projetos da biblioteca, dentro dos dados do aplicativo. */
function pastaProjetos(): string {
  return join(app.getPath('userData'), 'projetos')
}

/** Pasta dos saves de uma história (uma por projeto, nunca se misturam). */
function pastaSaves(storyId: string): string {
  return join(app.getPath('userData'), 'saves', sanitizarId(storyId))
}

/** Arquivo de preferências (último projeto aberto). */
function arquivoPreferencias(): string {
  return join(app.getPath('userData'), 'preferencias.json')
}

/** Ids vêm do renderer: nunca deixe um id virar travessia de diretório. */
function sanitizarId(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, '')
}

/** Grava primeiro num temporário e renomeia: um salvamento interrompido
 *  não deixa o projeto do escritor pela metade. */
async function gravarAtomico(caminho: string, conteudo: string): Promise<void> {
  const temporario = `${caminho}.tmp`
  await writeFile(temporario, conteudo, 'utf-8')
  await rename(temporario, caminho)
}

/**
 * Biblioteca de projetos (ADR-0023): os projetos vivem numa pasta
 * gerenciada pelo aplicativo, e o escritor nunca precisa escolher caminho
 * nem lembrar onde salvou. Tudo local, sem rede (R3); o renderer não toca
 * o disco, pede por aqui (ADR-0014).
 */
function registerBibliotecaIpc(): void {
  ipcMain.handle('biblioteca:listar', async () => {
    try {
      const pasta = pastaProjetos()
      await mkdir(pasta, { recursive: true })
      const arquivos = (await readdir(pasta)).filter((f) => f.endsWith('.vnproj'))
      const projetos: { id: string; nome: string; cenas: number; atualizadoEm: string }[] = []
      for (const arquivo of arquivos) {
        const caminho = join(pasta, arquivo)
        try {
          const dados = JSON.parse(await readFile(caminho, 'utf-8'))
          const info = await stat(caminho)
          projetos.push({
            id: arquivo.replace(/\.vnproj$/, ''),
            nome: String(dados?.story?.title ?? 'Projeto sem nome'),
            cenas: Array.isArray(dados?.story?.scenes) ? dados.story.scenes.length : 0,
            atualizadoEm: info.mtime.toISOString()
          })
        } catch {
          // Um arquivo ilegível não pode derrubar a listagem inteira.
        }
      }
      projetos.sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      return { ok: true, projetos }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('biblioteca:ler', async (_e, id: string) => {
    try {
      const conteudo = await readFile(join(pastaProjetos(), `${sanitizarId(id)}.vnproj`), 'utf-8')
      return { ok: true, conteudo }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('biblioteca:gravar', async (_e, id: string, conteudo: string) => {
    try {
      await mkdir(pastaProjetos(), { recursive: true })
      await gravarAtomico(join(pastaProjetos(), `${sanitizarId(id)}.vnproj`), conteudo)
      return { ok: true, salvoEm: new Date().toISOString() }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('biblioteca:excluir', async (_e, id: string) => {
    try {
      await rm(join(pastaProjetos(), `${sanitizarId(id)}.vnproj`), { force: true })
      await rm(pastaSaves(id), { recursive: true, force: true })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  // Importar um .vnproj de fora: copia para a biblioteca com id próprio,
  // em vez de abrir um arquivo solto que o escritor teria de rastrear.
  ipcMain.handle('biblioteca:importar', async () => {
    const escolha = await dialog.showOpenDialog({
      title: 'Importar projeto',
      properties: ['openFile'],
      filters: [
        { name: 'Projeto ou roteiro em texto', extensions: ['vnproj', 'json', 'txt'] },
        ...PROJECT_FILTERS
      ]
    })
    if (escolha.canceled || escolha.filePaths.length === 0) return { ok: false, canceled: true }
    try {
      // ADR-0052: o txt volta para a interface, que o transforma em projeto.
      if (/\.txt$/i.test(escolha.filePaths[0]))
        return { ok: true, roteiro: await lerRoteiroDoDisco(escolha.filePaths[0]) }
      const bruto = await readFile(escolha.filePaths[0], 'utf-8')
      let dados
      try {
        dados = JSON.parse(bruto)
      } catch {
        dados = null
      }
      const cenas = dados?.story?.scenes
      if (
        dados?.version !== 3 ||
        !Array.isArray(cenas) ||
        cenas.length === 0 ||
        !cenas.every((c) => Array.isArray(c?.dialogue) && c.characters && c.graphPosition) ||
        !Array.isArray(dados.importedBackgrounds) ||
        !Array.isArray(dados.importedCharacters)
      ) {
        return { ok: false, error: 'O arquivo escolhido não é um projeto válido.' }
      }
      const id = randomUUID()
      dados.id = id
      await mkdir(pastaProjetos(), { recursive: true })
      await gravarAtomico(
        join(pastaProjetos(), `${id}.vnproj`),
        JSON.stringify(dados, null, 2)
      )
      return { ok: true, id }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('biblioteca:ultimoAberto', async () => {
    try {
      const dados = JSON.parse(await readFile(arquivoPreferencias(), 'utf-8'))
      return { ok: true, id: typeof dados?.ultimoProjeto === 'string' ? dados.ultimoProjeto : null }
    } catch {
      return { ok: true, id: null }
    }
  })

  ipcMain.handle('biblioteca:definirUltimo', async (_e, id: string | null) => {
    try {
      await gravarAtomico(arquivoPreferencias(), JSON.stringify({ ultimoProjeto: id }, null, 2))
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
}

/**
 * Saves do jogo (ADR-0025). Registrado TAMBÉM no build de jogo — o
 * executável exportado não tem nenhum outro canal IPC, e sem este o
 * salvamento funcionaria só em desenvolvimento. Os saves ficam em
 * `userData/saves/<id da história>`, local e sem rede (R3).
 */
function registerSavesIpc(): void {
  ipcMain.handle('saves:listar', async (_e, storyId: string) => {
    try {
      const pasta = pastaSaves(storyId)
      await mkdir(pasta, { recursive: true })
      const arquivos = (await readdir(pasta)).filter((f) => f.endsWith('.json'))
      const saves: Record<string, unknown>[] = []
      for (const arquivo of arquivos) {
        try {
          saves.push(JSON.parse(await readFile(join(pasta, arquivo), 'utf-8')))
        } catch {
          // Save corrompido é ignorado, não derruba a lista.
        }
      }
      saves.sort((a, b) => String(b['salvoEm']).localeCompare(String(a['salvoEm'])))
      return { ok: true, saves }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('saves:gravar', async (_e, storyId: string, save: unknown) => {
    try {
      const dados = save as { id?: string }
      const id = sanitizarId(String(dados?.id ?? randomUUID()))
      const pasta = pastaSaves(storyId)
      await mkdir(pasta, { recursive: true })
      await gravarAtomico(join(pasta, `${id}.json`), JSON.stringify(save, null, 2))
      return { ok: true, id }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  ipcMain.handle('saves:excluir', async (_e, storyId: string, saveId: string) => {
    try {
      await rm(join(pastaSaves(storyId), `${sanitizarId(saveId)}.json`), { force: true })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
}

// R3: o mesmo processo principal serve os dois artefatos: a ferramenta de
// autoria (build normal) e o jogo exportado (build `--mode player`). O
// modo é resolvido em tempo de build pelo electron-vite.
const isPlayerBuild = import.meta.env.MODE === 'player'
/** ADR-0055: a cópia do executável que leva uma história é só um jogo. */
const historiaAoLado = arquivoDoJogo()
const ehJogo = isPlayerBuild || historiaAoLado !== null

// R3: execução desktop — este processo principal do Electron cria a janela
// nativa da aplicação. Tudo roda localmente: não há servidor nem chamadas
// de rede em nenhum ponto da aplicação.
/** Alvos de exportação oferecidos na interface (ADR-0017). */
const EXPORT_TARGETS = {
  windows: { args: ['--win', 'nsis'], label: 'Windows (.exe)' },
  linux: { args: ['--linux', 'AppImage'], label: 'Linux (AppImage)' },
  mac: { args: ['--mac', 'dmg'], label: 'macOS (.dmg)' }
} as const

type ExportTarget = keyof typeof EXPORT_TARGETS

/**
 * Raiz do projeto (onde estão package.json e node_modules). Em
 * desenvolvimento o app path é a própria raiz; o diretório de trabalho
 * serve de alternativa quando o editor é iniciado por outro caminho.
 */
function projectRoot(): string {
  const candidatos = [app.getAppPath(), process.cwd()]
  return candidatos.find((dir) => existsSync(join(dir, 'package.json'))) ?? app.getAppPath()
}

/**
 * Com o editor rodando do código-fonte, a exportação usa a cadeia de build
 * do projeto e precisa das dependências instaladas (ADR-0017). No
 * executável, ela copia o próprio programa (ADR-0055).
 */
function exportAvailability(): { ok: boolean; motivo?: string; copia?: boolean } {
  if (app.isPackaged)
    return process.platform === 'win32'
      ? { ok: true, copia: true }
      : { ok: false, motivo: 'Por enquanto, o programa só gera o jogo no Windows.' }
  const root = projectRoot()
  if (!existsSync(join(root, 'package.json'))) {
    return { ok: false, motivo: 'Projeto não encontrado a partir do executável do editor.' }
  }
  const builder = join(root, 'node_modules', '.bin', 'electron-builder')
  if (!existsSync(builder)) {
    return { ok: false, motivo: 'Dependências de build não instaladas (node_modules).' }
  }
  return { ok: true }
}

/** Roda um comando, transmitindo a saída para a janela em tempo real. */
function runStep(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  onOutput: (linha: string) => void
): Promise<{ ok: boolean; saida: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: projectRoot(),
      env: { ...process.env, ...env },
      shell: process.platform === 'win32'
    })
    let saida = ''
    const capture = (chunk: Buffer): void => {
      const texto = chunk.toString()
      saida += texto
      for (const linha of texto.split('\n')) {
        if (linha.trim() !== '') onOutput(linha.trimEnd())
      }
    }
    child.stdout.on('data', capture)
    child.stderr.on('data', capture)
    child.on('error', (err) => {
      onOutput(String(err))
      resolve({ ok: false, saida: saida + String(err) })
    })
    child.on('close', (code) => resolve({ ok: code === 0, saida }))
  })
}

/**
 * R3: exportação do jogo como executável independente, disparada pela
 * própria ferramenta (ADR-0017).
 *
 * O projeto atual é gravado num arquivo temporário, apontado ao build
 * pelo alias `@story` (VN_STORY_PATH) — o arquivo-fonte do repositório
 * não é tocado. Em seguida rodam o build do renderer em modo `player`
 * (sem as telas de edição) e o electron-builder para o sistema escolhido.
 * O artefato final roda numa máquina sem a engine instalada.
 */
function registerExportIpc(): void {
  ipcMain.handle('jogo:exportar-disponivel', async () => exportAvailability())

  ipcMain.handle(
    'jogo:exportar',
    async (event, alvo: ExportTarget, conteudoProjeto: string) => {
      const disponivel = exportAvailability()
      if (!disponivel.ok) return { ok: false, error: disponivel.motivo }
      const target = EXPORT_TARGETS[alvo]
      if (!target) return { ok: false, error: 'Sistema operacional desconhecido.' }

      const janela = BrowserWindow.fromWebContents(event.sender)
      const escolha = await dialog.showOpenDialog({
        title: 'Onde salvar o executável do jogo',
        properties: ['openDirectory', 'createDirectory']
      })
      if (escolha.canceled || escolha.filePaths.length === 0) {
        return { ok: false, canceled: true }
      }
      const destino = escolha.filePaths[0]

      const progresso = (linha: string): void => {
        if (!janela?.isDestroyed()) janela?.webContents.send('jogo:exportar-progresso', linha)
      }

      if (disponivel.copia) {
        progresso('Copiando os arquivos do jogo…')
        try {
          const { story } = JSON.parse(conteudoProjeto)
          return { ok: true, path: await exportarCopia(destino, story.title, conteudoProjeto) }
        } catch (error) {
          return {
            ok: false,
            error: `Não foi possível gerar o jogo. ${error instanceof Error ? error.message : ''}`
          }
        }
      }

      try {
        // 1. história do projeto atual num arquivo temporário
        const pasta = await mkdtemp(join(tmpdir(), 'vn-export-'))
        const storyPath = join(pasta, 'story.json')
        await writeFile(storyPath, conteudoProjeto, 'utf-8')
        const env = { VN_STORY_PATH: storyPath }

        // 2. build do jogo (renderer em modo player, sem o editor)
        progresso(`Preparando o jogo para ${target.label}…`)
        const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
        const build = await runStep(
          npx,
          ['electron-vite', 'build', '--mode', 'player'],
          env,
          progresso
        )
        if (!build.ok) return { ok: false, error: 'Falha ao preparar o jogo.' }

        // 3. empacotamento para o sistema escolhido, direto na pasta destino
        progresso(`Gerando o executável (${target.label})…`)
        const pack = await runStep(
          npx,
          [
            'electron-builder',
            ...target.args,
            `--config.directories.output=${destino}`,
            '--config.extraMetadata.name=jogo-visual-novel',
            // Nome próprio: instalar um jogo não pode trocar a engine.
            '--config.productName=jogo-visual-novel',
            '--config.win.executableName=jogo-visual-novel',
            '--config.appId=br.unipampa.jogo-visual-novel'
          ],
          env,
          progresso
        )
        if (!pack.ok) {
          const dica = pack.saida.includes('wine')
            ? ' Gerar para Windows a partir deste sistema exige o wine instalado.'
            : alvo === 'mac' && process.platform !== 'darwin'
              ? ' Gerar para macOS exige um computador macOS.'
              : ''
          return { ok: false, error: `Falha ao gerar o executável.${dica}` }
        }

        progresso('Concluído.')
        return { ok: true, path: destino }
      } catch (error) {
        return { ok: false, error: String(error) }
      }
    }
  )

  // Abre a pasta do executável gerado no gerenciador de arquivos.
  ipcMain.handle('jogo:abrir-pasta', async (_event, caminho: string) => {
    await shell.openPath(caminho)
  })
}

/**
 * Menu da janela (aparece com Alt). Existe pelos atalhos: aumentar a tela é
 * o que mais ajuda quem enxerga pouco, e vale também no jogo (ADR-0051).
 */
function criarMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
      {
        label: 'Editar',
        submenu: [
          { role: 'cut', label: 'Recortar' },
          { role: 'copy', label: 'Copiar' },
          { role: 'paste', label: 'Colar' },
          { role: 'selectAll', label: 'Selecionar tudo' }
        ]
      },
      {
        label: 'Exibir',
        submenu: [
          { role: 'zoomIn', label: 'Aumentar', accelerator: 'CmdOrCtrl+Plus' },
          // O mesmo, sem precisar do Shift e no teclado numérico.
          { role: 'zoomIn', accelerator: 'CmdOrCtrl+=', visible: false },
          { role: 'zoomIn', accelerator: 'CmdOrCtrl+numadd', visible: false },
          { role: 'zoomOut', label: 'Diminuir', accelerator: 'CmdOrCtrl+-' },
          { role: 'zoomOut', accelerator: 'CmdOrCtrl+numsub', visible: false },
          { role: 'resetZoom', label: 'Tamanho normal', accelerator: 'CmdOrCtrl+0' },
          { type: 'separator' },
          { role: 'togglefullscreen', label: 'Tela cheia', accelerator: 'F11' }
        ]
      }
    ])
  )
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: ehJogo ? 'Visual Novel' : 'Editor de Visual Novel',
    // No Windows empacotado, vale o ícone do próprio executável.
    ...(process.platform === 'win32' && app.isPackaged ? {} : { icon }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // Links externos abrem no navegador do sistema, nunca dentro da aplicação.
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Em desenvolvimento o renderer é servido pelo Vite (HMR); no build final
  // é carregado do arquivo local — sem dependência de internet (R3).
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(
      join(__dirname, '../renderer/index.html'),
      historiaAoLado ? { query: { jogo: '1' } } : {}
    )
  }
}

// Cada jogo guarda as partidas numa pasta própria, longe da engine.
if (historiaAoLado) {
  const { id } = JSON.parse(readFileSync(historiaAoLado, 'utf-8'))
  app.setName(`jogo-${sanitizarId(String(id))}`)
  if (!app.commandLine.hasSwitch('user-data-dir'))
    app.setPath('userData', join(app.getPath('appData'), app.getName()))
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId(
    historiaAoLado ? `br.unipampa.${app.getName()}` : 'br.unipampa.vn-editor-prototipo'
  )

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window, { zoom: true })
  })

  // O jogo exportado não salva nem abre projetos — o IPC de persistência
  // existe só na ferramenta de autoria.
  // O jogo exportado só precisa dos saves; biblioteca e exportação são
  // da ferramenta de autoria.
  criarMenu()
  registerSavesIpc()
  if (historiaAoLado) ipcMain.handle('jogo:ler', () => readFile(historiaAoLado, 'utf-8'))
  if (!ehJogo) {
    registerBibliotecaIpc()
    registerRoteiroIpc()
    registerExportIpc()
  }

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
