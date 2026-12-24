import type { JSX } from 'react'
import type { ProjectFile } from './types'
import { GameApp } from './GameApp'
import projectData from '@story'

/** Jogo do build `--mode player`: a história vem embutida (ADR-0017). */
export function JogoEmbutido(): JSX.Element {
  return <GameApp project={projectData as unknown as ProjectFile} />
}
