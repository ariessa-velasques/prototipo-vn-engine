/**
 * Modelo de dados da história (cenas, sequências de diálogo e ramificações).
 *
 * Toda edição acontece pela interface gráfica (R1 e R4), sem nenhum campo de
 * código. Quem preferir pode escrever a história num arquivo de texto e
 * importá-lo: vira este mesmo modelo (`roteiro/`, ADR-0052).
 *
 * Modelo vigente (ADR-0012 e ADR-0016): uma cena é um "palco" fixo
 * (fundo + elenco posicionado) sobre o qual corre uma SEQUÊNCIA ordenada de falas
 * (`dialogue`). A ramificação é um tipo de entrada dessa sequência
 * (escolha com opções), e a continuação linear entre cenas é o
 * `nextSceneId`. Substitui o modelo antigo de 1 fala por cena + array de
 * escolhas separado (ADR-0008, superado).
 */

/** Posição horizontal do sprite no palco, escolhida por botões na interface. */
export type CharacterPosition = 'esquerda' | 'centro' | 'direita'

/** Uma imagem selecionável (background ou sprite), embutida ou importada. */
export interface ImageAsset {
  id: string
  /** Nome exibido na galeria, legível para o escritor. */
  label: string
  /** URL local da imagem (asset embutido ou blob importado do computador). */
  url: string
  /** true quando a imagem foi importada do computador do escritor. */
  imported?: boolean
  /** Só em sprites importados: posição no quadro do palco (ADR-0039). */
  ajuste?: AjusteSprite
  /** Só nos criados na ferramenta: as peças, para mudar o visual depois. */
  ficha?: FichaPersonagem
}

/** Peças de um personagem provisório (ADR-0050). Cores em `#rrggbb`. */
export interface FichaPersonagem {
  pele: string
  olhos: string
  penteado: string
  corCabelo: string
  roupa: string
  /** Ausente = a cor original da peça. */
  corRoupa?: string
  acessorio: string
  oculos?: boolean
  barba?: boolean
  rugas?: boolean
}

/** Uma música ou um efeito sonoro, da engine ou importado (ADR-0046). */
export interface SoundAsset {
  id: string
  label: string
  kind: 'musica' | 'efeito'
  /** Só nos importados: o arquivo, como data URL. */
  url?: string
  imported?: boolean
}

/** Onde a imagem fica dentro do quadro de 600 × 900 dos personagens. */
export interface AjusteSprite {
  /** Centro da imagem. */
  x: number
  y: number
  /** Altura com que a imagem é desenhada. */
  altura: number
  /** Largura dividida pela altura do arquivo original. */
  proporcao: number
}

/**
 * R4: uma opção dentro de uma escolha — o botão que o jogador clica e a
 * aresta do grafo até a cena de destino.
 */
export interface ChoiceOption {
  id: string
  /** Texto do botão, digitado pelo escritor (R2). */
  text: string
  /** id da Scene de destino; vazio ('') enquanto o escritor não escolher. */
  targetSceneId: string
}

/**
 * Um personagem do projeto: uma identidade com uma ou mais expressões,
 * agrupadas a partir dos nomes dos arquivos de sprite (ADR-0016).
 */
export interface CharacterDefinition {
  /** Identidade (parte antes do "_" no nome do arquivo), ex.: "aiko". */
  id: string
  /** Nome legível exibido na interface e na caixa de diálogo, ex.: "Aiko". */
  name: string
  /** Variantes de sprite; a primeira é a expressão padrão. */
  expressions: CharacterExpression[]
}

export interface CharacterExpression {
  /** Nome da expressão (parte após o "_"), ex.: "triste" ou "padrão". */
  name: string
  /** Rótulo exibido no seletor, ex.: "Triste". */
  label: string
  url: string
}

/**
 * Uma fala comum: quem fala, com que expressão, e o texto. Avançar leva
 * à próxima entrada.
 */
export interface DialogueLine {
  id: string
  type: 'line'
  /**
   * R1: identidade de quem fala — referencia um personagem do elenco
   * DESTA cena (Scene.characters). Vazio significa narração, sem
   * etiqueta de nome na caixa de diálogo.
   */
  speakerId: string
  /** R1: expressão que o personagem falante mostra nesta fala (ADR-0016). */
  expression: string
  /** Texto da fala, digitado pelo escritor (R2). */
  text: string
  /** Efeito sonoro tocado quando a fala aparece (ADR-0046). */
  soundId?: string
}

/**
 * R4: uma escolha dentro da sequência de diálogo: a pergunta/gancho e as
 * opções que ramificam a história. Por convenção da UI, é a última
 * entrada da sequência (depois dela o caminho já se decidiu).
 */
export interface DialogueChoice {
  id: string
  type: 'choice'
  /** A pergunta/gancho exibida na caixa de diálogo (ex.: "Onde eu vou hoje?"). */
  text: string
  options: ChoiceOption[]
}

/** Uma entrada da sequência de diálogo de uma cena. */
export type DialogueEntry = DialogueLine | DialogueChoice

/**
 * Os três lugares do palco: cada um pode ter um personagem (ou nenhum).
 * O valor é a IDENTIDADE do personagem (CharacterDefinition.id) — a
 * expressão exibida varia por fala, não por lugar (ADR-0016). O escritor
 * preenche os lugares visualmente no painel de personagens.
 */
export type SceneCharacters = Record<CharacterPosition, string | null>

/**
 * R1: a cena é um palco fixo (fundo + até três personagens posicionados)
 * escolhido visualmente pelo escritor, mais a sequência de falas que
 * corre sobre ele.
 *
 * R4: cada cena é um nó do grafo; as arestas saem da entrada de escolha
 * (uma por opção) ou do `nextSceneId` (continuação linear automática).
 */
/** Entrada e saída de um personagem, presas às falas pelo id. */
export interface StageMoves {
  /** Entra quando esta fala aparece; ausente = já começa em cena. */
  enterAt?: string
  /** Sai depois desta fala; ausente = fica até o fim. */
  exitAfter?: string
}

export interface Scene {
  id: string
  /** Nome da cena, exibido no nó do grafo (ex.: "Encontro no parque"). */
  title: string
  /** id do ImageAsset de fundo escolhido, ou null (palco vazio). */
  backgroundId: string | null
  /**
   * O que se vê na cena, em palavras (ADR-0035): lido pelo leitor de tela
   * quando a cena começa. Escrito pelo escritor (R2); ausente nos projetos
   * anteriores.
   */
  description?: string
  /**
   * Música da cena (ADR-0046). Ausente = continua a que estava tocando;
   * null = silêncio.
   */
  musicId?: string | null
  /** Personagens no palco, por posição (identidade do personagem ou null). */
  characters: SceneCharacters
  /**
   * Quem entra ou sai no meio da cena, por personagem (ADR-0049). Ausente =
   * fica do começo ao fim.
   */
  stageMoves?: Record<string, StageMoves>
  /** Sequência ordenada de falas/escolha percorrida com "avançar". */
  dialogue: DialogueEntry[]
  /**
   * Continuação linear: quando a sequência termina sem escolha, o jogo
   * segue automaticamente para esta cena (null/ausente = fim da história).
   */
  nextSceneId?: string | null
  /** R4: posição do nó desta cena no editor de ramificações. */
  graphPosition: { x: number; y: number }
}

/** Sentido em que a história corre no grafo. */
export type DirecaoGrafo = 'vertical' | 'horizontal'

export type FormatoCaixa = 'papel' | 'simples' | 'balao' | 'faixa' | 'moldura' | 'recortada'

/** Aparência da caixa de diálogo do jogo. Cores em `#rrggbb`. */
export interface CaixaDialogo {
  formato: FormatoCaixa
  cor: string
  /** Fundo da etiqueta com o nome de quem fala. */
  corNome: string
}

/**
 * A história completa: cenas, ponto de partida e os textos do menu do
 * jogo. É esta estrutura que o modo de jogo percorre e que a exportação
 * embute no executável (R3).
 */
export interface Story {
  title: string
  /** Texto da tela "Sobre" do menu do jogo, escrito pelo escritor (R2). */
  about: string
  /**
   * Imagem de fundo do menu do jogo, enviada pelo escritor como data URL
   * (ADR-0024). Ausente/null = fundo padrão de formas pastéis.
   */
  menuBackground?: string | null
  /** Música do menu do jogo; ausente = sem música (ADR-0046). */
  menuMusicId?: string
  /** Aparência da caixa de diálogo; ausente = padrão (ADR-0043). */
  dialogueBox?: CaixaDialogo
  startSceneId: string
  scenes: Scene[]
  /** Sentido do grafo; ausente = deduzido das posições (ADR-0045). */
  graphDirection?: DirecaoGrafo
  /**
   * Personagens e fundos que o escritor adicionou ao projeto, por id
   * (ADR-0038). Ausentes nos projetos anteriores: ver `escolhidos.ts`.
   */
  chosenCharacters?: string[]
  /** Nomes dados pelo escritor, por id do personagem (ADR-0054). */
  characterNames?: Record<string, string>
  chosenBackgrounds?: string[]
}

/**
 * Formato do arquivo de projeto (.vnproj) salvo/aberto em disco e também
 * do arquivo embutido no jogo exportado (ADR-0014). As imagens importadas
 * pelo escritor viajam junto como data URLs — o projeto é um arquivo
 * único, autocontido e 100% local (R3).
 */
export interface ProjectFile {
  version: 3
  /**
   * Identidade estável do projeto: não muda quando o escritor renomeia a
   * história, e é a chave da biblioteca (ADR-0023) e dos saves do jogo
   * (ADR-0025).
   */
  id: string
  story: Story
  importedBackgrounds: ImageAsset[]
  /**
   * Sprites importados pelo escritor. O `label` guarda o nome original do
   * arquivo (`nome_expressao`), do qual a identidade e a expressão são
   * reinterpretadas ao abrir o projeto (ADR-0016).
   */
  importedCharacters: ImageAsset[]
  /** Sons importados em uso na história; ausente nos projetos anteriores. */
  importedSounds?: SoundAsset[]
}

/** Validação mínima de um arquivo de projeto aberto do disco. */
export function isProjectFile(value: unknown): value is ProjectFile {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  const story = p['story'] as Record<string, unknown> | undefined
  return (
    p['version'] === 3 &&
    typeof p['id'] === 'string' &&
    typeof story === 'object' &&
    story !== null &&
    Array.isArray(story['scenes']) &&
    typeof story['startSceneId'] === 'string' &&
    Array.isArray(p['importedBackgrounds']) &&
    Array.isArray(p['importedCharacters'])
  )
}

let idCounter = 0
export function newId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}

let sceneCounter = 0

/** Cria uma cena vazia (com uma primeira fala em branco para editar). */
export function createScene(graphPosition: { x: number; y: number }): Scene {
  sceneCounter += 1
  return {
    id: newId('cena'),
    title: `Cena ${sceneCounter}`,
    backgroundId: null,
    characters: { esquerda: null, centro: null, direita: null },
    dialogue: [createLine()],
    nextSceneId: null,
    graphPosition
  }
}

/** Cria uma fala vazia (narração), a preencher pelo escritor. */
export function createLine(): DialogueLine {
  return { id: newId('fala'), type: 'line', speakerId: '', expression: '', text: '' }
}

/** Copia uma cena, com ids próprios para as falas e opções. */
export function duplicateScene(scene: Scene, graphPosition: { x: number; y: number }): Scene {
  const novos = new Map(
    scene.dialogue.map((e) => [e.id, newId(e.type === 'line' ? 'fala' : 'escolha')])
  )
  const novo = (id: string | undefined): string | undefined => (id ? novos.get(id) : undefined)
  return {
    ...scene,
    id: newId('cena'),
    title: `${scene.title} (cópia)`.slice(0, 60),
    dialogue: scene.dialogue.map((e) =>
      e.type === 'line'
        ? { ...e, id: novos.get(e.id)! }
        : {
            ...e,
            id: novos.get(e.id)!,
            options: e.options.map((o) => ({ ...o, id: newId('opcao') }))
          }
    ),
    // As marcas de entrada e saída apontam para as falas da cópia.
    stageMoves:
      scene.stageMoves &&
      Object.fromEntries(
        Object.entries(scene.stageMoves).map(([quem, m]) => [
          quem,
          { enterAt: novo(m.enterAt), exitAfter: novo(m.exitAfter) }
        ])
      ),
    graphPosition
  }
}

/** Cria uma opção de escolha com destino em aberto. */
export function createOption(targetSceneId = ''): ChoiceOption {
  return { id: newId('opcao'), text: 'Nova opção', targetSceneId }
}

/** Converte uma fala no fecho de escolha da cena (o texto vira a pergunta). */
export function lineToChoice(line: DialogueLine): DialogueChoice {
  return {
    // O mesmo id: uma entrada marcada nesta fala continua valendo.
    id: line.id,
    type: 'choice',
    text: line.text,
    options: [createOption()]
  }
}

/** Cria um projeto vazio com uma primeira cena, pronto para a biblioteca. */
export function createProject(nome: string): ProjectFile {
  const primeira = createScene({ x: 80, y: 120 })
  return {
    version: 3,
    id: crypto.randomUUID(),
    story: {
      title: nome,
      about: '',
      menuBackground: null,
      startSceneId: primeira.id,
      scenes: [primeira],
      chosenCharacters: [],
      chosenBackgrounds: []
    },
    importedBackgrounds: [],
    importedCharacters: []
  }
}
