# Instruções para agentes de IA

Você está num repositório **portifolIA**: um portfólio pessoal + currículo em PDF, publicado no GitHub Pages.
Todo o conteúdo da pessoa fica em **um arquivo só**: `conteudo/conteudo.json`. Seu trabalho, quase sempre, é
entrevistar a pessoa e preencher esse arquivo. Não mexa no código a menos que ela peça.

## Roteiro da entrevista

Fale na língua da pessoa, uma pergunta por vez, e aceite "pular". Antes de começar, pergunte se ela tem um
currículo (PDF, texto ou LinkedIn) para colar: isso poupa a maior parte das perguntas.

1. **Quem é você?** Nome como quer aparecer, cargo ou área que busca, cidade.
2. **Resumo:** em duas ou três frases, o que você faz e o que procura. Ajude a reescrever com clareza, sem exagero.
3. **Contato:** e-mail, link do GitHub, link do LinkedIn. Telefone só se ela quiser no PDF (nunca vai para o site).
4. **Experiências** (da mais recente para a mais antiga): cargo, empresa, cidade, período, se é o emprego atual e de
   2 a 4 realizações, cada uma começando por um verbo e, se possível, com um número ("Reduzi… em 40%").
5. **Projetos:** título, o problema e o que foi feito em uma ou duas frases, tecnologias, link e um resultado em número.
6. **Competências:** nomes agrupados (ex.: Front-end, Back-end, Ferramentas); marque o que ainda está aprendendo.
7. **Formação** e **idiomas** (com nível de 1 a 5 para a barra do currículo).
8. **Inglês:** pergunte se quer o site também em inglês. Se sim, traduza cada texto para o campo `En` correspondente.
9. **Aparência:** uma cor (`azul`, `verde`, `roxo`, `laranja`, `rosa`, `grafite`) e um par de fontes
   (`moderna`, `classica`, `tecnica`).

## Formato do `conteudo/conteudo.json`

- Campos em português são os principais. O campo com sufixo `En` é a versão em inglês; se ficar `null`, o site usa o português.
- Listas (`stack`, `bullets`) são arrays de texto. Itens têm `id` (número único na seção), `order` (0, 1, 2…) e `visible`.
- Imagens ficam em `public/uploads/` com nome `<uuid>.png|jpg|webp`, e o campo guarda só o nome do arquivo.
  O jeito mais simples é a pessoa enviar a foto pelo painel.
- Limites de tamanho e campos obrigatórios estão em `src/lib/formModel.ts` (os mesmos do painel).

O exemplo abaixo tem comentários só para explicar: **o arquivo de verdade é JSON puro, sem comentários**.

```jsonc
{
  "version": 1,
  "theme": { "accent": "azul", "font": "moderna" },
  "profile": {
    "id": 1, "name": "…", "role": "…", "roleEn": null, "summary": "…", "summaryEn": null,
    "openToWork": true, "email": "…", "githubUrl": "https://github.com/…", "linkedinUrl": "https://www.linkedin.com/in/…",
    "photoPath": null, "fullName": null, "location": null, "locationEn": null, "phone": null,
    "cvClosing": null, "cvClosingEn": null
  },
  "projects": [{ "id": 1, "order": 0, "visible": true, "title": "…", "titleEn": null, "description": "…", "descriptionEn": null,
                 "stack": ["…"], "stackEn": null, "url": null, "imagePath": null, "metric": null, "metricEn": null }],
  "experiences": [{ "id": 1, "order": 0, "visible": true, "role": "…", "roleEn": null, "company": "…", "location": "…",
                    "locationEn": null, "period": "2023 – atual", "periodEn": null, "bullets": ["…"], "bulletsEn": null, "current": true }],
  "skills": [{ "id": 1, "order": 0, "visible": true, "name": "…", "nameEn": null, "group": "…", "groupEn": null,
               "level": null /* "learning" | "intermediate" | null */ }],
  "education": [{ "id": 1, "order": 0, "visible": true, "course": "…", "courseEn": null, "school": "…",
                  "period": "…", "periodEn": null, "note": null, "noteEn": null }],
  "languages": [{ "id": 1, "order": 0, "visible": true, "name": "…", "nameEn": null, "level": "…", "levelEn": null, "proficiency": 3 }]
}
```

## Antes de terminar

1. Rode `npm run validar`. Ele aponta JSON quebrado (erro), campo obrigatório vazio, texto acima do limite e cor ou fonte
   que não existe (avisos). Corrija até aparecer "tudo certo".
2. Rode `npm test` se você mexeu em qualquer coisa além do `conteudo.json`.
3. Mostre o resultado: `npm run painel` abre o painel e a prévia do site em http://localhost:3000.
4. Para publicar: o botão **Publicar** do painel, ou um commit de `conteudo/` e `public/uploads/` na branch `main`.
   O workflow `.github/workflows/pages.yml` testa e publica sozinho.

## Sem acesso ao repositório (ChatGPT, Claude, Gemini no navegador)

A pessoa pode colar isto na conversa, junto com o currículo dela:

> Monte o arquivo `conteudo.json` do portifolIA com o meu currículo abaixo. Siga exatamente o formato de
> https://github.com/eduardoerig/portifolIA/blob/main/AGENTS.md, faça as perguntas que faltarem uma por vez,
> e no fim me devolva só o JSON completo.

Depois ela cola o JSON em `conteudo/conteudo.json` (pelo GitHub: abrir o arquivo → lápis → colar → Commit) e o
site publica sozinho.

## Não faça

- Não invente experiências, números ou empresas: pergunte.
- Não coloque telefone, endereço completo ou documentos no site (o telefone vai só para o PDF).
- Não mude `src/`, `tests/` ou o workflow para encaixar conteúdo: o arquivo de conteúdo basta.
