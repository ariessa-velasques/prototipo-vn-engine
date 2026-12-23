// Testes da aparência da caixa de diálogo (ADR-0043).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CAIXA_PADRAO,
  caixaDaHistoria,
  contraste,
  corDoTexto
} from '../src/renderer/src/caixaDialogo.ts'

test('contraste segue a WCAG', () => {
  assert.equal(contraste('#000000', '#ffffff'), 21)
  assert.equal(contraste('#ffffff', '#ffffff'), 1)
})

test('qualquer cor de caixa deixa o texto legível (4,5:1)', () => {
  const canais = ['00', '22', '44', '66', '77', '88', '99', 'bb', 'dd', 'ff']
  for (const r of canais)
    for (const g of canais)
      for (const b of canais) {
        const fundo = `#${r}${g}${b}`
        const c = contraste(corDoTexto(fundo), fundo)
        assert.ok(c >= 4.5, `${fundo}: ${c.toFixed(2)}`)
      }
})

test('projeto antigo ou arquivo com valor estranho usa o padrão', () => {
  assert.deepEqual(caixaDaHistoria(undefined), CAIXA_PADRAO)
  const estranha = { formato: 'estrela', cor: 'red; background: url(x)', corNome: '#123456' }
  assert.deepEqual(caixaDaHistoria(estranha as never), { ...CAIXA_PADRAO, corNome: '#123456' })
})
