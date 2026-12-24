import type { ImageAsset } from './types'

let contador = 0

/**
 * R3: lê as imagens escolhidas como data URLs. Elas ficam no projeto salvo
 * e no jogo exportado (ADR-0014); nada sai do computador do escritor.
 */
export function importarImagens(arquivos: File[]): Promise<ImageAsset[]> {
  return Promise.all(
    arquivos.map(
      (arquivo) =>
        new Promise<ImageAsset>((resolve, reject) => {
          contador += 1
          const id = `importada-${Date.now()}-${contador}`
          const leitor = new FileReader()
          leitor.onload = () => {
            const url = String(leitor.result)
            // Um formato que o programa não mostra (HEIC, por exemplo) entraria
            // no projeto como imagem quebrada.
            const teste = new Image()
            teste.onerror = () => reject(new Error('imagem ilegível'))
            teste.onload = () =>
              resolve({
                id,
                // Nos personagens, o nome do arquivo É a convenção (ADR-0016).
                label: arquivo.name.replace(/\.[^.]+$/, ''),
                url,
                imported: true
              })
            teste.src = url
          }
          leitor.onerror = () => reject(leitor.error)
          leitor.readAsDataURL(arquivo)
        })
    )
  )
}
