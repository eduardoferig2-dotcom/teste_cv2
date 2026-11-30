// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/importers/csv";
import { fromJsonResume, toJsonResume } from "@/lib/importers/jsonResume";
import { fromLinkedIn } from "@/lib/importers/linkedin";
import { importWarnings } from "@/lib/importers/warnings";
import { readZip } from "@/lib/importers/zip";

// ZIP mínimo (o mesmo formato que o LinkedIn entrega): cada arquivo comprimido com deflate, ou guardado.
function makeZip(files: Record<string, Uint8Array>, compress = true): Uint8Array {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(files)) {
    const body = compress ? deflateRawSync(data) : Buffer.from(data);
    const nameBuf = Buffer.from(name, "utf8");
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(compress ? 8 : 0, 8);
    head.writeUInt32LE(body.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    local.push(head, nameBuf, body);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(compress ? 8 : 0, 10);
    dir.writeUInt32LE(body.length, 20);
    dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(nameBuf.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);
    offset += 30 + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...local, cd, end]));
}

const FIX = "tests/fixtures/linkedin";
const linkedinZip = (prefix = "") =>
  makeZip(Object.fromEntries(readdirSync(FIX).map((f) => [prefix + f, new Uint8Array(readFileSync(join(FIX, f)))])));

describe("ZIP", () => {
  it("lê arquivos comprimidos e guardados, com nomes acentuados", () => {
    const enc = new TextEncoder();
    for (const compress of [true, false]) {
      const files = readZip(makeZip({ "a.csv": enc.encode("x,y"), "pasta/Ação.csv": enc.encode("çã") }, compress));
      expect(new TextDecoder().decode(files.get("a.csv"))).toBe("x,y");
      expect(new TextDecoder().decode(files.get("pasta/Ação.csv"))).toBe("çã");
    }
  });

  it("arquivo que não é ZIP ou ZIP corrompido dá erro claro, em português", () => {
    expect(() => readZip(new TextEncoder().encode("não sou zip"))).toThrow(/não é um arquivo .zip/);
    const zip = makeZip({ "a.csv": new TextEncoder().encode("x".repeat(500)) });
    const cut = zip.slice(0, 40); // corta o meio e mantém o fim? não: só o começo
    expect(() => readZip(cut)).toThrow(/não é um arquivo .zip/);
    const broken = new Uint8Array(zip);
    broken.fill(0xff, 30, 60); // estraga os dados comprimidos
    expect(() => readZip(broken)).toThrow(/não é um arquivo .zip válido|corrompido/);
  });
});

describe("CSV", () => {
  it("aspas, vírgula e quebra de linha dentro do campo, BOM e linhas vazias", () => {
    const rows = parseCsv('﻿A,B\n"x, y","linha 1\nlinha 2"\n\n"com ""aspas""",\r\n');
    expect(rows).toEqual([
      { A: "x, y", B: "linha 1\nlinha 2" },
      { A: 'com "aspas"', B: "" },
    ]);
  });

  it("quebras de linha do Windows (CRLF), inclusive dentro de campo entre aspas", () => {
    expect(parseCsv('A,B\r\n"linha 1\r\nlinha 2",x\r\n')).toEqual([{ A: "linha 1\nlinha 2", B: "x" }]);
  });

  it("pula as notas que o LinkedIn põe antes do cabeçalho em alguns arquivos", () => {
    expect(parseCsv("Notes:\n\"Texto qualquer\"\n\nName,Proficiency\nInglês,Elementary proficiency\n", ["Name"])).toEqual([
      { Name: "Inglês", Proficiency: "Elementary proficiency" },
    ]);
  });
});

describe("avisos antes de importar (regras dos formulários)", () => {
  it("aponta texto acima do limite e obrigatório vazio, com o item", () => {
    const w = importWarnings({
      profile: { summary: "x".repeat(1300) },
      experiences: [{ role: "Dev", company: "Firma", location: "", period: "2020", current: false, bullets: [] }],
      education: [],
      skills: [{ name: "Ok", group: "g".repeat(70), level: null }],
      languages: [],
      projects: [{ title: "Agenda", description: "d".repeat(700), stack: [], url: null, metric: null }],
    });
    expect(w).toEqual([
      "Perfil: Resumo tem 1300 caracteres (limite 1200).",
      "Experiências: “Dev”: Local está vazio.",
      "Competências: “Ok”: Grupo tem 70 caracteres (limite 60).",
      "Projetos: “Agenda”: Descrição tem 700 caracteres (limite 600).",
    ]);
  });

  it("o exemplo da Brian no formato do LinkedIn não gera aviso", () => {
    expect(importWarnings(fromLinkedIn(readZip(linkedinZip())))).toEqual([]);
  });
});

describe("exportação do LinkedIn", () => {
  const r = fromLinkedIn(readZip(linkedinZip()));

  it("perfil: nome, cargo, resumo, cidade, e-mail principal e GitHub dos sites", () => {
    expect(r.profile).toEqual({
      name: "Brian Exemplo",
      fullName: "Brian Exemplo",
      role: "Desenvolvedor Full Stack",
      summary: "Desenvolvo aplicações web de ponta a ponta.\nGosto de transformar processos manuais em sistemas.",
      location: "São Paulo, Brasil",
      email: "brian@exemplo.com",
      githubUrl: "https://github.com/brian-exemplo",
    });
  });

  it("cargos: período em português, atual quando não terminou, tópicos da descrição", () => {
    expect(r.experiences).toEqual([
      {
        role: "Desenvolvedor Full Stack",
        company: "Empresa Exemplo",
        location: "São Paulo, Brasil",
        period: "mar 2023 – atual",
        current: true,
        bullets: ["Criei o portal do cliente, usado por 3 mil empresas.", "Reduzi o tempo de carregamento em 40%."],
      },
      {
        role: "Estagiário de Desenvolvimento",
        company: "Agência Modelo",
        location: "Campinas, Brasil",
        period: "fev 2022 – fev 2023",
        current: false,
        bullets: ["Desenvolvi sites institucionais para 12 clientes."],
      },
    ]);
  });

  it("formação, competências, idiomas e projetos", () => {
    expect(r.education).toEqual([
      { course: "Análise e Desenvolvimento de Sistemas", school: "Faculdade Exemplo", period: "2021 – 2023", note: null },
      { course: "Escola Técnica Modelo", school: "Escola Técnica Modelo", period: "2018 – 2020", note: null },
    ]);
    expect(r.skills.map((s) => [s.name, s.group, s.level])).toEqual([
      ["TypeScript", "Competências", null],
      ["React", "Competências", null],
      ["Node.js", "Competências", null],
      ["PostgreSQL", "Competências", null],
    ]);
    expect(r.languages).toEqual([
      { name: "Português", level: "Nativo ou bilíngue", proficiency: 5 },
      { name: "Inglês", level: "Profissional", proficiency: 3 },
      { name: "Espanhol", level: "Básico", proficiency: 1 },
    ]);
    expect(r.projects).toEqual([
      { title: "Agenda de consultas", description: "Agendamento online para uma clínica.", stack: [], url: "https://github.com/brian-exemplo/agenda", metric: null },
    ]);
  });

  it("acha os arquivos dentro de uma pasta do ZIP e aceita exportação parcial", () => {
    const r2 = fromLinkedIn(readZip(linkedinZip("Basic_LinkedInDataExport_11-27-2026/")));
    expect(r2.experiences).toHaveLength(2);
    const onlySkills = fromLinkedIn(new Map([["Skills.csv", new TextEncoder().encode("Name\nGo\n")]]));
    expect(onlySkills.skills.map((s) => s.name)).toEqual(["Go"]);
    expect(onlySkills.experiences).toEqual([]);
    expect(onlySkills.profile).toEqual({});
  });

  it("exportação nova: resumo em 'Profile Summary.csv' e e-mail sem coluna Primary", () => {
    const enc = new TextEncoder();
    const r = fromLinkedIn(new Map([
      ["Profile.csv", enc.encode("First Name,Last Name,Headline\nBia,Teste,Analista\n")],
      ["Profile Summary.csv", enc.encode("Profile Summary\nResumo da Bia.\n")],
      ["Email Addresses.csv", enc.encode("Email Address\nbia@exemplo.com\n")],
    ]));
    expect(r.profile).toMatchObject({ name: "Bia Teste", summary: "Resumo da Bia.", email: "bia@exemplo.com" });
  });

  it("ZIP sem nada do LinkedIn dá erro claro", () => {
    expect(() => fromLinkedIn(new Map([["foto.jpg", new Uint8Array(1)]]))).toThrow(/não parece uma exportação do LinkedIn/);
  });

  it("link que não é http(s) não entra", () => {
    const files = new Map([["Projects.csv", new TextEncoder().encode("Title,Description,Url\nX,Y,javascript:alert(1)\n")]]);
    expect(fromLinkedIn(files).projects[0].url).toBeNull();
  });
});

const SAMPLE = {
  basics: {
    name: "Brian Exemplo",
    label: "Desenvolvedor Full Stack",
    email: "brian@exemplo.com",
    summary: "Resumo.",
    location: { city: "São Paulo", region: "SP" },
    profiles: [
      { network: "GitHub", url: "https://github.com/brian-exemplo" },
      { network: "LinkedIn", url: "https://www.linkedin.com/in/brian-exemplo" },
    ],
  },
  work: [{ name: "Empresa Exemplo", position: "Dev", location: "São Paulo", startDate: "2023-03-01", summary: "Portal.", highlights: ["A", "B"] }],
  education: [{ institution: "Faculdade Exemplo", area: "ADS", studyType: "Tecnólogo", startDate: "2021", endDate: "2023-12" }],
  skills: [{ name: "Front-end", level: "Intermediate", keywords: ["React", "CSS"] }, { name: "Docker" }],
  languages: [{ language: "Inglês", fluency: "Fluent" }],
  projects: [{ name: "Agenda", description: "Clínica.", url: "https://x.dev", keywords: ["Next.js"] }],
};

describe("JSON Resume", () => {
  it("lê o formato oficial", () => {
    const r = fromJsonResume(SAMPLE);
    expect(r.profile).toMatchObject({
      name: "Brian Exemplo",
      role: "Desenvolvedor Full Stack",
      location: "São Paulo, SP",
      githubUrl: "https://github.com/brian-exemplo",
      linkedinUrl: "https://www.linkedin.com/in/brian-exemplo",
    });
    expect(r.experiences).toEqual([
      { role: "Dev", company: "Empresa Exemplo", location: "São Paulo", period: "mar 2023 – atual", current: true, bullets: ["A", "B"] },
    ]);
    expect(r.education).toEqual([{ course: "Tecnólogo em ADS", school: "Faculdade Exemplo", period: "2021 – dez 2023", note: null }]);
    expect(r.skills.map((s) => [s.name, s.group, s.level])).toEqual([
      ["React", "Front-end", "intermediate"],
      ["CSS", "Front-end", "intermediate"],
      ["Docker", "Competências", null],
    ]);
    expect(r.languages).toEqual([{ name: "Inglês", level: "Fluente", proficiency: 5 }]);
    expect(r.projects).toEqual([{ title: "Agenda", description: "Clínica.", stack: ["Next.js"], url: "https://x.dev", metric: null }]);
  });

  it("JSON que não é currículo dá erro claro", () => {
    expect(() => fromJsonResume({ qualquer: 1 })).toThrow(/não parece um JSON Resume/);
    expect(() => fromJsonResume("texto")).toThrow(/não parece um JSON Resume/);
  });

  it("exporta o conteúdo do painel e volta igual", () => {
    const content = JSON.parse(readFileSync("tests/fixtures/conteudo-exemplo.json", "utf8"));
    const out = toJsonResume(content, "pt");
    expect(out.basics.name).toBe("Brian Exemplo");
    expect(out.work).toHaveLength(content.experiences.length);
    expect(out.$schema).toMatch(/jsonresume/);
    const back = fromJsonResume(out);
    expect(back.experiences.map((e) => e.company)).toEqual(content.experiences.map((e: { company: string }) => e.company));
    expect(back.skills.map((s) => s.name)).toEqual(content.skills.map((s: { name: string }) => s.name));
    expect(back.projects.map((p) => p.title)).toEqual(content.projects.map((p: { title: string }) => p.title));
  });
});

describe("variações vistas em exportações reais do LinkedIn (testes de projetos abertos)", () => {
  const enc = new TextEncoder();
  it("data com dia ('13 Dec 2025') e mês por extenso ('January 2020')", async () => {
    const { monthYear } = await import("@/lib/importers/types");
    expect(monthYear("13 Dec 2025")).toBe("dez 2025");
    expect(monthYear("January 2020")).toBe("jan 2020");
  });

  it("formação junta o grau com a área de estudo (coluna Field Of Study)", () => {
    const r = fromLinkedIn(new Map([
      ["Education.csv", enc.encode("School Name,Start Date,End Date,Notes,Degree Name,Field Of Study\nUniversidade X,2016,2020,,Bacharelado,Ciência da Computação\nEscola Y,2014,2015,,,Programação\n")],
    ]));
    expect(r.education.map((e) => e.course)).toEqual(["Bacharelado em Ciência da Computação", "Programação"]);
  });

  it("planilha de cargos só com algumas colunas", () => {
    const r = fromLinkedIn(new Map([["Positions.csv", enc.encode("Company Name,Title,Started On,Finished On\nAcme,Engineer,Jan 2020,\n")]]));
    expect(r.experiences[0]).toMatchObject({ company: "Acme", role: "Engineer", location: "", period: "jan 2020 – atual", current: true, bullets: [] });
  });
});
