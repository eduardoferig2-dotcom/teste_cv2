<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/banner-light.png">
  <img alt="portifolIA: seu site e seu currículo em PDF, no ar de graça" src="docs/readme/banner-dark.png">
</picture>

<p align="center">
  <a href="https://eduardoerig.github.io/portifolIA/"><b>Ver a demo</b></a> ·
  <a href="https://github.com/eduardoerig/portifolIA/generate"><b>Usar este modelo</b></a> ·
  <a href="#como-ter-o-seu-em-3-passos">Como funciona</a> ·
  <a href="AGENTS.md">Com uma IA</a>
</p>

<p align="center">
  <img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-3d7bfd?style=flat-square">
  <img alt="Custo zero" src="https://img.shields.io/badge/custo-R%24%200-34c38f?style=flat-square">
  <img alt="Português e inglês" src="https://img.shields.io/badge/idiomas-PT%20%7C%20EN-a78bfa?style=flat-square">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-0c1424?style=flat-square">
</p>

---

Um portfólio bonito e um currículo bem feito abrem portas, mas montar os dois costuma exigir código, servidor e
horas de ajuste. O **portifolIA** resolve isso: você copia o modelo, preenche tudo num painel visual (ou importa do
LinkedIn) e clica em **Publicar**. O GitHub coloca o site no ar, de graça, com o currículo em PDF junto.

<img alt="Página inicial do site de exemplo" src="docs/readme/site-desktop.png">

## O que você ganha

| | |
|---|---|
| **Site em português e inglês** | Projetos, experiência, competências, formação e contato, com tema claro e escuro. Abre rápido no celular. |
| **Currículo em PDF, sempre atualizado** | Dois modelos gerados do mesmo conteúdo: um visual e um simples, que os sistemas de recrutamento (ATS) leem bem. |
| **Painel que salva sozinho** | Prévia ao vivo, campos em PT e EN lado a lado, aviso do que falta traduzir e contador de caracteres. |
| **Importar do LinkedIn** | Envie a exportação do LinkedIn (ou um JSON Resume) e o painel preenche tudo. Dá para desfazer. |
| **Seu estilo** | 6 cores e 3 pares de fontes. O site, o PDF e o cartão de compartilhamento mudam juntos. |
| **Sem custo, sem servidor** | Publicado no GitHub Pages. Não há senha, banco de dados nem conta extra para criar. |

## Como ter o seu em 3 passos

<img alt="1. Copie o modelo, 2. Abra o painel, 3. Publique" src="docs/readme/passos.png">

Você só precisa de uma [conta gratuita no GitHub](https://github.com/signup).

1. **Copie o modelo.**
   - Clique em [**Use this template → Create a new repository**](https://github.com/eduardoerig/portifolIA/generate),
     dê o nome `seu-usuario.github.io` e deixe **Public** (o GitHub Pages grátis exige repositório público).
     Com esse nome, o site fica em `https://seu-usuario.github.io`; com outro, em `https://seu-usuario.github.io/nome-do-repositorio`.
   - No repositório novo, vá em **Settings → Pages** e, em *Source*, escolha **GitHub Actions** (salva sozinho).
     No celular, *Settings* fica no menu **···** do repositório.
2. **Abra o painel e preencha.**
   - Clique em **Code → Codespaces → Create codespace on main**. Na primeira vez leva um ou dois minutos; é grátis
     dentro da cota mensal do GitHub e você não instala nada.
   - Se o VS Code perguntar se você confia nos autores dos arquivos, clique em **Confiar**: são os arquivos do seu repositório.
   - Abre uma aba com o site de exemplo. Clique em **✎ Editar no painel**. (Se a aba não abrir, vá na aba **Portas**
     do VS Code e clique no endereço da porta 3000.)
   - O painel mostra o caminho em **Comece por aqui**: importar o currículo, revisar o perfil e escolher a aparência. Tudo salva sozinho.
   - Deixe o terminal do VS Code aberto: é ele que mantém o painel ligado. Se fechar, abra um terminal e digite `npm run painel`.
3. **Clique em Publicar.** Em um ou dois minutos o site está no ar, com o currículo em PDF. O aviso traz o botão
   **Abrir meu site**.

Quer só experimentar antes? [Abra o painel de exemplo no Codespaces](https://codespaces.new/eduardoerig/portifolIA?quickstart=1).
Ali dá para mexer à vontade, mas só a sua cópia publica.

## Seu estilo, em um clique

<img alt="O mesmo site em três temas: azul moderno, verde clássico no modo claro e roxo técnico" src="docs/readme/temas.png">

Na seção **Aparência** do painel você escolhe a cor de destaque (azul, verde, roxo, laranja, rosa ou grafite) e o par
de fontes (moderna, clássica ou técnica). Todas as combinações têm contraste conferido por teste, no tema claro e no escuro.

## O painel

<p align="center"><img alt="O painel em ação: importar o LinkedIn, editar com a prévia mudando na hora e trocar a cor" src="docs/readme/demo.webp" width="480"></p>

<img alt="Editor de projeto com campos em português e inglês lado a lado e prévia ao vivo" src="docs/readme/painel-editor.png">

<table>
  <tr>
    <td width="50%"><img alt="Primeiros passos no painel" src="docs/readme/painel-inicio.png"></td>
    <td width="50%"><img alt="Tela para importar do LinkedIn ou de um JSON Resume" src="docs/readme/painel-importar.png"></td>
  </tr>
  <tr>
    <td><b>Comece por aqui:</b> enquanto o conteúdo é o de exemplo, o painel mostra os próximos passos.</td>
    <td><b>Importar:</b> o .zip do LinkedIn ou um JSON Resume, com prévia por seção e Desfazer.</td>
  </tr>
</table>

- **Ícone em toda competência, sem procurar:** digite "React" e vem o logo; "Liderança" ou "Excel" ganham um ícone do assunto; o resto, as iniciais num selo.
- **Salva sozinho** e guarda o que você digitou mesmo se a internet cair.
- **Avisa antes de você errar:** campo obrigatório, link inválido, texto longo demais.
- **Cópia de segurança automática** no Codespaces, porque o GitHub apaga codespaces parados há 30 dias.
- **Publicar** envia só o seu conteúdo e as imagens. Se algo der errado, o painel diz o que fazer, em português.

## Com uma IA

Prefere conversar a preencher formulário? O arquivo [`AGENTS.md`](AGENTS.md) ensina qualquer IA (Claude, ChatGPT,
Gemini, Copilot) a entrevistar você e montar o `conteudo.json`:

- **Com acesso ao repositório** (Claude Code, Copilot, Codex): peça *"leia o AGENTS.md e monte meu portfólio"*.
- **No navegador:** cole o prompt da seção *"Sem acesso ao repositório"* do `AGENTS.md`, junto com o seu currículo.

Depois, `npm run validar` confere se está tudo certo.

## Perguntas frequentes

<details><summary><b>Quanto custa?</b></summary>

Nada. O GitHub Pages é gratuito para repositórios públicos, e o Codespaces tem uma cota mensal gratuita que sobra para
quem edita o portfólio de vez em quando.
</details>

<details><summary><b>Posso usar meu próprio domínio?</b></summary>

Pode. Em **Settings → Pages → Custom domain**, informe o domínio e aponte o DNS como o GitHub indica. O site se ajusta sozinho.
</details>

<details><summary><b>Preciso saber programar?</b></summary>

Não. Tudo é feito no painel, pelo navegador. O código está aí para quem quiser mudar mais coisas.
</details>

<details><summary><b>Meu telefone aparece no site?</b></summary>

Não. O telefone só vai para o currículo em PDF, e só se você preencher.
</details>

<details><summary><b>E se eu não quiser a versão em inglês agora?</b></summary>

Deixe os campos em inglês vazios: o site mostra o texto em português até você traduzir, e o painel indica o que falta.
</details>

<details><summary><b>Como atualizo depois?</b></summary>

Abra o painel de novo (Code → Codespaces → o mesmo codespace) e clique em **Publicar** depois de editar. Se o codespace
sumiu (o GitHub apaga os parados há 30 dias), crie outro: tudo o que você publicou está salvo no repositório, e o que
ficou sem publicar está na branch `rascunho`.
</details>

<details><summary><b>Publiquei e o site não apareceu.</b></summary>

Confira **Settings → Pages → Source: GitHub Actions**. Depois, em **Actions → Publicar site**, a última execução
mostra o que aconteceu, em português. Rode de novo em **Run workflow** se precisar.
</details>

## No seu computador (opcional)

Você precisa do [Node.js 22](https://nodejs.org) e do [git](https://git-scm.com).

```bash
git clone https://github.com/seu-usuario/seu-usuario.github.io
cd seu-usuario.github.io
npm install
npm run painel
```

O painel abre em [http://localhost:3000/admin](http://localhost:3000/admin), e o botão **Publicar** funciona igual.
Na primeira vez, o git pede para você entrar no GitHub: no Windows, a janela de login abre sozinha; nos outros sistemas,
use o [GitHub CLI](https://cli.github.com) e rode `gh auth login`.

O painel só atende o seu próprio computador (ou o seu codespace) e não vai para o site publicado, por isso não tem senha.

## Para quem programa

| Comando | O que faz |
|---|---|
| `npm run painel` | Abre o painel e o site no seu computador |
| `npm run validar` | Confere o `conteudo/conteudo.json` com as regras do painel |
| `npm test` | Roda os testes (centenas, rápidos) |
| `npm run test:build` | Gera o site de verdade e confere páginas, currículos e links |
| `npm run build` | Gera o site estático em `out/` (o GitHub faz isso ao publicar) |

- **Conteúdo:** `conteudo/conteudo.json` (textos e tema) e `public/uploads/` (imagens).
- **Site:** Next.js 15 em exportação estática, React 19 e Tailwind 4. O currículo é gerado com `@react-pdf/renderer`.
- **Painel:** páginas `*.painel.tsx`, que só existem no modo `npm run painel`. As server actions escrevem no arquivo de conteúdo.
- **Publicação:** `.github/workflows/pages.yml` testa, gera e publica a cada push na `main`.

As imagens deste README são geradas a partir de `docs/readme/fontes/`.

## Licença

[MIT](LICENSE). Use, copie e adapte à vontade.

Os logos das competências vêm do [simple-icons](https://github.com/simple-icons/simple-icons) e do [devicon](https://github.com/devicons/devicon) (ver `src/lib/LICENSE-devicon`). As marcas pertencem aos seus donos.
