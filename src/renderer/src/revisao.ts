/**
 * Revisão da história (ADR-0034): regras fixas que procuram pontas soltas
 * no projeto aberto, como uma opção sem destino ou uma cena que o jogador
 * nunca alcança.
 *
 * R2: só APONTA; nunca escreve, corrige nem sugere texto. São regras
 * determinísticas, sem IA, e o mesmo projeto dá sempre o mesmo resultado.
 * R3: roda dentro do aplicativo, sem rede.
 *
 * Função pura, sem importar nada em tempo de execução: assim os testes
 * (`npm test`) rodam direto no Node, sem abrir o aplicativo.
 */
import type { CharacterDefinition, ImageAsset, Scene, Story } from './types'

/**
 * - problema: o jogo trava, termina antes da hora ou mostra algo faltando;
 * - atencao: funciona, mas provavelmente não é o que se queria;
 * - dica: melhora a história para quem usa leitor de tela.
 */
export type NivelAviso = 'problema' | 'atencao' | 'dica'

export interface Aviso {
  /** Estável entre revisões do mesmo projeto. */
  id: string
  nivel: NivelAviso
  sceneId: string
  /** Fala ou escolha a destacar ao abrir a cena; ausente = a cena toda. */
  entryId?: string
  texto: string
}

/** Texto com que a ferramenta cria uma opção nova (ver `createOption`). */
const TEXTO_OPCAO_NOVA = 'Nova opção'

/** Uma cena termina em escolha quando a última entrada é uma. */
function escolhaFinal(cena: Scene): Extract<Scene['dialogue'][number], { type: 'choice' }> | null {
  const ultima = cena.dialogue[cena.dialogue.length - 1]
  return ultima?.type === 'choice' ? ultima : null
}

/** Cenas para onde se pode ir a partir desta (só destinos que existem). */
function destinos(cena: Scene, existentes: Set<string>): string[] {
  const escolha = escolhaFinal(cena)
  const ids = escolha ? escolha.options.map((o) => o.targetSceneId) : [cena.nextSceneId ?? '']
  return ids.filter((id) => existentes.has(id))
}

export function revisarHistoria(
  story: Story,
  personagens: CharacterDefinition[],
  fundos: ImageAsset[]
): Aviso[] {
  const avisos: Aviso[] = []
  const existentes = new Set(story.scenes.map((c) => c.id))
  const nomes = new Map(personagens.map((p) => [p.id, p.name]))

  // Cenas alcançáveis a partir do início, seguindo continuações e opções.
  const alcancadas = new Set<string>()
  const fila = existentes.has(story.startSceneId) ? [story.startSceneId] : []
  const porId = new Map(story.scenes.map((c) => [c.id, c]))
  while (fila.length > 0) {
    const id = fila.pop()!
    if (alcancadas.has(id)) continue
    alcancadas.add(id)
    fila.push(...destinos(porId.get(id)!, existentes))
  }

  for (const cena of story.scenes) {
    const avisar = (nivel: NivelAviso, regra: string, texto: string, entryId?: string): void => {
      avisos.push({
        id: [cena.id, regra, entryId].filter(Boolean).join(':'),
        nivel,
        sceneId: cena.id,
        entryId: entryId?.split('/')[0],
        texto
      })
    }

    if (!alcancadas.has(cena.id)) {
      avisar('atencao', 'inalcancavel', 'Nenhum caminho da história chega a esta cena.')
    }

    const fundo = fundos.find((f) => f.id === cena.backgroundId)
    if (!cena.backgroundId) {
      avisar('atencao', 'sem-fundo', 'A cena está sem fundo.')
    } else if (!fundo) {
      avisar('problema', 'fundo-ausente', 'A imagem de fundo desta cena não está no projeto.')
    } else if (fundo.imported && !cena.description?.trim()) {
      avisar(
        'dica',
        'sem-descricao',
        'O fundo foi importado e a cena não tem descrição: quem usa leitor de tela não sabe onde ela se passa.'
      )
    }

    const elenco = Object.values(cena.characters).filter((id): id is string => id !== null)
    for (const id of elenco) {
      if (!nomes.has(id)) {
        avisar(
          'problema',
          `personagem-ausente-${id}`,
          `As imagens do personagem "${id}" não estão no projeto.`
        )
      }
    }

    if (cena.dialogue.length === 0) {
      avisar('atencao', 'sem-falas', 'A cena não tem nenhuma fala.')
    }

    cena.dialogue.forEach((entrada, i) => {
      const n = i + 1
      if (entrada.type === 'line') {
        if (entrada.text.trim() === '') {
          avisar('atencao', 'fala-vazia', `A fala ${n} está em branco.`, entrada.id)
        }
        if (entrada.speakerId && !elenco.includes(entrada.speakerId)) {
          const nome = nomes.get(entrada.speakerId) ?? entrada.speakerId
          avisar(
            'problema',
            'fora-do-palco',
            `Na fala ${n}, quem fala é ${nome}, que não está no palco desta cena.`,
            entrada.id
          )
        }
        return
      }

      if (entrada.text.trim() === '') {
        avisar('atencao', 'pergunta-vazia', 'A escolha está sem pergunta.', entrada.id)
      }
      if (entrada.options.length === 0) {
        avisar(
          'problema',
          'sem-opcoes',
          'A escolha não tem nenhuma opção: o jogador fica preso aqui.',
          entrada.id
        )
      }
      entrada.options.forEach((opcao, j) => {
        const texto = opcao.text.trim()
        const rotulo = texto === '' ? `A opção ${j + 1}` : `A opção "${texto}"`
        // O sufixo separa os ids; quem abre a cena destaca a escolha.
        const alvo = `${entrada.id}/${opcao.id}`
        if (texto === '') {
          avisar('problema', 'opcao-vazia', `${rotulo} está sem texto no botão.`, alvo)
        } else if (texto === TEXTO_OPCAO_NOVA) {
          avisar('atencao', 'opcao-padrao', `${rotulo} ainda está com o texto inicial.`, alvo)
        }
        if (!existentes.has(opcao.targetSceneId)) {
          avisar(
            'problema',
            'opcao-sem-destino',
            `${rotulo} não leva a nenhuma cena: a história acaba ali.`,
            alvo
          )
        }
      })
    })
  }

  // A história anda em círculos: nenhuma cena alcançável chega a um fim.
  const temFim = story.scenes.some(
    (c) => alcancadas.has(c.id) && !escolhaFinal(c) && !existentes.has(c.nextSceneId ?? '')
  )
  const temPontaSolta = avisos.some(
    (a) => a.nivel === 'problema' && alcancadas.has(a.sceneId) && a.id.includes(':opcao-sem-destino')
  )
  const presa = avisos.some((a) => alcancadas.has(a.sceneId) && a.id.includes(':sem-opcoes'))
  if (alcancadas.size > 0 && !temFim && !temPontaSolta && !presa) {
    avisos.push({
      id: 'historia:sem-fim',
      nivel: 'atencao',
      sceneId: story.startSceneId,
      texto: 'A história não tem fim: todos os caminhos voltam para alguma cena.'
    })
  }

  // Um trecho prende o jogador: quem entra nele nunca mais chega a um fim
  // (ADR-0053). Parte de onde a história para e volta pelos caminhos; o que
  // sobra está preso. O aviso sai só na entrada do trecho, não em cada cena.
  const paraAqui = (c: Scene): boolean => {
    const escolha = escolhaFinal(c)
    if (!escolha) return !existentes.has(c.nextSceneId ?? '')
    // Pontas soltas já têm aviso próprio; aqui contam como parada.
    return (
      escolha.options.length === 0 || escolha.options.some((o) => !existentes.has(o.targetSceneId))
    )
  }
  const visitadas = story.scenes.filter((c) => alcancadas.has(c.id))
  const chegadas = new Map<string, string[]>()
  for (const c of visitadas) {
    for (const d of destinos(c, existentes)) chegadas.set(d, [...(chegadas.get(d) ?? []), c.id])
  }
  const livres = new Set<string>()
  const voltar = visitadas.filter(paraAqui).map((c) => c.id)
  while (voltar.length > 0) {
    const id = voltar.pop()!
    if (livres.has(id)) continue
    livres.add(id)
    voltar.push(...(chegadas.get(id) ?? []))
  }
  for (const c of visitadas) {
    if (livres.has(c.id) || !chegadas.get(c.id)?.some((id) => livres.has(id))) continue
    avisos.push({
      id: `${c.id}:sem-saida`,
      nivel: 'atencao',
      sceneId: c.id,
      texto: 'Quem entra nesta cena não chega mais a um fim: os caminhos daqui andam em círculo.'
    })
  }

  return avisos
}
