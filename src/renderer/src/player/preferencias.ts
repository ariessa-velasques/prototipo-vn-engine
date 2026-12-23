/**
 * Preferências de quem joga (ADR-0032, ADR-0046, ADR-0047), guardadas
 * neste computador (R3) e lembradas entre partidas.
 */

/** Tamanhos do texto do jogo, como multiplicador do tamanho base. */
export const ESCALAS_FONTE = [1, 1.2, 1.4, 1.65]

export interface Preferencias {
  /** Índice em ESCALAS_FONTE. */
  nivelFonte: number
  /** De 0 a 100. */
  volumeMusica: number
  volumeEfeitos: number
  /** O texto da fala aparece aos poucos. */
  textoAosPoucos: boolean
}

const CHAVES: Record<keyof Preferencias, string> = {
  nivelFonte: 'vn-jogo-tamanho-fonte',
  volumeMusica: 'vn-jogo-volume-musica',
  volumeEfeitos: 'vn-jogo-volume-efeitos',
  textoAosPoucos: 'vn-jogo-texto-aos-poucos'
}

/** Número guardado, se for inteiro e estiver na faixa; senão, o padrão. */
function numero(chave: string, maximo: number, padrao: number): number {
  const guardado = window.localStorage?.getItem(chave)
  const n = guardado === null ? NaN : Number(guardado)
  return Number.isInteger(n) && n >= 0 && n <= maximo ? n : padrao
}

export function lerPreferencias(): Preferencias {
  // Quem pediu menos movimento ao sistema começa com o texto inteiro.
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    nivelFonte: numero(CHAVES.nivelFonte, ESCALAS_FONTE.length - 1, 0),
    volumeMusica: numero(CHAVES.volumeMusica, 100, 60),
    volumeEfeitos: numero(CHAVES.volumeEfeitos, 100, 70),
    textoAosPoucos: numero(CHAVES.textoAosPoucos, 1, calmo ? 0 : 1) === 1
  }
}

export function guardarPreferencias(novas: Preferencias): void {
  for (const nome of Object.keys(CHAVES) as (keyof Preferencias)[]) {
    window.localStorage?.setItem(CHAVES[nome], String(Number(novas[nome])))
  }
}
