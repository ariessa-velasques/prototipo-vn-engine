# Ramine: Engine No-Code para Criação de Visual Novels

**Ramine** (ramificação + engine) é um protótipo exploratório desenvolvido como parte do TCC em Engenharia de
Software (Unipampa). O objetivo é demonstrar visualmente os quatro
requisitos derivados do mapeamento sistemático da literatura conduzido no
TCC1:

- **R1: Edição visual direta.** O escritor monta uma cena escolhendo
  fundo, personagem e texto de diálogo por interface gráfica, sem nenhum
  campo de código ou script.
- **R2: Controle autoral pelo escritor.** A ferramenta não gera texto nem
  narrativa automaticamente; todo conteúdo é digitado ou escolhido
  manualmente. Não há qualquer integração com IA generativa.
- **R3: Execução desktop.** A aplicação roda localmente via Electron, sem
  servidor e sem internet; o jogo criado é exportável como executável
  independente, sem as telas de edição.
- **R4: Edição visual de ramificações.** Editor de grafo de nós em que
  cada cena é um nó e cada escolha de diálogo é uma conexão rotulada até a
  cena de destino.

A fundamentação dos requisitos está no artigo do TCC (`../tcc1.tex`,
seção "Desenvolvimento"). As decisões técnicas estão documentadas em
[ARCHITECTURE.md](./ARCHITECTURE.md) e o histórico de decisões em
[DECISIONS.md](./DECISIONS.md).

## Estado atual

Uma cena é um **palco fixo** (fundo + personagem) sobre o qual corre uma
**sequência ordenada de falas** (ADR-0012); a ramificação é uma escolha
ao final da sequência, e cenas podem se encadear automaticamente
(`nextSceneId`). A ferramenta de autoria tem quatro modos, navegáveis
pelas abas do topo:

1. **Cena (R1):** fundos e personagens entram no
   projeto pelo botão "+ Adicionar", que abre a galeria com 15 fundos
   embutidos (ADR-0038); elenco pelos três lugares
   do palco (esquerda/centro/direita, escolhidos ao
   clicar no personagem; até três em cena, fixos durante toda a cena); preview em
   tempo real no estilo visual novel clássico e, abaixo do palco, a
   sequência de diálogo: Enter cria a próxima fala, Alt+↑/↓ ou arrastar pelo
   número muda a ordem, colar um roteiro cria uma fala por linha (ADR-0048),
   e Ctrl+Z desfaz qualquer mudança do projeto (ADR-0051); adicionar/editar/remover falas (quem fala,
   com que expressão, e o texto), terminar
   a cena numa escolha (pergunta + opções, cada uma apontando para
   uma cena existente ou criada na hora), definir a próxima cena ou criar
   uma com "+ Criar próxima cena". "Abrir" leva à cena ligada. Quem é da
   história e não está na cena entra nela ao ser escolhido em "quem fala"
   (ADR-0055). A fala selecionada aparece no palco.
   A galeria traz 15 personagens embutidos, 12 deles com seis
   expressões (ADR-0033). Importação de imagens do computador do escritor (salvas junto com o
   projeto). Ao importar um personagem, o escritor arrasta e dá zoom na
   imagem, como numa foto de perfil, com um personagem da galeria apagado
   ao fundo como referência (ADR-0040), e diz o nome do personagem e a
   expressão; não é preciso renomear arquivos (ADR-0041, ADR-0042). Clicar
   no número de expressões de um personagem abre a janela para mudar a
   posição ou apagar.
   "Criar personagem", na galeria, monta um personagem provisório como num
   jogo de vestir, com seis expressões (ADR-0050). Qualquer personagem pode
   mudar de nome, também os da galeria. A borda do painel se arrasta para
   mudar a largura (ADR-0054).
   A história também pode ser escrita num .txt e importada, ou exportada
   assim: o guia está em [LINGUAGEM.md](./LINGUAGEM.md) (ADR-0052).
   Cada personagem pode entrar numa fala e sair depois de outra (ADR-0049).
   Cada cena pode ter uma música e cada fala um efeito sonoro, da engine
   ou do computador (ADR-0046).
   Arquivos que já seguem a convenção `personagem_expressao.png` (ex.:
   `maria_triste.png`) chegam com os nomes preenchidos e agrupados.
2. **Ramificações (R4):** grafo da história (React Flow). Aresta rotulada
   = opção de escolha; aresta tracejada = continuação automática
   (`nextSceneId`). "+ Nova cena" cria um nó; arrastar do conector de um
   nó até outro conecta cenas; duplo clique abre a cena no editor.
   "Vertical" e "Horizontal" organizam o grafo inteiro (ADR-0045).
   Excluir uma cena pede confirmação e avisa quantas ligações ficarão
   sem destino (ADR-0029). "↶ Desfazer" (ou Ctrl+Z) desfaz as ações do grafo
   (ADR-0031).
3. **Aparência, caixa de diálogo:** seis formatos e cores à escolha, com prévia; a
   cor das letras se ajusta para ficar sempre legível (ADR-0043).
4. **Aparência, menu do jogo:** edita o título do jogo, a música do menu e o
   texto da tela "Sobre" (autoria, créditos), com preview ao vivo do menu (estrutura fixa:
   Jogar, Sobre, Opções, Sair; **adicional de demonstração, adicionado depois
   e fora do escopo formal R1–R4**, ADR-0011/0013).
5. **Jogar** (do início, ou de uma cena com "Jogar daqui"): percorre a história em tela cheia: cada clique avança uma
   fala, e uma seta piscante no canto da caixa de diálogo indica que há
   mais adiante; Espaço e Enter também avançam, e "← Voltar" retorna à
   fala anterior, inclusive para antes de uma escolha (ADR-0030);
   "Opções" reúne tamanho do texto (ADR-0032), volume da música e dos
   efeitos (ADR-0046) e o texto aos poucos (ADR-0047); a
   escolha mostra as opções como botões; sem escolha e sem próxima
   cena, fim.

A ferramenta abre numa **biblioteca de projetos**: a lista do que você já
criou, pelo nome, para continuar de onde parou (**adicional, fora de
R1–R4**, ADR-0023). Dentro de um projeto o trabalho é **salvo sozinho**
enquanto você escreve; o cabeçalho mostra o estado do salvamento e
**←** volta para a lista. **Exportar** (ao lado de
"Jogar") produz o jogo como aplicativo independente para Windows, Linux
ou macOS (R3, ADR-0017).

O **jogo exportado** abre no menu inicial e roda a história embutida no
executável, incluindo imagens importadas pelo escritor. Durante a
leitura, **Salvar** abre uma tela com **cinco lotes** numerados:
o jogador escolhe onde gravar, e regravar num lote ocupado pede
confirmação. O menu então oferece **Continuar** (retoma o mais recente) e
**Carregar jogo**, que mostra os mesmos cinco lotes com cena, trecho e
data de cada um (adicional, ADR-0025 e ADR-0028).

Ainda não implementado (etapas futuras): **mudar um personagem de lugar no
meio de uma cena**. Entrar e sair já é possível (ADR-0049); para mudar de
lugar, a forma é encadear outra cena com "próxima cena".

## Funcionalidades adicionadas além dos requisitos básicos

Os requisitos R1–R4 vêm do mapeamento sistemático do TCC1 e foram
implementados primeiro. As funcionalidades abaixo foram **adicionadas
depois** da implementação básica dos requisitos e **não derivam de
nenhum requisito do mapeamento**: surgiram da necessidade de demonstrar
e usar a ferramenta de forma realista. Cada uma está registrada em uma
ADR própria em [DECISIONS.md](./DECISIONS.md), e nenhuma entra na tabela
de rastreabilidade requisito → código do
[ARCHITECTURE.md](./ARCHITECTURE.md) (ver ADR-0018).

| Funcionalidade | O que faz | Relação com R1–R4 | ADR |
| --- | --- | --- | --- |
| **Menu inicial do jogo + editor de menu** | O jogo exportado abre num menu (Jogar / Sobre / Sair); "Aparência" → "Menu do jogo" edita título e texto "Sobre". | Nenhuma; adicional de demonstração da experiência de jogo. | ADR-0011, ADR-0013 |
| **Persistência de projetos (`.vnproj`)** | Arquivo único e autocontido (história + imagens importadas), gravado de forma atômica. | Nenhuma; o mapeamento não trata de salvar/abrir projetos. Respeita R3 por ser 100% local. | ADR-0014 |
| **Biblioteca de projetos + salvamento automático** | Primeira tela: lista os projetos pelo nome, com continuar, criar, duplicar, excluir e importar. O projeto aberto é salvo sozinho. | Nenhuma; é o que permite ao escritor voltar ao próprio trabalho. Respeita R3 por ser 100% local. | ADR-0023, ADR-0026 |
| **Imagem de fundo do menu** | O escritor envia a arte de fundo do menu do jogo. | Nenhuma; extensão do menu, que já é adicional. | ADR-0024 |
| **Partidas salvas no jogo** | "Salvar" abre cinco lotes numerados; "Continuar" e "Carregar jogo" no menu. | Nenhuma; o mapeamento não trata de saves. Respeita R3 por ser 100% local. | ADR-0025, ADR-0028 |
| **Galeria ampliada** | Mais 12 personagens (seis expressões cada) e 12 cenários embutidos, desenhados em código. | Nenhuma nova: é conteúdo de exemplo para o R1, que já é atendido pela seleção e pela importação de imagens. | ADR-0033 |
| **Revisão da história** | Aba "Revisar" que aponta pontas soltas (opção sem destino, cena inalcançável, trecho em círculo sem saída, fala em branco) e abre a cena de cada uma. Regras fixas, sem IA. | Nenhuma nova; apoia o R4 e respeita o R2, pois só aponta. | ADR-0034, ADR-0053 |
| **Teclado e leitor de tela** | Falas anunciadas no jogo, descrição de cena, grafo operável pelo teclado, janelas que fecham com Esc. | Nenhuma nova; acessibilidade do que já existia. | ADR-0035 |
| **Atalhos, tela ampliada e alto contraste** | Desfazer geral, atalhos em todas as abas e no jogo (F1 mostra a lista), foco que não se perde, tela ampliada até 200% e alto contraste do Windows. | Nenhuma nova; acessibilidade do que já existia. | ADR-0051 |
| **Roteiro em texto** | Escrever a história num .txt e importar como projeto editável, ou exportar o projeto em .txt. Guia em [LINGUAGEM.md](./LINGUAGEM.md). | Nenhuma nova; caminho opcional ao lado do R1, sem campo de código na interface. Respeita o R2: só organiza o que foi escrito. | ADR-0052 |
| **Interface de papelaria** | Editor e jogo com página pontilhada, fitas adesivas e marcadores de página, desenhados em CSS, em tons neutros. | Nenhuma nova; aparência do que já existia. | ADR-0036, ADR-0037 |
| **Música e efeitos sonoros** | Seis músicas e nove efeitos embutidos, ou arquivos do escritor; volume nas opções do jogo. | Nenhuma; o mapeamento não trata de som. Respeita R3: tudo local. | ADR-0046 |
| **Criar personagem** | Cabelo, rosto, roupa, cores e detalhes à escolha; a arte definitiva entra no lugar depois. | Nenhuma nova: conteúdo provisório para o R1. | ADR-0050 |
| **Movimento** | Texto aos poucos, transições de cena e resposta dos botões; respeita o pedido de menos movimento do sistema. | Nenhuma; aparência do que já existia. | ADR-0047 |

Importação de imagens do próprio escritor (ADR-0004), elenco de até três
personagens por cena (ADR-0015), expressões por fala (ADR-0016) e
geração do executável pela interface (ADR-0017) são tratadas como parte
do atendimento básico a R1 e R3, não como extras, e por isso constam na
tabela de rastreabilidade.

## Como rodar

Pré-requisitos: [Node.js](https://nodejs.org/) 20 ou superior (testado com
Node 24) e npm.

```bash
cd prototipo
npm install
npm run dev       # abre a ferramenta de autoria em modo de desenvolvimento
npm run dev:game  # abre o jogo (história de src/renderer/src/story/story.json)
```

Outros comandos:

```bash
npm run typecheck   # verificação de tipos TypeScript
npm test            # testes automáticos (Node 22.18 ou superior)
npm run build       # typecheck + build de produção da ferramenta de autoria
npm run build:game  # typecheck + build de produção do jogo exportado
```

Para refazer os desenhos embutidos depois de mudar `ferramentas/arte`
(ADR-0033; só precisa de Python 3.12 ou superior, sem instalar nada):

```bash
python ferramentas/arte/gerar.py
```

> Se o `npm install` avisar sobre *install scripts* bloqueados
> (`allow-scripts`), aprove-os com
> `npm approve-scripts electron esbuild electron-winstaller` e rode
> `npm rebuild electron esbuild`: o script de instalação do Electron é o
> que baixa o binário da aplicação.

## Exportar o jogo como executável (R3)

Pela própria ferramenta (ADR-0017), sem linha de comando:

1. Clique em **Exportar**, ao lado de "Jogar".
2. Escolha o **sistema operacional**: Windows (`.exe`), Linux
   (`AppImage`) ou macOS (`.dmg`).
3. Clique em **"Escolher pasta e gerar"** e indique onde salvar. O
   progresso do build aparece no próprio diálogo; ao final, **"Abrir
   pasta"** mostra o arquivo gerado.

O executável é autocontido: roda em outro computador **sem a engine
instalada**, contém a história e as imagens do projeto e **não inclui as
telas de edição**.

**Requisitos e limites:**

- Com o editor rodando do código-fonte, a geração usa a cadeia de build
  do projeto e exige as dependências instaladas (`npm install`).
- No editor já empacotado, a exportação cria uma pasta com o jogo para
  Windows, sem depender de nada instalado (ADR-0055). Essa pasta é uma cópia
  do programa que só abre a história: as telas de edição não aparecem, mas
  o código delas vai junto.
- Alvos cruzados dependem do ambiente: gerar `.exe` a partir do Linux
  exige **wine** instalado; gerar `.dmg` exige um computador **macOS**.
  Gerar para o sistema em que o editor está rodando sempre funciona.

Os mesmos artefatos também podem ser gerados por linha de comando:

```bash
npm run build:game:win     # Windows (.exe, instalador NSIS)
npm run build:game:linux   # Linux (AppImage)
```

Nesse caso os artefatos vão para `dist/`, e a história embutida é a de
`src/renderer/src/story/story.json` (ou a de `VN_STORY_PATH`, se
definida).

## Enviar a ferramenta para alguém testar (Windows)

```bash
npm run build:testes       # dist/Ramine-<versão>.zip
```

A pessoa extrai o `.zip` e abre o programa, sem instalar. As instruções vão
dentro, em `LEIA-ME.txt`. O executável não tem assinatura digital, e o
Windows avisa sobre isso na primeira vez (ADR-0055).

## Estrutura de pastas

```
prototipo/
├── README.md                  # este arquivo
├── ARCHITECTURE.md            # decisões técnicas e mapa requisitos → código
├── DECISIONS.md               # log de decisões (formato ADR)
├── LINGUAGEM.md               # guia para escrever a história num .txt (ADR-0052)
├── package.json
├── electron.vite.config.ts    # configuração de build (electron-vite)
├── electron-builder.yml       # configuração de empacotamento (R3)
├── electron-builder-testes.yml # a ferramenta sem instalador (ADR-0055)
├── testes/                    # testes automáticos (`npm test`)
├── ferramentas/
│   ├── empacotar-testes.mjs   # gera o .zip para testes (ADR-0055)
│   ├── LEIA-ME.txt            # instruções que vão dentro dele
│   └── arte/                  # desenha a galeria embutida (ADR-0033)
│       ├── icone.py           # ícone do aplicativo (ADR-0056; precisa do Pillow)
│       ├── gerar.py           # grava os SVGs em assets/
│       ├── personagens.py     # rosto, cabelos, roupas, expressões e elenco
│       └── cenarios.py        # os 12 cenários
└── src/
    ├── main/                  # processo principal do Electron (janela nativa, R3)
    ├── preload/               # ponte segura entre main e renderer
    └── renderer/              # a interface (React)
        └── src/
            ├── App.tsx            # raiz: editor ou jogo, conforme o modo de build (R3)
            ├── EditorApp.tsx      # ferramenta de autoria: estado da Story + navegação
            ├── GameApp.tsx        # raiz do jogo exportado (menu + player)
            ├── JogoEmbutido.tsx   # história embutida no build (ADR-0017)
            ├── JogoDoArquivo.tsx  # história num arquivo ao lado (ADR-0055)
            ├── cenas.ts           # criar, ligar e terminar cenas (ADR-0055)
            ├── types.ts           # modelo de dados (Story, Scene, DialogueEntry, CharacterDefinition)
            ├── revisao.ts         # pontas soltas da história, por regras fixas (ADR-0034)
            ├── escolhidos.ts      # personagens e fundos do projeto (ADR-0038)
            ├── ajuste.ts          # encaixe do sprite importado no quadro (ADR-0039)
            ├── expressoes.ts      # troca de expressão nas falas ao apagar (ADR-0042)
            ├── organizarGrafo.ts  # desenho automático do grafo (ADR-0045)
            ├── roteiro/           # lê e grava a história em texto (ADR-0052)
            ├── historico.ts       # desfazer e refazer do projeto (ADR-0051)
            ├── foco.ts            # foco do teclado (ADR-0051)
            ├── vestir.ts          # personagem montado por peças (ADR-0050)
            ├── palco.ts           # quem está no palco em cada fala (ADR-0049)
            ├── falas.ts           # dividir, mover e colar falas (ADR-0048)
            ├── soundCatalog.ts    # músicas e efeitos embutidos (ADR-0046)
            ├── trilha.ts          # regras da música entre cenas (ADR-0046)
            ├── caixaDialogo.ts    # formatos, cores e contraste da caixa (ADR-0043)
            ├── nomeSprite.ts      # nomes de personagem e expressão (ADR-0041, ADR-0042)
            ├── medirImagem.ts     # acha o desenho dentro da imagem importada
            ├── importarImagens.ts # lê imagens do computador como data URLs (R3)
            ├── useDialogo.ts      # foco e Esc nas janelas sobrepostas (ADR-0035)
            ├── characters.ts      # convenção nome_expressão, agrupamento e palco (R1)
            ├── assetCatalog.ts    # catálogo dos assets embutidos (ADR-0033)
            ├── story/story.json   # história embutida no jogo exportado
            ├── assets/            # CSS + imagens embutidas (SVG, geradas por ferramentas/arte)
            │   ├── backgrounds/   # fundos de cena
            │   └── characters/    # sprites de personagem
            ├── components/
            │   ├── SceneEditor.tsx     # modo editor de cena (R1)
            │   ├── BackgroundPanel.tsx # fundos do projeto + adicionar (R1, ADR-0038)
            │   ├── CharacterPanel.tsx  # personagens do projeto + lugares do palco (R1)
            │   ├── AssetGallery.tsx    # janela da galeria, aberta pelos dois painéis
            │   ├── SpriteAdjuster.tsx  # posicionar o personagem ao importar (ADR-0040)
            │   ├── ExpressionsDialog.tsx # expressões de um personagem (ADR-0042)
            │   ├── DialogueEditor.tsx  # falas (quem fala + expressão), escolha, próxima cena (R1/R4)
            │   ├── ScenePreview.tsx    # moldura do preview no editor (R1)
            │   ├── SceneStage.tsx      # palco compartilhado editor/jogo
            │   ├── BranchEditor.tsx    # grafo de ramificações (R4)
            │   ├── TelaDeErro.tsx      # aviso no lugar de uma tela em branco (ADR-0055)
            │   ├── CampoNome.tsx       # nome do personagem (ADR-0054)
            │   ├── DivisorPainel.tsx   # borda que muda a largura do painel (ADR-0054)
            │   ├── CampoTexto.tsx      # campo que quebra linha, com limite visível (R1)
            │   ├── DialogueBox.tsx     # a caixa de diálogo, no formato escolhido
            │   ├── DialogueBoxEditor.tsx # aba de formato e cores (ADR-0043)
            │   ├── MenuEditor.tsx      # editor do menu do jogo (adicional posterior, fora de R1-R4)
            │   ├── ProjectLibrary.tsx  # biblioteca de projetos (adicional posterior, fora de R1-R4)
            │   ├── ReviewPanel.tsx     # aba Revisar (ADR-0034)
            │   └── ExportDialog.tsx    # gerar executável: SO + destino + progresso (R3)
            └── player/
                ├── StoryPlayer.tsx     # modo de jogo (percorre a história)
                ├── SaveSlots.tsx       # os cinco lotes de save (extra, fora de R1-R4)
                └── GameMenu.tsx        # menu do jogo exportado (adicional posterior, fora de R1-R4)
```

Os pontos do código que materializam cada requisito estão comentados com o
número do requisito (ex.: `// R1: ...`, `// R4: ...`).
