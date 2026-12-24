# Log de Decisões (ADR)

Registro cronológico das decisões de implementação não triviais do
protótipo, no formato de *Architecture Decision Records* curtos. Cada
entrada: data, decisão, contexto e justificativa. Novas decisões são
adicionadas ao final.

---

## ADR-0001 — Scaffolding com electron-vite (2026-09-03)

**Decisão:** usar o electron-vite (template `react-ts`, via
`npm create @quick-start/electron`) como base do projeto, em vez de
Electron Forge ou configuração manual.

**Contexto:** a stack Electron + React + TypeScript já estava definida no
artigo do TCC; faltava escolher a ferramenta de build/estrutura.

**Justificativa:** o electron-vite gera a estrutura canônica de três
processos do Electron (main / preload / renderer) já integrada com React,
TypeScript e HMR, e traz o electron-builder configurado — o que sustenta
R3 (empacotar como executável) sem trabalho adicional. O Electron Forge é
a ferramenta oficial, mas seu template `vite-typescript` não inclui React,
exigindo configuração manual extra sem benefício para um protótipo
exploratório.

---

## ADR-0002 — Estado com React puro, sem biblioteca de estado (2026-09-03)

**Decisão:** o estado do editor vive em `useState` no componente
`SceneEditor`, que centraliza o objeto `Scene` e o distribui aos filhos
via props. Nenhuma biblioteca de estado (Redux, Zustand etc.).

**Contexto:** a etapa 1 tem uma única tela e um único objeto de estado
pequeno (fundo, personagem, posição, nome, texto).

**Justificativa:** uma biblioteca de estado adicionaria conceitos e
dependências sem resolver nenhum problema existente nesta escala — o
fluxo unidirecional do React (estado desce, eventos sobem) já garante a
sincronia entre painéis e preview, que é o comportamento central de R1.
**Decisão revisável:** quando o editor de ramificações (R4) introduzir
várias cenas e estado compartilhado entre telas, reavaliar (candidata:
Zustand, pela simplicidade).

---

## ADR-0003 — Modelo de dados `Scene` como unidade independente (2026-09-03)

**Decisão:** definir a cena como um objeto `Scene` plano
(`types.ts`): fundo, personagem, posição, nome de quem fala e texto —
referenciando assets por id, não por caminho de arquivo.

**Contexto:** o escritor nunca vê esse modelo como texto (R1); ele é
manipulado apenas pela interface. Mas o formato precisa já nascer
preparado para o R4.

**Justificativa:** uma cena autocontida e serializável é exatamente o que
um nó do futuro editor de grafo (R4) vai referenciar, e o que a futura
persistência vai salvar. Referenciar assets por id permite trocar a
origem da imagem (embutida, importada, futuramente arquivo do projeto)
sem mudar o modelo.

---

## ADR-0004 — Galeria genérica reutilizada + importação local de imagens (2026-09-03)

> **Nota (2026-09-03):** o mecanismo de importação foi atualizado pela
> ADR-0014 — de `URL.createObjectURL` (blob em memória, não persistível)
> para data URLs, o que tornou as imagens importadas salváveis no projeto
> e exportáveis no jogo. A galeria genérica e o princípio "100% local"
> permanecem.

**Decisão:** extrair a galeria de seleção de imagens para um componente
genérico (`AssetGallery`), usado tanto para fundos quanto para sprites, e
oferecer nele a importação de imagens do computador via
`<input type="file">` + `URL.createObjectURL`.

**Contexto:** os dois painéis de R1 têm interação idêntica (escolher
imagem por clique); o protótipo traz placeholders SVG, mas a proposta da
engine é o escritor usar a própria arte.

**Justificativa:** a reutilização evita duplicar a lógica de
seleção/importação e garante interação consistente entre os painéis. A
importação via `URL.createObjectURL` mantém o arquivo inteiramente na
máquina do escritor (sem upload — coerente com R3) e não exige IPC nem
acesso a disco nesta etapa. Limite aceito: imagens importadas vivem só em
memória até existir persistência.

---

## ADR-0005 — Estilo com CSS puro (2026-09-03)

**Decisão:** estilizar com CSS puro em arquivos globais
(`assets/base.css` + `assets/main.css`), sem framework de UI nem
CSS-in-JS.

**Contexto:** a interface desta etapa é um layout único de editor com
identidade visual própria (tema escuro, palco 16:9, caixa de diálogo de
visual novel).

**Justificativa:** um framework de componentes (MUI, Chakra) imporia
estética e abstrações para uma tela que é, na essência, layout
customizado; CSS-in-JS adicionaria dependência sem ganho nesta escala. O
CSP restritivo do Electron também favorece estilos locais simples. Os
nomes de classe seguem os nomes dos componentes para manter
rastreabilidade.

---

## ADR-0006 — CSP restritiva com exceção para `blob:` em imagens (2026-09-03)

**Decisão:** manter a Content Security Policy do template (nenhuma origem
externa permitida) adicionando apenas `blob:` a `img-src`.

**Contexto:** a importação local de imagens (ADR-0004) produz URLs
`blob:`, que a CSP original bloqueava.

**Justificativa:** a CSP restritiva torna R3 (nada é carregado da
internet) uma propriedade verificável da aplicação, não só uma intenção;
`blob:` refere-se a dados já em memória local, não a rede, então a
exceção não enfraquece essa garantia.
---

## ADR-0007 — React Flow (@xyflow/react) para o editor de ramificações (2026-09-03)

**Decisão:** usar a biblioteca React Flow (pacote `@xyflow/react`) para o
grafo de nós do editor de ramificações (R4).

**Contexto:** R4 exige que o escritor crie e visualize o fluxo da
história graficamente: nós arrastáveis, conexões criadas por gesto de
arrastar, arestas rotuladas. Implementar isso à mão (SVG + cálculo de
curvas + drag + viewport com zoom/pan) é um projeto em si.

**Justificativa:** React Flow é a biblioteca de editores de grafo mais
consolidada do ecossistema React (MIT, sem chamadas de rede — coerente
com R2/R3), oferece exatamente o modelo conceitual do R4 (nós, arestas
rotuladas, handles de conexão) e permite manter o grafo como derivação
pura do estado (compatível com o ADR-0002). Alternativas consideradas:
implementação própria em SVG (custo alto sem ganho acadêmico) e
bibliotecas de diagramação genéricas como mxGraph/JointJS (mais pesadas
e menos integradas ao React).

---

## ADR-0008 — Choice como aresta + posição do nó dentro da Scene (2026-09-03)

> **Status: superada pela ADR-0012** (2026-09-03). O modelo de
> `Scene.choices` como array separado de arestas foi substituído pela
> sequência de diálogo com escolha embutida. Os princípios de "grafo como
> projeção pura do mesmo dado" e de `graphPosition` na cena permanecem
> válidos e foram herdados pela ADR-0012.

**Decisão:** modelar a escolha (`Choice { id, text, targetSceneId }`)
como dado da cena de origem — `Scene.choices` são as arestas de saída do
nó — e guardar a posição do nó no grafo (`Scene.graphPosition`) na
própria cena.

**Contexto:** o grafo precisa ser 100% derivável do objeto `Story`
(cenas + escolhas), sem estrutura paralela de "diagrama" para
sincronizar.

**Justificativa:** com escolhas dentro da cena, uma única fonte de
verdade alimenta o editor de cena (painel "Escolhas desta cena"), o
grafo (arestas) e o modo de jogo (botões) — impossível divergirem.
`graphPosition` é metadado de editor, não de narrativa, mas mantê-lo na
cena evita um segundo dicionário a persistir e sincronizar; o modo de
jogo simplesmente o ignora. Trade-off registrado conscientemente.

---

## ADR-0009 — Palco compartilhado (SceneStage) e player desacoplado (2026-09-03)

**Decisão:** extrair a renderização da cena para um componente puro
(`SceneStage`), usado tanto pelo preview do editor (`ScenePreview`)
quanto pelo modo de jogo (`StoryPlayer`); o `StoryPlayer` recebe a
`Story` pronta e não conhece nada da edição.

**Contexto:** o modo de jogo precisava nascer como base da exportação:
o executável distribuído não deve conter telas de edição.

**Justificativa:** o palco único garante fidelidade WYSIWYG (o que o
escritor vê no preview é exatamente o que o jogador vê) sem duplicação.
O player somente leitura, que apenas percorre o grafo (avanço por clique,
escolhas viram botões), é o mesmo componente no editor (aba "Jogar") e no
jogo exportado — testado onde é editado, distribuído sem o editor.

---

## ADR-0010 — Exportação por build dedicado (`--mode player`) com história embutida (2026-09-03)

**Decisão:** o executável do jogo é gerado por um build separado
(`electron-vite build --mode player`), no qual `App.tsx` monta o
`GameApp` (player + menu) em vez do editor, lendo a história de
`src/renderer/src/story/story.json`, embutida em tempo de build. Comandos:
`npm run build:game:win` (Windows) e `npm run build:game:linux` (Linux);
artefatos em `dist/`.

**Contexto:** R3 prevê exportar o jogo como executável independente, sem
expor as telas de edição. Sem persistência ainda (etapa futura), a ponte
entre editor e build é manual: o botão "Exportar história (.json)" no
editor de ramificações baixa o `story.json`, que o desenvolvedor coloca
em `src/renderer/src/story/` antes de rodar o build.

**Justificativa:** como `import.meta.env.MODE` é constante de build, o
bundler elimina o código do editor por *dead code elimination* — foi
verificado que o bundle do jogo não contém nenhuma referência às telas
de edição (React Flow incluso), tornando "não expõe o editor" uma
propriedade do artefato, não uma tela escondida. Limitações aceitas e
documentadas: (1) imagens importadas pelo escritor vivem em memória
(blob) e não entram na exportação — apenas assets embutidos, até existir
persistência; (2) gerar o `.exe` Windows a partir do Linux exige wine
(não instalado na máquina de desenvolvimento) — o mesmo comando funciona
nativamente numa máquina Windows; o pipeline foi validado ponta a ponta
com o executável Linux (AppImage).

---

## ADR-0011 — Menu inicial do jogo como adicional fora de R1–R4 (2026-09-03)

**Decisão:** o jogo exportado abre num menu simples (título, "Novo
Jogo", "Sair") antes do modo de jogo, implementado em
`player/GameMenu.tsx`.

**Contexto:** demonstração da experiência de jogo exportado; nenhum
requisito do mapeamento sistemático pede menu.

**Justificativa:** melhora a demonstração sem custo relevante. Para não
comprometer a rastreabilidade requisito → código, o menu é explicitamente
marcado como adicional de demonstração e NÃO aparece na tabela de
rastreabilidade do ARCHITECTURE.md.

---

## ADR-0012 — Cena como sequência de falas; escolha como entrada da sequência (2026-09-03)

**Substitui a ADR-0008.**

**Decisão:** redesenhar o modelo de dados da cena. `Scene` deixa de ter
uma única fala (`speakerName`/`dialogueText`) e um array separado de
escolhas (`choices: Choice[]`), e passa a ter:

- `dialogue: DialogueEntry[]` — sequência ordenada percorrida com
  "avançar", sobre um palco fixo (fundo + personagem valem para a cena
  inteira). Uma entrada é `line` (speaker + text) ou `choice` (pergunta +
  `options`, cada opção com texto e cena de destino);
- `nextSceneId` — continuação linear automática quando a sequência
  termina sem escolha (ausente = fim da história).

Por convenção guiada pela UI (sem trava rígida), a entrada `choice` é a
última da sequência: depois dela o caminho já se decidiu.

**Contexto:** o modelo anterior (1 fala por cena) não reflete como uma
visual novel real funciona — uma cena tem dezenas de falas sob o mesmo
cenário. Com 1 fala por cena, o escritor seria forçado a criar uma "cena"
por linha de diálogo, explodindo o grafo em um nó por fala e destruindo a
utilidade do editor de ramificações (R4): o grafo mostraria estrutura de
texto, não estrutura de história.

**Justificativa da sequência:** a cena passa a corresponder à unidade
narrativa real (um lugar, um momento, uma conversa), e o nó do grafo
volta a ser significativo — ramos aparecem onde a história de fato
ramifica. A troca de fundo/personagem no meio de uma conversa continua
possível: é uma nova cena ligada por `nextSceneId` (continuação
automática, invisível para o jogador).

**Justificativa da escolha embutida na sequência:** no modelo antigo, a
escolha era um dado paralelo à fala, sem posição no tempo do diálogo —
não dava para dizer "a pergunta aparece DEPOIS destas falas". Como
entrada da sequência, a escolha ganha lugar na linha do tempo da conversa
(a pergunta/gancho é a própria entrada), e o par pergunta → opções fica
autocontido. O princípio da ADR-0008 é herdado: o grafo continua sendo
projeção pura do mesmo dado (arestas = opções da escolha + `nextSceneId`),
sem estrutura própria de diagrama.

**Migração:** sem compatibilidade com o formato antigo (protótipo, sem
dados de usuários); o exemplo "Depois da Aula" foi recriado no novo
modelo, com sequências de 1–4 falas por cena.

---

## ADR-0013 — Editor de menu: estrutura fixa, conteúdo do escritor (2026-09-03)

**Complementa a ADR-0011.**

**Decisão:** nova aba "Menu do jogo" no editor. A estrutura do menu
permanece fixa (Jogar, Sobre, Sair), mas o conteúdo é editável: o título
do jogo e o texto da tela "Sobre" (autoria, créditos) são campos da
`Story` (`title`, `about`), editados em `MenuEditor.tsx` com preview ao
vivo do próprio componente `GameMenu` e exibidos no jogo exportado.

**Contexto:** o menu era estático (ADR-0011); o escritor não tinha onde
declarar autoria no jogo distribuído.

**Justificativa:** coerência com R2 — até o conteúdo institucional do
jogo é texto do escritor, não texto gerado ou fixo da ferramenta. O menu
em si continua adicional de demonstração, fora da tabela de
rastreabilidade R1–R4; o preview reutiliza o componente real do jogo
(mesmo princípio WYSIWYG da ADR-0009).

---

## ADR-0014 — Persistência via IPC + arquivo de projeto autocontido (2026-09-03)

> **Nota (2026-10-04):** os diálogos nativos de "Abrir"/"Salvar" descritos
> aqui foram substituídos pela biblioteca de projetos e pelo salvamento
> automático (ADR-0023, ADR-0026). O formato `ProjectFile` e a regra "o
> renderer pede, o processo principal grava" seguem valendo.

> **Nota (2026-09-15):** funcionalidade **adicionada depois** da
> implementação básica de R1–R4; não deriva de requisito do mapeamento.
> Ver ADR-0018.

**Decisão:** salvar/abrir projetos em disco com um arquivo único
(`.vnproj`, JSON) no formato `ProjectFile { version, story,
importedBackgrounds, importedCharacters }`. O renderer nunca toca o
disco: os botões Abrir/Salvar do cabeçalho invocam, via preload
(`contextBridge`), os canais IPC `projeto:salvar` / `projeto:abrir`,
resolvidos no processo principal com os diálogos nativos de arquivo. As
imagens importadas passaram a ser lidas como **data URLs** (antes: blob
em memória, ADR-0004), viajando dentro do próprio arquivo de projeto. O
mesmo formato é usado pelo `story.json` embutido no jogo exportado — com
isso, imagens importadas agora também entram no executável, eliminando a
limitação registrada na ADR-0010.

**Contexto:** até aqui a história vivia só em memória; fechar a
ferramenta perdia o trabalho, e a ponte para a exportação dependia de um
download manual sem as imagens do escritor.

**Justificativa:** (1) IPC com `contextIsolation` é o padrão de segurança
do Electron — o renderer pede, o main executa; é também o primeiro uso
real do preload, reservado desde a etapa 1. (2) Arquivo único
autocontido (história + imagens em data URL) mantém o modelo mental de
"um projeto = um arquivo", simples para o público-alvo não-programador, e
continua 100% local (R3). (3) Unificar o formato do projeto salvo e do
projeto embutido no jogo elimina uma conversão e uma classe de
inconsistências. Trade-off aceito: data URLs em JSON crescem ~33% sobre o
binário e ficam inteiras na memória — adequado ao protótipo; uma versão
de produção reavaliaria (ex.: pasta de projeto com assets separados).

---

## ADR-0015 — Múltiplos personagens por cena via lugares fixos do palco (2026-09-03)

**Decisão:** a cena passa de um personagem único (`characterId` +
`characterPosition`) para três **lugares fixos** do palco —
`characters: { esquerda, centro, direita }`, cada um com um sprite ou
vazio. No painel de personagens, o escritor seleciona o lugar e clica no
sprite; um indicador mostra os lugares ocupados. `SceneStage` renderiza
até três sprites (mesma renderização no preview e no jogo, ADR-0009).

**Contexto:** cenas de visual novel comumente têm mais de um personagem
em quadro (diálogo entre dois personagens é o caso típico do gênero).

**Justificativa:** o modelo de lugares (slots) foi escolhido no lugar de
uma lista livre de personagens com coordenadas por três razões: (1) cobre
o layout canônico do gênero (esquerda/centro/direita) sem introduzir
posicionamento por coordenadas, que violaria o espírito de R1 (edição por
seleção, não por números); (2) impossibilita estados inválidos — dois
sprites no mesmo lugar não existem por construção (`Record` por posição);
(3) mantém a UI em um clique: escolher lugar, escolher personagem. O
falante da fala (campo `speaker`) continua independente dos sprites em
cena — narrador e vozes fora de quadro seguem possíveis.

---

## ADR-0016 — Personagem fixo por cena, expressão por fala; sprites agrupados por convenção de nome (2026-09-03)

**Decisão:** três mudanças ligadas entre si.

1. **Convenção de nomenclatura.** O nome do arquivo de sprite (sem
   extensão) é lido como `identidade_expressao` (`maria_triste.png` =
   personagem "maria", expressão "triste"). Sem "_", o nome inteiro é a
   identidade e a expressão é "padrão". Importar vários arquivos agrupa
   automaticamente as expressões sob o mesmo personagem. Os sprites
   embutidos seguem a mesma convenção — o mesmo código agrupa os dois
   casos, sem exceção interna.
2. **Elenco fixo por cena.** `Scene.characters` (os três lugares do
   palco) guarda IDENTIDADES de personagem, definidas no painel lateral e
   válidas para a cena inteira.
3. **Expressão por fala.** `DialogueLine.speaker` deixa de ser texto
   livre e vira `speakerId` (um personagem do elenco DESTA cena) +
   `expression` (uma das variantes carregadas para ele). No editor, o
   seletor de expressão aparece ao lado do de quem fala, populado pelo
   agrupamento; personagens com uma única imagem não exibem o seletor.

**Contexto:** o modelo anterior tinha um sprite fixo por lugar e o nome
do falante como texto livre — não havia como um personagem mudar de
expressão ao longo da conversa, que é o recurso expressivo mais básico do
gênero.

**Justificativa da separação "quem está em cena" × "como está agora":**
são duas perguntas de natureza diferente. Presença e posição são
propriedades da CENA (cenário montado); expressão é propriedade do
MOMENTO da fala. Amarrar cada uma ao seu nível certo elimina, por design,
a pergunta "esse personagem ainda está em cena nesta fala?" — a resposta
é sempre sim, porque o elenco não muda dentro da cena. Isso dispensa
qualquer estado extra de entrada/saída de personagem, qualquer linha do
tempo de presença e qualquer validação de consistência: a estrutura de
dados torna o estado inválido inexpressável. Entrada, saída e
reposicionamento no meio da cena ficam deliberadamente fora de escopo; a
forma de expressá-los no modelo atual é encadear outra cena com
`nextSceneId` (continuação automática, invisível para o jogador).

**Justificativa do speaker estruturado:** com texto livre, "Aiko" e
"aiko " eram falantes diferentes, e nada ligava a fala ao sprite em cena.
Como referência ao elenco, o nome exibido vem do personagem (consistente
em toda a história), a ferramenta sabe qual sprite trocar, e o escritor
escolhe numa lista curta em vez de redigitar. Narração continua possível
com `speakerId` vazio — sem etiqueta de nome, convenção do gênero.

**Justificativa da convenção de nome sobre um cadastro de personagens:**
um formulário de "cadastrar personagem → anexar expressões" seria mais
explícito, mas acrescentaria uma etapa burocrática antes de escrever. A
convenção aproveita algo que o escritor já faz naturalmente (nomear
arquivos) e mantém a promessa do R1: a ferramenta se configura pelo que
foi importado, não por formulários. Custo aceito e documentado: nomes
fora da convenção viram personagens de expressão única.

**Migração:** sem retrocompatibilidade (protótipo). A história de exemplo
foi reescrita com `speakerId`/`expression`, e os sprites embutidos
renomeados para a convenção (`aiko_neutra`, `aiko_feliz`, `aiko_triste`,
`bruno_neutro`, `sakura_neutra`) — a Aiko com três expressões demonstra o
recurso sem o escritor precisar importar nada. O formato de projeto foi
para `version: 2`.

---

## ADR-0017 — Geração do executável disparada pela própria ferramenta (2026-09-03)

**Estende a ADR-0010.**

**Decisão:** a exportação do jogo deixa de ser um procedimento manual de
linha de comando e passa a ser uma ação da interface: o botão
**"⤓ Gerar executável"**, ao lado de "Jogar", abre um diálogo onde o
escritor escolhe o **sistema operacional** (Windows `.exe`, Linux
`AppImage`, macOS `.dmg`) e a pasta de destino. O processo principal
grava o projeto atual num arquivo temporário, roda o build do renderer em
modo `player` e o electron-builder para o alvo escolhido, transmitindo a
saída em tempo real para o diálogo. O artefato final roda numa máquina
sem a engine instalada.

Para não tocar o arquivo-fonte do repositório, a história embutida passou
a ser resolvida pelo alias `@story` (`electron.vite.config.ts`), que
aponta para `VN_STORY_PATH` quando definido — a exportação define essa
variável para o temporário do projeto atual.

**Contexto:** até aqui o executável exigia exportar um `.json`,
substituir um arquivo dentro de `src/` e rodar dois comandos npm. Para o
público-alvo do trabalho — escritores não-programadores — isso reintroduz
exatamente a barreira que R1/R3 existem para remover: a última etapa do
fluxo ("entregar o jogo para alguém jogar") dependia de terminal.

**Justificativa:** distribuir a história é parte do trabalho autoral, não
uma tarefa de build. Colocar a ação ao lado de "Jogar" trata testar e
distribuir como a mesma família de gesto. A escolha explícita de sistema
operacional é necessária porque o artefato é específico de plataforma, e
apresentá-la como três opções nomeadas ("Windows / instalador .exe")
mantém a decisão no vocabulário do escritor, não no do empacotador.
Manter a orquestração no processo principal preserva o modelo de
segurança já adotado (ADR-0014): o renderer não executa processos nem
toca o disco — ele pede, o main executa.

**Limitações assumidas e comunicadas na interface:**
1. A geração roda a cadeia de build do próprio projeto, então só funciona
   com o editor executando a partir do código-fonte, com as dependências
   instaladas. Um editor já empacotado não consegue gerar jogos — o
   diálogo detecta e explica isso em vez de falhar no meio. A solução de
   produção (fora do escopo do protótipo) seria distribuir runtimes
   pré-compilados por plataforma junto do editor, como fazem engines
   consolidadas, copiando-os e injetando a história — sem invocar
   ferramentas de build.
2. Alvos cruzados dependem do ambiente: gerar `.exe` a partir de Linux
   exige wine; `.dmg` exige macOS. Quando o empacotador falha por esse
   motivo, a mensagem de erro diz o porquê em vez de mostrar o log cru.

---

## ADR-0018 — Registro explícito das funcionalidades além dos requisitos básicos (2026-09-15)

**Decisão:** separar, na documentação, o que deriva de R1–R4 do que foi
**adicionado depois** por necessidade de demonstração ou de uso realista
da ferramenta. As funcionalidades adicionadas ganham uma seção própria
no README e no ARCHITECTURE.md ("Funcionalidades adicionadas além dos
requisitos básicos"), com a relação de cada uma com os requisitos, e as
ADRs correspondentes recebem uma nota de cabeçalho. A tabela de
rastreabilidade requisito → código lista só o que atende aos requisitos.

Classificação adotada (alinhada ao artigo do TCC, seção
"Desenvolvimento", parágrafo "Funcionalidades além dos requisitos"):

| Funcionalidade | Classificação | ADR |
| --- | --- | --- |
| Menu inicial do jogo + editor de menu | Adicional, sem relação com R1–R4 | ADR-0011, ADR-0013 |
| Persistência de projetos (`.vnproj`) | Adicional, sem relação com R1–R4 (respeita R3 por ser local) | ADR-0014 |
| Exportar .json | Apoio: ponte manual anterior à ADR-0017, conservada | ADR-0010 |
| Importação de imagens do escritor | Parte do básico de R1 | ADR-0004 |
| Múltiplos personagens por cena | Parte do básico de R1 | ADR-0015 |
| Expressões por fala | Parte do básico de R1 | ADR-0016 |
| Geração do executável pela interface | Parte do básico de R3 | ADR-0017 |

**Contexto:** o protótipo cresceu além do escopo de R1–R4 durante o
desenvolvimento (ADR-0011 em diante). Até aqui só o menu do jogo
(ADR-0011) estava marcado como adicional; a persistência (ADR-0014) era
descrita junto de R3 sem ressalva.

**Justificativa:** a rastreabilidade requisito → código é o argumento
central de que o protótipo materializa os requisitos derivados do
mapeamento sistemático. Misturar nessa evidência funcionalidades que não
vieram do mapeamento enfraquece o argumento e dificulta, na avaliação do
TCC2, distinguir o que os participantes usam por causa dos requisitos e
o que usam por causa das adições.

**Critério usado:** uma funcionalidade conta como atendimento ao
requisito quando é a forma pela qual o escritor exerce, na interface, o
que a frase do requisito descreve. Usar a própria arte, compor o elenco
da cena com expressões e gerar o executável sem terminal são o modo
concreto de "escolher o background, escolher o personagem e definir os
diálogos" (R1) e de "exportar como executável" (R3) para um
não-programador. Uma funcionalidade é "adicional" quando nenhum
requisito a menciona (menu, salvar/abrir).

---

## ADR-0019 — Efeitos colaterais vivem no componente, não no módulo (2026-09-07)

*Registrada retroativamente, junto da ADR-0020.*

**Decisão:** o título da janela do jogo passa a ser definido num
`useEffect` dentro de `GameApp`, nunca no escopo do módulo.

**Contexto:** `App.tsx` importa `GameApp` estaticamente para escolher a
raiz conforme o modo de build (ADR-0010). Com `document.title =
story.title` no topo do módulo, o efeito rodava **também no editor** — o
módulo é avaliado mesmo quando o componente não é renderizado — e a
janela da ferramenta de autoria aparecia com o nome da história de
exemplo ("Depois da Aula") em vez do seu próprio.

**Justificativa:** num build duplo, qualquer efeito colateral em escopo
de módulo vaza para o outro artefato. Amarrar o efeito ao ciclo de vida
do componente faz o título depender do que está em tela, que é a
intenção. **Consequência verificada:** sem o efeito de módulo, o bundler
passou a descartar o `GameApp` inteiro do build do editor — a história de
exemplo deixou de ser embutida na ferramenta de autoria (busca no bundle:
de 1 para 0 ocorrências de "Depois da Aula"), o que também reduz o
artefato. Regra que fica: no build duplo, efeito colateral mora em
componente.

---

## ADR-0020 — Indicador de avanço: seta piscante na caixa de diálogo (2026-10-03)

**Decisão:** o indicador de "há mais adiante" é uma seta piscante no
canto inferior direito da **própria caixa de diálogo**, renderizada pelo
`SceneStage` sob a prop `advanceHint`. Substitui a pílula "clique para
continuar", que flutuava solta sobre o palco.

**Contexto:** no tema escuro o indicador era texto branco com sombra; ao
migrar para a base clara (ADR-0021) ele virou uma pílula clara, que
resolvia o contraste mas competia com a arte e ficava deslocada do texto
que qualifica. A convenção do gênero é um marcador no canto da caixa.

**Justificativa:** dentro da caixa, o indicador herda o fundo claro que a
caixa já garante sobre qualquer arte — o problema de contraste
**desaparece por construção**, em vez de ser resolvido com mais uma
superfície própria. Ancorá-lo na caixa também o coloca junto da fala a
que se refere, e não num canto arbitrário da tela.

**Detalhes de acessibilidade:** a seta é `aria-hidden` — é decorativa, já
que o avanço é por clique em qualquer lugar do palco e não depende de
enxergá-la; e `prefers-reduced-motion: reduce` desliga a animação
mantendo a seta visível, em vez de simplesmente removê-la.

**Escopo:** aparece no modo de jogo (e no jogo exportado), não no preview
do editor — é uma affordance de reprodução, não conteúdo da cena.

---

## ADR-0021 — Identidade visual: base branca com acentos pastéis (2026-10-03)

> **Nota (2026-10-03):** a pílula "clique para continuar" citada no item 1
> das decisões de implementação foi substituída pela seta piscante dentro
> da caixa de diálogo (ADR-0020). O princípio que a motivou — não depender
> da arte para garantir contraste — permanece.

**Decisão:** substituir o tema escuro (roxo-escuro) por uma base branca
com paleta pastel, definida como tokens em `assets/base.css` e aplicada
em `assets/main.css`. A regra que organiza a paleta: **os tons pastéis
são sempre superfície, borda ou destaque; o texto usa a "tinta" escura do
mesmo matiz**. Cada par superfície/tinta tem contraste medido sobre
branco — lavanda 7,2:1, azul 6,3:1, rosa 5,6:1, menta 5,2:1, pêssego
5,0:1 — e os três níveis de texto ficam em 14,2:1, 7,3:1 e 4,8:1.

**Contexto:** o protótipo nasceu com tema escuro por conveniência do
template. O trabalho pede uma ferramenta que pareça acolhedora a
escritores não-programadores, e o estudo de acessibilidade do TCC avalia
justamente esse público.

**Justificativa do pastel como superfície, nunca como texto:** branco com
pastel é a combinação mais fácil de errar em acessibilidade — texto
pastel sobre branco costuma ficar perto de 2:1, menos da metade do mínimo
AA. Amarrar cada matiz a um par (superfície clara + tinta escura) torna
impossível produzir uma combinação reprovada usando os tokens, o que
transforma a exigência de contraste em propriedade da paleta, não em
disciplina de quem escreve CSS.

**Decisões de implementação que o tema claro forçou:**

1. **Caixa de diálogo:** superfície branca a 94% com desfoque, não um
   retângulo translúcido. Ela fica sobre a arte que o escritor escolheu —
   que pode ser clara ou escura — então o contraste do texto não pode
   depender da imagem. Mesma razão para a dica "clique para continuar",
   que virou uma pílula clara em vez de texto branco com sombra.
2. **Véu na decisão:** com fundo claro, botões brancos sobre arte clara
   perdem separação. Durante uma escolha o palco recebe um véu leve
   (16%), abaixo da caixa de diálogo e acima dos personagens — a ordem de
   camadas é explícita em `z-index`.
3. **Grafo (R4):** React Flow passou a `colorMode="light"`, e suas cores
   vêm de variáveis próprias (`--xy-edge-stroke` e afins), sobrescritas
   em `.branch-canvas`. As duas espécies de aresta continuam distintas
   **por padrão, não por matiz**: escolha é sólida e rotulada,
   continuação automática é tracejada — critério de acessibilidade que
   sobrevive a daltonismo e a impressão em tons de cinza.

**Tipografia — por que não há webfont:** o design previa Fraunces e
Figtree via Google Fonts. Isso foi descartado: a CSP da aplicação bloqueia
origens externas e R3 exige que nada seja carregado da rede — baixar
fontes de um CDN quebraria a propriedade "sem internet" que torna R2/R3
verificáveis (ADR-0006). Em vez disso, `--fonte-display` e `--fonte-ui`
são pilhas locais do sistema, com um serifado para os títulos do jogo e
um sem-serifa para a interface. Trade-off assumido: menos controle
tipográfico em troca de manter a garantia que o trabalho defende.

---

## ADR-0022 — Campos de escrita que quebram linha, com limite visível (2026-10-04)

**Decisão:** o texto da fala passa a ser um `<textarea>` que cresce com o
conteúdo até quatro linhas e depois rola por dentro, com contador de
caracteres que aparece só perto do limite. O componente `CampoTexto`
concentra esse comportamento e é usado também na pergunta da escolha.
Limites: **280** caracteres por fala, 160 na pergunta, 80 por opção. A
caixa de diálogo do palco ganhou teto de altura com rolagem interna.

**Contexto:** o campo era um `<input type="text">` com `maxLength={400}`.
Por ser de uma linha, o texto rolava para fora da vista enquanto o
escritor digitava, e o limite — que existia — era invisível, então
parecia não haver limite nenhum.

**Justificativa dos números:** 280 é o que cabe em cerca de três linhas
na caixa de diálogo do jogo sem rolagem, medido no palco 16:9 com o
tamanho de fonte real. O critério é o da ferramenta, não o do banco de
dados: o limite existe para que a fala caiba na tela do jogador, então
foi derivado da tela, não escolhido por conveniência. O contador só
aparece nos últimos 12% para não vigiar quem está escrevendo à vontade.

**Efeito colateral corrigido junto:** a caixa de diálogo é posicionada
por `bottom` e cresce para cima — com fala longa, transbordava o palco.
Agora tem altura máxima e rola por dentro, no preview e no jogo.

---

## ADR-0023 — Biblioteca de projetos e salvamento automático (2026-10-04)

> **Funcionalidade adicional:** não deriva de R1–R4 (apoia R3 por ser
> inteiramente local). Classificada conforme a ADR-0018.

**Decisão:** a ferramenta abre numa **biblioteca de projetos**, que lista
pelo nome tudo o que o escritor já criou, com a opção de continuar o mais
recente, criar, duplicar, excluir e importar um `.vnproj` de fora. Os
projetos passam a viver numa pasta do próprio aplicativo
(`userData/projetos`), e o trabalho é **salvo automaticamente** 1,2 s
depois da última alteração. Os botões "Abrir", "Salvar" e "Exportar
.json" saíram do cabeçalho (ver ADR-0026); no lugar ficaram "← Projetos"
e um indicador discreto de salvamento.

**Contexto:** a ferramenta abria num projeto vazio e o trabalho só
sobrevivia se o escritor lembrasse de salvar um arquivo e de onde o
colocou — para um não-programador, um convite a perder trabalho.

**Justificativa do salvamento automático:** o custo de esquecer de salvar
recai inteiramente sobre o usuário e é irreversível; o custo de salvar
sozinho é perder a possibilidade de descartar alterações. Para o público
do estudo, o primeiro risco é muito pior. A mitigação do segundo é
"Duplicar" na biblioteca: quem quer experimentar sem medo cria uma cópia
antes. O salvamento é **atômico** (grava num arquivo temporário e
renomeia), para que uma interrupção não deixe o projeto pela metade.

**Identidade do projeto:** o nome é editável, então não serve de chave. O
arquivo guarda um `id` estável (`ProjectFile.id`), que nomeia o arquivo e
também separa os saves do jogo (ADR-0025). O nome exibido na biblioteca é
o título da história — um nome só, que o escritor edita num lugar só.

**Segurança:** ids vêm do renderer, então o processo principal os
higieniza antes de montar qualquer caminho — um id malformado nunca vira
travessia de diretório.

---

## ADR-0024 — Imagem de fundo do menu, com legibilidade garantida (2026-10-04)

> **Funcionalidade adicional:** o menu do jogo não deriva de R1–R4
> (ADR-0011); esta é uma extensão dele. Classificada conforme a ADR-0018.

**Decisão:** o escritor pode enviar uma imagem de fundo para o menu do
jogo, guardada em `Story.menuBackground` como data URL. Com imagem, o
conteúdo do menu (título, botões, rodapé) passa a ficar sobre uma
**superfície própria** — faixa clara translúcida com desfoque — em vez de
flutuar direto sobre a arte.

**Contexto:** o menu tinha fundo fixo. Era o único lugar do jogo em que o
escritor não podia usar a própria arte.

**Justificativa:** a imagem é arbitrária — pode ser clara, escura ou
cheia de detalhe no centro. Colocar o conteúdo sobre superfície própria
faz a legibilidade deixar de depender da imagem, pelo mesmo princípio já
usado na caixa de diálogo (ADR-0021): o contraste é garantido por
construção, não por sorte na escolha da arte. Sem imagem, o menu mantém o
fundo padrão de formas pastéis.

**Formato:** data URL, como as demais imagens importadas (ADR-0014), para
viajar no projeto salvo E no executável exportado. O arquivo de projeto
subiu para `version: 3`, que também passou a carregar o `id` do projeto.

---

## ADR-0025 — Partidas salvas no jogo exportado (2026-10-04)

> **Funcionalidade adicional:** não deriva de R1–R4. Classificada
> conforme a ADR-0018.
>
> **Nota (2026-10-04):** o gravar-direto com id aleatório descrito aqui foi
> substituído pelos cinco lotes fixos (ADR-0028). O canal IPC, o local dos
> arquivos e o conteúdo do save seguem valendo.

**Decisão:** o jogo ganha "Salvar partida" durante a leitura e, no menu,
**Continuar** (retoma a mais recente) e **Carregar jogo** (lista as
partidas com cena, trecho da fala e data). Os saves ficam em
`userData/saves/<id do projeto>`, um arquivo JSON por partida.

**Armadilha resolvida:** o processo principal registrava os canais IPC
apenas quando **não** era o build de jogo, então o executável exportado
não tinha canal nenhum. O canal de saves é registrado nos **dois** builds
— sem isso, salvar funcionaria em desenvolvimento e falharia em silêncio
justamente no artefato distribuído.

**O que entra num save:** cena, índice da fala, mais nome da cena, trecho
do texto e data/hora. Os três últimos são redundantes para a execução,
mas são o que permite ao jogador **reconhecer** a partida na lista sem
abri-la — a lista é para gente, não para a máquina.

**História que mudou:** um save aponta para um id de cena. Se o escritor
reeditar a história e a cena sumir, a partida recomeça do início em vez
de quebrar. Excluir um projeto na biblioteca apaga junto os saves dele.

**Escopo:** o modo "Jogar" do editor também salva, usando o mesmo canal;
como os saves são separados pelo id do projeto, partidas de histórias
diferentes nunca se misturam.

---

## ADR-0026 — Ações de arquivo substituídas pela biblioteca (2026-10-04)

**Decisão:** os botões "Abrir", "Salvar" e "Exportar .json" foram
removidos do cabeçalho. "Abrir" virou "← Projetos" (volta à biblioteca),
"Salvar" foi substituído pelo salvamento automático com indicador de
estado, e "Exportar .json" foi **eliminado**. Ficaram duas ações de
natureza clara: voltar aos projetos e "⤓ Gerar executável".

**Contexto:** os três rótulos eram opacos para quem não programa — não
diziam o que faziam nem para que serviam, e nada distinguia a ação que
preserva o trabalho da que produz o jogo.

**Justificativa:** o problema não era de rótulo, era de modelo. Com a
biblioteca (ADR-0023) e o salvamento automático, duas das três ações
deixam de ter motivo para existir — renomeá-las seria maquiar uma
confusão que a mudança de modelo elimina. "Exportar .json" já estava
classificado na ADR-0018 como ponte manual anterior à ADR-0017: desde que
"Gerar executável" existe, ele só oferecia ao escritor um arquivo que ele
não sabe o que fazer com. Quem precisar do `.json` cru ainda o obtém pelo
arquivo de projeto na pasta da biblioteca.

**Limitação assumida:** não há aviso de "alterações não salvas" ao fechar
a janela, porque com salvamento automático ele perde sentido na maior
parte dos casos; a janela de risco é só o intervalo de 1,2 s após a
última tecla. Registrado como limitação conhecida.

---

## ADR-0027 — Controles da partida no rodapé, abaixo da caixa de diálogo (2026-10-04)

**Decisão:** "Salvar partida" e "✕ Sair do jogo" saem do canto superior
direito e passam para o rodapé do palco, **abaixo da caixa de diálogo**,
alinhados à direita. A caixa subiu de 5% para 7% da altura do palco para
abrir essa faixa — no preview do editor também, para que o enquadramento
continue idêntico ao do jogo (ADR-0009).

**Contexto:** no topo, os dois botões cobriam a arte justamente onde ela
costuma ter o céu, o rosto do personagem ou o cenário — a parte da cena
que o escritor escolheu mostrar.

**Justificativa:** são controles **da partida**, não da cena. O rodapé já
é a faixa de instrumentos do jogo (é onde fica a caixa de diálogo), e
agrupá-los ali separa o que é história do que é ferramenta. A arte fica
livre na metade superior, que é onde ela acontece.

**Defeito corrigido junto:** `.player-exit` ainda tinha
`position: absolute` com `top`/`right` próprios de quando era o único
botão. Dentro da barra flex criada na ADR-0025, os dois botões ficavam
**empilhados no mesmo ponto** — "Salvar partida" por baixo de "Sair do
jogo". Agora o botão é um item normal da barra, e só a barra se posiciona.
Verificado por geometria em execução: os dois retângulos não se
intersectam, a barra fica 6 px abaixo da caixa e 12 px acima da base do
palco.

---

## ADR-0028 — Cinco lotes de save, em tela própria (2026-10-04)

**Decisão:** "Salvar partida" deixa de gravar direto e passa a abrir uma
tela com **cinco lotes fixos**, numerados de 1 a 5. O jogador escolhe
onde gravar; salvar de novo no mesmo lote substitui o anterior, mediante
confirmação. A mesma tela (`player/SaveSlots.tsx`) serve ao "Carregar
jogo" do menu, em modo de leitura. O id do arquivo passa a ser o próprio
lote (`slot-N.json`), e `SaveJogo` ganhou o campo `slot`.

**Contexto:** antes, cada clique em salvar criava um save novo com id
aleatório. A lista crescia sem limite e sem ordem que o jogador
controlasse — ele não tinha como dizer "guarda aqui" nem como voltar a um
ponto específico com intenção.

**Justificativa:** lotes numerados são a convenção do gênero e dão ao
jogador um mapa estável: o lote 2 é sempre o lote 2, na mesma posição da
lista, antes e depois de salvar. Isso troca uma pilha cronológica (que
exige ler datas para se orientar) por posições que ele escolhe e lembra.
O limite de cinco é deliberado: suficiente para guardar ramos diferentes
da história, pequeno o bastante para caber na tela sem rolagem — o que
foi verificado em execução no jogo empacotado.

**Substituição com confirmação:** gravar por cima apaga uma partida, e o
clique errado custaria caro. O lote ocupado pede um segundo clique, mesmo
padrão já usado para excluir projetos na biblioteca (ADR-0023) —
confirmação no lugar, sem diálogo separado.

**Limitação assumida:** saves gravados antes desta mudança não têm lote e
deixam de aparecer; o formato anterior não foi migrado, por ser um
protótipo e os saves serem descartáveis.

---

## ADR-0029 — Excluir cena pede confirmação (2026-12-02)

**Decisão:** o botão "Excluir cena" da aba Ramificações deixa de excluir
direto e passa a pedir confirmação na própria barra de ferramentas:
`Excluir "<título da cena>"? N ligações chegam nela e ficarão sem destino.`,
com "Excluir mesmo" e "Cancelar". Trocar a cena selecionada cancela a
confirmação sozinho (o estado guarda o id da cena em confirmação, que
deixa de bater com a seleção).

**Contexto:** com o salvamento automático (ADR-0023), um clique errado em
"Excluir cena" virava perda permanente em pouco mais de um segundo, e o
protótipo não tem desfazer. Excluir **projeto** já pedia confirmação; excluir
cena não — uma inconsistência que a própria avaliação de IHC apontaria
(heurística de controle e liberdade do usuário).

**Justificativa:** confirmação no lugar, no mesmo padrão da biblioteca de
projetos, em vez de diálogo nativo. A contagem de ligações que chegam na
cena mostra a consequência que não aparece no grafo: escolhas e
continuações que apontavam para ela ficam sem destino (ver
`removeSelectedScene` em `BranchEditor.tsx`; no jogo, opção sem destino
leva ao Fim, sem travar).

**Alternativa descartada:** só desfazer (Ctrl+Z), sem confirmação. O
desfazer veio logo depois, no grafo (ADR-0031), e os dois convivem: a
confirmação evita o erro, o desfazer conserta o que passou.

**Verificado no app:** confirmação aparece com o título e a contagem
corretos (3 ligações para "Cinco horas", 1 para "A revelação"); Cancelar
mantém a cena; trocar a seleção cancela; "Excluir mesmo" remove; a cena
inicial continua sem poder ser excluída.

---

## ADR-0030 — Jogo: Espaço/Enter avançam e botão "Voltar" (2026-12-02)

**Decisão:** no `StoryPlayer` (modo Jogar e jogo exportado):

1. **Espaço e Enter avançam** a fala, como o clique. Não avançam numa
   escolha, na tela de Fim nem com a tela de save aberta.
2. **"← Voltar"** no rodapé da partida (ao lado de "Salvar partida") e na
   tela de Fim. Volta ao ponto anterior do caminho percorrido, inclusive
   atravessando cenas e para antes de uma escolha, que pode então ser
   refeita. Desabilitado (apagado, não oculto) quando não há para onde
   voltar.

**Modelo:** o player guarda um histórico de posições
(`{ sceneId, entryIndex }`), um ponto por avanço; "Voltar" desempilha.
Recomeçar limpa o histórico; uma partida carregada de um save começa com
histórico vazio (o save guarda o ponto, não o caminho).

**Detalhe de teclado:** um botão focado deixa Enter/Espaço "clicarem" nele.
Depois de clicar "← Voltar" com o mouse, Espaço numa escolha voltava de
novo em vez de não fazer nada — o defeito apareceu no teste. A regra
final: o jogo só deixa a tecla para o botão quando o foco veio do
**teclado** (Tab), que é como se escolhe uma opção sem mouse; foco deixado
por clique não captura a tecla. `:focus-visible` não serve para distinguir:
o Chromium passa a considerá-lo verdadeiro em qualquer tecla.

**Contexto:** o jogo só avançava por clique — barreira para quem joga pelo
teclado e a primeira coisa que um jogador procura numa visual novel; sem
"Voltar", uma fala lida rápido demais estava perdida.

**Verificado no app:** Espaço e Enter avançam; com a tela de save aberta
não avançam; Espaço numa escolha não pula; Tab até uma opção + Enter
escolhe; Voltar volta fala a fala, desfaz a escolha e sai da tela de Fim
para a última fala.

**Fora daqui:** ajuste de tamanho de fonte — ADR-0032.

---

## ADR-0031 — Desfazer no editor de ramificações (2026-12-02)

**Decisão:** a aba Ramificações ganha **"↶ Desfazer"** na barra de
ferramentas e o atalho **Ctrl+Z** (Cmd+Z no macOS). Desfaz, uma a uma, as
ações do grafo: nova cena, conectar cenas, arrastar nó, terminar cena com
escolha, excluir cena e remover conexão. Guarda até 50 ações. O botão
fica desabilitado quando não há o que desfazer.

**Modelo:** antes de cada ação, o `BranchEditor` empilha a `Story` atual;
desfazer desempilha e devolve essa versão ao editor. Como a `Story` é
imutável (ADR-0002), empilhar é guardar uma referência — sem cópia, sem
diferença calculada. Arrastar um nó registra **um** passo no início do
arraste (`onNodeDragStart`), não um por movimento do mouse; clicar num nó
sem arrastar não registra nada.

**Escopo deliberado:**
- **Só o grafo.** A pilha vive no `BranchEditor` e some quando o escritor
  troca de aba. Assim, desfazer no grafo nunca apaga uma edição feita
  depois no Editor de cena (a versão empilhada não a conteria). Desfazer
  nos campos de texto continua sendo o do próprio campo, e o atalho não é
  capturado dentro de `input`/`textarea`.
- **Sem refazer.** Fica como próximo passo, com uma segunda pilha.

**Contexto:** com o salvamento automático, um erro no grafo (uma conexão
removida, uma cena arrastada para longe, uma exclusão confirmada por
engano) era permanente. Controle e liberdade do usuário (Nielsen) — e era
a lacuna mais provável de ser apontada na avaliação de IHC.

**Verificado no app:** excluir cena → Desfazer devolve a cena e as 5
ligações que dependiam dela (15 nós/18 arestas → 14/13 → 15/18);
remover conexão → Ctrl+Z devolve a aresta; nova cena + arrastar → Ctrl+Z
desfaz o arraste inteiro de uma vez, Ctrl+Z de novo remove a cena; trocar
de aba zera a pilha.

---

## ADR-0032 — Tamanho do texto ajustável no jogo (2026-12-02)

**Decisão:** o rodapé da partida ganha **A−** e **A+**, que ajustam o
tamanho do texto em quatro níveis (100%, 120%, 140%, 165%). Valem para a
caixa de diálogo e para os botões de escolha. A escolha fica guardada no
`localStorage` e vale para as próximas partidas.

**Contexto:** o texto do jogo era fixo em 16 px. É a primeira coisa que um
jogador com baixa visão procura, e era uma das lacunas de acessibilidade
assumidas na preparação da avaliação.

**Implementação:** o `StoryPlayer` publica o multiplicador numa variável
CSS (`--escala-fonte`) na raiz do jogo; o CSS multiplica os tamanhos base
por ela, só dentro de `.player-root`. O preview do Editor de cena
continua no tamanho base, e por isso o limite de 280 caracteres
(ADR-0022) continua calibrado para o tamanho padrão.

**Consequência assumida:** num nível maior, uma fala longa ocupa mais
linhas do que a caixa comporta e **rola por dentro dela** (o teto de
altura da ADR-0022) — nada é cortado, mas o jogador pode precisar rolar.
A alternativa, deixar a caixa crescer, cobriria a arte da cena.

**Por que `localStorage`:** é preferência do jogador, não dado da
história nem da partida — não entra no `.vnproj` nem nos saves. Fica na
máquina (R3), e no jogo exportado vale para aquele jogo.

**Verificado no app:** 16 px → 19,2 → 26,4 px no máximo, com A+ desabilitado
no topo e A− na base; clicar nos botões não avança a fala; o tamanho é
lembrado ao sair e voltar; os botões de escolha acompanham (27,2 px no
máximo).

---

## ADR-0033 — Galeria ampliada, desenhada em código (2026-12-23)

**Decisão:** a galeria embutida passa a ter mais 12 personagens, com seis
expressões cada (normal, feliz, triste, brava, surpresa, envergonhada), e
mais 12 cenários. São SVGs gerados por `ferramentas/arte/gerar.py`.

**Contexto:** com três personagens simples, e só um deles com mais de uma
expressão, o escritor não conseguia experimentar a troca de expressão por
fala (ADR-0016) sem antes importar imagens próprias.

**Por que em código:** os desenhos são reproduzíveis e editáveis, todos
seguem o mesmo traço, não há arte de terceiros e o arquivo é pequeno
(cerca de 810 KB no total). O código dos desenhos foi escrito com apoio do
Claude Code; nenhum gerador de imagem foi usado e nada roda em tempo de
execução (R2 e R3 inalterados).

**Classificação:** adicional, fora de R1–R4 (ADR-0018). É conteúdo de
exemplo: o R1 já era atendido pela seleção e pela importação de imagens.

**Compatibilidade:** os desenhos da primeira versão continuam no catálogo,
no fim da lista, porque os projetos salvos guardam os ids. O catálogo usa
`import.meta.glob` em vez de um `import` por arquivo.

**Empacotamento:** `ferramentas/` fica de fora do executável
(`electron-builder.yml`); só os SVGs prontos entram.

**Alternativas descartadas:** gerador de imagem por IA (traço inconstante
entre expressões do mesmo personagem e origem da arte difícil de
explicar) e pacotes de sprites de terceiros (licenças a conferir uma a
uma, já que a arte segue dentro do jogo exportado).

**Verificado no app:** typecheck e build do editor e do jogo sem erro; no
Editor de cena, nenhuma das imagens da galeria falhou ao carregar, e as
expressões trocam por fala no palco e no jogo.

---

## ADR-0034 — Revisão da história, com regras fixas (2026-12-23)

**Decisão:** nova aba **Revisar**, que lista as pontas soltas da história
e abre a cena de cada uma com a fala já selecionada. A aba mostra o número
de problemas enquanto se escreve.

**Contexto:** a ausência de validação do grafo era um limite assumido. Uma
opção sem destino encerrava a história sem avisar ninguém, e o escritor só
descobria jogando aquele caminho.

**O que é apontado:**
- *problemas:* opção sem destino ou sem texto, escolha sem opções, imagem
  que não está no projeto, fala de personagem fora do palco;
- *vale conferir:* cena que nenhum caminho alcança, cena sem fundo ou sem
  falas, fala ou pergunta em branco, opção com o texto inicial, história
  sem fim;
- *acessibilidade:* cena com fundo importado e sem descrição (ADR-0035).

**Limites, por decisão (R2):** são regras determinísticas, sem IA. A
revisão não lê o sentido do texto, não sugere redação e não corrige nada.
Também não bloqueia: dá para jogar e exportar com avisos abertos.

**Implementação:** `revisao.ts` é uma função pura sobre a `Story`,
recalculada a cada mudança. Por não importar nada em execução, é testada
com o executor de testes do próprio Node (`npm test`), sem dependência
nova; exige Node 22.18 ou superior.

**Verificado:** 12 testes automáticos. No app: um projeto com uma opção
sem destino e uma cena solta gera os três avisos esperados, e "Abrir a
cena" leva à escolha certa.

---

## ADR-0035 — Teclado e leitor de tela (2026-12-23)

**Decisão:** o editor e o jogo passam a poder ser usados sem mouse nas
ações principais e a informar o leitor de tela sobre o que muda.

**No jogo:**
- cada fala nova é anunciada, com o nome de quem fala; numa escolha, as
  opções são lidas junto; o fim também é anunciado;
- personagens têm texto alternativo ("Mio, triste").

**No editor:**
- campo opcional **Descrição** na cena, escrito pelo escritor (R2) e lido
  antes da primeira fala. É guardado em `Scene.description`, opcional, e
  por isso os projetos antigos abrem sem conversão;
- grafo: Enter ou Espaço seleciona cena e conexão, as setas movem a cena,
  e **Ligar a cena a…** conecta sem arrastar. Os textos que o React Flow
  lê, em inglês por padrão, foram traduzidos;
- botões de seleção informam qual está ativo, e os botões "✕" têm nome;
- as janelas sobrepostas prendem o foco, fecham com Esc e devolvem o foco
  a quem as abriu (`useDialogo.ts`).

**Alternativa descartada:** descrição por imagem, em vez de por cena. A
mesma imagem serve a cenas diferentes, e o que importa descrever muda.

**Referência:** WCAG 2.2, em especial os critérios 1.1.1 (texto
alternativo), 2.1.1 (teclado), 2.5.7 (alternativa ao arraste), 4.1.2
(nome e estado) e 4.1.3 (mensagens de status). Não é declaração de
conformidade.

**Verificado no app:** por eventos de teclado, foram percorridos os
caminhos acima, lendo o conteúdo exposto ao leitor de tela; o jogo
exportado foi conferido até a segunda fala. **Pendente:** ouvir com um
leitor de tela de verdade (NVDA) e testar com pessoas.

---

## ADR-0036 — Interface de papelaria (2026-12-23)

**Decisão:** o editor e o jogo passam a parecer objetos de papelaria:
página pontilhada, folhas empilhadas com contorno fino, fita adesiva
decorada com o nome de quem fala, marcadores de página nas escolhas, abas
de fichário no editor e um caderno por projeto na biblioteca.

**Contexto:** a interface anterior (ADR-0021) era legível, mas genérica:
cartões brancos com sombra suave. A papelaria combina com o gênero e com a
tarefa de escrever, e deixa mais claro o que é clicável.

**O que não muda:** a paleta pastel e a regra da ADR-0021 (tom claro é
superfície, texto usa a tinta escura), a posição dos controles e o
comportamento das telas. Só o CSS foi alterado.

**Implementação:** variáveis em `base.css` (`--traco`, `--folhas`,
`--fita-*`, `--picote`) usadas pelas regras de `main.css`. Tudo é desenhado
em CSS, sem imagem nem fonte externa (R3).

**Acessibilidade:** o nome na fita tem contraste de 7,8:1. O cinza dos
textos de ajuda foi escurecido, porque sobre o fundo do aplicativo ficava
em 4,35:1, abaixo do mínimo de 4,5:1 da WCAG. A cor dos marcadores não
carrega significado, e o movimento deles respeita a preferência do
sistema por menos animação.

**Consequência:** a prévia do menu do jogo agora encolhe o conteúdo para
caber na moldura; antes, títulos longos ficavam cortados.

**Verificado no app:** biblioteca, as cinco abas, escolha, janela de salvar
e tela de fim vistas uma a uma, sem erro no console; jogo exportado
compilado e aberto.

---

## ADR-0037 — Paleta neutra (2026-12-23)

**Decisão:** o acento lavanda da ADR-0021 dá lugar ao grafite, e as fitas
e marcadores da ADR-0036 passam a papel kraft, cinza e sálvia. Vale para o
editor e para o jogo.

**Contexto:** o roxo e o rosa sugeriam um tipo de história, romântica ou
"feminina". A ferramenta serve a qualquer gênero, e a cor da interface não
deve adiantar o tom de uma história que ainda não foi escrita.

**O que fica com cor:** só o que informa estado (erro, atenção, sucesso),
sempre junto de texto, e a arte da galeria, que é conteúdo.

**Contraste:** grafite sobre branco 9,7:1; nome sobre a fita 9,5:1;
contorno das folhas 5,7:1.

**Preparação para depois:** a caixa de diálogo lê fundo, contorno e fita
de variáveis próprias (`--caixa-*`). A escolha da cor e do formato da
caixa pelo escritor ainda **não** existe na interface.

**Verificado no app:** editor, ramificações, menu, galeria, fala e escolha
vistos um a um.

---

## ADR-0038 — Painéis começam vazios, com "+ Adicionar" (2026-12-23)

**Decisão:** os painéis de fundos e de personagens deixam de listar a
galeria inteira. Começam vazios, com um botão que abre a galeria numa
janela. O escritor marca uma ou várias imagens, e só elas passam a
aparecer no painel, em todas as cenas do projeto.

**Contexto:** com a galeria ampliada (ADR-0033), montar uma cena exigia
rolar por 15 fundos e 15 personagens, a maioria fora da história.

**Personagens:** cada um traz no próprio cartão os três lugares do palco.
Um clique põe, outro no mesmo lugar tira, e escolher outro lugar move.
Substitui a interação em duas etapas da ADR-0015 (escolher o lugar e
depois o personagem); o modelo de três lugares continua o mesmo.

**Fundos:** um clique aplica à cena, outro tira. O primeiro fundo
adicionado a uma cena sem fundo já é aplicado nela.

**Tirar do projeto:** o "✕" só aparece no que nenhuma cena usa, para que
a remoção nunca desmonte uma cena.

**Modelo:** `Story.chosenCharacters` e `Story.chosenBackgrounds`, ids
opcionais. Projetos anteriores não os têm e, ao abrir, a lista nasce do
que as cenas já usam (`escolhidos.ts`). O formato do arquivo continua na
versão 3.

**Alternativa descartada:** galeria aberta a cada lugar do palco, sem
lista do projeto. Obrigaria a procurar o mesmo personagem de novo em cada
cena.

**Verificado:** 4 testes automáticos novos. No app: projeto novo vazio,
adição de vários de uma vez, importação de duas expressões agrupadas num
personagem, mover e tirar do palco, tirar do projeto, salvar e reabrir, e
um projeto anterior aberto com o elenco correto.

---

## ADR-0039 — Ajuste do personagem importado, com referência (2026-12-23)

> Tela simplificada pela ADR-0040. Continuam valendo a posição inicial
> automática, o modelo de dados e a imagem original preservada.

**Decisão:** depois de importar sprites de personagem, abre uma tela em
que um personagem da galeria aparece atrás, com opacidade baixa. O
escritor arrasta e redimensiona o seu até os dois combinarem. A tela
reabre quando quiser, em "Ajustar tamanho e posição", no cartão do
personagem.

**Contexto:** o palco supõe sprites no quadro de 600 × 900, com a cabeça
a cerca de 90 do topo e o corpo até a base. Uma imagem de fora desse
padrão entrava pequena, torta ou flutuando, e corrigir exigia um editor
de imagens (contra R1).

**Posição inicial automática:** a ferramenta procura a parte não
transparente da imagem e a encaixa no quadro, do topo da cabeça à base,
no centro. Muitas vezes basta salvar. É medição de pixels, sem IA (R2).
Se a imagem não tem transparência, a tela avisa que o retângulo inteiro
vai aparecer no jogo.

**Expressões:** são ajustadas juntas por padrão, para o personagem não
pular ao mudar de expressão. Dá para desligar e ajustar uma a uma.

**Acessibilidade:** tudo o que se faz arrastando também se faz por
controles deslizantes, com o teclado.

**Modelo:** `ImageAsset.ajuste` (centro, altura e proporção), opcional. A
imagem original não é alterada, então o ajuste pode ser refeito sem perda
de qualidade. Na exibição, `ajuste.ts` monta um SVG do tamanho do quadro
com a imagem dentro; editor, player e jogo exportado o tratam como uma
imagem qualquer. O formato do arquivo continua na versão 3.

**Alternativa descartada:** gravar a imagem já recortada. Perderia
qualidade a cada novo ajuste e impediria voltar atrás.

**Janelas empilhadas:** a tela abre sobre a galeria, e `useDialogo` passou
a entregar o teclado só à janela de cima (ADR-0035).

**Limites:** vale só para personagens importados, não para fundos. A
ferramenta não remove o fundo de uma imagem.

**Verificado:** 4 testes automáticos. No app, com figuras de teste
desenhadas fora do centro: posição automática, arrastar, teclado, tamanho,
fila de dois personagens, salvar, reabrir, palco e modo Jogar; e no build
do jogo, com um personagem ajustado.

---

## ADR-0040 — Posicionar o personagem como uma foto de perfil (2026-12-23)

**Decisão:** a tela da ADR-0039 fica só com o essencial, no modelo
conhecido de trocar a foto de perfil: escolher a imagem, arrastar, dar
zoom e concluir. O personagem de referência continua ao fundo.

**O que saiu:** o botão "Ajustar tamanho e posição" do painel de
personagens, a escolha da referência, a opção de trazê-la para a frente,
os controles por expressão, os de posição e o aviso de transparência.

**Contexto:** a posição é um padrão do personagem, decidida uma vez e
igual em todas as cenas. Um botão de ajuste no painel, ao lado da cena
aberta, daria a entender que a mudança vale só ali, e o personagem
acabaria em posições diferentes ao longo da história. Além disso, eram
opções demais para uma tarefa rápida.

**Referência:** um personagem da galeria ou, ao importar uma expressão
nova de quem já existe, o próprio personagem, para a nova expressão
ficar no mesmo lugar das outras.

**Comportamento:** a imagem só entra no projeto ao concluir; cancelar não
importa nada. Expressões do mesmo personagem e do mesmo tamanho são
posicionadas de uma vez; havendo outros grupos, a tela passa ao próximo.

**Teclado:** as setas movem a imagem, e o zoom é um controle deslizante
(ADR-0035). A roda do mouse também dá zoom.

**Mudar a posição depois:** pela janela de expressões (ADR-0042).

**Verificado no app:** cancelar, arrastar, setas, zoom, dois personagens
em sequência, mesma posição em duas cenas, expressão nova sobre o próprio
personagem, arquivo salvo e build do jogo.

---

## ADR-0041 — "+ Expressão" no cartão do personagem (2026-12-23)

**Decisão:** cada personagem do painel tem um botão "+ Expressão". O
escritor escolhe a imagem, posiciona (ADR-0040) e escreve que expressão
é aquela. A ferramenta dá à imagem o nome da convenção
`personagem_expressao` (ADR-0016).

**Contexto:** a convenção exigia renomear o arquivo antes de importar,
um passo fora da ferramenta e fácil de errar.

**Comportamento:** vale também para os personagens embutidos. O arquivo no
computador não é alterado; muda só o nome dentro do projeto. Espaços e
"_" digitados viram hífen por dentro e continuam aparecendo como espaço
na tela. Uma expressão que o personagem já tem é recusada com aviso, para
não ficar escondida atrás da antiga. A nova expressão vale para todas as
cenas e aparece na lista de cada fala do personagem.

**Continua valendo:** importar vários arquivos de uma vez pela galeria,
já nomeados na convenção.

**Apagar uma expressão:** pela janela de expressões (ADR-0042).

**Verificado:** 3 testes automáticos. No app: arquivo com nome qualquer,
nome repetido, cancelar, escolha na fala, palco e arquivo salvo.

---

## ADR-0042 — Nomes pedidos na importação e janela de expressões (2026-12-23)

**Decisão 1, importar sem renomear:** ao importar um personagem novo, a
janela de posicionar (ADR-0040) pergunta o nome dele e a expressão de cada
imagem. A ferramenta monta o nome da convenção `personagem_expressao`
(ADR-0016), que vira um detalhe interno.

- Arquivos já nomeados na convenção chegam com os campos preenchidos, e
  as expressões do mesmo personagem são tratadas juntas.
- Nomes automáticos (`IMG_0001`, "Captura de tela") deixam os campos em
  branco, uma etapa por imagem. Ao repetir o nome de uma etapa anterior,
  a imagem herda a posição, se tiver o mesmo tamanho.
- Digitar o nome de quem já existe acrescenta uma expressão a essa pessoa,
  com aviso. Expressão repetida é recusada.

**Decisão 2, janela de expressões:** o número de expressões, no cartão do
personagem, abre uma janela com todas elas. As importadas podem ter a
posição mudada ou ser apagadas; as da galeria são fixas.

**Por que uma janela à parte:** a posição é um padrão do personagem
(ADR-0040). No painel, ao lado da cena aberta, a mudança pareceria valer
só ali. A janela diz que vale para todas as cenas.

**Mudar a posição:** imagens que estão na mesma posição, como as
importadas juntas, mudam juntas, para o personagem não pular ao trocar de
expressão.

**Apagar:** pede confirmação e diz quantas falas usam a expressão. Essas
falas passam a usar a primeira expressão que restar, para nenhuma apontar
para uma imagem que não existe. A última expressão não pode ser apagada.

**Limite:** um personagem importado sai do projeto (ADR-0038), mas continua
na galeria daquele projeto.

**Verificado:** 3 testes automáticos novos. No app, com desenhos da
galeria convertidos em PNG, em telas de tamanhos diferentes, fora do
centro e com sombra: nomes, etapas, voltar, repetição, posição, apagar com
fala em uso, salvar e modo Jogar; e o build do jogo.
**Pendente:** desenhos feitos por outras pessoas.

---

## ADR-0043 — Formato e cores da caixa de diálogo (2026-12-23)

**Decisão:** uma aba "Caixa de diálogo" deixa o escritor escolher um de
seis formatos (papel, simples, balão, faixa, moldura e recortada), a cor
da caixa e a cor do nome, entre cores prontas ou qualquer outra. Vale para
a história inteira, com prévia no mesmo palco do jogo.

**Contexto:** a caixa é o elemento mais visto de uma visual novel e
define o tom dela. Um desenho único empurrava toda história para o mesmo
gênero (ver ADR-0037).

**Letras sempre legíveis:** o escritor não escolhe a cor do texto. A
ferramenta usa a clara ou a escura, a que alcançar 4,5:1 sobre a cor da
caixa (WCAG 2.2, 1.4.3). Para qualquer cor, uma das duas alcança. Por isso
o fundo da caixa passou a ser totalmente opaco.

**Balão:** a ponta indica o lugar de quem fala.

**Modelo:** `Story.dialogueBox`, opcional; ausente, vale o visual que já
existia. Valores inválidos no arquivo caem no padrão, o que também impede
que um arquivo aberto injete CSS. Os formatos são CSS puro, sem imagens.

**Limite:** os botões de escolha e o menu do jogo continuam com o visual
próprio, sem seguir as cores da caixa.

**Verificado:** 3 testes automáticos, um deles com 1.000 cores de caixa.
No app: os seis formatos com cores claras e escuras, texto no maior
tamanho, teclado, salvar, modo Jogar e build do jogo.

---

## ADR-0044 — Interface mais leve: mostrar só o que serve agora (2026-12-23)

**Decisão:** a tela passa a mostrar o necessário para o que está em uso; o
resto fica a um clique. Nenhuma função foi retirada.

- **Cabeçalho:** quatro abas (Cena, Ramificações, Aparência, Revisar), no
  lugar de sete. "Jogar" é o botão de destaque. Caixa de diálogo e menu do
  jogo ficam juntos em "Aparência".
- **Cena:** um painel lateral, no lugar de dois. Os fundos viram uma grade
  pequena. Cada personagem é uma linha com o lugar dele no palco; clicar
  abre os lugares e as expressões, um personagem por vez.
- **Falas:** os campos perdem a moldura, que aparece ao passar o mouse e no
  foco. "Remover" só aparece na fala em uso. A descrição para leitor de tela
  fica recolhida, com aviso de "opcional" ou "preenchida".
- **Ramificações:** a barra mostra só as ações da cena ou da conexão
  selecionada. Antes eram oito botões, quase todos apagados.
- **Visual:** saem os contornos duplos, as folhas sobrepostas e o fundo
  pontilhado da área de edição. O estilo de papelaria (ADR-0036) continua
  no jogo.
- **Novo:** "Trocar de cena" vai de uma cena a outra sem passar pelo grafo.

**Contexto:** cada função nova tinha acrescentado um botão sempre visível.
Um personagem ocupava cinco botões, mesmo fora da cena.

**Acessibilidade:** o que está recolhido usa controles nativos
(`aria-expanded`, `<details>`, `popover`), alcançáveis pelo teclado. O que
aparece ao passar o mouse aparece também com o foco.

**Limite:** é uma decisão de projeto, ainda não medida com escritores.

**Verificado:** os roteiros automáticos de biblioteca, painéis, importação,
expressões e grafo, refeitos sobre a tela nova.

---

## ADR-0045 — Organizar as ramificações na vertical ou na horizontal (2026-12-23)

**Decisão:** dois botões, "Vertical" e "Horizontal", arrumam o grafo
inteiro de uma vez. As linhas saem do lado para onde a história corre, e o
sentido fica guardado no projeto (`Story.graphDirection`). "Desfazer" volta
às posições de antes; depois de organizar, dá para continuar arrastando.

**Contexto:** as linhas sempre saíam por baixo e entravam por cima, mesmo
com a história montada da esquerda para a direita, o que criava laços. E
arrumar dezenas de cenas à mão é trabalho que não é de escrita.

**Como:** desenho em camadas (`organizarGrafo.ts`), sem dependência nova:
cada cena fica depois de todas as que levam a ela, a ordem busca menos
cruzamentos, e quem escolhe fica no meio das opções. Laços da história e
cenas soltas são aceitos.

**Também:** rótulos de opção com até duas linhas, perto do destino; cena
nova nasce num lugar livre depois da cena de origem; "Duplicar" copia uma
cena.

**Projeto anterior:** sem sentido guardado, vale o das posições atuais.
Nada muda de lugar até o escritor pedir.

**Movimento:** as cenas deslizam até o lugar novo; quem pediu menos
movimento ao sistema vê a mudança direta.

**Verificado:** 5 testes automáticos (sentido, laço, cena solta, história de
exemplo sem sobreposição e 400 cenas em menos de um segundo) e no
aplicativo.

---

## ADR-0046 — Música e efeitos sonoros (2026-12-23)

**Decisão:** cada cena pode ter uma música, cada fala um efeito, e o menu do
jogo uma música própria. A ferramenta traz seis músicas e nove efeitos; o
escritor também pode importar arquivos de som.

- **A música continua:** uma cena sem escolha mantém a que já tocava. Assim
  uma música cobre várias cenas sem ser marcada em cada uma. "Sem música" é
  uma escolha à parte.
- **No editor:** uma lista no fim do painel da cena, com botão de ouvir, e
  uma nota (♪) na fala em uso.
- **No jogo:** "Opções", no menu e durante a partida, reúne tamanho do texto
  e volumes. Os botões A− e A+ saem da barra. "Voltar" e as partidas salvas
  lembram a música do ponto.

**Origem dos sons:** sintetizados por `ferramentas/som/gerar.py`, com notas
escritas no próprio código, sem amostras de terceiros. O assistente de
programação escreveu o código e as notas; na ferramenta não há geração de
som (R2).

**Como:** Web Audio, que repete a música sem corte e passa de uma para outra
em 0,9 s. Os sons entram no aplicativo como texto, porque páginas abertas do
disco não leem arquivos vizinhos com `fetch`.

**Limites:** arquivo importado de até 12 MB, pois o projeto é um arquivo só,
salvo inteiro a cada mudança. Só os sons importados em uso são gravados. Um
som ilegível fica em silêncio e não interrompe a história.

**Projetos anteriores:** abrem sem mudança e sem música.

**Verificado:** 3 testes automáticos (continuidade da música, sons gravados,
catálogo e arquivos) e, no aplicativo, o sinal de saída ao ouvir, parar,
mudar o volume, avançar e sair. Nas músicas foram medidos volume, emenda da
repetição e notas fora do acorde.

**Pendente:** avaliação das músicas por pessoas; a verificação foi por
medida, não de ouvido.

---

## ADR-0047 — Movimento na interface e no jogo (2026-12-23)

**Decisão:** movimentos curtos, para mostrar o que mudou.

- **Jogo:** a fala aparece aos poucos (48 letras por segundo) e o primeiro
  toque a completa; a tela clareia quando o fundo muda; personagens e opções
  entram em sequência.
- **Editor:** botões cedem ao clique; janelas, listas e falas novas surgem.

**Acessibilidade:** com o pedido de menos movimento do sistema, as animações
somem e o texto começa inteiro. O texto aos poucos também se desliga nas
Opções. O leitor de tela recebe a fala inteira, uma vez só, numa região
separada da caixa. O texto que falta já ocupa o lugar dele, então a caixa
não muda de tamanho.

**Verificado:** no aplicativo e no jogo exportado: ritmo das letras, toque
que completa, altura da caixa, região do leitor de tela e menos movimento.

---

## ADR-0048 — Escrever sem interrupção (2026-12-23)

**Decisão:** a lista de falas passa a funcionar como um texto corrido.

- **Enter** cria a próxima fala logo abaixo; no meio do texto, divide a fala
  em duas. Shift+Enter quebra a linha dentro da fala.
- **A fala nova** começa com quem falou antes da atual, o que mantém uma
  conversa entre duas pessoas sem usar o mouse.
- **Alt+↑ e Alt+↓**, ou arrastar pelo número, mudam a ordem. Nada passa da
  escolha, que encerra a cena.
- **Colar várias linhas** numa fala vazia cria uma fala por linha. "Nome:
  texto" é atribuído à pessoa, se ela está na cena.
- **Remover e colar** mostram um "Desfazer", que vale até a próxima mudança
  nas falas.
- **"Jogar daqui"** testa a história a partir da cena aberta, com a música
  que estaria tocando ali.

**Contexto:** só dava para acrescentar falas no fim. Inserir uma no meio
exigia redigitar as seguintes, e uma fala removida por engano se perdia,
porque o projeto se salva sozinho.

**Fechar a janela:** se há mudança ainda não gravada, a janela espera a
gravação e então fecha. Se a gravação falha, ela fica aberta com o aviso.
Resolve a pendência da ADR-0026.

**R2:** a ferramenta só reparte e move o que o escritor digitou ou colou.
Texto colado acima do limite da fala é dividido, sem perder palavras.

**Limite:** "Desfazer" cobre a última remoção ou colagem, não toda a edição.

**Verificado:** 5 testes automáticos e, no aplicativo, teclado, arrastar,
colar, desfazer e fechar a janela logo depois de digitar.

---

## ADR-0049 — Personagens entram e saem da cena (2026-12-23)

**Decisão:** o elenco e os lugares continuam sendo da cena (ADR-0016), mas
cada personagem pode entrar numa fala e sair depois de outra. Quem chega vem
do lado do seu lugar; quem sai volta por ele; quem está no centro surge e
some ali mesmo.

- **No editor:** com o personagem aberto no painel, "Entra" e "Sai". Quem
  não mexe neles tem o comportamento de antes. A lista de falas mostra "Davi
  entra" na fala em que isso acontece, e a prévia anima igual ao jogo.
- **Entre cenas:** quem não está na próxima sai ainda no fundo atual, e só
  então o lugar muda (0,56 s; um clique pula). Quem continua fica no lugar
  ou desliza até o novo.
- **Sair e voltar:** se a saída vem antes da entrada, a pessoa começa em
  cena, sai e volta.

**Como:** as marcas ficam em `Scene.stageMoves`, presas ao id da fala, e
acompanham a fala quando ela muda de lugar. Se a fala é apagada, a marca
deixa de valer.

**Acessibilidade:** com menos movimento, a mudança é imediata e sem espera.
Quem está saindo deixa de ser lido na hora.

**Limites:** uma entrada e uma saída por personagem em cada cena; mudar de
lugar no meio da cena continua pedindo outra cena.

**Verificado:** 4 testes automáticos e, no aplicativo, posição de cada
personagem durante e depois do movimento, na prévia, no jogo, entre cenas e
ao voltar.

---

## ADR-0050 — Criar personagem provisório, como num jogo de vestir (2026-12-23)

**Decisão:** a galeria ganha "Criar personagem": uma janela em que se escolhe
penteado, pele, olhos, roupa, cores, acessório, óculos, barba e marcas de
idade. O personagem nasce com as seis expressões e entra no projeto como
qualquer outro.

**Contexto:** quem escreve antes de ter os desenhos precisava usar um
personagem da galeria com outro nome, ou parar para desenhar.

- **Arte definitiva depois:** importar uma imagem com o mesmo personagem e a
  mesma expressão põe a nova no lugar da provisória. As falas não mudam.
- **Mudar o visual:** quem foi criado aqui tem o botão "Visual", que vale
  para todas as expressões ainda provisórias.
- **Sortear:** combina peças ao acaso, para não começar do zero.

**Como:** as peças são os desenhos da galeria (ADR-0033), separados por
`ferramentas/arte/pecas.py`. A engine empilha as peças e troca as cores; as
sombras acompanham a cor escolhida. As escolhas ficam em `ImageAsset.ficha`.

**R2:** não há geração por IA. São desenhos prontos, combinados por escolha
de quem escreve ou por sorteio simples.

**Limites:** um só tipo de corpo e de pose; sem importar peças próprias.

**Verificado:** 3 testes automáticos (quatro personagens da galeria refeitos
por peças dão o mesmo arquivo nas seis expressões; 150 combinações
sorteadas saem completas; sombras e luzes acompanham a cor) e, no
aplicativo, criar, mudar o visual e trocar pela arte definitiva.

---

## ADR-0051 — Atalhos, foco, tela ampliada e alto contraste (2026-12-23)

**Decisão:** exame de todas as telas, com correção do que apareceu, e um
conjunto de atalhos para usar a ferramenta e o jogo sem mouse.

**O que o exame achou e foi corrigido:**

- Ctrl e "+" não aumentava a tela: estava bloqueado. Agora funciona no
  editor e no jogo, assim como F11 (tela cheia).
- Com a tela a 200%, "Jogar" saía da vista e as falas ficavam cortadas.
  Agora as partes se empilham e rolam.
- Ao excluir algo ou trocar de tela, o foco do teclado voltava ao começo da
  página. Agora vai para o vizinho mais próximo (`foco.ts`).
- No alto contraste do Windows, as cores e o que estava selecionado sumiam.
- Só o grafo tinha desfazer completo. Agora Ctrl+Z e Ctrl+Y valem para o
  projeto inteiro, em qualquer aba, e levam até a cena que mudou.

**Atalhos do editor:** Ctrl+1 a 4 (abas), F5 (jogar), Shift+F5 (jogar desta
cena), Ctrl+S, Ctrl+Page Up/Down (cenas), F6 (próxima parte da tela), F1
(lista de teclas).

**Atalhos do jogo:** → avança, ← volta, ↑ e ↓ andam pelas opções, Ctrl+S
salva, F1 abre as opções. Esc sai do teste no editor; no jogo exportado abre
as opções, para ninguém perder a partida sem querer.

**Por que nenhuma letra ou número sozinho:** quem controla o computador pela
voz dispararia esses atalhos ao falar (WCAG 2.1.4).

**Tela leve:** a lista de teclas abre por F1 ou pelo texto que já existia
embaixo das falas. O botão de desfazer saiu do grafo e fica no topo, só
quando há o que desfazer.

**Substitui:** o desfazer próprio do grafo (ADR-0031).

**Verificado:** 4 testes automáticos do desfazer; no aplicativo, um roteiro
para os atalhos e outro que procura, em cada tela, contraste baixo, alvo
pequeno, controle sem nome e falta de área principal. Restou só o crédito da
biblioteca do grafo, que é um link pequeno.

**Limites:** não testado com NVDA nem com pessoas.

---

## ADR-0052 — Escrever a história num .txt (2026-12-23)

**Decisão:** uma linguagem de roteiro em português, em texto comum.
"Importar arquivo…" passa a aceitar .txt e cria um projeto editável; em
"Exportar", "Salvar .txt" faz o inverso. Guia: `LINGUAGEM.md`.

**Contexto:** quem escreve costuma começar num editor de texto. Até aqui era
preciso passar tudo para a engine à mão, e não havia como tirar a história
dela para ler ou revisar fora.

**A linguagem:** parece um roteiro (`Mio (triste): Oi`), sem símbolos de
programação. Maiúsculas e acentos não importam nos comandos e nos nomes. O que
não for dito tem um padrão: lugar no palco, cena seguinte, e desenho
provisório para personagem novo (ADR-0050).

**Nada trava a leitura:** o que não for entendido vira um aviso com o número
da linha e, quando há um nome parecido, a sugestão. O resto entra. Os avisos
aparecem antes de criar o projeto; sem avisos, ele abre direto.

**Ida e volta:** o texto exportado, importado de novo, dá a mesma história.
Falas que se parecem com comandos saem protegidas (`Narração: Fim`).

**Imagens e sons do escritor:** não cabem num .txt. Ficam numa pasta ao lado,
com o mesmo nome dele, criada ao exportar e lida ao importar.

**R1 e R2:** a edição visual continua sendo o caminho principal, e a interface
não ganhou campo de código. A leitura segue regras fixas, sem IA, e não cria
texto: só organiza o que foi escrito.

**Tela leve:** nenhum botão fixo novo. "Gerar executável" virou "Exportar",
com as duas saídas na mesma janela.

**Limites:**

- cada importação cria um projeto novo; não atualiza um que já existe;
- não guarda a posição das cenas no grafo (ele é organizado de novo);
- cenas com o mesmo nome ganham um número, porque se ligam pelo nome;
- uma imagem apagada na engine continua na pasta de uma exportação antiga;
- espaços no começo e no fim de cada linha se perdem.

**Verificado:** 9 testes automáticos (o exemplo da engine e textos difíceis vão
e voltam iguais; erros apontam a linha; os exemplos do guia são lidos sem
aviso), dezenas de milhares de textos aleatórios sem falha de leitura e, no
aplicativo, importar, corrigir, exportar e importar de novo, com imagens e som.

**Não verificado:** com pessoas que escrevem.

---

## ADR-0053 — Aviso de trecho em círculo sem saída (2026-12-23)

**Decisão:** a aba **Revisar** passa a avisar quando o jogador entra num
trecho da história de onde não chega mais a nenhum fim.

**Contexto:** o grafo pode ter ciclos, e voltar a uma cena é um recurso comum
do gênero. A revisão (ADR-0034) só avisava quando a história inteira não tinha
fim. Se um caminho terminava e outro prendia o jogador, nada aparecia.

**Regra:** a partir de cada cena onde a história para, a revisão volta pelos
caminhos e marca de onde dá para chegar ali. As cenas alcançáveis que sobram
estão presas. O aviso aparece só na entrada do trecho, não em cada cena dele.

- Voltar a uma cena que tem saída não gera aviso.
- Uma opção sem destino, ou uma escolha sem opções, já tem aviso próprio e
  conta como parada, para o mesmo erro não aparecer duas vezes.
- Entra em "Vale conferir": um círculo pode ser intencional. Não impede jogar
  nem exportar.

**R2:** regra fixa, sem IA; só aponta.

**Verificado:** 4 testes automáticos (círculo de duas cenas, cena que volta
para si mesma, volta com saída, opção sem destino dentro do círculo) e, no
aplicativo, o aviso na cena certa.

---

## ADR-0054: Nome do personagem, largura do painel e textos sem travessão (2026-12-24)

**Contexto:** três pedidos de quem usou a engine. O nome de um personagem da
galeria era fixo; o painel da cena tinha uma largura só; e os travessões
pesavam nos textos da tela.

**Nome do personagem:** com o personagem aberto no painel, o campo "Nome"
muda como ele é chamado em todas as cenas, na caixa de diálogo e no jogo. Em
branco, volta ao nome original.

- O id continua o mesmo (ADR-0016). O nome dado fica em
  `Story.characterNames`; por isso falas, expressões e imagens não se perdem.
- Dois personagens não podem ter o mesmo nome, nem usar o nome original de
  outro, mesmo que ele esteja só na galeria: a importação de imagens e o
  roteiro em texto encontram as pessoas pelo nome.
- O nome vale ao sair do campo ou com Enter, não a cada letra.
- No roteiro em texto (ADR-0052), `Desenho: Mio` abaixo de `Personagem:` diz
  de quem é o desenho.
- Um nome escrito dentro de uma fala não muda: o texto é do escritor (R2).

**Largura do painel:** a borda do painel da cena se arrasta, de 260 a 640
pixels, e sempre sobram 480 para o palco. No teclado, setas, Home e End; dois
cliques ou Enter voltam ao original. A largura fica neste computador, não no
projeto. Com a tela ampliada, em que o painel vai para baixo, ela não se aplica.

**Textos:** saíram os travessões da ferramenta, do jogo e da história de
exemplo. Os registros anteriores deste arquivo ficam como foram escritos.

**Projetos anteriores:** abrem sem mudança. Textos que o projeto já guardava
não são alterados.

**Verificado:** 5 testes automáticos novos, textos aleatórios com nomes
trocados indo e voltando iguais e, no aplicativo, renomear, nome repetido,
desfazer, salvar, arrastar a borda, teclado, prévia, teste e jogo exportado.

---

## ADR-0055: Escrever sem tropeços e executável para testes (2026-12-24)

**Contexto:** antes de enviar a ferramenta a outras pessoas, uma história foi
escrita do zero pela interface, anotando cada tropeço, e situações incomuns
foram provocadas de propósito.

**O que atrapalhava e o que mudou:**

- Um personagem adicionado não aparecia na cena nem podia falar. Agora entra
  num lugar livre, se todos os escolhidos couberem.
- A lista de quem fala mostrava só quem estava no palco. Agora mostra também
  os outros da história, e escolher um deles o traz para a cena. O mesmo vale
  para nomes num texto colado.
- Sem fundo, a prévia ficava vazia. Agora mostra as pessoas e as falas.
- "Terminar com uma escolha" transformava a última fala na pergunta e
  descartava a continuação. Agora a fala fica, a escolha vem depois dela com
  duas opções, e a primeira leva para onde a cena já ia. Enter numa opção
  passa para a próxima.
- Criar a cena de uma opção não levava até ela. "Abrir" leva à cena ligada.
- Uma cena criada a partir de outra começa com o mesmo fundo e as mesmas
  pessoas. No grafo, "+ Nova cena" continua criando uma cena vazia.
- No grafo, ligar uma cena que termina em escolha criava sempre outra opção;
  agora ocupa a primeira sem destino. Remover a ligação apagava a opção e o
  texto dela; agora só tira o destino.

**Erros corrigidos:** nome repetido em cena nova depois de excluir outra;
arquivo de projeto danificado deixava a janela em branco; imagem em formato
que o programa não mostra (HEIC, por exemplo) entrava quebrada no projeto.
Uma falha inesperada mostra uma tela com o texto do erro, que não é enviado a
ninguém.

**Executável para testes:** `npm run build:testes` gera um `.zip` que se
extrai e abre, sem instalar. Usa o Electron de `node_modules`, sem baixar
nada.

**Exportar o jogo no executável:** ele não leva as ferramentas de build, e a
exportação (ADR-0017) não funcionava ali. Mas ele já contém o modo de jogo:
exportar copia a pasta do programa e grava a história em
`resources/jogo.json`. Com esse arquivo, o programa abre só o jogo, sem os
canais de projeto e com uma pasta de dados própria.

- Alternativa descartada: levar as ferramentas de build junto. Aumentaria
  muito o tamanho e exigiria Node e internet.
- Custo: o jogo leva o código das telas de edição, sem acesso a elas, e sai
  só para Windows. Do código-fonte, a exportação continua como na ADR-0017.
- O jogo gerado do código-fonte deixou de ter o mesmo nome e identificador da
  ferramenta: instalar um não troca a outra.

**Projetos anteriores:** abrem sem mudança.

**Verificado:** 5 testes automáticos novos, os roteiros de tela anteriores e,
com o `.zip` extraído numa pasta com espaço e acento: criar projeto, escrever,
exportar, abrir o jogo com a ferramenta aberta, jogar e salvar.

**Pendente:** assinatura digital, teste em outro computador e o instalador.

---

## ADR-0056: Ícone do aplicativo (2026-12-24)

**Decisão:** o ícone padrão do Electron dá lugar a um próprio: um balão de
fala com carinha e bochechas coradas, em fundo rosa.

- É desenhado em código por `ferramentas/arte/icone.py`, como o resto da arte
  embutida. Até 32 pixels, perde os corações e a sombra e o rosto cresce, para
  continuar legível.
- Só o ícone é rosa. A interface segue neutra (ADR-0037), para não sugerir um
  gênero de história a quem escreve.
- O jogo exportado usa o mesmo ícone. Escolher um ícone para cada jogo fica
  para depois.

**Verificado:** tamanhos de 16 a 256 pixels, em fundo claro e escuro, e o
ícone dentro do executável gerado.

---

## ADR-0057: Personagens escurecem também na narração (2026-12-24)

**Contexto:** quem não está falando fica mais escuro, mas só quando outra
pessoa da cena falava. Na narração todos ficavam claros, como se todos
estivessem com a palavra.

**Decisão:** na narração, ou quando fala alguém que não está no palco, todos
escurecem. Numa escolha, ou numa narração ainda em branco no editor, ninguém
escurece. O tom ficou um pouco mais escuro, para aparecer também em fotos.

Vale do mesmo modo para personagens da galeria, criados e importados, na
prévia, no teste e no jogo exportado (`ficaEscuro`, em `palco.ts`).

**Verificado:** 1 teste automático novo e, no aplicativo, uma cena com um
personagem importado e um da galeria.

---

## ADR-0058: A engine se chama Ramine (2026-12-24)

**Contexto:** o aplicativo usava um nome genérico, "Editor de Visual Novel".

**Decisão:** o nome é **Ramine**, de ramificação + engine: a história se
divide em caminhos. Aparece na janela, na tela inicial, no executável, no
.zip, na documentação e no rodapé do menu dos jogos ("feito com Ramine").

O identificador interno (`vn-editor-prototipo`) não muda. Ele dá nome à pasta
onde os projetos são salvos: trocá-lo faria os projetos existentes sumirem
da lista. O endereço do repositório também continua o mesmo.

**Verificado:** testes automáticos, a tela inicial, e o .zip extraído, aberto
e exportando um jogo.

---

## ADR-0059: README curto, com imagens (2026-12-24)

**Contexto:** o README explicava cada tela em detalhe e não mostrava nenhuma.
Quem chegava ao repositório não via o que é a Ramine.

**Decisão:** o README apresenta a ferramenta com imagens e diz como rodar. A
descrição das telas, a tabela de adicionais, a exportação e a estrutura de
pastas foram para `docs/DETALHES.md`. As imagens ficam em `docs/imagens` e
não entram no executável.

As telas mostram a história de exemplo de `LINGUAGEM.md` e a história de
demonstração que já vem no projeto.

---
