/**
 * Lê e grava o roteiro em texto no disco (ADR-0052). O txt fica sozinho;
 * as imagens e os sons do escritor ficam numa pasta ao lado, com o mesmo
 * nome dele. Quem entende a linguagem é a interface (`src/renderer/src/
 * roteiro`); aqui só há arquivos.
 */
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { existsSync } from 'fs'
import { mkdir, readFile, readdir, writeFile } from 'fs/promises'
import { basename, dirname, extname, join } from 'path'

const PASTAS = ['fundos', 'personagens', 'musicas', 'efeitos', 'menu'] as const

interface Arquivo {
  pasta: string
  nome: string
  url: string
}

const TIPOS: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  weba: 'audio/webm'
}

/** O Bloco de Notas grava em UTF-8, em UTF-16 ou no formato antigo do Windows. */
function decodificar(bytes: Buffer): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export async function lerRoteiroDoDisco(
  caminho: string
): Promise<{ nome: string; texto: string; arquivos: Arquivo[] }> {
  const nome = basename(caminho, extname(caminho))
  const texto = decodificar(await readFile(caminho))
  const arquivos: Arquivo[] = []
  for (const pasta of PASTAS) {
    const onde = join(dirname(caminho), nome, pasta)
    const itens = existsSync(onde) ? (await readdir(onde, { withFileTypes: true })).filter((i) => i.isFile()) : []
    for (const { name } of itens) {
      const tipo = TIPOS[extname(name).slice(1).toLowerCase()]
      const esperado = pasta === 'musicas' || pasta === 'efeitos' ? 'audio/' : 'image/'
      if (!tipo?.startsWith(esperado)) continue
      const conteudo = (await readFile(join(onde, name))).toString('base64')
      arquivos.push({ pasta, nome: basename(name, extname(name)), url: `data:${tipo};base64,${conteudo}` })
    }
  }
  return { nome, texto, arquivos }
}

/** Nome que o Windows aceita, sem caminho nenhum dentro. */
export const nomeDeArquivo = (nome: string): string =>
  nome
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 100) || 'sem nome'

function separarUrl(url: string): { extensao: string; bytes: Buffer } | null {
  const partes = /^data:([^;,]+)[^,]*?(;base64)?,/.exec(url)
  if (!partes) return null
  const extensao =
    Object.keys(TIPOS).find((e) => TIPOS[e] === partes[1].toLowerCase()) ??
    { 'audio/mp3': 'mp3', 'audio/x-wav': 'wav', 'audio/x-m4a': 'm4a', 'audio/webm': 'weba' }[partes[1]]
  if (!extensao) return null
  const conteudo = url.slice(partes[0].length)
  return { extensao, bytes: partes[2] ? Buffer.from(conteudo, 'base64') : Buffer.from(decodeURIComponent(conteudo)) }
}

export function registerRoteiroIpc(): void {
  ipcMain.handle('roteiro:salvar', async (evento, sugestao: string, texto: string, arquivos: Arquivo[]) => {
    const janela = BrowserWindow.fromWebContents(evento.sender)!
    try {
      const escolha = await dialog.showSaveDialog(janela, {
        title: 'Salvar roteiro em texto',
        defaultPath: `${nomeDeArquivo(sugestao)}.txt`,
        filters: [{ name: 'Roteiro em texto', extensions: ['txt'] }]
      })
      if (escolha.canceled || !escolha.filePath) return { ok: false, canceled: true }
      const caminho = /\.txt$/i.test(escolha.filePath) ? escolha.filePath : `${escolha.filePath}.txt`
      const pasta = join(dirname(caminho), basename(caminho, extname(caminho)))
      if (arquivos.length > 0 && existsSync(pasta)) {
        const { response } = await dialog.showMessageBox(janela, {
          type: 'question',
          message: `A pasta "${basename(pasta)}" já existe.`,
          detail: 'As imagens e os sons do projeto vão para ela. Arquivos com o mesmo nome serão substituídos.',
          buttons: ['Continuar', 'Cancelar'],
          defaultId: 0,
          cancelId: 1
        })
        if (response !== 0) return { ok: false, canceled: true }
      }
      const falhas: string[] = []
      for (const arquivo of arquivos) {
        const conteudo = separarUrl(arquivo.url)
        if (!conteudo || !(PASTAS as readonly string[]).includes(arquivo.pasta)) {
          falhas.push(arquivo.nome)
          continue
        }
        const onde = join(pasta, arquivo.pasta)
        await mkdir(onde, { recursive: true })
        await writeFile(join(onde, `${nomeDeArquivo(arquivo.nome)}.${conteudo.extensao}`), conteudo.bytes)
      }
      // A marca no começo faz o Bloco de Notas acertar os acentos.
      await writeFile(caminho, `\uFEFF${texto.replace(/\n/g, '\r\n')}`, 'utf-8')
      return { ok: true, path: caminho, falhas }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
}
