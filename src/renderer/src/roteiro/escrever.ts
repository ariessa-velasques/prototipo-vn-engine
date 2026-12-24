/**
 * Escreve um projeto na linguagem de roteiro (ADR-0052). O resultado, lido
 * de volta por `ler.ts`, dá a mesma história. Função pura, testada em
 * `testes/roteiro.test.ts`.
 */
import type { FichaPersonagem, ImageAsset, ProjectFile, Scene, SoundAsset } from '../types'
import { FORMATOS, caixaDaHistoria } from '../caixaDialogo.ts'
import { escolhidos } from '../escolhidos.ts'
import { nomeDoSprite, nomeLegivel, normalizarExpressao, parseCharacterFileName } from '../nomeSprite.ts'
import { CORES_ROUPA, HUMORES } from '../vestir.ts'
import { chave, classificar, nomeReservado, type ArquivoDoRoteiro, type Catalogo } from './comum.ts'

export interface RoteiroEscrito {
  texto: string
  /** Imagens e sons do escritor, que o texto não guarda. */
  arquivos: ArquivoDoRoteiro[]
}

const umaLinha = (texto: string): string => texto.replace(/\s*\n\s*/g, ' ').trim()

/** Quebras de linha viram linhas começadas por "/". */
const comQuebras = (texto: string): string[] => {
  const [primeira, ...resto] = texto.trim().split('\n')
  return [primeira.trim(), ...resto.map((l) => `/ ${l.trim()}`.trim())]
}

/** Dá a cada item um nome que não se repete e serve de nome de arquivo. */
function nomesUnicos(itens: { id: string; label: string }[], ocupados: string[]): Map<string, string> {
  const usados = new Set(ocupados.map(chave))
  return new Map(
    itens.map(({ id, label }) => {
      const base = umaLinha(label.replace(/[<>:"/\\|?*]/g, ' ')).replace(/\s+/g, ' ') || 'sem nome'
      let nome = base
      for (let n = 2; usados.has(chave(nome)); n++) nome = `${base} (${n})`
      usados.add(chave(nome))
      return [id, nome]
    })
  )
}

export function escreverRoteiro(projeto: ProjectFile, catalogo: Catalogo): RoteiroEscrito {
  const { story } = projeto
  const saida: string[] = []
  const arquivos: ArquivoDoRoteiro[] = []
  const por = (...linhas: string[]): void => {
    saida.push(...linhas)
  }

  // ---- Nomes ----
  const dados = story.characterNames ?? {}
  const nomeDe = (id: string): string => dados[id] ?? nomeLegivel(id)
  const nomesDe = (
    importados: { id: string; label: string }[],
    daEngine: { id: string; label: string }[]
  ): Map<string, string> =>
    new Map([
      ...daEngine.map((x): [string, string] => [x.id, x.label]),
      ...nomesUnicos(importados, daEngine.map((x) => x.label))
    ])
  const importados = projeto.importedSounds ?? []
  const doTipo = (lista: SoundAsset[], kind: SoundAsset['kind']): SoundAsset[] =>
    lista.filter((s) => s.kind === kind)
  const fundos = nomesDe(projeto.importedBackgrounds, catalogo.fundos)
  const musicas = nomesDe(doTipo(importados, 'musica'), doTipo(catalogo.sons, 'musica'))
  const efeitos = nomesDe(doTipo(importados, 'efeito'), doTipo(catalogo.sons, 'efeito'))
  const titulos = nomesUnicosDeCena(story.scenes)

  for (const f of projeto.importedBackgrounds)
    arquivos.push({ pasta: 'fundos', nome: fundos.get(f.id)!, url: f.url })
  for (const s of importados)
    if (s.url)
      arquivos.push(
        s.kind === 'musica'
          ? { pasta: 'musicas', nome: musicas.get(s.id)!, url: s.url }
          : { pasta: 'efeitos', nome: efeitos.get(s.id)!, url: s.url }
      )
  if (story.menuBackground) arquivos.push({ pasta: 'menu', nome: 'menu', url: story.menuBackground })

  /** Expressões de cada um, na ordem; a primeira é a padrão. */
  const expressoes = new Map<string, string[]>()
  for (const asset of [...catalogo.personagens, ...projeto.importedCharacters]) {
    const { characterId, expression } = parseCharacterFileName(asset.label)
    const lista = expressoes.get(characterId) ?? []
    if (!lista.includes(expression)) lista.push(expression)
    expressoes.set(characterId, lista)
  }

  // ---- História ----
  por(`História: ${umaLinha(story.title)}`)
  if (story.about.trim()) {
    const [primeira, ...resto] = comQuebras(story.about)
    por(`Sobre: ${primeira}`, ...resto)
  }
  if (story.menuMusicId && musicas.has(story.menuMusicId))
    por(`Música do menu: ${musicas.get(story.menuMusicId)}`)
  if (story.dialogueBox) {
    const caixa = caixaDaHistoria(story.dialogueBox)
    por(`Caixa: ${FORMATOS.find((f) => f.id === caixa.formato)!.nome}, ${caixa.cor}, ${caixa.corNome}`)
  }
  if (story.startSceneId !== story.scenes[0]?.id && titulos.has(story.startSceneId))
    por(`Começa em: ${titulos.get(story.startSceneId)}`)
  const emCena = new Set(story.scenes.map((s) => s.backgroundId))
  for (const id of new Set([
    ...escolhidos(story, 'fundos'),
    ...projeto.importedBackgrounds.map((f) => f.id)
  ]))
    if (!emCena.has(id) && fundos.has(id)) por(`Fundo do projeto: ${fundos.get(id)}`)

  // ---- Personagens ----
  const doProjeto = new Map<string, ImageAsset[]>()
  for (const id of escolhidos(story, 'personagens')) doProjeto.set(id, [])
  for (const asset of projeto.importedCharacters) {
    const { characterId } = parseCharacterFileName(asset.label)
    doProjeto.set(characterId, [...(doProjeto.get(characterId) ?? []), asset])
  }
  const daGaleria = new Set(catalogo.personagens.map((a) => parseCharacterFileName(a.label).characterId))
  for (const [id, imagens] of doProjeto) {
    por('', `Personagem: ${nomeDe(id)}`)
    // Com outro nome, é preciso dizer de quem é o desenho (ADR-0054).
    if (dados[id] && daGaleria.has(id)) por(`Desenho: ${nomeLegivel(id)}`)
    const ficha = imagens.find((i) => i.ficha)?.ficha
    if (ficha) por(...linhasDaFicha(ficha))
    const lista = expressoes.get(id) ?? []
    const padrao = HUMORES.map(([h]) => h).join()
    if (!daGaleria.has(id) && lista.length > 0 && (lista.join() !== padrao || imagens.some((i) => !i.ficha)))
      por(`Expressões: ${lista.map((e) => e.replace(/-/g, ' ')).join(', ')}`)
    for (const imagem of imagens) {
      if (imagem.ficha) continue
      // O arquivo se liga ao personagem pelo nome, então acompanha o novo.
      const arquivo =
        dados[id] && !daGaleria.has(id)
          ? nomeDoSprite(normalizarExpressao(dados[id]), parseCharacterFileName(imagem.label).expression)
          : imagem.label
      arquivos.push({ pasta: 'personagens', nome: arquivo.replace(/[<>:"/\\|?*]/g, '-'), url: imagem.url })
      const a = imagem.ajuste
      const n = (v: number): string => String(Number(v.toFixed(4)))
      const { expression } = parseCharacterFileName(imagem.label)
      const posicao = a ? [a.x, a.y, a.altura, a.proporcao].map(n).join(', ') : 'original'
      por(`Posição de ${expression.replace(/-/g, ' ')}: ${posicao}`)
    }
  }

  function linhasDaFicha(ficha: FichaPersonagem): string[] {
    const { pecas } = catalogo
    const nome = (lista: { nome: string }[], i: number): string => lista[Math.max(0, i)].nome
    const penteado = nome(pecas.penteados, pecas.penteados.findIndex((p) => p.id === ficha.penteado))
    const corCabelo = pecas.cabelos.find((c) => c.base === ficha.corCabelo)?.nome ?? ficha.corCabelo
    const roupa = nome(pecas.roupas, pecas.roupas.findIndex((r) => r.id === ficha.roupa))
    const corRoupa = CORES_ROUPA.find(([valor]) => valor === ficha.corRoupa)?.[1] ?? ficha.corRoupa
    const detalhes = [
      ficha.oculos && 'óculos',
      ficha.barba && 'barba',
      ficha.rugas && 'marcas de idade'
    ].filter(Boolean)
    const acessorio = pecas.acessorios.find((a) => a.id === ficha.acessorio)
    return [
      `Pele: ${nome(pecas.peles, pecas.peles.findIndex((p) => p.base === ficha.pele))}`,
      `Olhos: ${nome(pecas.olhos, pecas.olhos.findIndex((o) => o.escuro === ficha.olhos))}`,
      `Cabelo: ${penteado}, ${corCabelo}`,
      `Roupa: ${corRoupa ? `${roupa}, ${corRoupa}` : roupa}`,
      ...(acessorio && acessorio.id !== 'nenhum' ? [`Acessório: ${acessorio.nome}`] : []),
      ...(detalhes.length > 0 ? [`Detalhes: ${detalhes.join(', ')}`] : [])
    ]
  }

  // ---- Cenas ----
  const falantes = story.scenes.flatMap((s) => s.dialogue.flatMap((e) => (e.type === 'line' ? e.speakerId : [])))
  const nomes = new Set([...expressoes.keys(), ...doProjeto.keys(), ...falantes].filter(Boolean).flatMap((id) => [chave(id), chave(nomeDe(id))]))
  const conhecido = (nome: string): boolean => nomes.has(chave(nome))

  for (const cena of story.scenes) {
    por('', `Cena: ${titulos.get(cena.id)}`)
    if (cena.backgroundId && fundos.has(cena.backgroundId)) por(`Fundo: ${fundos.get(cena.backgroundId)}`)
    if (cena.musicId === null) por('Música: nenhuma')
    else if (cena.musicId && musicas.has(cena.musicId)) por(`Música: ${musicas.get(cena.musicId)}`)
    if (cena.description?.trim()) {
      const [primeira, ...resto] = comQuebras(cena.description)
      por(`Descrição: ${primeira}`, ...resto)
    }
    const lugares = [
      ['Esquerda', cena.characters.esquerda],
      ['Centro', cena.characters.centro],
      ['Direita', cena.characters.direita]
    ] as const
    for (const [lugar, id] of lugares) if (id) por(`${lugar}: ${nomeDe(id)}`)
    const noPalco = Object.values(cena.characters)
    const vozes = new Set(cena.dialogue.flatMap((e) => (e.type === 'line' && e.speakerId ? e.speakerId : [])))
    for (const id of vozes) if (!noPalco.includes(id)) por(`[${nomeDe(id)} fora do palco]`)
    por('')

    const movimentos = Object.entries(cena.stageMoves ?? {}).filter(([id]) => noPalco.includes(id))
    cena.dialogue.forEach((entrada, i) => {
      for (const [id, m] of movimentos) if (m.enterAt === entrada.id) por(`[${nomeDe(id)} entra]`)
      if (entrada.type === 'line') {
        if (entrada.soundId && efeitos.has(entrada.soundId)) por(`[Som: ${efeitos.get(entrada.soundId)}]`)
        const [primeira, ...resto] = comQuebras(entrada.text)
        por(linhaDaFala(entrada.speakerId, entrada.expression, primeira, cena.dialogue[i - 1]?.type === 'choice'))
        por(...resto)
      } else {
        const [primeira, ...resto] = comQuebras(entrada.text)
        por(`Escolha: ${primeira}`.trim(), ...resto)
        for (const o of entrada.options) {
          const texto = umaLinha(o.text)
          const destino = titulos.get(o.targetSceneId)
          // Um texto com seta precisa de outra no fim, para não ser cortado.
          if (destino) por(`* ${texto} -> ${destino}`)
          else por(/->|→/.test(texto) ? `* ${texto} ->` : `* ${texto}`)
        }
      }
      for (const [id, m] of movimentos) if (m.exitAfter === entrada.id) por(`[${nomeDe(id)} sai]`)
    })
    if (cena.dialogue.at(-1)?.type !== 'choice') {
      const proxima = titulos.get(cena.nextSceneId ?? '')
      por(proxima ? `Vai para: ${proxima}` : 'Fim')
    }
  }

  function linhaDaFala(quem: string, expressao: string, texto: string, naEscolha: boolean): string {
    if (!quem) {
      const lida = classificar(texto, conhecido, naEscolha)
      return lida.tipo === 'narracao' && lida.texto === texto && !lida.talvez ? texto : `Narração: ${texto}`.trim()
    }
    const nome = nomeDe(quem)
    const lista = expressoes.get(quem) ?? []
    const mostrar = lista.includes(expressao) && expressao !== lista[0]
    const escrita = mostrar ? expressao : nomeReservado(nome) ? (lista[0] ?? 'normal') : ''
    return `${nome}${escrita ? ` (${escrita.replace(/-/g, ' ')})` : ''}: ${texto}`.trim()
  }

  return { texto: `${saida.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`, arquivos }
}

/** Títulos das cenas sem repetição: é por eles que as cenas se ligam. */
function nomesUnicosDeCena(cenas: Scene[]): Map<string, string> {
  const usados = new Set<string>()
  return new Map(
    cenas.map(({ id, title }) => {
      const base = umaLinha(title) || 'Cena sem nome'
      let nome = base
      for (let n = 2; usados.has(chave(nome)); n++) nome = `${base} (${n})`
      usados.add(chave(nome))
      return [id, nome]
    })
  )
}
