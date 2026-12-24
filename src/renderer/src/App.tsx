import type { JSX } from 'react'
import { EditorApp } from './EditorApp'
import { JogoDoArquivo } from './JogoDoArquivo'
import { JogoEmbutido } from './JogoEmbutido'
import { TelaDeErro } from './components/TelaDeErro'

// R3: o mesmo código-fonte gera dois artefatos distintos.
// O build normal produz a ferramenta de autoria (EditorApp); o build de
// jogo (`electron-vite build --mode player`) produz o executável do jogo
// (GameApp), que abre direto no modo de jogar, sem as telas de edição.
const isPlayerBuild = import.meta.env.MODE === 'player'
// ADR-0055: a cópia do executável que leva uma história também é um jogo.
const isJogo = new URLSearchParams(location.search).has('jogo')

function App(): JSX.Element {
  return (
    <TelaDeErro>
      {isPlayerBuild ? <JogoEmbutido /> : isJogo ? <JogoDoArquivo /> : <EditorApp />}
    </TelaDeErro>
  )
}

export default App
