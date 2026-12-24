# Arquitetura do Protótipo

Este documento registra as decisões técnicas do protótipo e conecta cada
requisito (R1–R4) às partes do código que o implementam. O histórico
cronológico das decisões, com contexto e alternativas consideradas, está
em [DECISIONS.md](./DECISIONS.md).

## Visão geral

O protótipo segue a arquitetura padrão de três processos do Electron:

```
┌─────────────────────────────────────────────────────┐
│ Processo principal (src/main)                       │
│ Cria a janela nativa da aplicação. Node.js.         │
└───────────────┬─────────────────────────────────────┘
                │ preload (src/preload): ponte segura,
                │ com contextIsolation habilitado
┌───────────────┴─────────────────────────────────────┐
│ Renderer (src/renderer)                             │
│ A interface: aplicação React + TypeScript           │
│ empacotada pelo Vite. Toda a lógica do editor e do  │
│ modo de jogo vive aqui.                             │
└─────────────────────────────────────────────────────┘
```

O mesmo código-fonte gera **dois artefatos** (ver ADR-0010):

- **Ferramenta de autoria** (`npm run build`): o editor completo, com
  modos navegáveis por abas — Cena (R1), Ramificações (R4), Aparência e
  Revisar, mais Jogar (preview executável da história) — e as
  ações de arquivo Abrir/Salvar/Exportar no cabeçalho.
- **Jogo exportado** (`npm run build:game` + electron-builder): abre
  direto na experiência de jogo (menu inicial → player), com a história
  de `src/renderer/src/story/story.json` embutida. Como o modo de build é
  constante, o bundler **elimina o código do editor** do artefato do jogo
  (verificado: o bundle do jogo não contém nenhuma referência às telas de
  edição).

A comunicação renderer ↔ processo principal cobre duas
responsabilidades, ambas pela ponte segura do preload (`contextBridge`,
com `contextIsolation`) — o renderer nunca acessa o disco nem executa
processos: ele pede, o processo principal executa.

- **Biblioteca de projetos** (ADR-0014, ADR-0023): `biblioteca:listar`,
  `ler`, `gravar`, `excluir`, `importar` e a preferência de último
  projeto — os projetos vivem em `userData/projetos` como arquivos
  `.vnproj` (JSON no formato `ProjectFile`: história + imagens
  importadas como data URLs, autocontido e 100% local), gravados de
  forma atômica.
- **Partidas salvas** (ADR-0025): `saves:listar`, `gravar`, `excluir` em
  `userData/saves/<id do projeto>` — único canal registrado **também** no
  build de jogo, já que o executável exportado precisa salvar.
- **Geração do executável do jogo** (ADR-0017): `jogo:exportar` —
  escolha da pasta de destino, gravação da história atual num arquivo
  temporário (apontado ao build pelo alias `@story` via `VN_STORY_PATH`,
  sem tocar o arquivo-fonte), build do renderer em modo `player` e
  empacotamento pelo electron-builder no alvo escolhido, com a saída
  transmitida em tempo real (`jogo:exportar-progresso`). No editor já
  empacotado, `src/main/exportarCopia.ts` copia a pasta do programa e grava
  a história em `resources/jogo.json`; quem abre com esse arquivo registra
  só `saves:*` e `jogo:ler`, e mostra só o jogo (ADR-0055).

Todo o restante do editor e do jogo é autocontido no renderer.

## Dependências e por que cada uma foi escolhida

| Dependência | Papel | Justificativa |
| --- | --- | --- |
| **Electron** | Runtime desktop | Empacota a interface web como aplicação desktop nativa e multiplataforma, executável localmente sem servidor nem internet (R3). Alinhado à decisão registrada no artigo do TCC (`../tcc1.tex`, seção de decisões de arquitetura do protótipo). |
| **React** | Biblioteca de interface | Interfaces ricas com manipulação direta de elementos gráficos (galerias clicáveis, preview reativo, grafo interativo) são o caso de uso central de R1 e R4; o modelo declarativo (estado → tela) faz preview, grafo e jogo derivarem do mesmo estado. |
| **TypeScript** | Linguagem | Tipagem estática documenta o modelo de dados (`Story`, `Scene`, `DialogueEntry`, `ChoiceOption`, `ProjectFile`) e previne erros de integração entre editor, grafo e player. |
| **@xyflow/react (React Flow)** | Editor de grafo | Implementa o editor de nós do R4: nós arrastáveis, conexão por gesto, arestas rotuladas, zoom/pan. MIT, sem chamadas de rede, integrada ao modelo declarativo do React (ADR-0007). |
| **electron-vite** | Build e dev server | Integra Electron + Vite com os três processos pré-configurados e HMR; o mecanismo de *modes* do Vite viabiliza o build duplo editor/jogo (ADR-0001, ADR-0010). |
| **electron-builder** | Empacotamento | Gera executáveis autocontidos (Windows/Linux/macOS) a partir do build de jogo — a materialização do "exportar como executável" de R3. |
| **@electron-toolkit/utils / preload** | Utilitários Electron | Auxiliares do template (atalhos de janela, ponte de preload segura). Mantidos por serem pequenos e padrão do ecossistema electron-vite. |

O estado usa React puro (`useState` no topo, fluxo unidirecional — ADR-0002)
e o estilo usa CSS puro (ADR-0005). A identidade visual — base branca com
acentos pastéis, pares superfície/tinta com contraste WCAG AA — vive como
tokens em `assets/base.css` e é aplicada em `assets/main.css` (ADR-0021);
não há webfont, porque a CSP e o R3 proíbem carregar qualquer coisa da
rede.

**Nenhuma dependência de IA generativa** (R2): não há SDKs de LLM,
chamadas de API externas ou qualquer mecanismo de geração de conteúdo —
verificado também após a adição do React Flow e do pipeline de build. A
CSP declarada em `src/renderer/index.html` bloqueia requisições a
qualquer origem externa, o que torna a propriedade verificável.

## Organização dos componentes

```
App (App.tsx) — escolhe a raiz pelo modo de build (ADR-0010)
│
├── EditorApp (ferramenta de autoria; dona do estado: Story + assets + modo)
│   ├── ProjectLibrary ─ primeira tela sem projeto aberto (ADR-0023);
│   │     ScriptImportDialog ao importar um .txt com pontos a conferir (ADR-0052)
│   ├── SceneEditor  ─ modo "Cena" (R1)
│   │   ├── BackgroundPanel ── AssetGallery (fundos do projeto; a galeria abre
│   │   │     numa janela, com importação — ADR-0038)
│   │   ├── CharacterPanel ─── AssetGallery, SpriteAdjuster, ExpressionsDialog (personagens do projeto, cada um com
│   │   │     os três lugares do palco — ADR-0015, ADR-0038;
│   │   │     galeria por PERSONAGEM, expressões agrupadas — ADR-0016)
│   │   ├── ScenePreview ── SceneStage (palco compartilhado)
│   │   └── DialogueEditor (sequência de falas + escolha + próxima cena — ADR-0012)
│   │         └── CampoTexto (quebra linha, limite visível — ADR-0022)
│   ├── BranchEditor ─ modo "Ramificações" (R4; React Flow)
│   ├── DialogueBoxEditor ─ "Aparência", caixa de diálogo (formato e cores; ADR-0043)
│   ├── MenuEditor   ─ "Aparência", menu do jogo (título + texto "Sobre"; preview do GameMenu)
│   ├── StoryPlayer  ─ modo "Jogar" (percorre a história)
│   ├── ReviewPanel  ─ aba "Revisar" (pontas soltas, ADR-0034)
│   └── ExportDialog ─ gerar executável: sistema operacional, destino, progresso (R3)
│
└── GameApp (jogo exportado; recebe o projeto de JogoEmbutido ou JogoDoArquivo)
    ├── GameMenu    (menu inicial, Continuar/Carregar — adicional, fora de R1–R4)
    └── StoryPlayer ── SceneStage
```

Princípios:

- **Elenco fixo, expressão por fala (ADR-0016):** quem está em cena e
  onde é propriedade da CENA; qual expressão cada um mostra é propriedade
  do MOMENTO da fala. `characters.ts` concentra a convenção de nomes
  (`identidade_expressao`), o agrupamento por personagem e o resolvedor
  `resolveStageCharacters(scene, entryIndex, definitions)` — usado
  igualmente pelo preview e pelo jogo.
- **Cena como sequência (ADR-0012):** a cena é um palco fixo (fundo +
  até três personagens posicionados, ADR-0015) com uma sequência ordenada de falas (`dialogue`); a
  ramificação é uma entrada de escolha nessa sequência (por convenção, a
  última) e a continuação linear entre cenas é o `nextSceneId`.
- **Fluxo de dados unidirecional (ADR-0002):** `EditorApp` guarda o
  objeto `Story` (`types.ts`) e o distribui; os modos emitem eventos de
  mudança. O grafo do `BranchEditor` é **derivação pura** da Story: nós
  vêm das cenas, arestas vêm das opções de escolha e do `nextSceneId`
  (ADR-0012, herdando o princípio da ADR-0008) — editor de cena, grafo e
  jogo nunca divergem porque leem a mesma fonte.
- **Palco único (ADR-0009):** `SceneStage` renderiza a cena tanto no
  preview do editor quanto no jogo — fidelidade WYSIWYG sem duplicação.
  A seta de avanço do modo de jogo vive dentro da caixa de diálogo do
  próprio palco, sob a prop `advanceHint` (ADR-0020).
- **Player desacoplado da edição (ADR-0009):** `StoryPlayer` recebe a
  `Story` pronta e apenas a percorre; é isso que permite empacotar o jogo
  sem o editor.

## Mapa requisitos → código

| Requisito | Onde está implementado |
| --- | --- |
| **R1 — Edição visual direta** | Modo "Cena": `src/renderer/src/components/SceneEditor.tsx` (layout), com seleção de fundo em `BackgroundPanel.tsx` (o que entra no projeto vem de `AssetGallery.tsx`, que também importa imagens do próprio escritor — ADR-0004, ADR-0038; lista em `escolhidos.ts`), elenco por lugar do palco em `CharacterPanel.tsx` (ADR-0015) com os sprites agrupados por personagem em `characters.ts` (convenção `identidade_expressao`, ADR-0016), posicionamento ao importar em `SpriteAdjuster.tsx` sobre `ajuste.ts` (ADR-0039, ADR-0040), expressão nova nomeada pela ferramenta em `nomeSprite.ts` (ADR-0041), e janela de expressões em `ExpressionsDialog.tsx` (ADR-0042), a sequência de falas em `DialogueEditor.tsx` (falante e expressão escolhidos em seletores; texto por formulário) e o resultado em tempo real em `ScenePreview.tsx`/`SceneStage.tsx` (a fala selecionada define o texto e a expressão exibidos). Não existe nenhum campo de código ou script na interface. |
| **R2 — Controle autoral** | Propriedade transversal, verificável por ausência: os únicos pontos de entrada de texto narrativo são `DialogueEditor.tsx` (falas, pergunta e opções de escolha; falante e expressão são seleção, não geração), o título da cena (`SceneEditor.tsx`) e o título/texto "Sobre" do jogo (`MenuEditor.tsx`) — todos digitação manual. Não há dependência nem chamada de IA no projeto (ver tabela de dependências); a CSP (`src/renderer/index.html`) bloqueia qualquer origem externa. |
| **R3 — Execução desktop** | `src/main/index.ts` cria a janela nativa (mesmo processo principal para editor e jogo). Exportação como executável **pela própria interface**: `components/ExportDialog.tsx` (escolha do sistema operacional e da pasta, progresso ao vivo) sobre o IPC `jogo:exportar` em `src/main/index.ts`, que roda o build dedicado do jogo (`App.tsx` + `GameApp.tsx` + história pelo alias `@story` em `electron.vite.config.ts`) e o electron-builder — ADR-0017. Verificado: o artefato roda noutra máquina sem a engine, carregando de `file://` dentro do próprio `app.asar`, e não contém as telas de edição (ADR-0010). O modo "Jogar" do editor e o jogo exportado usam o mesmo `player/StoryPlayer.tsx`. Importação de imagens 100% local como data URLs (`AssetGallery.tsx`). *Persistência de projetos não deriva de R3 — ver seção seguinte.* |
| **R4 — Edição visual de ramificações** | Modelo de dados em `types.ts` (`DialogueChoice` com `ChoiceOption[]`, `Scene.nextSceneId`, `Scene.graphPosition` — ADR-0012). Criação/edição da escolha e das opções (com destino escolhido ou criado na hora) em `DialogueEditor.tsx`. Modo "Ramificações": `BranchEditor.tsx` (grafo React Flow — cada `Scene` é um nó; aresta rotulada por opção de escolha, aresta tracejada para `nextSceneId`; conectar por arrasto, duplo clique abre a cena). No jogo, a escolha vira botões em `player/StoryPlayer.tsx`. |

## Funcionalidades adicionadas além dos requisitos básicos

A tabela acima cobre o que deriva dos requisitos do mapeamento
sistemático. As funcionalidades abaixo foram **adicionadas depois** da
implementação básica de R1–R4 e **não derivam de nenhum requisito**:
surgiram da necessidade de demonstrar e usar a ferramenta de forma
realista. Ficam deliberadamente fora da tabela de rastreabilidade para
não inflar a evidência de atendimento aos requisitos (ADR-0018).

| Funcionalidade | Onde está | Relação com R1–R4 | ADR |
| --- | --- | --- | --- |
| Menu inicial do jogo e editor de menu | `player/GameMenu.tsx`, `components/MenuEditor.tsx`, campos `title`/`about` em `types.ts` | Nenhuma; adicional de demonstração. | ADR-0011, ADR-0013 |
| Criar personagem por peças | `vestir.ts`, `CharacterCreator.tsx`, `assets/pecas.json` (de `ferramentas/arte/pecas.py`), `ImageAsset.ficha` | R1; desenhos prontos, sem geração (R2). | ADR-0050 |
| Nome do personagem | `Story.characterNames`, `renomear` em `nomeSprite.ts`, `CampoNome.tsx`, campo `Desenho:` do roteiro | R1; muda só o nome lido, nunca o id. | ADR-0054 |
| Largura do painel da cena | `DivisorPainel.tsx`, guardada neste computador | Nenhuma nova; conforto de uso. | ADR-0054 |
| Escrever sem tropeços | `cenas.ts`, `DialogueEditor.tsx`, `SceneEditor.tsx`, `BranchEditor.tsx`, `testes/cenas.test.ts` | R1 e R4; nada escrito se perde (R2). | ADR-0055 |
| Tela de erro | `components/TelaDeErro.tsx`, `isProjectFile` em `types.ts` | Nenhuma; nada é enviado (R3). | ADR-0055 |
| Entrada e saída de personagens | `palco.ts`, `Elenco.tsx`, `CharacterPanel.tsx`, `StoryPlayer.tsx`, `Scene.stageMoves` | R1; extensão do palco. | ADR-0049, ADR-0057 |
| Escrita corrida das falas | `falas.ts`, `DialogueEditor.tsx` | R1; só reorganiza o texto digitado (R2). | ADR-0048 |
| Música e efeitos | `soundCatalog.ts`, `trilha.ts`, `SoundPicker.tsx`, `player/som.ts`, `Scene.musicId`, `DialogueLine.soundId` | Adicional; arquivos locais (R3), escolha do escritor (R2). | ADR-0046 |
| Movimento e opções do jogo | `useTextoAosPoucos.ts`, `Opcoes.tsx`, `preferencias.ts`, fim do `main.css` | Adicional; aparência. | ADR-0047 |
| Organização automática do grafo | `organizarGrafo.ts`, `OptionEdge.tsx`, `BranchEditor.tsx`, `Story.graphDirection` | R4; só muda posições. | ADR-0045 |
| Aparência da caixa de diálogo | `DialogueBoxEditor.tsx`, `DialogueBox.tsx`, `caixaDialogo.ts`, `Story.dialogueBox` | R1 (edição visual); extensão do palco. | ADR-0043 |
| Imagem de fundo do menu | `MenuEditor.tsx` (envio), `GameMenu.tsx` (superfície de leitura), `Story.menuBackground` | Nenhuma; extensão do menu, que já é adicional. | ADR-0024 |
| Persistência de projetos (`.vnproj`) | Tipo `ProjectFile` em `types.ts`, gravação atômica no processo principal | Nenhuma; o mapeamento não trata de salvar/abrir. Respeita R3 por ser 100% local. | ADR-0014 |
| Biblioteca de projetos e salvamento automático | `components/ProjectLibrary.tsx`, IPC `biblioteca:*` em `src/main/index.ts`, ponte em `src/preload/index.ts` | Nenhuma; é o que permite ao escritor voltar ao próprio trabalho. Respeita R3 por ser 100% local. | ADR-0023, ADR-0026 |
| Partidas salvas no jogo | IPC `saves:*` em `src/main/index.ts` (registrado também no build de jogo), `player/SaveSlots.tsx` (os cinco lotes, tela compartilhada entre salvar e carregar), `StoryPlayer.tsx` (salvar), `GameMenu.tsx` (Continuar / Carregar jogo) | Nenhuma; o mapeamento não trata de saves. Respeita R3 por ser 100% local. | ADR-0025, ADR-0028 |
| Galeria ampliada (12 personagens e 12 cenários) | `assetCatalog.ts` (catálogo), `assets/characters` e `assets/backgrounds` (SVGs), `ferramentas/arte` (código que os desenha; não entra no aplicativo) | Nenhuma nova; conteúdo de exemplo para o R1. | ADR-0033 |
| Revisão da história | `revisao.ts` (regras, função pura), `components/ReviewPanel.tsx` (aba), `testes/revisao.test.ts` | Nenhuma nova; apoia o R4 e respeita o R2 (só aponta, sem IA). | ADR-0034, ADR-0053 |
| Teclado e leitor de tela | `SceneStage.tsx` e `StoryPlayer.tsx` (anúncios), `BranchEditor.tsx` (grafo), `useDialogo.ts` (janelas), `Scene.description` | Nenhuma nova; acessibilidade do que já existia. | ADR-0035 |
| Atalhos, tela ampliada e alto contraste | `historico.ts`, `foco.ts`, `ShortcutsDialog.tsx`, `EditorApp.tsx` e `StoryPlayer.tsx` (teclas), `criarMenu` em `src/main/index.ts` (zoom), `main.css` | Nenhuma nova; acessibilidade do que já existia. | ADR-0051 |
| Roteiro em texto | `roteiro/comum.ts` (o que é cada linha), `roteiro/ler.ts`, `roteiro/escrever.ts`, `src/main/roteiro.ts` (arquivos no disco), `ScriptImportDialog.tsx` (avisos), `ExportDialog.tsx`, `testes/roteiro.test.ts` | Nenhuma nova; opcional ao lado do R1. | ADR-0052 |
| Interface de papelaria | `assets/base.css` (variáveis), `assets/main.css` (regras) | Nenhuma nova; aparência do que já existia. | ADR-0036, ADR-0037 |

Importação de imagens do escritor (ADR-0004), múltiplos personagens por
cena (ADR-0015), expressões por fala (ADR-0016) e geração do executável
pela interface (ADR-0017) são parte do atendimento básico a R1 e R3 e
constam na tabela de rastreabilidade.

## Limites conhecidos desta etapa

- O uso com leitor de tela (ADR-0035) foi conferido pelo que o aplicativo
  expõe, não com um leitor de verdade nem com pessoas.
- No editor empacotado, o jogo sai só para Windows, como uma pasta que
  leva também o código (inacessível) das telas de edição (ADR-0055). Para
  os outros sistemas, ou um instalador só com o jogo, é preciso o editor
  rodando do código-fonte com as dependências instaladas (ADR-0017).
- O executável não tem assinatura digital, e o Windows avisa sobre isso.
- Alvos cruzados dependem do ambiente: gerar `.exe` a partir de Linux
  exige wine; `.dmg` exige macOS. Gerar para o sistema em que o editor
  roda sempre funciona. O pipeline foi validado ponta a ponta pela
  interface, com o executável Linux (AppImage) rodando fora do projeto.
- A revisão (ADR-0034) aponta fluxos quebrados, cenas órfãs e círculos sem
  saída (ADR-0053), mas não impede jogar nem exportar; no jogo, um destino
  inexistente encerra a história.
- Cada personagem tem uma entrada e uma saída por cena (ADR-0049). Mudar
  de lugar no meio da cena está fora de escopo (ADR-0016): a forma de
  expressar isso é encadear outra cena com `nextSceneId`.
