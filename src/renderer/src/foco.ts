/**
 * Foco do teclado (ADR-0051): ir de uma área a outra, andar por uma lista
 * com as setas e não perder o lugar quando o item em foco some da tela.
 */
const FOCAVEIS =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, a[href], [tabindex="0"]'

const visiveis = (raiz: Element): HTMLElement[] =>
  [...raiz.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((e) => e.getClientRects().length > 0)

/** Entra numa área pelo ponto mais útil: a fala em uso, a aba atual ou o começo. */
export function focarArea(area: HTMLElement | null): void {
  if (!area) return
  const alvo =
    area.querySelector<HTMLElement>('.dialogue-entry.is-selected textarea') ??
    area.querySelector<HTMLElement>('.dialogue-entry.is-selected input') ??
    area.querySelector<HTMLElement>('.mode-tab.is-active') ??
    visiveis(area)[0]
  if (!alvo) area.tabIndex = -1
  ;(alvo ?? area).focus({ preventScroll: true })
  alvo?.scrollIntoView({ block: 'nearest' })
}

/** F6 e Shift+F6: topo, parte principal, painel ao lado. */
export function trocarDeArea(paraTras: boolean): void {
  const areas = [...document.querySelectorAll<HTMLElement>('header, main, aside')].filter(
    (a) => a.getClientRects().length > 0 && !a.parentElement?.closest('main, [aria-modal]')
  )
  if (areas.length === 0) return
  const atual = areas.findIndex((a) => a.contains(document.activeElement))
  const passo = paraTras ? -1 : 1
  focarArea(areas[atual < 0 ? 0 : (atual + passo + areas.length) % areas.length])
}

/** ↑, ↓, Home e End entre os botões de uma lista. Devolve se usou a tecla. */
export function andarNaLista(e: { key: string; preventDefault(): void }, lista: Element | null): boolean {
  if (!lista || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return false
  const itens = visiveis(lista).filter((i) => i instanceof HTMLButtonElement)
  if (itens.length === 0) return false
  e.preventDefault()
  const i = itens.indexOf(document.activeElement as HTMLButtonElement)
  const ultimo = itens.length - 1
  const novo =
    e.key === 'Home' ? 0
    : e.key === 'End' ? ultimo
    : e.key === 'ArrowDown' ? (i + 1) % itens.length
    : i <= 0 ? ultimo : i - 1
  itens[novo].focus()
  return true
}

/**
 * Quando o item em foco some (foi excluído, a tela trocou), o navegador
 * devolve o foco ao começo da página e quem usa teclado se perde. Aqui ele
 * vai para o vizinho mais próximo. No jogo, não: lá o foco solto é o normal.
 */
export function vigiarFoco(): void {
  let trilha: { item: HTMLElement; pais: { pai: Element; ordem: number }[] } | null = null
  const sumiu = (e: HTMLElement): boolean => !e.isConnected || e.matches(':disabled')

  document.addEventListener('focusin', (e) => {
    const item = e.target as HTMLElement
    const pais: { pai: Element; ordem: number }[] = []
    for (let pai = item.parentElement; pai && pai !== document.body; pai = pai.parentElement)
      pais.push({ pai, ordem: visiveis(pai).indexOf(item) })
    trilha = item.closest('.player-root') ? null : { item, pais }
  })
  // Clicar no vazio solta o foco de propósito: não há o que recuperar.
  document.addEventListener('focusout', () =>
    setTimeout(() => {
      if (trilha && document.activeElement === document.body && !sumiu(trilha.item)) trilha = null
    })
  )

  function recuperar(): void {
    if (!trilha || document.activeElement !== document.body || !sumiu(trilha.item)) return
    const { pais } = trilha
    trilha = null
    if (document.querySelector('.player-root')) return
    const janela = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].at(-1)
    for (const { pai, ordem } of pais) {
      if (!pai.isConnected || (janela && !janela.contains(pai))) continue
      if (pai.matches('main, .editor-app, .game-app')) break
      const itens = visiveis(pai)
      if (itens.length === 0) continue
      const inicial = pai.querySelector<HTMLElement>('[data-foco-inicial]')
      ;(inicial ?? itens[Math.min(Math.max(ordem, 0), itens.length - 1)]).focus()
      return
    }
    if (janela) janela.focus()
    else {
      const area = document.querySelector<HTMLElement>('main, .game-menu')
      const inicial = area?.querySelector<HTMLElement>('[data-foco-inicial]')
      if (inicial) inicial.focus()
      else focarArea(area)
    }
  }
  let marcado = false
  new MutationObserver(() => {
    if (marcado || !trilha || document.activeElement !== document.body) return
    marcado = true
    // Depois que a tela termina de se redesenhar e põe o foco onde quer.
    setTimeout(() => {
      marcado = false
      recuperar()
    })
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled']
  })
}
