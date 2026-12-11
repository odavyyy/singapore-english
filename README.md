# Singapore English & Singlish

Apresentação escolar interativa sobre o inglês de Singapura e o Singlish. É um site estático (HTML, CSS e JavaScript puros) que funciona como slides. Não precisa de backend, de instalação nem de serviços pagos.

**Integrantes:** Davy dos Santos Mendes · Eduardo Yamanaka · Evilayne Dalbão · Gustavo Mauricio · Luis Eduardo

| Slide | Tema | Quem apresenta |
|---|---|---|
| 1–2 | Capa · História | Davy dos Santos Mendes |
| 3–4 | Influências culturais · O que é Singlish? | Eduardo Yamanaka |
| 5 | Pronúncia | Evilayne Dalbão |
| 6–7 | Expressões típicas · Comparando sotaques | Gustavo Mauricio |
| 8–9 | Cultura e curiosidades · Conclusão | Luis Eduardo |

Duração estimada: 6 a 7 minutos.

## As três páginas

- **`index.html`**: a apresentação, que vai no projetor.
- **`apresentador.html`**: a **tela do operador**, para quem fica no PC ajudando enquanto os colegas apresentam de pé. Mostra o que está no telão e o próximo slide, a "deixa" (a frase que avisa a hora de avançar), quem está falando e quanto tempo já usou, e os áudios das palavras do slide atual. Clicando num áudio, o som toca e **o telão mostra a palavra e como se pronuncia**. Abre numa janela separada (tecla P) e controla a apresentação.
- **`roteiros.html`**: os roteiros completos de cada integrante, com o tempo estimado, a pronúncia de apoio de cada slide e as referências. Dá para imprimir.

## Áudios de pronúncia

Cada palavra em inglês tem um botão ▶ na tela do operador (só as do slide atual; o telão mostra a palavra enquanto toca) e nos roteiros. Os áudios ficam em `audio/` e foram gerados por IA no Voice Studio, com uma voz configurada para soar próxima do inglês de Singapura, com ritmo sílaba por sílaba. Os exemplos de "color / center" usam sotaque americano, "mate" usa australiano, e "banana" mostra primeiro o britânico e depois o de Singapura. É uma aproximação: não é a gravação de um falante nativo.

Para refazer os áudios (com o Voice Studio aberto): `node .claude/gerar-audios.js`.

## Atalhos do teclado

| Tecla | Ação |
|---|---|
| → · Espaço · Page Down | próximo slide (também funciona com passador de slides) |
| ← · Page Up | slide anterior |
| Home · End | primeiro · último slide |
| 1 a 9 | ir direto para o slide |
| F | tela cheia |
| G | todos os slides (visão geral) |
| P | abrir a tela do operador |
| R | roteiros completos |
| ? | lista de atalhos |
| Esc | fechar janelas |

Também dá para clicar no lado direito do slide para avançar, no lado esquerdo para voltar, e deslizar o dedo no celular. Os botões do canto inferior direito somem quando o mouse fica parado.

## Como usar na sala de aula

1. Abra a apresentação no computador ligado ao projetor e aperte **F** para tela cheia.
2. Aperte **P** para abrir a tela do operador. Deixe essa janela na tela do notebook (Windows + P → "Estender") e a apresentação no projetor.
3. Quem fica no PC usa **Avançar/Voltar** e os botões de áudio. Quem apresenta fica de pé, olhando para a turma, e treina a fala antes pelos roteiros (`roteiros.html`).

> O modo apresentador sincroniza com a apresentação quando as duas janelas estão abertas no **mesmo navegador**. Funciona melhor pelo link do GitHub Pages. Se o computador da escola não tiver internet, abra o `index.html` com dois cliques: os slides funcionam normalmente, só as fontes trocam por fontes do sistema.

## Rodar no computador

Basta abrir o `index.html` no navegador (Chrome, Edge ou Firefox), sem instalar nada.

Para testar como servidor (opcional, com Node.js instalado), rode este comando na pasta acima de `singapore-english`:

```powershell
node singapore-english/.claude/serve.js
```

Depois abra `http://localhost:8123/singapore-english/`.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub, por exemplo `singapore-english`.
2. Envie todos os arquivos desta pasta para a raiz do repositório:

   ```powershell
   git init
   git add .
   git commit -m "Apresentação Singapore English & Singlish"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/singapore-english.git
   git push -u origin main
   ```

   Ou, pelo site do GitHub: **Add file → Upload files** e arraste o conteúdo da pasta.
3. No repositório, vá em **Settings → Pages**. Em *Build and deployment* escolha **Deploy from a branch**, depois a branch **main** e a pasta **/ (root)**, e salve.
4. Em um ou dois minutos o site fica em `https://SEU-USUARIO.github.io/singapore-english/`.

Todos os caminhos do projeto são relativos e há um arquivo `.nojekyll`, então nada quebra no subendereço do GitHub Pages.

## Como editar

- **Falas, tempos, pronúncia e referências:** `js/content.js`. O modo apresentador e a página de roteiros leem desse arquivo.
- **O que aparece nos slides:** `index.html`. Cada slide é uma `<section class="slide">`.
- **Cores e fontes:** `css/base.css`. O layout dos slides fica em `css/slides.css`.

Se mudar o texto de um slide, confira se a fala correspondente em `js/content.js` continua batendo.

## Estrutura

```
singapore-english/
├── index.html          apresentação
├── apresentador.html   modo apresentador
├── roteiros.html       roteiros completos
├── css/                base.css · slides.css · apresentador.css · roteiros.css
├── js/                 content.js · deck.js · apresentador.js · roteiros.js
├── img/bandeira.svg    ícone da aba
└── .nojekyll
```

O palco tem 1280 × 720 (16:9) e se ajusta a qualquer tela, inclusive projetores 4:3 (1024 × 768), com faixas nas bordas.

## Referências

- DETERDING, David. *Singapore English*. Edinburgh University Press, 2007.
- LEIMGRUBER, Jakob R. E. Singapore English. *Language and Linguistics Compass*, 5(1), 2011.
- GUPTA, Anthea Fraser. *The Step-Tongue: Children's English in Singapore*. Multilingual Matters, 1994.
- LIM, Lisa (org.). *Singapore English: A Grammatical Description*. John Benjamins, 2004.
- Singapore Department of Statistics. *Census of Population 2020*.
- National Library Board Singapore. *Infopedia*.
- Oxford English Dictionary. Atualização de 2016 com palavras do inglês de Singapura.
- Ministry of Education Singapore. Política bilíngue.
