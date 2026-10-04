import { useLayoutEffect, useRef, type JSX } from 'react'

interface CampoTextoProps {
  value: string
  onChange: (valor: string) => void
  /** Limite de caracteres — explícito, e sinalizado antes de ser atingido. */
  limite: number
  placeholder?: string
  ariaLabel?: string
  /** Classe aplicada ao invólucro (para o flex da linha). */
  className?: string
  /** Quebra linha e cresce com o texto; `false` mantém uma linha só. */
  multilinha?: boolean
  /** Altura máxima em linhas antes de rolar por dentro. */
  linhasMax?: number
}

/**
 * R1: campo de escrita do protótipo.
 *
 * Texto de fala quebra linha e o campo cresce junto, até um teto — a
 * escrita nunca sai de vista pela lateral (ADR-0022). O contador só
 * aparece quando falta pouco para o limite, para não poluir a tela de
 * quem está escrevendo à vontade.
 */
export function CampoTexto({
  value,
  onChange,
  limite,
  placeholder,
  ariaLabel,
  className = '',
  multilinha = true,
  linhasMax = 4
}: CampoTextoProps): JSX.Element {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Altura acompanha o conteúdo até `linhasMax`; depois rola por dentro.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !multilinha) return
    el.style.height = 'auto'
    const linha = parseFloat(getComputedStyle(el).lineHeight) || 20
    const extra = el.offsetHeight - el.clientHeight + 16 // bordas + padding
    el.style.height = `${Math.min(el.scrollHeight, linha * linhasMax + extra)}px`
  }, [value, multilinha, linhasMax])

  const restante = limite - value.length
  const avisar = restante <= Math.max(20, Math.round(limite * 0.12))

  return (
    <div className={`campo ${className}`}>
      {multilinha ? (
        <textarea
          ref={ref}
          rows={1}
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          maxLength={limite}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          maxLength={limite}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {avisar && (
        <span className={`campo-contador ${restante === 0 ? 'is-cheio' : ''}`}>
          {restante === 0 ? 'limite atingido' : `${restante} caracteres restantes`}
        </span>
      )}
    </div>
  )
}
