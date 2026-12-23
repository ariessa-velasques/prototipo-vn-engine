/**
 * Aparência da caixa de diálogo, escolhida pelo escritor (ADR-0043).
 *
 * O escritor escolhe o formato, a cor da caixa e a do nome. A cor das
 * letras é consequência: a ferramenta usa a clara ou a escura, a que tiver
 * mais contraste, então nenhuma escolha deixa a fala ilegível.
 *
 * Funções puras, testadas em `testes/caixaDialogo.test.ts`.
 */
import type { CaixaDialogo, FormatoCaixa } from './types'

export const FORMATOS: { id: FormatoCaixa; nome: string }[] = [
  { id: 'papel', nome: 'Papel' },
  { id: 'simples', nome: 'Simples' },
  { id: 'balao', nome: 'Balão' },
  { id: 'faixa', nome: 'Faixa' },
  { id: 'moldura', nome: 'Moldura' },
  { id: 'recortada', nome: 'Recortada' }
]

export const CAIXA_PADRAO: CaixaDialogo = {
  formato: 'papel',
  cor: '#ffffff',
  corNome: '#e6dccb'
}

const COR = /^#[0-9a-f]{6}$/i

/** Completa o que falta e troca pelo padrão o que não for válido. */
export function caixaDaHistoria(guardada: Partial<CaixaDialogo> | undefined): CaixaDialogo {
  const { formato, cor, corNome } = guardada ?? {}
  return {
    formato: FORMATOS.some((f) => f.id === formato) ? formato! : CAIXA_PADRAO.formato,
    cor: COR.test(cor ?? '') ? cor! : CAIXA_PADRAO.cor,
    corNome: COR.test(corNome ?? '') ? corNome! : CAIXA_PADRAO.corNome
  }
}

/** Luminância relativa de uma cor `#rrggbb` (WCAG 2.2). */
function luminancia(cor: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(cor.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contraste(a: string, b: string): number {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (maior + 0.05) / (menor + 0.05)
}

/** Mínimo de contraste para texto comum (WCAG 2.2, critério 1.4.3). */
const CONTRASTE_MINIMO = 4.5
const TINTA = '#2a2622'

/**
 * Cor das letras sobre um fundo. Prefere a tinta da interface; nos tons
 * médios, em que ela não basta, preto ou branco puro sempre basta.
 */
export function corDoTexto(fundo: string): string {
  if (contraste(TINTA, fundo) >= CONTRASTE_MINIMO) return TINTA
  return contraste('#ffffff', fundo) >= CONTRASTE_MINIMO ? '#ffffff' : '#000000'
}
