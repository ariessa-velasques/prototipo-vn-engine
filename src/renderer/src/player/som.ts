/**
 * Toca a música e os efeitos do jogo (ADR-0046).
 *
 * Usa a Web Audio, que repete a música sem corte e troca uma pela outra
 * com transição suave. Um som que não puder ser lido fica em silêncio: a
 * falta de áudio nunca interrompe a história.
 */
import type { SoundAsset } from '../types'
import { conteudoDoSom } from '../soundCatalog'
import { lerPreferencias } from './preferencias'

const TRANSICAO_S = 0.9

interface Tocando {
  id: string
  fonte: AudioBufferSourceNode
  ganho: GainNode
}

let contexto: AudioContext | null = null
let saidaMusica: GainNode
let saidaEfeitos: GainNode
let musica: Tocando | null = null
/** Última música pedida: descarta a que terminar de carregar atrasada. */
let pedida: string | null = null
let efeitoAtual: AudioBufferSourceNode | null = null

/** Os últimos sons abertos; uma música aberta ocupa dezenas de MB. */
const LIMITE_ABERTOS = 12
const abertos = new Map<string, Promise<AudioBuffer>>()

function preparar(): AudioContext {
  if (!contexto) {
    contexto = new AudioContext()
    saidaMusica = contexto.createGain()
    saidaEfeitos = contexto.createGain()
    saidaMusica.connect(contexto.destination)
    saidaEfeitos.connect(contexto.destination)
    aplicarVolumes()
  }
  if (contexto.state === 'suspended') contexto.resume()
  return contexto
}

/** O ouvido percebe volume em curva; o quadrado aproxima isso. */
function curva(volume: number): number {
  return (volume / 100) ** 2
}

/** Lê as preferências do jogador de novo. */
export function aplicarVolumes(): void {
  if (!contexto) return
  const { volumeMusica, volumeEfeitos } = lerPreferencias()
  saidaMusica.gain.setTargetAtTime(curva(volumeMusica), contexto.currentTime, 0.03)
  saidaEfeitos.gain.setTargetAtTime(curva(volumeEfeitos), contexto.currentTime, 0.03)
}

/** Data URL → áudio pronto para tocar. */
export async function abrirAudio(dataUrl: string): Promise<AudioBuffer> {
  const texto = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const bytes = new Uint8Array(texto.length)
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i)
  return preparar().decodeAudioData(bytes.buffer)
}

function abrir(som: SoundAsset): Promise<AudioBuffer> {
  const pronto = abertos.get(som.id)
  if (pronto) {
    // Reinserir deixa o som como o mais recente.
    abertos.delete(som.id)
    abertos.set(som.id, pronto)
    return pronto
  }
  const abrindo = conteudoDoSom(som).then(abrirAudio)
  abrindo.catch(() => abertos.delete(som.id))
  abertos.set(som.id, abrindo)
  if (abertos.size > LIMITE_ABERTOS) abertos.delete(abertos.keys().next().value!)
  return abrindo
}

function sumir(tocando: Tocando, segundos: number): void {
  const agora = contexto!.currentTime
  tocando.ganho.gain.cancelScheduledValues(agora)
  tocando.ganho.gain.setValueAtTime(tocando.ganho.gain.value, agora)
  tocando.ganho.gain.linearRampToValueAtTime(0, agora + segundos)
  tocando.fonte.stop(agora + segundos)
}

/** Troca a música; a mesma música segue tocando de onde está. */
export async function tocarMusica(som: SoundAsset | null | undefined): Promise<void> {
  const id = som?.id ?? null
  if (pedida === id) return
  pedida = id
  if (!som) {
    if (musica) sumir(musica, TRANSICAO_S)
    musica = null
    return
  }
  let audio: AudioBuffer
  try {
    audio = await abrir(som)
  } catch {
    console.info(`Não foi possível tocar "${som.label}".`)
    if (pedida === id && musica) {
      sumir(musica, TRANSICAO_S)
      musica = null
    }
    return
  }
  if (pedida !== id) return
  const ctx = preparar()
  if (musica) sumir(musica, TRANSICAO_S)
  const fonte = ctx.createBufferSource()
  const ganho = ctx.createGain()
  fonte.buffer = audio
  fonte.loop = true
  ganho.gain.setValueAtTime(0, ctx.currentTime)
  ganho.gain.linearRampToValueAtTime(1, ctx.currentTime + TRANSICAO_S)
  fonte.connect(ganho).connect(saidaMusica)
  fonte.start()
  musica = { id: som.id, fonte, ganho }
}

/** Toca um efeito uma vez. Um efeito de fala interrompe o anterior. */
export async function tocarEfeito(som: SoundAsset, daInterface = false): Promise<void> {
  try {
    const audio = await abrir(som)
    const ctx = preparar()
    const fonte = ctx.createBufferSource()
    fonte.buffer = audio
    fonte.connect(saidaEfeitos)
    if (!daInterface) {
      pararEfeito()
      efeitoAtual = fonte
    }
    fonte.start()
  } catch {
    console.info(`Não foi possível tocar "${som.label}".`)
  }
}

export function pararEfeito(): void {
  efeitoAtual?.stop()
  efeitoAtual = null
}
