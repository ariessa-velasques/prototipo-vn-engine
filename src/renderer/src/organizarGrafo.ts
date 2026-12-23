/**
 * Organização automática do grafo de cenas (ADR-0045).
 *
 * Desenho em camadas: cada cena fica depois de todas as que levam a ela,
 * na ordem que menos cruza linhas, e perto de quem se liga a ela. Só muda
 * a posição dos nós; a história não é tocada.
 *
 * Funções puras, testadas em `testes/organizarGrafo.test.ts`.
 */
import type { DirecaoGrafo, Scene } from './types'

type Ponto = { x: number; y: number }

/** Tamanho do nó no grafo; o CSS de `.story-node` usa a mesma largura. */
export const LARGURA_NO = 190
export const ALTURA_NO = 52

/** Distância entre camadas (com espaço para o rótulo) e entre vizinhas. */
const PASSO = {
  vertical: { camada: ALTURA_NO + 104, vizinha: LARGURA_NO + 34 },
  horizontal: { camada: LARGURA_NO + 200, vizinha: ALTURA_NO + 44 }
}

function ponto(direcao: DirecaoGrafo, camada: number, lado: number): Ponto {
  return direcao === 'vertical' ? { x: lado, y: camada } : { x: camada, y: lado }
}

/** Cenas para onde cada cena leva, sem repetir e sem destino inexistente. */
function destinos(scenes: Scene[]): Map<string, string[]> {
  const ids = new Set(scenes.map((s) => s.id))
  return new Map(
    scenes.map((s) => {
      const alvos = s.dialogue.flatMap((e) =>
        e.type === 'choice' ? e.options.map((o) => o.targetSceneId) : []
      )
      if (s.nextSceneId) alvos.push(s.nextSceneId)
      return [s.id, [...new Set(alvos)].filter((id) => ids.has(id) && id !== s.id)]
    })
  )
}

/** Sentido usado quando o projeto não guarda um: o das posições atuais. */
export function direcaoAtual(scenes: Scene[], guardada?: DirecaoGrafo): DirecaoGrafo {
  if (guardada === 'vertical' || guardada === 'horizontal') return guardada
  const onde = new Map(scenes.map((s) => [s.id, s.graphPosition]))
  let dx = 0
  let dy = 0
  for (const [id, alvos] of destinos(scenes)) {
    for (const alvo of alvos) {
      dx += Math.abs(onde.get(alvo)!.x - onde.get(id)!.x)
      dy += Math.abs(onde.get(alvo)!.y - onde.get(id)!.y)
    }
  }
  return dx > dy ? 'horizontal' : 'vertical'
}

/**
 * Lugar livre para uma cena nova: uma camada depois da cena de origem ou,
 * com `aoLado`, na mesma camada dela.
 */
export function posicaoLivre(
  scenes: Scene[],
  origem: Scene | undefined,
  direcao: DirecaoGrafo,
  aoLado = false
): Ponto {
  const passo = PASSO[direcao]
  const base = origem?.graphPosition ?? { x: 80, y: 80 }
  const vertical = direcao === 'vertical'
  const camada = (vertical ? base.y : base.x) + (origem && !aoLado ? passo.camada : 0)
  let lado = vertical ? base.x : base.y
  const ocupado = (p: Ponto): boolean =>
    scenes.some(
      (s) =>
        Math.abs(s.graphPosition.x - p.x) < LARGURA_NO + 10 &&
        Math.abs(s.graphPosition.y - p.y) < ALTURA_NO + 10
    )
  while (ocupado(ponto(direcao, camada, lado))) lado += passo.vizinha
  return ponto(direcao, camada, lado)
}

/** Um nó do desenho: uma cena ou um ponto de passagem de linha longa. */
interface No {
  id: string
  camada: number
  passagem: boolean
  antes: No[]
  depois: No[]
  lado: number
}

/** Grupos de cenas ligadas entre si; o da cena inicial vem primeiro. */
function grupos(ordem: string[], alvos: Map<string, string[]>): string[][] {
  const vizinhos = new Map<string, string[]>(ordem.map((id) => [id, []]))
  for (const [id, lista] of alvos) {
    for (const alvo of lista) {
      vizinhos.get(id)!.push(alvo)
      vizinhos.get(alvo)!.push(id)
    }
  }
  const vistos = new Set<string>()
  const resultado: string[][] = []
  for (const inicio of ordem) {
    if (vistos.has(inicio)) continue
    vistos.add(inicio)
    const grupo = [inicio]
    for (let i = 0; i < grupo.length; i++) {
      for (const v of vizinhos.get(grupo[i])!) {
        if (vistos.has(v)) continue
        vistos.add(v)
        grupo.push(v)
      }
    }
    resultado.push(grupo)
  }
  return resultado
}

/**
 * Ordem em que toda cena vem antes dos destinos dela. As ligações que
 * voltam para trás na história (um laço) ficam de fora, para não haver
 * círculo sem começo.
 */
function semLacos(
  grupo: string[],
  alvos: Map<string, string[]>
): { ordem: string[]; ligacoes: Map<string, string[]> } {
  const ligacoes = new Map<string, string[]>(grupo.map((id) => [id, []]))
  const estado = new Map<string, 'aberta' | 'pronta'>()
  const ordem: string[] = []
  // Quem ninguém aponta começa; depois, o que sobrar (grupos só de laço).
  const apontadas = new Set(grupo.flatMap((id) => alvos.get(id)!))
  const inicios = [grupo[0], ...grupo.filter((id) => !apontadas.has(id)), ...grupo]
  for (const inicio of inicios) {
    if (estado.has(inicio)) continue
    estado.set(inicio, 'aberta')
    const pilha = [{ id: inicio, proximo: 0 }]
    while (pilha.length > 0) {
      const topo = pilha[pilha.length - 1]
      // De trás para a frente: a cena pronta por último entra primeiro na
      // ordem, e assim a primeira opção fica antes das outras.
      const alvo = [...alvos.get(topo.id)!].reverse()[topo.proximo++]
      if (alvo === undefined) {
        estado.set(topo.id, 'pronta')
        ordem.unshift(topo.id)
        pilha.pop()
      } else if (estado.get(alvo) !== 'aberta') {
        ligacoes.get(topo.id)!.push(alvo)
        if (!estado.has(alvo)) {
          estado.set(alvo, 'aberta')
          pilha.push({ id: alvo, proximo: 0 })
        }
      }
    }
  }
  return { ordem, ligacoes }
}

/** Separa as cenas em camadas, com pontos de passagem nas linhas longas. */
function emCamadas(ordem: string[], ligacoes: Map<string, string[]>): No[][] {
  const nos = new Map<string, No>(
    ordem.map((id) => [id, { id, camada: 0, passagem: false, antes: [], depois: [], lado: 0 }])
  )
  for (const id of ordem) {
    for (const alvo of ligacoes.get(id)!) {
      const no = nos.get(alvo)!
      no.camada = Math.max(no.camada, nos.get(id)!.camada + 1)
    }
  }
  const camadas: No[][] = []
  const colocar = (no: No): void => {
    ;(camadas[no.camada] ??= []).push(no)
  }
  for (const id of ordem) colocar(nos.get(id)!)
  for (const id of ordem) {
    for (const alvo of ligacoes.get(id)!) {
      const fim = nos.get(alvo)!
      let atual = nos.get(id)!
      for (let camada = atual.camada + 1; camada < fim.camada; camada++) {
        const meio: No = { id: '', camada, passagem: true, antes: [atual], depois: [], lado: 0 }
        colocar(meio)
        atual.depois.push(meio)
        atual = meio
      }
      atual.depois.push(fim)
      fim.antes.push(atual)
    }
  }
  return camadas
}

function cruzamentos(camadas: No[][]): number {
  let total = 0
  for (let c = 1; c < camadas.length; c++) {
    const indice = new Map(camadas[c].map((no, i) => [no, i]))
    const fins = camadas[c - 1].map((no) => no.depois.map((d) => indice.get(d)!))
    for (let a = 0; a < fins.length; a++) {
      for (let b = a + 1; b < fins.length; b++) {
        for (const x of fins[a]) for (const y of fins[b]) if (x > y) total++
      }
    }
  }
  return total
}

const media = (valores: number[]): number => valores.reduce((a, b) => a + b, 0) / valores.length

/** Reordena cada camada pela média dos vizinhos e fica com a melhor ordem. */
function ordenar(camadas: No[][]): No[][] {
  let melhor = camadas.map((c) => [...c])
  let menos = cruzamentos(melhor)
  const atual = melhor.map((c) => [...c])
  for (let volta = 0; volta < 12 && menos > 0; volta++) {
    const descendo = volta % 2 === 0
    const indices = atual.map((_, i) => i)
    for (const c of descendo ? indices : indices.reverse()) {
      const vizinha = atual[descendo ? c - 1 : c + 1]
      if (!vizinha) continue
      const lugar = new Map(vizinha.map((no, i) => [no, i]))
      const peso = new Map(
        atual[c].map((no, i) => {
          const ligados = descendo ? no.antes : no.depois
          return [no, ligados.length ? media(ligados.map((v) => lugar.get(v)!)) : i]
        })
      )
      atual[c].sort((a, b) => peso.get(a)! - peso.get(b)!)
    }
    const agora = cruzamentos(atual)
    if (agora < menos) {
      menos = agora
      melhor = atual.map((c) => [...c])
    }
  }
  return melhor
}

/**
 * Aproxima cada nó do lado desejado mantendo a ordem e a distância mínima.
 * Os que se apertariam formam um bloco, centrado na média do que pedem.
 */
function encaixar(camada: No[], desejado: (no: No) => number, vizinha: number): void {
  const recuo: number[] = []
  camada.forEach((no, i) => {
    const folga = i > 0 && (no.passagem || camada[i - 1].passagem) ? 0.6 : 1
    recuo.push(i === 0 ? 0 : recuo[i - 1] + vizinha * folga)
  })
  const blocos: { soma: number; n: number }[] = []
  camada.forEach((no, i) => {
    blocos.push({ soma: desejado(no) - recuo[i], n: 1 })
    while (blocos.length > 1) {
      const b = blocos[blocos.length - 1]
      const a = blocos[blocos.length - 2]
      if (a.soma / a.n <= b.soma / b.n) break
      blocos.splice(-2, 2, { soma: a.soma + b.soma, n: a.n + b.n })
    }
  })
  let i = 0
  for (const { soma, n } of blocos) {
    for (let k = 0; k < n; k++, i++) camada[i].lado = soma / n + recuo[i]
  }
}

function alinhar(camadas: No[][], vizinha: number): void {
  for (const camada of camadas) camada.forEach((no, i) => (no.lado = i * vizinha))
  const puxar = (camada: No[], ligados: (no: No) => No[]): void =>
    encaixar(
      camada,
      (no) => {
        const v = ligados(no)
        return v.length ? media(v.map((n) => n.lado)) : no.lado
      },
      vizinha
    )
  for (let volta = 0; volta < 8; volta++) {
    for (const camada of camadas) puxar(camada, (no) => no.antes)
    for (const camada of [...camadas].reverse()) puxar(camada, (no) => no.depois)
  }
  for (const camada of camadas) puxar(camada, (no) => [...no.antes, ...no.depois])
}

/** Posição de cada cena, organizada no sentido pedido. */
export function organizarGrafo(
  scenes: Scene[],
  startSceneId: string,
  direcao: DirecaoGrafo
): Map<string, Ponto> {
  const passo = PASSO[direcao]
  const alvos = destinos(scenes)
  const ordem = scenes
    .map((s) => s.id)
    .sort((a, b) => (a === startSceneId ? -1 : b === startSceneId ? 1 : 0))
  const posicoes = new Map<string, Ponto>()
  let inicioDoGrupo = 0
  for (const grupo of grupos(ordem, alvos)) {
    const { ordem: sequencia, ligacoes } = semLacos(grupo, alvos)
    const camadas = ordenar(emCamadas(sequencia, ligacoes))
    alinhar(camadas, passo.vizinha)
    const nos = camadas.flat()
    const menor = Math.min(...nos.map((no) => no.lado))
    const maior = Math.max(...nos.map((no) => no.lado))
    for (const no of nos) {
      if (no.passagem) continue
      const lado = Math.round(inicioDoGrupo + no.lado - menor)
      posicoes.set(no.id, ponto(direcao, no.camada * passo.camada, lado))
    }
    inicioDoGrupo += maior - menor + passo.vizinha * 1.4
  }
  return posicoes
}
