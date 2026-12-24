/**
 * Exportar o jogo de dentro do executável (ADR-0055).
 *
 * O executável da engine não leva as ferramentas de build. Mas ele já tem o
 * modo de jogo: a cópia da própria pasta, com a história num arquivo ao
 * lado, é o jogo pronto. Ao abrir, quem tem esse arquivo mostra só o jogo.
 */
import { app } from 'electron'
import { existsSync } from 'fs'
import { basename, dirname, join, resolve, sep } from 'path'
// O `fs` do Electron abre o app.asar como se fosse uma pasta; aqui ele tem
// de ser copiado como um arquivo qualquer.
import { promises as disco } from 'original-fs'
import { nomeDeArquivo } from './roteiro'

const NOME = 'jogo.json'

/** A história que transforma este executável num jogo, se houver. */
export function arquivoDoJogo(): string | null {
  const caminho = join(process.resourcesPath, NOME)
  return app.isPackaged && existsSync(caminho) ? caminho : null
}

export async function exportarCopia(
  destino: string,
  titulo: string,
  conteudo: string
): Promise<string> {
  const origem = dirname(process.execPath)
  if (`${resolve(destino)}${sep}`.toLowerCase().startsWith(`${resolve(origem)}${sep}`.toLowerCase()))
    throw new Error('Escolha uma pasta fora da pasta do programa.')

  const nome = nomeDeArquivo(titulo)
  let pasta = join(destino, nome)
  for (let n = 2; existsSync(pasta); n++) pasta = join(destino, `${nome} (${n})`)

  try {
    await disco.cp(origem, pasta, {
      recursive: true,
      filter: (item) => !/^(Uninstall .*\.exe|LEIA-ME\.txt)$/i.test(basename(item))
    })
    await disco.rename(join(pasta, basename(process.execPath)), join(pasta, `${nome}.exe`))
    await disco.writeFile(join(pasta, 'resources', NOME), conteudo, 'utf-8')
  } catch (error) {
    // A pasta acabou de ser criada aqui: não deixa um jogo pela metade.
    await disco.rm(pasta, { recursive: true, force: true }).catch(() => undefined)
    throw error
  }
  return pasta
}
