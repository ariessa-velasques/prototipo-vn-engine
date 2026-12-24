<div align="center">

<img src="docs/imagens/icone.png" width="112" alt="Ícone da Ramine: um balão de fala com carinha, em fundo rosa">

# Ramine

**Crie visual novels sem programar.**

Escolha o cenário, coloque os personagens, escreva as falas e jogue.

[O que dá para fazer](#o-que-dá-para-fazer) ·
[Como rodar](#como-rodar) ·
[Escrever em .txt](LINGUAGEM.md) ·
[Detalhes](docs/DETALHES.md)

<img src="docs/imagens/cena.png" alt="Tela de edição: o palco com dois personagens numa estação de trem e a lista de falas logo abaixo">

</div>

O nome vem de **ramificação + engine**: numa visual novel, cada escolha abre
um caminho novo na história.

A Ramine é o protótipo do meu TCC em Engenharia de Software, na Unipampa. Ela
foi pensada para quem escreve e nunca programou.

## O que dá para fazer

### Montar a cena vendo o resultado

Você clica no fundo, escolhe quem está em cena e escreve. O palco mostra na
hora como vai ficar. Já vêm 15 cenários, 15 personagens, 6 músicas e 9 efeitos
sonoros, e dá para usar os seus próprios arquivos.

### Dar escolhas a quem joga

<img src="docs/imagens/escolha.png" alt="O jogo parado numa escolha, com duas opções na tela">

### Ver todos os caminhos da história

Cada cena é uma caixinha, e cada escolha é uma linha até a próxima cena. Para
ligar duas cenas, é só arrastar.

<img src="docs/imagens/ramificacoes.png" alt="Mapa de uma história com 23 cenas, três caminhos e seis finais">

### Inventar personagens e mudar o visual

<table>
<tr>
<td width="50%"><img src="docs/imagens/criar-personagem.png" alt="Janela para criar personagem, com opções de cabelo, rosto, roupa e detalhes"></td>
<td width="50%"><img src="docs/imagens/aparencia.png" alt="Opções de formato e cor da caixa de diálogo, com prévia ao lado"></td>
</tr>
<tr>
<td>Monte alguém como num jogo de vestir. A pessoa já sai com seis expressões.</td>
<td>Escolha o formato e as cores da caixa de diálogo e o menu do jogo.</td>
</tr>
</table>

### E também

- **Exportar o jogo** para quem não tem a Ramine instalada.
- **Escrever tudo num .txt** e importar. O [guia](LINGUAGEM.md) tem exemplos.
- **Revisar a história** e achar escolhas sem destino ou cenas perdidas.
- **Usar só o teclado**, com letra maior ou alto contraste. A tecla F1 mostra
  os atalhos. Há suporte a leitor de tela, que ainda falta testar com
  quem usa um.

O projeto é salvo sozinho no seu computador. A Ramine funciona sem internet e
não escreve nada por você: não há IA gerando texto.

## Como rodar

Você precisa do [Node.js](https://nodejs.org/) 22.18 ou mais novo.

```bash
git clone https://github.com/ariessa-velasques/prototipo-vn-engine.git
cd prototipo-vn-engine
npm install
npm run dev
```

<details>
<summary>Outros comandos</summary>

| Comando | Para que serve |
| --- | --- |
| `npm run dev:game` | Abre o jogo de exemplo |
| `npm test` | Roda os testes automáticos |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run build` | Compila a Ramine |
| `npm run build:testes` | Gera um .zip para Windows que abre sem instalar |

Se o `npm install` avisar sobre *install scripts* bloqueados, rode:

```bash
npm approve-scripts electron esbuild electron-winstaller
npm rebuild electron esbuild
```

</details>

## Os quatro requisitos do TCC

Eles saíram do mapeamento da literatura feito na primeira parte do trabalho.

| | Requisito | Na Ramine |
| --- | --- | --- |
| **R1** | Edição visual direta | A cena é montada com cliques, sem código |
| **R2** | Controle de quem escreve | Todo o texto é da pessoa, sem IA generativa |
| **R3** | Programa de computador | Roda sem internet e exporta o jogo pronto |
| **R4** | Ramificações visuais | O mapa mostra as cenas e as escolhas |

## Para saber mais

- [Detalhes](docs/DETALHES.md): cada tela, a exportação e as pastas do projeto
- [Arquitetura](ARCHITECTURE.md): como o código está organizado
- [Decisões](DECISIONS.md): o que foi decidido e por quê
- [Guia do .txt](LINGUAGEM.md): como escrever a história fora da Ramine

Feita com Electron, React e TypeScript.

Por **Ariessa Velasques**, Unipampa.
