import { useEffect, useState, type JSX } from 'react'
import type { ProjectFile } from './types'
import { isProjectFile } from './types'
import { GameApp } from './GameApp'

/** Jogo exportado pelo executável: a história vem num arquivo ao lado (ADR-0055). */
export function JogoDoArquivo(): JSX.Element | null {
  const [project, setProject] = useState<ProjectFile | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    window.api
      ?.lerJogo()
      .then((texto) => {
        const dados: unknown = JSON.parse(texto)
        if (isProjectFile(dados)) setProject(dados)
        else setErro(true)
      })
      .catch(() => setErro(true))
  }, [])
  if (erro) return <p role="alert">Não foi possível abrir a história deste jogo.</p>
  return project && <GameApp project={project} />
}
