# Escrever a história num .txt

Dá para escrever a visual novel inteira num arquivo de texto e importar na
Ramine. Ele vira um projeto comum, editável como qualquer outro. O caminho
inverso também vale: um projeto feito na engine sai em .txt.

- **Importar:** tela "Seus projetos" → "Importar arquivo…" → escolha o .txt.
- **Exportar:** com o projeto aberto, "Exportar" → "Salvar .txt".
- **Começar de um modelo:** no rodapé de "Seus projetos", "Salvar um modelo".

Importar sempre cria um projeto novo; o que já existe não é alterado.

## Exemplo

```text
História: O guarda-chuva amarelo

Cena: A estação
Fundo: Estação de trem
Música: Saudade

A chuva não dá trégua.
Mio: Você também perdeu o trem?
Davi (surpresa): Por um minuto!

Escolha: O que Davi faz?
* Divide o guarda-chuva -> Caminho de casa
* Espera a chuva passar -> O próximo trem

Cena: Caminho de casa
Fundo: Rua à noite
Mio (feliz): Cabe nós dois, viu?
Fim

Cena: O próximo trem
Mio: Então eu espero com você.
Fim
```

Maiúsculas e acentos nos comandos e nos nomes não importam: `cena: estacao`
funciona. Linhas em branco servem só para organizar.

## Falas

| Escreva | O que acontece |
| --- | --- |
| `Mio: Oi!` | Mio fala, com a expressão padrão |
| `Mio (triste): Oi…` | Mio fala, triste |
| `Texto sem nome` | Narração |
| `Narração: Fim` | Narração, quando o texto se parece com um comando |
| `/ outra linha` | Quebra de linha dentro da fala de cima |
| `# anotação` | Só para você; não vai para o jogo |

Uma fala com mais de 280 letras não cabe na caixa e é dividida em duas ou
mais, no fim de uma frase.

## Cenas

| Escreva | O que acontece |
| --- | --- |
| `Cena: Nome` | Começa uma cena; cada uma com um nome diferente |
| `Fundo: Café` | Imagem de fundo |
| `Música: Noite` | Troca a música. Sem esta linha, continua a que tocava |
| `Música: nenhuma` | Silêncio |
| `Descrição: …` | Lida em voz alta para quem usa leitor de tela |
| `Esquerda: Mio` (ou `Centro:`, `Direita:`) | Lugar no palco. Sem isso, a engine escolhe |
| `[Davi entra]` | Davi aparece na próxima fala |
| `[Davi entra pela direita]` | O mesmo, já dizendo o lugar |
| `[Davi sai]` | Davi sai depois da fala de cima |
| `[Mio fora do palco]` | Mio fala sem aparecer |
| `[Som: Trovão]` | Toca na próxima fala |

### Como a cena termina

| Escreva | O que acontece |
| --- | --- |
| `Escolha: Pergunta?` e, abaixo, `* Opção -> Cena` | O jogador escolhe o caminho |
| `Vai para: Cena` | Segue para essa cena |
| `Fim` | A história acaba aqui |
| nada | Segue para a cena de baixo, se nenhuma outra cena leva até ela |

## Personagens

Quem está na galeria já tem desenho e expressões. Qualquer outro nome cria um
personagem com um desenho provisório, sempre o mesmo para o mesmo nome. Para
escolher o visual, descreva-o antes da primeira cena (cada linha é opcional):

```text
Personagem: Lia
Pele: Morena
Cabelo: Longo, Ruivo
Olhos: Verde
Roupa: Jaqueta, Amarelo
Acessório: Flor
Detalhes: óculos
```

- **Pele:** Clara, Rosada, Morena, Parda, Negra, Retinta
- **Cabelo:** Longo, Chanel, Curto, Espetado, Marias-chiquinhas, Franja reta, Coque, Crespo com faixa, Cacheado, Trança, De lado; cores Azul, Preto azulado, Preto, Castanho escuro, Castanho, Ruivo, Loiro, Rosa, Grisalho, Branco
- **Olhos:** Mel, Castanho, Verde, Azul, Violeta, Vinho, Cinza
- **Roupa:** Uniforme, Suéter, Jaqueta, Moletom, Terno, Quimono, Jardineira, Jaleco, Xale, Colete, Bata; cores Vermelho, Laranja, Amarelo, Verde, Azul, Roxo, Rosa, Marrom, Branco, Preto
- **Acessório:** Nenhum, Tiara, Flor, Brincos
- **Detalhes:** óculos, barba, marcas de idade

Cabelo e roupa também aceitam uma cor como `#aabbcc`. `Expressões: calma,
feliz` diz quais expressões a pessoa tem; a primeira é a padrão.

Para usar alguém da galeria com outro nome, diga de quem é o desenho:

```text
Personagem: Dona Lúcia
Desenho: Mio
```

## A história toda

Antes da primeira cena:

| Escreva | O que acontece |
| --- | --- |
| `História: Nome` | Título |
| `Sobre: …` | Texto do "Sobre" no menu do jogo |
| `Música do menu: Passeio` | Música do menu |
| `Caixa: Papel, #ffffff, #333333` | Formato e cores (da caixa e do nome) da caixa de diálogo |
| `Começa em: Cena` | Quando a história não começa pela primeira cena do arquivo |
| `Fundo do projeto: Parque` | Deixa um fundo separado, ainda sem uso |

## O que já vem na engine

- **Personagens:** Mio, Marco, Nara, Davi, Amora, Teo, Iara, Vicente, Yuna,
  Kaori, Rosa e Tomas (normal, feliz, triste, brava, surpresa, envergonhada);
  Aiko (neutra, feliz, triste), Bruno e Sakura
- **Fundos:** Quarto de dia, Quarto à noite, Escola, Biblioteca, Café,
  Estação de trem, Rua à noite, Praia de dia, Praia ao pôr do sol, Floresta de
  dia, Floresta à noite, Castelo, Quarto (simples), Sala de aula (simples),
  Parque (simples)
- **Músicas:** Dia tranquilo, Passeio, Saudade, Mistério, Noite, Tensão
- **Sons:** Sino, Telefone, Batida na porta, Passos, Trovão, Coração, Susto,
  Vento, Brilho

## Suas imagens e seus sons

Um .txt só guarda texto. Os seus arquivos ficam numa pasta ao lado, com o
mesmo nome do .txt. Ao exportar, a engine cria essa pasta sozinha; leve os
dois juntos.

```text
Minha história.txt
Minha história/
  fundos/       Praça.png
  personagens/  zeca_feliz.png, zeca_triste.png
  musicas/      Tema.mp3
  efeitos/      Porta.wav
  menu/         capa.png
```

No texto, use o nome do arquivo sem o final: `Fundo: Praça`. As imagens de
personagem se chamam `nome_expressão`. O tamanho delas é acertado sozinho; a
linha `Posição de feliz: …`, que aparece ao exportar, guarda o ajuste feito na
engine.

## Quando algo está errado

A engine lê tudo o que conseguir e mostra uma lista com o número da linha e o
que conferir, por exemplo: *Linha 12: Não achei o fundo "Escolha". Você quis
dizer "Escola"?* Você pode corrigir o texto e importar de novo, ou abrir assim
e ajustar na engine.
