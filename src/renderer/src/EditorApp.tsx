import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react'
import type { ImageAsset, ProjectFile, Scene, Story, SoundAsset } from './types'
import { createProject, createScene, isProjectFile } from './types'
import { buildCharacterDefinitions, parseCharacterFileName } from './characters'
import { BUILTIN_BACKGROUNDS, BUILTIN_CHARACTERS } from './assetCatalog'
import { revisarHistoria } from './revisao'
import { adicionar, escolhidos, remover } from './escolhidos'
import { trocarExpressao } from './expressoes'
import { nomeDeCenaNova } from './cenas'
import { ReviewPanel } from './components/ReviewPanel'
import { SceneEditor } from './components/SceneEditor'
import { BranchEditor } from './components/BranchEditor'
import { BUILTIN_SOUNDS } from './soundCatalog'
import { sonsEmUso } from './trilha'
import { direcaoAtual, posicaoLivre } from './organizarGrafo'
import { DialogueBoxEditor } from './components/DialogueBoxEditor'
import { MenuEditor } from './components/MenuEditor'
import { ExportDialog } from './components/ExportDialog'
import { ProjectLibrary } from './components/ProjectLibrary'
import { StoryPlayer } from './player/StoryPlayer'
import { focarArea, trocarDeArea } from './foco'
import {
  HISTORICO_VAZIO,
  PAUSA_MS,
  guardar,
  mover,
  pontoDaMudanca,
  type Historico
} from './historico'
import { ShortcutsDialog } from './components/ShortcutsDialog'

/** Os modos da ferramenta de autoria (dentro de um projeto aberto). */
type EditorMode = 'cena' | 'grafo' | 'aparencia' | 'revisar' | 'jogar'

/** Estado do salvamento automático, mostrado no cabeçalho (ADR-0023). */
type EstadoSalvamento = { tipo: 'ocioso' } | { tipo: 'salvando' } | { tipo: 'salvo'; em: string } | { tipo: 'erro' }

const ESPERA_SALVAMENTO_MS = 1200

/** As abas, na ordem da tela: Ctrl+1 a Ctrl+4 (ADR-0051). */
const ABAS: { id: EditorMode; label: string }[] = [
  { id: 'cena', label: 'Cena' },
  { id: 'grafo', label: 'Ramificações' },
  { id: 'aparencia', label: 'Aparência' },
  { id: 'revisar', label: 'Revisar' }
]

const horaCurta = (): string =>
  new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/**
 * Junta sprites novos. O de mesmo nome que um desenho provisório entra no
 * lugar dele, na mesma ordem: a primeira expressão é a padrão (ADR-0050).
 */
function receberSprites(lista: ImageAsset[], novos: ImageAsset[]): ImageAsset[] {
  const trocados = new Set<string>()
  const atual = lista.map((a) => {
    const novo = a.ficha && novos.find((n) => n.label === a.label)
    if (!novo) return a
    trocados.add(novo.id)
    return novo
  })
  return [...atual, ...novos.filter((n) => !trocados.has(n.id))]
}

/** O que o desfazer guarda: a história e os arquivos que ela usa. */
interface EstadoDoProjeto {
  story: Story
  backgrounds: ImageAsset[]
  characters: ImageAsset[]
  sons: SoundAsset[]
}

/**
 * Raiz da ferramenta de autoria.
 *
 * Sem projeto aberto, mostra a biblioteca (ADR-0023); com um projeto
 * aberto, é dona do estado da história e navega entre o editor de cena
 * (R1), o editor de ramificações (R4), o editor de menu e o modo de jogo.
 *
 * O padrão de estado segue o ADR-0002: um único dono no topo, fluxo
 * unidirecional via props — sem biblioteca de estado.
 *
 * R2: o estado só muda por ações explícitas do escritor (cliques e
 * digitação). Não há nenhum mecanismo de geração automática de conteúdo.
 */
export function EditorApp(): JSX.Element {
  const [projetoId, setProjetoId] = useState<string | null>(null)
  const [story, setStory] = useState<Story | null>(null)
  const [activeSceneId, setActiveSceneId] = useState<string>('')
  const [mode, setMode] = useState<EditorMode>('cena')
  const [parteAparencia, setParteAparencia] = useState<'caixa' | 'menu'>('caixa')
  const [backgrounds, setBackgrounds] = useState<ImageAsset[]>(BUILTIN_BACKGROUNDS)
  const [characters, setCharacters] = useState<ImageAsset[]>(BUILTIN_CHARACTERS)
  const [sons, setSons] = useState<SoundAsset[]>(BUILTIN_SOUNDS)
  // Fala a destacar quando a cena é aberta pela revisão (ADR-0034).
  const [entradaInicial, setEntradaInicial] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  // Cena por onde o teste começa; null = o início da história.
  const [jogarDe, setJogarDe] = useState<string | null>(null)
  const [salvamento, setSalvamento] = useState<EstadoSalvamento>({ tipo: 'ocioso' })
  const [recarregarBiblioteca, setRecarregarBiblioteca] = useState(0)
  const [avisoBiblioteca, setAvisoBiblioteca] = useState('')

  // Evita salvar logo ao abrir um projeto (nada mudou ainda).
  const recemAberto = useRef(false)

  // ADR-0051: desfazer vale para o projeto inteiro, em qualquer aba.
  const [historico, setHistorico] = useState<Historico<EstadoDoProjeto>>(HISTORICO_VAZIO)
  const ultimoEstado = useRef<{ projeto: string; estado: EstadoDoProjeto } | null>(null)
  const ultimaMudanca = useRef(0)
  useEffect(() => {
    if (!story || !projetoId) return
    const estado = { story, backgrounds, characters, sons }
    const antes = ultimoEstado.current
    ultimoEstado.current = { projeto: projetoId, estado }
    if (antes?.projeto !== projetoId) {
      ultimaMudanca.current = 0
      setHistorico(HISTORICO_VAZIO)
      return
    }
    const a = antes.estado
    if (
      a.story === story &&
      a.backgrounds === backgrounds &&
      a.characters === characters &&
      a.sons === sons
    )
      return
    const agora = performance.now()
    const continua = agora - ultimaMudanca.current < PAUSA_MS
    ultimaMudanca.current = agora
    setHistorico((h) => guardar(h, a, continua))
  }, [story, backgrounds, characters, sons, projetoId])

  const [abaAntesDoJogo, setAbaAntesDoJogo] = useState<EditorMode>('cena')
  const [verTeclas, setVerTeclas] = useState(false)
  /** Dito pelo leitor de tela quando um atalho age sem mover o foco. */
  const [recado, setRecado] = useState('')

  // R1: o elenco do projeto é DERIVADO dos arquivos de sprite, agrupados
  // pela convenção `nome_expressao` — não há cadastro manual (ADR-0016).
  const nomesDados = story?.characterNames
  const definitions = useMemo(
    () => buildCharacterDefinitions(characters, nomesDados),
    [characters, nomesDados]
  )

  // ADR-0034: refeita a cada mudança; é barata e não toca a história.
  const avisos = useMemo(
    () => (story ? revisarHistoria(story, definitions, backgrounds) : []),
    [story, definitions, backgrounds]
  )
  const problemas = avisos.filter((a) => a.nivel === 'problema').length

  const montarArquivo = useCallback((): ProjectFile | null => {
    if (!story || !projetoId) return null
    return {
      version: 3,
      id: projetoId,
      story,
      importedBackgrounds: backgrounds.filter((a) => a.imported),
      importedCharacters: characters.filter((a) => a.imported),
      importedSounds: sonsEmUso(story, sons)
    }
  }, [story, projetoId, backgrounds, characters, sons])

  /**
   * Salvamento automático (ADR-0023): o escritor não precisa lembrar de
   * salvar. Grava pouco depois da última alteração, nunca a cada tecla.
   */
  useEffect(() => {
    if (!projetoId || !story) return
    if (recemAberto.current) {
      recemAberto.current = false
      return
    }
    setSalvamento({ tipo: 'salvando' })
    const t = setTimeout(async () => {
      const arquivo = montarArquivo()
      if (!arquivo) return
      const r = await window.api?.biblioteca.gravar(projetoId, JSON.stringify(arquivo, null, 2))
      if (r?.ok) {
        setSalvamento({
          tipo: 'salvo',
          em: horaCurta()
        })
      } else {
        setSalvamento({ tipo: 'erro' })
      }
    }, ESPERA_SALVAMENTO_MS)
    return () => clearTimeout(t)
  }, [story, backgrounds, characters, sons, projetoId, montarArquivo])

  /**
   * Fechar a janela antes de o salvamento automático agir (ADR-0048): a
   * janela espera a gravação e então fecha. Se ela falhar, a janela fica
   * aberta com o aviso, e fechar de novo sai sem salvar.
   */
  useEffect(() => {
    if (salvamento.tipo !== 'salvando' || !projetoId) return
    async function aoFechar(e: BeforeUnloadEvent): Promise<void> {
      e.preventDefault()
      const r = await window.api?.biblioteca.gravar(
        projetoId!,
        JSON.stringify(montarArquivo(), null, 2)
      )
      window.removeEventListener('beforeunload', aoFechar)
      if (r?.ok) window.close()
      else setSalvamento({ tipo: 'erro' })
    }
    window.addEventListener('beforeunload', aoFechar)
    return () => window.removeEventListener('beforeunload', aoFechar)
  }, [salvamento.tipo, projetoId, montarArquivo])

  async function abrirProjeto(id: string): Promise<void> {
    const r = await window.api?.biblioteca.ler(id)
    if (!r?.ok || !r.conteudo) {
      setAvisoBiblioteca('Não foi possível abrir este projeto.')
      return
    }
    let dados: unknown
    try {
      dados = JSON.parse(r.conteudo)
    } catch {
      setAvisoBiblioteca('O arquivo do projeto está corrompido.')
      return
    }
    if (!isProjectFile(dados)) {
      setAvisoBiblioteca('Este arquivo está danificado ou é de uma versão antiga, e não pode ser aberto.')
      return
    }
    recemAberto.current = true
    setProjetoId(id)
    // ADR-0038: projeto anterior à lista ganha uma, com o que as cenas usam;
    // senão um personagem tirado do palco sumiria do painel.
    setStory({
      ...dados.story,
      chosenCharacters: escolhidos(dados.story, 'personagens'),
      chosenBackgrounds: escolhidos(dados.story, 'fundos')
    })
    setActiveSceneId(dados.story.startSceneId)
    setBackgrounds([...BUILTIN_BACKGROUNDS, ...dados.importedBackgrounds])
    setCharacters([...BUILTIN_CHARACTERS, ...dados.importedCharacters])
    setSons([...BUILTIN_SOUNDS, ...(dados.importedSounds ?? [])])
    setMode('cena')
    setSalvamento({ tipo: 'ocioso' })
    setAvisoBiblioteca('')
    window.api?.biblioteca.definirUltimo(id)
  }

  async function criarProjeto(nome: string): Promise<void> {
    await guardarNovo(createProject(nome))
  }

  async function guardarNovo(arquivo: ProjectFile): Promise<void> {
    const r = await window.api?.biblioteca.gravar(
      arquivo.id,
      JSON.stringify(arquivo, null, 2)
    )
    if (r?.ok) abrirProjeto(arquivo.id)
    else setAvisoBiblioteca('Não foi possível criar o projeto.')
  }

  async function duplicarProjeto(id: string): Promise<void> {
    const r = await window.api?.biblioteca.ler(id)
    if (!r?.ok || !r.conteudo) return
    try {
      const dados = JSON.parse(r.conteudo) as ProjectFile
      dados.id = crypto.randomUUID()
      dados.story = { ...dados.story, title: `${dados.story.title} (cópia)` }
      await window.api?.biblioteca.gravar(dados.id, JSON.stringify(dados, null, 2))
      setRecarregarBiblioteca((n) => n + 1)
    } catch {
      setAvisoBiblioteca('Não foi possível duplicar o projeto.')
    }
  }

  function moverNoHistorico(sentido: 'desfazer' | 'refazer'): void {
    const antes = ultimoEstado.current
    const passo = antes && mover(historico, antes.estado, sentido)
    if (!antes || !passo) {
      setRecado(sentido === 'desfazer' ? 'Nada para desfazer.' : 'Nada para refazer.')
      return
    }
    const { atual } = passo
    ultimoEstado.current = { ...antes, estado: atual }
    ultimaMudanca.current = 0
    setHistorico(passo.historico)
    setStory(atual.story)
    setBackgrounds(atual.backgrounds)
    setCharacters(atual.characters)
    setSons(atual.sons)
    // Mudou outra cena? Vai até ela: desfazer sem ver o quê confunde.
    const mudadas = atual.story.scenes.filter((s) => !antes.estado.story.scenes.includes(s))
    if (mudadas.length > 0 && !mudadas.some((s) => s.id === activeSceneId))
      setActiveSceneId(mudadas[0].id)
    setRecado(sentido === 'desfazer' ? 'Desfeito.' : 'Refeito.')

    const campo = document.activeElement
    if (campo instanceof HTMLTextAreaElement || campo instanceof HTMLInputElement) {
      const texto = campo.value
      // A fala em uso pode deixar de existir (desfazer um Enter): o cursor
      // volta para o fim da fala de cima.
      const fala = campo.closest<HTMLElement>('[data-entrada]')
      const acima = (fala?.previousElementSibling as HTMLElement | null)?.dataset.entrada
      requestAnimationFrame(() => {
        if (!campo.isConnected && acima) {
          const vizinha = document.querySelector<HTMLTextAreaElement>(
            `[data-entrada="${acima}"] textarea`
          )
          vizinha?.focus()
          vizinha?.setSelectionRange(vizinha.value.length, vizinha.value.length)
          return
        }
        if (!campo.isConnected || campo.value === texto || !/^text/.test(campo.type)) return
        const cursor = pontoDaMudanca(texto, campo.value)
        campo.setSelectionRange(cursor, cursor)
      })
    }
  }

  function jogar(cena: string | null): void {
    setEntradaInicial(null)
    setJogarDe(cena)
    if (mode !== 'jogar') setAbaAntesDoJogo(mode)
    setMode('jogar')
  }

  /** O teste termina na aba de onde se veio, já pronta para o teclado. */
  function sairDoJogo(): void {
    setMode(abaAntesDoJogo)
    setTimeout(() => {
      if (document.activeElement === document.body) focarArea(document.querySelector('main'))
    })
  }

  /** O salvamento é automático; Ctrl+S é para quem quer ter certeza. */
  async function salvarAgora(): Promise<void> {
    if (!projetoId) return
    const r = await window.api?.biblioteca.gravar(
      projetoId,
      JSON.stringify(montarArquivo(), null, 2)
    )
    setSalvamento(r?.ok ? { tipo: 'salvo', em: horaCurta() } : { tipo: 'erro' })
    if (r?.ok) setRecado('Projeto salvo.')
  }

  // ADR-0051: atalhos de todas as abas. Com uma janela aberta, o teclado é dela.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent): void {
      if (!story || e.isComposing || document.querySelector('[aria-modal="true"]')) return
      const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey
      const tecla = e.key.toLowerCase()
      const usar = (acao: () => void): void => {
        e.preventDefault()
        if (!e.repeat || tecla === 'z' || tecla === 'y') acao()
      }
      if (ctrl && /^[1-4]$/.test(e.key)) {
        usar(() => {
          setEntradaInicial(null)
          setMode(ABAS[Number(e.key) - 1].id)
          document.querySelectorAll<HTMLElement>('.mode-tab')[Number(e.key) - 1]?.focus()
        })
        return
      }
      if (e.key === 'F6') return usar(() => trocarDeArea(e.shiftKey))
      // Durante o teste, o resto das teclas é do jogo.
      if (mode === 'jogar') return
      if (e.key === 'F1') usar(() => setVerTeclas(true))
      else if (e.key === 'F5') usar(() => jogar(e.shiftKey ? activeSceneId : null))
      else if (ctrl && tecla === 's') usar(salvarAgora)
      else if (ctrl && tecla === 'z')
        usar(() => moverNoHistorico(e.shiftKey ? 'refazer' : 'desfazer'))
      else if (ctrl && tecla === 'y') usar(() => moverNoHistorico('refazer'))
      else if (ctrl && mode === 'cena' && (e.key === 'PageUp' || e.key === 'PageDown'))
        usar(() => {
          const i = story.scenes.findIndex((s) => s.id === activeSceneId)
          const cena = story.scenes[i + (e.key === 'PageUp' ? -1 : 1)]
          if (cena) {
            setEntradaInicial(null)
            setActiveSceneId(cena.id)
          }
          setRecado(
            cena
              ? `Cena ${cena.title}.`
              : e.key === 'PageUp'
                ? 'Esta é a primeira cena.'
                : 'Esta é a última cena.'
          )
        })
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  })

  // O nome da janela diz o projeto e a parte em que se está.
  const nomeDaAba = mode === 'jogar' ? 'Jogar' : ABAS.find((a) => a.id === mode)?.label
  useEffect(() => {
    document.title = projetoId && story ? `${story.title} · ${nomeDaAba} · Ramine` : 'Ramine'
  }, [projetoId, story, nomeDaAba])

  /** Volta para a biblioteca garantindo que o trabalho foi gravado. */
  async function voltarParaBiblioteca(): Promise<void> {
    const arquivo = montarArquivo()
    if (arquivo && projetoId) {
      setSalvamento({ tipo: 'salvando' })
      const r = await window.api?.biblioteca.gravar(projetoId, JSON.stringify(arquivo, null, 2))
      // Falhou: avisa e fica no projeto. Quem insistir sai mesmo assim.
      if (!r?.ok && salvamento.tipo !== 'erro') {
        setSalvamento({ tipo: 'erro' })
        return
      }
    }
    setProjetoId(null)
    setStory(null)
    setExporting(false)
    setRecarregarBiblioteca((n) => n + 1)
  }

  // ---- Sem projeto aberto: a biblioteca é a primeira tela ----
  if (!projetoId || !story) {
    return (
      <div className="editor-app">
        {avisoBiblioteca && <p role="alert" className="modal-error biblioteca-aviso">{avisoBiblioteca}</p>}
        <ProjectLibrary
          onAbrir={abrirProjeto}
          onCriar={criarProjeto}
          onReceber={guardarNovo}
          onDuplicar={duplicarProjeto}
          recarregar={recarregarBiblioteca}
          onRecarregar={() => setRecarregarBiblioteca((n) => n + 1)}
        />
      </div>
    )
  }

  const activeScene = story.scenes.find((s) => s.id === activeSceneId) ?? story.scenes[0]

  function patchScene(sceneId: string, patch: Partial<Scene>): void {
    setStory((current) =>
      current
        ? {
            ...current,
            scenes: current.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s))
          }
        : current
    )
  }

  /** Cria uma cena; no grafo ela fica logo depois da cena de origem. */
  function addScene(origem?: Scene, comeco?: Partial<Scene>): Scene {
    const { scenes, graphDirection } = story!
    const scene = {
      ...createScene(posicaoLivre(scenes, origem, direcaoAtual(scenes, graphDirection))),
      ...comeco,
      title: nomeDeCenaNova(scenes)
    }
    setStory((current) =>
      current ? { ...current, scenes: [...current.scenes, scene] } : current
    )
    return scene
  }

  const rotuloSalvamento =
    salvamento.tipo === 'salvando'
      ? 'salvando…'
      : salvamento.tipo === 'salvo'
        ? `salvo às ${salvamento.em}`
        : salvamento.tipo === 'erro'
          ? 'não foi possível salvar'
          : 'salvo'

  return (
    <div className="editor-app">
      <header className="editor-header">
        <button
          type="button"
          className="voltar-biblioteca"
          title="Volta para a lista dos seus projetos"
          aria-label="Voltar para os seus projetos"
          onClick={voltarParaBiblioteca}
        >
          ←
        </button>
        <h1>{story.title}</h1>
        <span
          className={`estado-salvamento ${salvamento.tipo === 'erro' ? 'is-erro' : ''}`}
          title="Seu projeto é salvo sozinho enquanto você escreve"
        >
          {rotuloSalvamento}
        </span>
        {(historico.passado.length > 0 || historico.futuro.length > 0) && (
          <button
            type="button"
            className="voltar-biblioteca desfazer"
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
            aria-keyshortcuts="Control+Z"
            aria-disabled={historico.passado.length === 0}
            onClick={() => moverNoHistorico('desfazer')}
          >
            ↶
          </button>
        )}
        <span role="status" className="so-leitor">
          {recado}
        </span>
        {/* Só a falha interrompe quem usa leitor de tela (ADR-0035). */}
        <span role="alert" className="so-leitor">
          {salvamento.tipo === 'erro' ? 'Não foi possível salvar o projeto.' : ''}
        </span>
        <nav className="mode-tabs" aria-label="Modo do editor">
          {ABAS.map((tab, i) => (
            <button
              key={tab.id}
              type="button"
              className={`mode-tab ${mode === tab.id ? 'is-active' : ''}`}
              aria-current={mode === tab.id ? 'page' : undefined}
              aria-keyshortcuts={`Control+${i + 1}`}
              title={`Ctrl+${i + 1}`}
              onClick={() => {
                setEntradaInicial(null)
                setMode(tab.id)
              }}
            >
              {tab.label}
              {tab.id === 'revisar' && problemas > 0 && (
                <span className="aba-contador">
                  {problemas}
                  <span className="so-leitor">
                    {problemas === 1 ? ' problema' : ' problemas'}
                  </span>
                </span>
              )}
            </button>
          ))}
        </nav>
        {/* R3: gerar o executável fica ao lado de "Jogar" — testar a
            história e distribuí-la são a mesma família de ação. */}
        <div className="header-acoes">
          <button
            type="button"
            className="header-exportar"
            title="Gera o jogo para rodar em outro computador ou salva o roteiro em texto"
            onClick={() => setExporting(true)}
          >
            Exportar
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--primary"
            aria-current={mode === 'jogar' ? 'page' : undefined}
            aria-keyshortcuts="F5"
            title="Joga a história do início (F5)"
            onClick={() => jogar(null)}
          >
            ▶ Jogar
          </button>
        </div>
      </header>

      {verTeclas && <ShortcutsDialog onFechar={() => setVerTeclas(false)} />}

      {exporting && (
        <ExportDialog
          projeto={montarArquivo()!}
          onClose={() => setExporting(false)}
        />
      )}

      {mode === 'cena' && (
        <SceneEditor
          scene={activeScene}
          story={story}
          backgrounds={backgrounds}
          definitions={definitions}
          onPatchScene={(patch) => patchScene(activeScene.id, patch)}
          // Quem continua daqui parte do mesmo lugar, com as mesmas pessoas.
          onAddScene={() =>
            addScene(activeScene, {
              backgroundId: activeScene.backgroundId,
              characters: activeScene.characters
            })
          }
          onNavigateToScene={(sceneId) => {
            setEntradaInicial(null)
            setActiveSceneId(sceneId)
          }}
          entradaInicial={entradaInicial}
          onAdicionar={(tipo, ids) =>
            setStory((atual) => (atual ? adicionar(atual, tipo, ids) : atual))
          }
          onRemover={(tipo, id) => setStory((atual) => (atual ? remover(atual, tipo, id) : atual))}
          onNomes={(characterNames) =>
            setStory((atual) => (atual ? { ...atual, characterNames } : atual))
          }
          sons={sons}
          onImportarSom={(som) => setSons((lista) => [...lista, som])}
          onJogarDaqui={() => jogar(activeScene.id)}
          onVerTeclas={() => setVerTeclas(true)}
          onImportBackgrounds={(assets) => setBackgrounds((list) => [...list, ...assets])}
          onImportCharacters={(assets) => setCharacters((list) => receberSprites(list, assets))}
          importadas={characters.filter((a) => a.imported)}
          onReposicionar={(imagens) =>
            setCharacters((list) =>
              list.map((a) => {
                const nova = imagens.find((i) => i.id === a.id)
                return nova
                  ? { ...a, ajuste: nova.ajuste, url: nova.url, ficha: nova.ficha }
                  : a
              })
            )
          }
          onApagarExpressao={(id, expressao, substituta) => {
            setStory((atual) => (atual ? trocarExpressao(atual, id, expressao, substituta) : atual))
            setCharacters((list) =>
              list.filter((a) => {
                const nome = parseCharacterFileName(a.label)
                return !a.imported || nome.characterId !== id || nome.expression !== expressao
              })
            )
          }}
        />
      )}

      {mode === 'grafo' && (
        <BranchEditor
          story={story}
          onStoryChange={(nova) => setStory(nova)}
          onAddScene={(origem) => addScene(origem)}
          onEditScene={(sceneId) => {
            setEntradaInicial(null)
            setActiveSceneId(sceneId)
            setMode('cena')
          }}
        />
      )}

      {mode === 'aparencia' && (
        <main className="aparencia">
          <div className="segmentos" role="group" aria-label="O que você quer mudar">
            <button
              type="button"
              aria-pressed={parteAparencia === 'caixa'}
              onClick={() => setParteAparencia('caixa')}
            >
              Caixa de diálogo
            </button>
            <button
              type="button"
              aria-pressed={parteAparencia === 'menu'}
              onClick={() => setParteAparencia('menu')}
            >
              Menu do jogo
            </button>
          </div>
          {parteAparencia === 'caixa' ? (
            <DialogueBoxEditor
              story={story}
              backgrounds={backgrounds}
              definitions={definitions}
              onChange={(dialogueBox) =>
                setStory((atual) => (atual ? { ...atual, dialogueBox } : atual))
              }
            />
          ) : (
            <MenuEditor
              story={story}
              sons={sons}
              onImportarSom={(som) => setSons((lista) => [...lista, som])}
              onStoryChange={(patch) =>
                setStory((current) => (current ? { ...current, ...patch } : current))
              }
            />
          )}
        </main>
      )}

      {mode === 'revisar' && (
        <ReviewPanel
          avisos={avisos}
          scenes={story.scenes}
          onAbrir={(sceneId, entryId) => {
            setActiveSceneId(sceneId)
            setEntradaInicial(entryId ?? null)
            setMode('cena')
          }}
        />
      )}

      {mode === 'jogar' && (
        <StoryPlayer
          story={story}
          storyId={projetoId}
          backgrounds={backgrounds}
          characters={definitions}
          sons={sons}
          key={jogarDe}
          escSai
          inicio={jogarDe ? { sceneId: jogarDe, entryIndex: 0 } : null}
          onExit={sairDoJogo}
        />
      )}
    </div>
  )
}
