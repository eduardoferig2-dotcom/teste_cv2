import { describe, expect, it } from "vitest";
import { fixturePortfolio } from "./helpers/fixture";
import { buildResume, cvFilename, groupSkills, initials, linkLabel, parseBold, splitName, wrapLink, type CvExtras } from "@/cv/resume";

const NONE: CvExtras = { fullName: null, location: null, phone: null, closing: null, languages: [] };

describe("nome", () => {
  it("divide na primeira metade arredondada para cima", () => {
    expect(splitName("Brian Lucas Exemplo Silva")).toEqual(["Brian Lucas", "Exemplo Silva"]);
    expect(splitName("Brian Lucas Silva")).toEqual(["Brian Lucas", "Silva"]);
    expect(splitName("Brian")).toEqual(["Brian", ""]);
  });
  it("monograma usa o primeiro e o último nome", () => {
    expect(initials("Brian Lucas Exemplo Silva")).toBe("BS");
    expect(initials("Brian")).toBe("B");
  });
});

describe("parseBold", () => {
  it("trecho entre ** vira negrito", () => {
    expect(parseBold("Aberto a **vagas remotas** de X.")).toEqual([
      { text: "Aberto a ", bold: false },
      { text: "vagas remotas", bold: true },
      { text: " de X.", bold: false },
    ]);
  });
  it("vazio vira lista vazia", () => {
    expect(parseBold(null)).toEqual([]);
    expect(parseBold("")).toEqual([]);
  });
});

describe("groupSkills", () => {
  it("mantém a ordem da primeira aparição e marca o que está em aprendizado", () => {
    const groups = groupSkills([
      { id: 1, name: "PHP", group: "Back", level: "intermediate" },
      { id: 2, name: "HTML", group: "Front", level: null },
      { id: 3, name: "React", group: "Front", level: "learning" },
      { id: 4, name: "SQL", group: "Back", level: null },
    ]);
    expect(groups).toEqual([
      { group: "Back", items: [{ name: "PHP", learning: false }, { name: "SQL", learning: false }] },
      { group: "Front", items: [{ name: "HTML", learning: false }, { name: "React", learning: true }] },
    ]);
  });
});

describe("buildResume", () => {
  it("sem nome completo usa o nome do site; extras vazios ficam nulos", () => {
    const r = buildResume(fixturePortfolio, NONE, "pt");
    expect(r.cv.fullName).toBe("Brian Exemplo");
    expect(r.cv.nameLines).toEqual(["Brian", "Exemplo"]);
    expect(r.cv.location).toBeNull();
    expect(r.cv.phone).toBeNull();
    expect(r.cv.closing).toEqual([]);
    expect(r.cv.languages).toEqual([]);
  });
  it("a cor da lateral do PDF vem do tema; sem tema, quase preto", () => {
    expect(buildResume(fixturePortfolio, NONE, "pt").cv.ink).toBe("#111111");
    expect(buildResume(fixturePortfolio, { ...NONE, ink: "#13213f" }, "pt").cv.ink).toBe("#13213f");
  });

  it("usa os extras e sabe se há competência em aprendizado", () => {
    const r = buildResume(fixturePortfolio, { ...NONE, fullName: "Brian Lucas Exemplo Silva", closing: "**Aberto**" }, "pt");
    expect(r.cv.initials).toBe("BS");
    expect(r.cv.closing).toEqual([{ text: "Aberto", bold: true }]);
    expect(r.cv.hasLearning).toBe(true);
    const semAprender = { ...fixturePortfolio, skills: fixturePortfolio.skills.map((s) => ({ ...s, level: null })) };
    expect(buildResume(semAprender, NONE, "pt").cv.hasLearning).toBe(false);
  });
});

describe("cvFilename e linkLabel", () => {
  it("nome do arquivo com primeiro e último nome, sem acento", () => {
    expect(cvFilename("Brian Lucas Exemplo Silva", "pt", false)).toBe("CV_Brian_Silva_PT.pdf");
    expect(cvFilename("Brian Lucas Exemplo Silva", "en", true)).toBe("CV_Brian_Silva_EN_simples.pdf");
    expect(cvFilename("João Élio", "pt", false)).toBe("CV_Joao_Elio_PT.pdf");
  });
  it("letras que não viram ASCII somem do nome do arquivo (o cabeçalho HTTP não aceita)", () => {
    expect(cvFilename("Łukasz Søren", "pt", false)).toBe("CV_ukasz_Sren_PT.pdf");
    expect(cvFilename("Иван", "en", false)).toBe("CV_EN.pdf");
  });
  it("link sem protocolo nem barra final", () => {
    expect(linkLabel("https://github.com/brian-exemplo/x/")).toBe("github.com/brian-exemplo/x");
    expect(linkLabel("https://www.linkedin.com/in/brian-exemplo")).toBe("linkedin.com/in/brian-exemplo");
  });
});

describe("wrapLink", () => {
  it("link curto fica igual; longo quebra depois da última / que cabe", () => {
    expect(wrapLink("github.com/brian-exemplo/vendas", 40)).toBe("github.com/brian-exemplo/vendas");
    expect(wrapLink("github.com/brian-exemplo/agenda-de-consultas-para-clinicas", 40)).toBe(
      "github.com/brian-exemplo/\nagenda-de-consultas-para-clinicas",
    );
    expect(wrapLink("exemplo.com/" + "a".repeat(50), 40)).toBe("exemplo.com/\n" + "a".repeat(50));
    expect(wrapLink("a".repeat(50), 40)).toBe("a".repeat(50)); // sem / não tem onde quebrar
  });
});
