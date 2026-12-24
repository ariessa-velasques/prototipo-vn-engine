/**
 * Lê um roteiro em texto e monta o projeto (ADR-0052).
 *
 * R2: só organiza o que o escritor escreveu; nenhum texto é criado. Nada
 * trava a leitura: o que não for entendido vira um aviso com o número da
 * linha, e o resto da história entra. Função pura, testada em
 * `testes/roteiro.test.ts`.
 */
import type {
  AjusteSprite,
  CharacterPosition,
  DialogueChoice,
  DialogueLine,
  FichaPersonagem,
  ImageAsset,
  ProjectFile,
  Scene,
  SoundAsset
} from '../types'
import { createLine, createProject, createScene, newId } from '../types.ts'
import { FORMATOS, caixaDaHistoria } from '../caixaDialogo.ts'
import { repartir } from '../falas.ts'
import { idDoPersonagem, limparNome, nomeDoSprite, nomeLegivel, normalizarExpressao, parseCharacterFileName } from '../nomeSprite.ts'
import { organizarGrafo } from '../organizarGrafo.ts'
import { CORES_ROUPA, HUMORES, desenharPersonagem, sortear, urlDoDesenho } from '../vestir.ts'
import { chave, classificar, lerDirecao, pareceNome, type ArquivoDoRoteiro, type Catalogo } from './comum.ts'

/** O que cabe na caixa de diálogo do jogo (ADR-0022). */
const LIMITE = { fala: 280, pergunta: 160, opcao: 80 }

export interface AvisoDoRoteiro {
  /** Começa em 1; 0 = o arquivo todo. */
  linha: number
  texto: string
}

export interface RoteiroLido {
  projeto: ProjectFile
  avisos: AvisoDoRoteiro[]
  /** Personagens que não existiam: ganharam um desenho provisório. */
  novos: string[]
  /** Imagens da pasta sem posição escrita: quem importa as ajusta ao quadro. */
  semPosicao: ImageAsset[]
}

interface Pessoa {
  id: string
  nome: string
  linha: number
  daGaleria: boolean
  arquivos: ImageAsset[]
  /** Na ordem; a primeira é a padrão. */
  expressoes: string[]
  /** Campos de visual escritos no roteiro. */
  visual: Partial<Record<string, { valor: string; linha: number }>>
  desenhada: boolean
  /** Quantas vezes o roteiro a cita. */
  usos: number
}

type Destino = { nome: string; linha: number } | null

interface CenaLida {
  cena: Scene
  linha: number
  /** undefined = o roteiro não disse como a cena termina. */
  proxima: Destino | 'fim' | undefined
  opcoes: Map<string, Destino>
  foraDoPalco: Set<string>
  /** Quem aparece, na ordem. */
  presentes: string[]
}

/** Número de letras trocadas, a mais ou a menos entre duas palavras. */
function distancia(a: string, b: string): number {
  let linha = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const nova = [i]
    for (let j = 1; j <= b.length; j++)
      nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    linha = nova
  }
  return linha[b.length]
}

function parecido(nome: string, opcoes: string[]): string | undefined {
  const k = chave(nome)
  const limite = k.length > 7 ? 2 : 1
  return k.length < 3 ? undefined : opcoes.find((o) => chave(o) !== k && distancia(chave(o), k) <= limite)
}

const COR = /^#[0-9a-f]{6}$/i

/** Sempre o mesmo visual para o mesmo nome. */
function sorteDoNome(nome: string): () => number {
  let n = 7
  for (const letra of nome) n = (n * 31 + letra.codePointAt(0)!) % 2147483647
  return () => (n = (n * 16807) % 2147483647) / 2147483647
}

export function lerRoteiro(
  texto: string,
  catalogo: Catalogo,
  arquivos: ArquivoDoRoteiro[] = [],
  nomeDoArquivo = 'Minha história'
): RoteiroLido {
  const linhas = texto.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  const avisos: AvisoDoRoteiro[] = []
  const avisar = (linha: number, aviso: string): void => {
    avisos.push({ linha, texto: aviso })
  }
  const projeto = createProject(nomeDoArquivo)
  const { story } = projeto

  // ---- Imagens e sons que vieram na pasta ----
  const importada = (a: ArquivoDoRoteiro): ImageAsset => ({
    id: newId('importada'),
    label: a.nome,
    url: a.url,
    imported: true
  })
  const fundosImportados = arquivos.filter((a) => a.pasta === 'fundos').map(importada)
  const fundos = [...fundosImportados, ...catalogo.fundos]
  const sons: SoundAsset[] = [
    ...arquivos
      .filter((a) => a.pasta === 'musicas' || a.pasta === 'efeitos')
      .map((a) => ({
        id: newId('som'),
        label: a.nome,
        kind: a.pasta === 'musicas' ? ('musica' as const) : ('efeito' as const),
        url: a.url,
        imported: true
      })),
    ...catalogo.sons
  ]
  story.menuBackground = arquivos.find((a) => a.pasta === 'menu')?.url ?? null

  // ---- Personagens: da galeria, da pasta e os que o roteiro apresenta ----
  const pessoas = new Map<string, Pessoa>()
  const novaPessoa = (id: string, linha: number, daGaleria: boolean): Pessoa => {
    const pessoa: Pessoa = {
      id,
      nome: nomeLegivel(id),
      linha,
      daGaleria,
      arquivos: [],
      expressoes: [],
      visual: {},
      desenhada: false,
      usos: 0
    }
    pessoas.set(chave(id), pessoa)
    return pessoa
  }
  for (const asset of catalogo.personagens) {
    const { characterId, expression } = parseCharacterFileName(asset.label)
    ;(pessoas.get(chave(characterId)) ?? novaPessoa(characterId, 0, true)).expressoes.push(expression)
  }
  for (const arquivo of arquivos.filter((a) => a.pasta === 'personagens')) {
    const { characterId, expression } = parseCharacterFileName(arquivo.nome)
    const pessoa = pessoas.get(chave(characterId)) ?? novaPessoa(characterId, 0, false)
    pessoa.arquivos.push(importada(arquivo))
    if (!pessoa.expressoes.includes(expression)) pessoa.expressoes.push(expression)
  }
  /** "D. Lúcia" e "D Lúcia" dão o mesmo id: valem como a mesma pessoa. */
  const procurar = (nome: string): Pessoa | undefined =>
    pessoas.get(chave(nome)) ?? pessoas.get(chave(normalizarExpressao(nome)))
  const conhecido = (nome: string): boolean => procurar(nome) !== undefined
  const temNome = (valor: string): boolean => /[\p{L}\p{N}]/u.test(valor)
  const novos: Pessoa[] = []
  /** Quem está nesta história, na ordem em que aparece. */
  const elenco = new Set<Pessoa>()
  /** Imagens que o roteiro manda deixar como vieram. */
  const originais = new Set<ImageAsset>()
  function apresentar(nome: string, linha: number): Pessoa {
    // Símbolos da linguagem e os que um arquivo não pode ter no nome.
    nome = limparNome(nome)
    const atual = procurar(nome)
    if (atual) return atual
    const pessoa = novaPessoa(idDoPersonagem(nome, []), linha, false)
    pessoa.desenhada = true
    pessoa.expressoes = HUMORES.map(([h]) => h)
    novos.push(pessoa)
    return pessoa
  }

  const daGaleria = (nome: string): Pessoa | undefined =>
    [...pessoas.values()].find((p) => p.daGaleria && chave(p.id) === chave(nome))
  /** O dono do desenho pedido nas linhas logo abaixo de "Personagem:". */
  function desenhoPedido(i: number): Pessoa | undefined {
    for (const bruta of linhas.slice(i + 1)) {
      const c = classificar(bruta, () => false)
      if (c.tipo === 'vazia' || c.tipo === 'comentario') continue
      if (c.tipo !== 'campo' || c.campo === 'personagem' || c.campo === 'cena') return undefined
      if (c.campo === 'desenho') return daGaleria(c.valor)
    }
    return undefined
  }

  // Primeira volta: quem é quem, para uma fala poder vir antes da apresentação.
  const primeiraCena = linhas.findIndex((l) => {
    const c = classificar(l, conhecido)
    return c.tipo === 'campo' && c.campo === 'cena'
  })
  linhas.forEach((bruta, i) => {
    const c = classificar(bruta, conhecido)
    if (c.tipo !== 'campo' || c.campo !== 'personagem' || !temNome(c.valor)) return
    const nome = limparNome(c.valor)
    const dono = desenhoPedido(i)
    // "Desenho: Mio": alguém da galeria com outro nome (ADR-0054).
    if (dono && !procurar(nome) && dono.nome === nomeLegivel(dono.id)) {
      dono.nome = nome
      pessoas.set(chave(nome), dono)
      return
    }
    const pessoa = apresentar(nome, i + 1)
    // Vale o jeito como o escritor escreveu: "McLeod", "João De Barro".
    if (!pessoa.daGaleria && /^\p{Lu}/u.test(nome)) pessoa.nome = nome
  })
  linhas.forEach((bruta, i) => {
    if (i < primeiraCena) return
    const c = classificar(bruta, conhecido)
    if (c.tipo === 'fala') apresentar(c.nome, i + 1).usos++
    else if (c.tipo === 'campo' && /^(esquerda|centro|direita)$/.test(c.campo) && temNome(c.valor))
      apresentar(c.valor, i + 1).usos++
    else if (c.tipo === 'direcao') {
      const d = lerDirecao(c.texto)
      if (d && d.tipo !== 'som' && pareceNome(d.nome)) apresentar(d.nome, i + 1).usos++
    }
  })
  // Um nome quase igual ao de alguém que aparece mais é, quase sempre, erro
  // de digitação. Quem foi apresentado com "Personagem:" não entra nisso.
  for (const pessoa of novos) {
    if (pessoa.linha <= primeiraCena || pessoa.usos > 2) continue
    const outros = [...pessoas.values()].filter((p) => p !== pessoa && p.usos >= pessoa.usos)
    const outro = parecido(pessoa.nome, outros.map((p) => p.nome))
    if (outro) avisar(pessoa.linha, `"${pessoa.nome}" virou um personagem novo. Você quis dizer "${outro}"?`)
  }

  /** Expressão escrita no roteiro → a que o personagem tem. */
  function expressaoDe(pessoa: Pessoa, escrita: string, linha: number): string {
    if (escrita === '') return pessoa.expressoes[0] ?? ''
    const k = chave(escrita)
    const semGenero = (t: string): string => chave(t).replace(/[ao]$/, '')
    const achada =
      pessoa.expressoes.find((e) => chave(e) === k) ??
      pessoa.expressoes.find((e) => semGenero(e) === semGenero(escrita))
    if (achada) return achada
    if (/^(normal|neutr[ao]|padrao)$/.test(k)) return pessoa.expressoes[0] ?? ''
    if (pessoa.desenhada) {
      // Fica com o rosto normal até a imagem dela chegar.
      const nova = normalizarExpressao(escrita)
      pessoa.expressoes.push(nova)
      return nova
    }
    const tem = pessoa.expressoes.map((e) => e.replace(/-/g, ' ')).join(', ')
    avisar(linha, `${pessoa.nome} não tem a expressão "${escrita}". Tem: ${tem}. Usei "${pessoa.expressoes[0]}".`)
    return pessoa.expressoes[0] ?? ''
  }

  const semExtensao = (t: string): string => t.replace(/\.(png|jpe?g|webp|gif|svg|mp3|ogg|wav|m4a)$/i, '')
  function achar<T extends { label: string }>(lista: T[], nome: string, oQue: string, linha: number): T | undefined {
    const achado =
      lista.find((x) => chave(x.label) === chave(nome)) ??
      lista.find((x) => chave(x.label) === chave(semExtensao(nome)))
    if (!achado) {
      const outro = parecido(nome, lista.map((x) => x.label))
      avisar(linha, `Não achei ${oQue} "${nome}".${outro ? ` Você quis dizer "${outro}"?` : ''}`)
    }
    return achado
  }
  const musicas = sons.filter((s) => s.kind === 'musica')
  const efeitos = sons.filter((s) => s.kind === 'efeito')

  // ---- Segunda volta: a história ----
  const cenas: CenaLida[] = []
  let atual: CenaLida | null = null
  let pessoaAtual: Pessoa | null = null
  /** Para onde vai uma linha que começa com "/". */
  let continuar: ((texto: string) => void) | null = null
  let noSobre = false
  let somPendente: { id: string; linha: number } | null = null
  let entrando: { pessoa: Pessoa; linha: number }[] = []
  let comecaEm: Destino = null
  let disseComeco = false

  function abrirCena(titulo: string, linha: number): CenaLida {
    fecharCena()
    const cena: Scene = { ...createScene({ x: 0, y: 0 }), title: titulo, dialogue: [] }
    atual = {
      cena,
      linha,
      proxima: undefined,
      opcoes: new Map(),
      foraDoPalco: new Set(),
      presentes: []
    }
    cenas.push(atual)
    return atual
  }

  function fecharCena(): void {
    if (somPendente) avisar(somPendente.linha, 'O som precisa vir antes de uma fala. Ficou de fora.')
    for (const { pessoa, linha } of entrando)
      avisar(linha, `Falta uma fala depois de "${pessoa.nome} entra". Ficou de fora.`)
    somPendente = null
    entrando = []
  }

  const cenaAberta = (linha: number): CenaLida => atual ?? abrirCena('Cena 1', linha)

  function presente(c: CenaLida, pessoa: Pessoa): void {
    elenco.add(pessoa)
    if (!c.presentes.includes(pessoa.id)) c.presentes.push(pessoa.id)
  }

  function marcar(c: CenaLida, pessoa: Pessoa, qual: 'enterAt' | 'exitAfter', id: string, linha: number): void {
    const marcas = ((c.cena.stageMoves ??= {})[pessoa.id] ??= {})
    if (marcas[qual])
      avisar(linha, `${pessoa.nome} já ${qual === 'enterAt' ? 'entrou' : 'saiu'} nesta cena. Só vale a primeira vez.`)
    else marcas[qual] = id
  }

  function novaEntrada(c: CenaLida, entrada: DialogueLine | DialogueChoice): void {
    if (c.cena.dialogue.at(-1)?.type === 'choice')
      avisar(numero, 'A escolha encerra a cena, e esta linha vem depois dela. O jogador não vai vê-la.')
    c.cena.dialogue.push(entrada)
    for (const { pessoa, linha } of entrando) marcar(c, pessoa, 'enterAt', entrada.id, linha)
    entrando = []
    if (somPendente) {
      if (entrada.type === 'line') entrada.soundId = somPendente.id
      else avisar(somPendente.linha, 'Uma escolha não toca som. Ponha o som antes de uma fala.')
      somPendente = null
    }
    continuar = (t) => {
      entrada.text += `\n${t}`
    }
  }

  function novaFala(c: CenaLida, texto: string, pessoa?: Pessoa, expressao = ''): void {
    if (pessoa) presente(c, pessoa)
    novaEntrada(c, {
      ...createLine(),
      speakerId: pessoa?.id ?? '',
      expression: pessoa ? expressaoDe(pessoa, expressao, numero) : '',
      text: texto
    })
  }

  let numero = 0
  for (const bruta of linhas) {
    numero += 1
    const ultima = (atual as CenaLida | null)?.cena.dialogue.at(-1)
    const l = classificar(bruta, conhecido, ultima?.type === 'choice')
    if (l.tipo === 'vazia' || l.tipo === 'comentario') continue
    if (l.tipo === 'continua') {
      if (continuar) (continuar as (t: string) => void)(l.texto)
      else novaFala(cenaAberta(numero), l.texto)
      continue
    }
    // Parágrafos soltos logo depois de "Sobre:" fazem parte dele.
    if (noSobre && numero <= primeiraCena && (l.tipo === 'narracao' || l.tipo === 'fala')) {
      story.about += `\n${bruta.trim()}`
      continue
    }
    noSobre = false

    if (l.tipo !== 'campo') pessoaAtual = null
    if (l.tipo === 'fala') {
      novaFala(cenaAberta(numero), l.texto, apresentar(l.nome, numero), l.expressao)
    } else if (l.tipo === 'narracao') {
      if (l.talvez)
        avisar(numero, `Li como narração. Se "${l.talvez}" fala, escreva no começo: Personagem: ${l.talvez}`)
      novaFala(cenaAberta(numero), l.texto)
    } else if (l.tipo === 'fim') {
      cenaAberta(numero).proxima = 'fim'
    } else if (l.tipo === 'opcao') {
      const c = cenaAberta(numero)
      let escolha = c.cena.dialogue.at(-1)
      if (escolha?.type !== 'choice') {
        avisar(numero, 'Faltou a linha "Escolha:" antes desta opção. Criei uma escolha sem pergunta.')
        escolha = { id: newId('escolha'), type: 'choice', text: '', options: [] }
        novaEntrada(c, escolha)
      }
      if (l.texto.length > LIMITE.opcao)
        avisar(numero, `A opção tem ${l.texto.length} letras. Com mais de ${LIMITE.opcao}, pode não caber no botão.`)
      const opcao = { id: newId('opcao'), text: l.texto, targetSceneId: '' }
      ;(escolha as DialogueChoice).options.push(opcao)
      c.opcoes.set(opcao.id, l.destino === null ? null : { nome: l.destino, linha: numero })
      continuar = null
    } else if (l.tipo === 'direcao') {
      const d = lerDirecao(l.texto)
      const c = cenaAberta(numero)
      if (d?.tipo === 'som') {
        const som = achar(efeitos, d.som, 'o som', numero)
        if (som) somPendente = { id: som.id, linha: numero }
      } else if (d && (conhecido(d.nome) || pareceNome(d.nome))) {
        const pessoa = apresentar(d.nome, numero)
        if (d.tipo === 'fora') {
          c.foraDoPalco.add(pessoa.id)
          elenco.add(pessoa)
        } else {
          presente(c, pessoa)
          if (d.tipo === 'sai') {
            const antes = c.cena.dialogue.at(-1)
            if (antes) marcar(c, pessoa, 'exitAfter', antes.id, numero)
            else avisar(numero, `Falta uma fala antes de "${pessoa.nome} sai". Ficou de fora.`)
          } else {
            entrando.push({ pessoa, linha: numero })
            if (d.lugar) {
              if (c.cena.characters[d.lugar] && c.cena.characters[d.lugar] !== pessoa.id)
                avisar(numero, `O lugar "${d.lugar}" já está ocupado nesta cena.`)
              else c.cena.characters[d.lugar] = pessoa.id
            }
          }
        }
      } else {
        avisar(numero, `Não entendi "[${l.texto}]" e deixei como narração. Vale: [Nome entra], [Nome sai], [Som: Sino].`)
        novaFala(c, l.texto)
      }
    } else {
      campo(l.campo, l.valor, l.complemento)
    }
  }
  fecharCena()

  function campo(nome: string, valor: string, complemento?: string): void {
    const vazio = valor === ''
    if (nome !== 'escolha') continuar = null
    switch (nome) {
      case 'historia':
        if (!vazio) story.title = valor
        return
      case 'sobre':
        story.about = valor
        noSobre = true
        continuar = (t) => {
          story.about += `\n${t}`
          noSobre = true
        }
        return
      case 'musica do menu': {
        const som = achar(musicas, valor, 'a música', numero)
        if (som) story.menuMusicId = som.id
        return
      }
      case 'caixa': {
        const caixa = { ...caixaDaHistoria(undefined) }
        const cores: string[] = []
        for (const parte of valor.split(',').map((p) => p.trim()).filter(Boolean)) {
          const formato = FORMATOS.find((f) => chave(f.nome) === chave(parte))
          const cor = COR.test(parte) ? parte.toLowerCase() : CORES_ROUPA.find(([, n]) => chave(n) === chave(parte))?.[0]
          if (formato) caixa.formato = formato.id
          else if (cor) cores.push(cor)
          else
            avisar(numero, `Não entendi "${parte}" na caixa. Formatos: ${FORMATOS.map((f) => f.nome).join(', ')}. Cor: como #aabbcc.`)
        }
        story.dialogueBox = { ...caixa, cor: cores[0] ?? caixa.cor, corNome: cores[1] ?? caixa.corNome }
        return
      }
      case 'comeca em':
        disseComeco = true
        comecaEm = { nome: valor, linha: numero }
        return
      case 'fundo do projeto': {
        const fundo = achar(fundos, valor, 'o fundo', numero)
        if (fundo) story.chosenBackgrounds!.push(fundo.id)
        return
      }
      case 'personagem':
        if (!temNome(valor)) avisar(numero, 'Faltou o nome do personagem.')
        else {
          pessoaAtual = apresentar(valor, numero)
          elenco.add(pessoaAtual)
        }
        return
      case 'desenho':
      case 'pele':
      case 'cabelo':
      case 'olhos':
      case 'roupa':
      case 'acessorio':
      case 'detalhes':
      case 'expressoes':
      case 'posicao': {
        const pessoa = pessoaAtual as Pessoa | null
        if (!pessoa) avisar(numero, 'Isto descreve um personagem: ponha logo depois de "Personagem: Nome".')
        else if (nome === 'desenho') {
          const dono = daGaleria(valor)
          if (dono && dono !== pessoa)
            avisar(
              numero,
              dono.nome === nomeLegivel(dono.id)
                ? `${pessoa.nome} já tem um desenho próprio, então não usei o de ${dono.nome}.`
                : `O desenho de ${nomeLegivel(dono.id)} já é de ${dono.nome}. ${pessoa.nome} ficou com outro.`
            )
          else if (!dono) {
            const nomes = [...new Set([...pessoas.values()].filter((p) => p.daGaleria).map((p) => nomeLegivel(p.id)))]
            avisar(numero, `Não achei o desenho "${valor}". Tem: ${nomes.join(', ')}.`)
          }
        } else if (nome === 'posicao') {
          const [x, y, altura, proporcao] = valor.split(/[\s,;]+/).map(Number)
          const imagem = pessoa.arquivos.find(
            (a) => chave(parseCharacterFileName(a.label).expression) === chave(complemento ?? '')
          )
          if (imagem && [x, y, altura, proporcao].every(Number.isFinite) && altura > 0 && proporcao > 0)
            imagem.ajuste = { x, y, altura, proporcao } satisfies AjusteSprite
          else if (imagem && chave(valor) === 'original') originais.add(imagem)
          else avisar(numero, 'Não entendi esta posição. A imagem fica na posição automática.')
        } else if (nome === 'expressoes') {
          if (pessoa.daGaleria) return
          const pedidas = valor.split(',').map(normalizarExpressao).filter(Boolean)
          const resto = pessoa.arquivos.map((a) => parseCharacterFileName(a.label).expression)
          pessoa.expressoes = [...new Set([...pedidas, ...resto])].filter(
            (e, i, todas) => todas.findIndex((o) => chave(o) === chave(e)) === i
          )
        } else if (pessoa.daGaleria)
          avisar(numero, `${pessoa.nome} é da galeria e já tem um desenho. Para outro visual, use outro nome.`)
        else {
          pessoa.visual[nome] = { valor, linha: numero }
          if (!pessoa.desenhada)
            pessoa.expressoes = [...new Set([...HUMORES.map(([h]) => h), ...pessoa.expressoes])]
          pessoa.desenhada = true
        }
        return
      }
      case 'cena': {
        let titulo = valor || `Cena ${cenas.length + 1}`
        if (cenas.some((c) => chave(c.cena.title) === chave(titulo))) {
          let n = 2
          while (cenas.some((c) => chave(c.cena.title) === chave(`${titulo} (${n})`))) n++
          avisar(numero, `Já existe uma cena "${titulo}". Esta ficou "${titulo} (${n})".`)
          titulo = `${titulo} (${n})`
        }
        pessoaAtual = null
        abrirCena(titulo, numero)
        return
      }
    }

    pessoaAtual = null
    const c = cenaAberta(numero)
    if (nome === 'fundo') {
      const fundo = vazio ? undefined : achar(fundos, valor, 'o fundo', numero)
      if (fundo) c.cena.backgroundId = fundo.id
    } else if (nome === 'musica') {
      if (/^(nenhuma|sem musica|silencio)$/.test(chave(valor))) c.cena.musicId = null
      else {
        const som = achar(musicas, valor, 'a música', numero)
        if (som) c.cena.musicId = som.id
      }
    } else if (nome === 'descricao') {
      c.cena.description = valor
      continuar = (t) => {
        c.cena.description += `\n${t}`
      }
    } else if (nome === 'vai para') {
      if (vazio) avisar(numero, 'Faltou o nome da cena depois de "Vai para:".')
      else c.proxima = { nome: valor, linha: numero }
    } else if (nome === 'escolha') {
      if (valor.length > LIMITE.pergunta)
        avisar(numero, `A pergunta tem ${valor.length} letras. O ideal é até ${LIMITE.pergunta}.`)
      novaEntrada(c, { id: newId('escolha'), type: 'choice', text: valor, options: [] })
    } else if (temNome(valor)) {
      const pessoa = apresentar(valor, numero)
      presente(c, pessoa)
      c.cena.characters[nome as CharacterPosition] = pessoa.id
    }
  }

  // ---- Lugares no palco ----
  for (const c of cenas) {
    const { characters } = c.cena
    const lugares = Object.values(characters)
    const faltam = c.presentes.filter((id) => !lugares.includes(id) && !c.foraDoPalco.has(id))
    const vazias = lugares.every((l) => l === null)
    const livres = (
      vazias && faltam.length === 1
        ? (['centro'] as const)
        : vazias && faltam.length > 2
          ? (['esquerda', 'centro', 'direita'] as const)
          : (['esquerda', 'direita', 'centro'] as const)
    ).filter((l) => characters[l] === null)
    faltam.forEach((id, i) => {
      if (livres[i]) characters[livres[i]] = id
      else
        avisar(
          c.linha,
          `Na cena "${c.cena.title}" há mais de três pessoas. ${pessoas.get(chave(id))?.nome ?? nomeLegivel(id)} fala, mas não aparece. Para mostrar, divida a cena em duas.`
        )
    })
    dividirFalasLongas(c.cena)
  }

  // ---- Ligações entre as cenas ----
  const cenaChamada = (nome: string): CenaLida | undefined =>
    cenas.find((c) => chave(c.cena.title) === chave(nome))
  function destino(d: Destino): string | null {
    if (!d) return null
    const alvo = cenaChamada(d.nome)
    if (!alvo) {
      const outro = parecido(d.nome, cenas.map((c) => c.cena.title))
      avisar(d.linha, `Não achei a cena "${d.nome}".${outro ? ` Você quis dizer "${outro}"?` : ''}`)
    }
    return alvo?.cena.id ?? null
  }
  for (const c of cenas) {
    for (const entrada of c.cena.dialogue) {
      if (entrada.type !== 'choice') continue
      for (const opcao of entrada.options) {
        let d = c.opcoes.get(opcao.id) ?? null
        // O título da cena também pode ter uma seta: vale o que existir.
        const seta = opcao.text.lastIndexOf('->')
        if (d && seta >= 0 && !cenaChamada(d.nome)) {
          const nome = `${opcao.text.slice(seta + 2).trim()} -> ${d.nome}`
          if (cenaChamada(nome)) {
            d = { ...d, nome }
            opcao.text = opcao.text.slice(0, seta).trim()
          }
        }
        opcao.targetSceneId = destino(d) ?? ''
        if (!d) avisar(c.linha, `Na cena "${c.cena.title}", a opção "${opcao.text}" não leva a nenhuma cena.`)
      }
    }
    if (c.proxima && c.proxima !== 'fim') c.cena.nextSceneId = destino(c.proxima)
  }
  // Sem dizer como termina, a cena segue para a de baixo, a não ser que a de
  // baixo seja um caminho escolhido em outro lugar.
  const apontadas = new Set(
    cenas.flatMap((c) =>
      [
        c.cena.nextSceneId ?? '',
        ...c.cena.dialogue.flatMap((e) => (e.type === 'choice' ? e.options.map((o) => o.targetSceneId) : []))
      ].filter((id) => id !== c.cena.id)
    )
  )
  cenas.forEach((c, i) => {
    if (c.proxima !== undefined || c.cena.dialogue.at(-1)?.type === 'choice') return
    const seguinte = cenas[i + 1]
    if (!seguinte) return
    if (!apontadas.has(seguinte.cena.id)) c.cena.nextSceneId = seguinte.cena.id
    else
      avisar(
        c.linha,
        `A cena "${c.cena.title}" não diz como termina, então a história acaba nela. Escreva "Vai para: ..." ou "Fim".`
      )
  })

  // ---- Desenhos ----
  for (const pessoa of elenco) {
    story.chosenCharacters!.push(pessoa.id)
    if (pessoa.nome !== nomeLegivel(pessoa.id)) (story.characterNames ??= {})[pessoa.id] = pessoa.nome
    if (pessoa.daGaleria) {
      projeto.importedCharacters.push(...pessoa.arquivos)
      continue
    }
    const ficha = pessoa.desenhada ? fichaDe(pessoa) : undefined
    for (const expressao of pessoa.expressoes) {
      const imagem = pessoa.arquivos.find(
        (a) => chave(parseCharacterFileName(a.label).expression) === chave(expressao)
      )
      if (imagem) projeto.importedCharacters.push(imagem)
      else if (ficha)
        projeto.importedCharacters.push({
          id: newId('criada'),
          label: nomeDoSprite(pessoa.id, expressao),
          url: urlDoDesenho(desenharPersonagem(ficha, expressao, catalogo.pecas)),
          imported: true,
          ficha
        })
      else avisar(pessoa.linha, `Falta a imagem "${nomeDoSprite(pessoa.id, expressao)}" na pasta de personagens.`)
    }
  }

  function fichaDe(pessoa: Pessoa): FichaPersonagem {
    const { pecas } = catalogo
    const ficha: FichaPersonagem = {
      ...sortear(pecas, sorteDoNome(pessoa.id)),
      acessorio: 'nenhum',
      oculos: false
    }
    for (const [nome, escrito] of Object.entries(pessoa.visual)) {
      const { valor, linha } = escrito!
      if (nome === 'roupa') ficha.corRoupa = undefined
      for (const parte of valor.split(',').map((p) => p.trim()).filter(Boolean)) {
        const k = chave(parte)
        const igual = (x: { nome: string }): boolean => chave(x.nome) === k
        const cor = COR.test(parte) ? parte.toLowerCase() : undefined
        let opcoes: string[] = []
        let achou = false
        const usar = <T extends { nome: string }>(lista: T[], aplicar: (x: T) => void): void => {
          opcoes = [...opcoes, ...lista.map((x) => x.nome)]
          const item = achou ? undefined : lista.find(igual)
          if (item) aplicar(item)
          achou ||= item !== undefined
        }
        if (nome === 'pele') usar(pecas.peles, (x) => (ficha.pele = x.base))
        if (nome === 'olhos') usar(pecas.olhos, (x) => (ficha.olhos = x.escuro))
        if (nome === 'acessorio') usar(pecas.acessorios, (x) => (ficha.acessorio = x.id))
        if (nome === 'cabelo') {
          usar(pecas.penteados, (x) => (ficha.penteado = x.id))
          usar(pecas.cabelos, (x) => (ficha.corCabelo = x.base))
          if (cor) ficha.corCabelo = cor
        }
        if (nome === 'roupa') {
          usar(pecas.roupas, (x) => (ficha.roupa = x.id))
          usar(CORES_ROUPA.map(([valorCor, n]) => ({ nome: n, valorCor })), (x) => (ficha.corRoupa = x.valorCor))
          if (cor) ficha.corRoupa = cor
        }
        if (nome === 'detalhes') {
          usar([{ nome: 'óculos' }], () => (ficha.oculos = true))
          usar([{ nome: 'barba' }], () => (ficha.barba = true))
          usar([{ nome: 'marcas de idade' }], () => (ficha.rugas = true))
        }
        const aceitaCor = nome === 'cabelo' || nome === 'roupa'
        if (!achou && !(cor && aceitaCor))
          avisar(linha, `Não conheço "${parte}". Vale: ${opcoes.join(', ')}${aceitaCor ? ', ou uma cor como #aabbcc' : ''}.`)
      }
    }
    return ficha
  }

  // ---- Fechamento ----
  if (cenas.length === 0) avisar(0, 'O arquivo não tem nenhuma cena nem fala.')
  else {
    story.scenes = cenas.map((c) => c.cena)
    const inicio = disseComeco ? destino(comecaEm) : null
    story.startSceneId = inicio ?? story.scenes[0].id
  }
  const lugares = organizarGrafo(story.scenes, story.startSceneId, 'vertical')
  for (const cena of story.scenes) cena.graphPosition = lugares.get(cena.id)!
  story.chosenBackgrounds = [
    ...new Set([...story.chosenBackgrounds!, ...story.scenes.flatMap((c) => c.backgroundId ?? [])])
  ]
  projeto.importedBackgrounds = fundosImportados.filter((f) => story.chosenBackgrounds!.includes(f.id))
  const sonsUsados = new Set<string | null | undefined>([
    story.menuMusicId,
    ...story.scenes.flatMap((c) => [c.musicId, ...c.dialogue.map((e) => (e.type === 'line' ? e.soundId : null))])
  ])
  projeto.importedSounds = sons.filter((s) => s.imported && sonsUsados.has(s.id))

  return {
    projeto,
    avisos: avisos.sort((a, b) => a.linha - b.linha),
    novos: novos.filter((p) => elenco.has(p)).map((p) => p.nome),
    semPosicao: projeto.importedCharacters.filter((a) => !a.ajuste && !a.ficha && !originais.has(a))
  }
}

/** Uma fala que não cabe na caixa vira duas ou mais, no fim de uma frase. */
function dividirFalasLongas(cena: Scene): void {
  cena.dialogue = cena.dialogue.flatMap((entrada) => {
    if (entrada.type !== 'line' || entrada.text.length <= LIMITE.fala) return [entrada]
    const partes = repartir(entrada.text, LIMITE.fala).map((text, i) =>
      i === 0 ? { ...entrada, text } : { ...entrada, id: newId('fala'), soundId: undefined, text }
    )
    // Quem sairia depois da fala sai depois do último pedaço.
    for (const marcas of Object.values(cena.stageMoves ?? {}))
      if (marcas.exitAfter === entrada.id) marcas.exitAfter = partes[partes.length - 1].id
    return partes
  })
}
